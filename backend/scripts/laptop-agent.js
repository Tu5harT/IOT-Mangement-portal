// Turns THIS computer into an IoT device: publishes its real CPU and RAM usage (%) over MQTT every 3 seconds.
// Add a device with this serial in the portal first, then run: npm run agent   (or: node scripts/laptop-agent.js SN-LAPTOP)
require('dotenv').config({ quiet: true });
const os = require('os');
const mqtt = require('mqtt');

const serial = process.argv[2] || 'SN-LAPTOP';
const url = process.env.MQTT_URL || 'mqtt://localhost:1883';
const prefix = process.env.MQTT_TOPIC_PREFIX || 'iot-portal-tushar';
const topic = `${prefix}/devices/${serial}/data`;
const round2 = (n) => Math.round(n * 100) / 100;

// os.cpus() gives each core's total time spent busy/idle since boot (ms). Add them up across all cores.
function cpuTimes() {
  let idle = 0;
  let total = 0;
  for (const core of os.cpus()) {
    for (const ms of Object.values(core.times)) total += ms;
    idle += core.times.idle;
  }
  return { idle, total };
}

let previous = cpuTimes();
const client = mqtt.connect(url);

client.on('connect', () => {
  console.log(`Laptop agent connected to ${url}, publishing to ${topic}`);
  setInterval(() => {
    // CPU % = share of the last 3 s that was NOT idle (same idea Task Manager uses).
    const now = cpuTimes();
    const busyShare = 1 - (now.idle - previous.idle) / (now.total - previous.total || 1);
    previous = now;

    const cpu = round2(Math.min(100, Math.max(0, busyShare * 100)));
    const ram = round2((1 - os.freemem() / os.totalmem()) * 100);
    client.publish(topic, JSON.stringify({ cpu, ram, timestamp: new Date().toISOString() }));
    console.log(`[${new Date().toLocaleTimeString()}] CPU ${cpu}%  RAM ${ram}%`);
  }, 3000);
});

client.on('error', (err) => console.error('MQTT error:', err.message));
