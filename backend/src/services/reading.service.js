const Reading = require('../models/Reading');
const Device = require('../models/Device');
const { emitDeviceEvent } = require('../socket');
const { checkAnomaly, HISTORY_SIZE } = require('./anomaly.service');

/**
 * Saves a telemetry reading, updates the device's lastSeen timestamp,
 * and broadcasts `reading:new` to all connected browser tabs.
 * If the reading is a statistical outlier it is marked and `reading:anomaly` is broadcast too.
 */
async function recordReading(deviceId, { voltage, current, timestamp }) {
  // Baseline = recent NORMAL readings only, so a long spike keeps alerting instead of becoming "normal".
  const history = await Reading.find({ deviceId, anomaly: null }).sort('-timestamp').limit(HISTORY_SIZE);
  const anomaly = checkAnomaly(history, { voltage, current });

  const reading = await Reading.create({
    deviceId,
    voltage,
    current,
    timestamp: timestamp || new Date(),
    anomaly,
  });

  const device = await Device.findByIdAndUpdate(deviceId, { lastSeen: reading.timestamp });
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
