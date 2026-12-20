const Device = require('../models/Device');
const { emitDeviceEvent } = require('../socket');

const OWNER_FIELDS = 'name email';

/**
 * Single place to update a device's status, enforce the manual-OFF rule,
 * persist to MongoDB, and broadcast `device:statusChanged` to all connected clients.
 */
async function updateDeviceStatus(id, status, source = 'manual') {
  const device = await Device.findById(id);
  if (!device) return null;

  // Manual OFF sticks: automatic MQTT readings must not turn a manually-off device back ON.
  if (source === 'mqtt' && device.manualOverride) {
    await device.populate('assignedTo', OWNER_FIELDS);
    return device;
  }

  const changed = device.status !== status;
  device.status = status;

  if (source === 'manual') {
    device.manualOverride = status === 'offline';
  }
  if (status === 'online') {
    device.lastSeen = new Date();
  }

  await device.save();
  await device.populate('assignedTo', OWNER_FIELDS);

  if (changed || source === 'manual') {
    emitDeviceEvent('device:statusChanged', device);
  }
  return device;
}

module.exports = { updateDeviceStatus };
