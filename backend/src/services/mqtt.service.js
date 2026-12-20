const mqtt = require('mqtt');
const Device = require('../models/Device');
const { recordReading } = require('./reading.service');
const { updateDeviceStatus } = require('./deviceStatus.service');

const isValidNumber = (n, min, max) => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;

let client = null;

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

  const { voltage, current, timestamp } = data || {};
  if (!isValidNumber(voltage, 0, 1000) || !isValidNumber(current, 0, 500)) return;

  const device = await Device.findOne({ serialNumber });
  if (!device) return;

  // Always save incoming telemetry even if the device was turned off by hand.
  await recordReading(device._id, { voltage, current, timestamp });

  // updateDeviceStatus skips changing status when manualOverride is true.
  await updateDeviceStatus(device._id, 'online', 'mqtt');
}

function startMqtt() {
  const url = process.env.MQTT_URL || 'mqtt://localhost:1883';
  const prefix = process.env.MQTT_TOPIC_PREFIX || 'iot-portal-tushar';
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

module.exports = { startMqtt };
