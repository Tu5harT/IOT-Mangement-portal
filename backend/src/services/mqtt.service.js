const mqtt = require('mqtt');
const Device = require('../models/Device');
const { recordReading } = require('./reading.service');
const { updateDeviceStatus } = require('./deviceStatus.service');

const isValidNumber = (n, min, max) => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;

let client = null;
const getPrefix = () => process.env.MQTT_TOPIC_PREFIX || 'iot-portal-tushar';

function extractSerial(topic, prefix) {
  const expectedPrefix = `${prefix}/devices/`;
  if (!topic.startsWith(expectedPrefix) || !topic.endsWith('/data')) return null;
  const serial = topic.slice(expectedPrefix.length, -'/data'.length);
  return serial && !serial.includes('/') ? serial : null;
}

async function handleMessage(topic, rawPayload, prefix) {
  const serialNumber = extractSerial(topic, prefix);
  if (!serialNumber) return;

  let data;
  try {
    data = JSON.parse(rawPayload.toString());
  } catch {
    return;
  }

  const { voltage, current, cpu, ram, timestamp, on } = data || {};
  const electrical = isValidNumber(voltage, 0, 1000) && isValidNumber(current, 0, 500);
  const computer = isValidNumber(cpu, 0, 100) && isValidNumber(ram, 0, 100);
  if (!electrical && !computer) return;

  const device = await Device.findOne({ serialNumber });
  if (!device) return;

  // `on` is the switch state the device reports; ignored unless it is a real true/false.
  const values = electrical ? { voltage, current } : { cpu, ram };
  await recordReading(device._id, { ...values, timestamp, isOn: typeof on === 'boolean' ? on : undefined });
  // Data arrived, so the device is connected.
  await updateDeviceStatus(device._id, 'online');
}

function startMqtt() {
  const url = process.env.MQTT_URL || 'mqtt://localhost:1883';
  const prefix = getPrefix();
  const topicPattern = `${prefix}/devices/+/data`;

  client = mqtt.connect(url, { reconnectPeriod: 5000 });

  client.on('connect', () => {
    console.log(`MQTT connected (${url}), subscribing to ${topicPattern}`);
    client.subscribe(topicPattern, (err) => {
      if (err) console.error('MQTT subscribe failed:', err.message);
    });
  });

  client.on('message', (topic, payload) => {
    handleMessage(topic, payload, prefix).catch((err) => {
      console.error('MQTT message error:', err.message);
    });
  });

  client.on('error', (err) => {
    console.error('MQTT error:', err.message);
  });

  return client;
}

// Tells a device to switch its load (e.g. a lamp) ON or OFF: publishes {"on":true|false} to <prefix>/devices/<serial>/command.
// retain: the broker keeps the last command, so a device that is offline now gets it as soon as it reconnects.
// qos 1: delivered at least once; if the broker is down, mqtt.js queues it and sends it after reconnecting.
function sendSwitchCommand(serialNumber, isOn) {
  if (!client) return;
  client.publish(`${getPrefix()}/devices/${serialNumber}/command`, JSON.stringify({ on: isOn }), { qos: 1, retain: true });
}

module.exports = { startMqtt, sendSwitchCommand };
