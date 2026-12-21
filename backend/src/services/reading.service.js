const Reading = require('../models/Reading');
const Device = require('../models/Device');
const { emitDeviceEvent } = require('../socket');
const { checkAnomaly, HISTORY_SIZE } = require('./anomaly.service');

/**
 * Saves a telemetry reading, updates the device's lastSeen timestamp,
 * and broadcasts `reading:new` to all connected browser tabs.
 * If the reading is a statistical outlier it is marked and `reading:anomaly` is broadcast too.
 */
async function recordReading(deviceId, { voltage, current, cpu, ram, timestamp, isOn: reportedOn }) {
  const device = await Device.findById(deviceId);
  // Prefer the state the device REPORTS (what the light really is); fall back to the portal's switch value.
  const isOn = typeof reportedOn === 'boolean' ? reportedOn : device ? device.isOn : true;

  // Baseline = recent NORMAL readings in the SAME switch state, so a long spike keeps alerting
  // and switching the light OFF (current drops) is not mistaken for an anomaly.
  // isOn: { $ne: false } also matches older readings saved before the switch existed (treated as ON).
  const history = await Reading.find({ deviceId, anomaly: null, isOn: isOn ? { $ne: false } : false })
    .sort('-timestamp')
    .limit(HISTORY_SIZE);
  // shortcut: anomaly detection covers voltage/current only, so computer (cpu/ram) readings skip it
  const anomaly = voltage == null ? null : checkAnomaly(history, { voltage, current });

  const reading = await Reading.create({
    deviceId,
    voltage,
    current,
    cpu,
    ram,
    timestamp: timestamp || new Date(),
    isOn,
    anomaly,
  });

  await Device.updateOne({ _id: deviceId }, { lastSeen: reading.timestamp });
  emitDeviceEvent('reading:new', reading);
  if (anomaly) {
    emitDeviceEvent('reading:anomaly', {
      deviceId,
      deviceName: device?.name,
      message: anomaly,
      timestamp: reading.timestamp,
    });
  }
  return reading;
}

module.exports = { recordReading };
