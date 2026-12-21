const Device = require('../models/Device');
const { emitDeviceEvent } = require('../socket');

const OWNER_FIELDS = 'name email';

/**
 * Single place to change a device's status, which means "connected and sending data".
 * Only the system calls this: MQTT data -> 'online', offline watcher (30 s of silence) -> 'offline'.
 * People never change status; they use the switch (isOn) instead.
 */
async function updateDeviceStatus(id, status) {
  const device = await Device.findById(id);
  if (!device || device.status === status) return device; // nothing changed: no save, no broadcast

  device.status = status;
  await device.save();
  await device.populate('assignedTo', OWNER_FIELDS);
  emitDeviceEvent('device:statusChanged', device);
  return device;
}

module.exports = { updateDeviceStatus };
