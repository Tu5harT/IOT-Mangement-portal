const Device = require('../models/Device');
const { updateDeviceStatus } = require('./deviceStatus.service');

const CHECK_INTERVAL_MS = 10_000;
const STALE_AFTER_MS = 5_000;

let timer = null;
let checking = false;

async function checkStaleDevices() {
  if (checking) return;
  checking = true;
  try {
    const cutoff = new Date(Date.now() - STALE_AFTER_MS);
    // Online but silent for 30 s, or online without ever having sent data, means not connected.
    const staleDevices = await Device.find({
      status: 'online',
      $or: [{ lastSeen: null }, { lastSeen: { $lt: cutoff } }],
    }).select('_id');

    for (const dev of staleDevices) {
      await updateDeviceStatus(dev._id, 'offline');
    }
  } catch (err) {
    console.error('Offline watcher error:', err.message);
  } finally {
    checking = false;
  }
}

function startOfflineWatcher() {
  if (timer) return timer;
  timer = setInterval(checkStaleDevices, CHECK_INTERVAL_MS);
  return timer;
}

module.exports = { startOfflineWatcher };
