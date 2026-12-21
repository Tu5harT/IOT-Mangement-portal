// Simulates real IoT devices (e.g. street lamps) publishing voltage (~230 V) and current over MQTT every 3 seconds.
// It also listens for switch commands from the portal: when the light is OFF, current drops to standby (~0.2 A).
// Usage: npm run simulate              (simulates SN-001, SN-002, SN-006)
//    or: node scripts/simulate.js SN-001 --spike
require('dotenv').config({ quiet: true });
const mqtt = require('mqtt');

const args = process.argv.slice(2);
const sendSpike = args.includes('--spike');
const customSerials = args.filter((a) => !a.startsWith('--'));
const serials = customSerials.length ? customSerials : ['SN-001', 'SN-002', 'SN-006'];

const url = process.env.MQTT_URL || 'mqtt://localhost:1883';
const prefix = process.env.MQTT_TOPIC_PREFIX || 'iot-portal-tushar';

const round2 = (n) => Math.round(n * 100) / 100;
const randomBetween = (min, max) => round2(min + Math.random() * (max - min));

const client = mqtt.connect(url);

let timer = null;
const isOn = Object.fromEntries(serials.map((s) => [s, true])); // light state per device
const commandTopic = (serial) => `${prefix}/devices/${serial}/command`;

function publishBatch() {
  for (const serial of serials) {
    const topic = `${prefix}/devices/${serial}/data`;
    const voltage = sendSpike ? randomBetween(275, 295) : randomBetween(226, 234);
    const normalCurrent = isOn[serial] ? randomBetween(1.8, 4.5) : randomBetween(0.1, 0.3);
    const current = sendSpike ? randomBetween(14, 18) : normalCurrent;
    // "on" = the light's ACTUAL state, reported by the device itself (the portal labels readings with it).
    const payload = { voltage, current, on: isOn[serial], timestamp: new Date().toISOString() };

    client.publish(topic, JSON.stringify(payload));
    console.log(`[${new Date().toLocaleTimeString()}] ${topic} -> ${voltage} V, ${current} A (light ${isOn[serial] ? 'ON' : 'OFF'})`);
  }
}

client.on('connect', () => {
  console.log(`Simulator connected to ${url} (devices: ${serials.join(', ')})`);
  // The broker replays the last retained command right away, so each device starts in the portal's switch state.
  client.subscribe(serials.map(commandTopic));
  publishBatch();
  timer = setInterval(publishBatch, 3000);
});

client.on('message', (topic, payload) => {
  const serial = serials.find((s) => commandTopic(s) === topic);
  try {
    const { on } = JSON.parse(payload.toString());
    if (serial && typeof on === 'boolean') {
      isOn[serial] = on;
      console.log(`Command for ${serial}: light ${on ? 'ON' : 'OFF'}`);
    }
  } catch {
    // ignore malformed commands
  }
});

client.on('error', (err) => {
  console.error('Simulator MQTT error:', err.message);
});

process.on('SIGINT', () => {
  if (timer) clearInterval(timer);
  client.end(() => process.exit(0));
});
