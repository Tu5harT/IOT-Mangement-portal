const Device = require('../models/Device');
const { updateDeviceStatus } = require('./deviceStatus.service');

const CHECK_INTERVAL_MS = 10_000;
const STALE_AFTER_MS = 30_000;

let timer = null;
let checking = false;

async function checkStaleDevices() {
  if (checking) return;
  checking = true;
  try {
    const cutoff = new Date(Date.now() - STALE_AFTER_MS);
    // Manual-OFF devices are already offline, and untouched seeded devices (lastSeen: null) stay as seeded.
    const staleDevices = await Device.find({
      status: 'online',
      lastSeen: { $ne: null, $lt: cutoff },
    }).select('_id');

    for (const dev of staleDevices) {
      await updateDeviceStatus(dev._id, 'offline', 'watcher');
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
