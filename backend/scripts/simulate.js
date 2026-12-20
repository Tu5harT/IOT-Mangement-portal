// Simulates real IoT devices publishing voltage (~230 V) and current over MQTT every 3 seconds.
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

function publishBatch() {
  for (const serial of serials) {
    const topic = `${prefix}/devices/${serial}/data`;
    const voltage = sendSpike ? randomBetween(275, 295) : randomBetween(226, 234);
    const current = sendSpike ? randomBetween(14, 18) : randomBetween(1.8, 4.5);
    const payload = { voltage, current, timestamp: new Date().toISOString() };

    client.publish(topic, JSON.stringify(payload));
    console.log(`[${new Date().toLocaleTimeString()}] ${topic} -> ${voltage} V, ${current} A`);
  }
}

client.on('connect', () => {
  console.log(`Simulator connected to ${url} (devices: ${serials.join(', ')})`);
  publishBatch();
  timer = setInterval(publishBatch, 3000);
});

client.on('error', (err) => {
  console.error('Simulator MQTT error:', err.message);
});

process.on('SIGINT', () => {
  if (timer) clearInterval(timer);
  client.end(() => process.exit(0));
});
