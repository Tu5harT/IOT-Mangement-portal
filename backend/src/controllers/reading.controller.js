const Device = require('../models/Device');
const Reading = require('../models/Reading');
const { recordReading } = require('../services/reading.service');
const { getInsight } = require('../services/insight.service');

const notFound = (res) => res.status(404).json({ message: 'Device not found' });

exports.list = async (req, res) => {
  if (!(await Device.exists({ _id: req.params.id }))) return notFound(res);

  const limit = req.query.limit || 20;
  const readings = await Reading.find({ deviceId: req.params.id }).sort('-timestamp').limit(limit);
  res.json(readings);
};

exports.create = async (req, res) => {
  if (!(await Device.exists({ _id: req.params.id }))) return notFound(res);

  const { voltage, current, timestamp } = req.body;
  const reading = await recordReading(req.params.id, { voltage, current, timestamp });
  res.status(201).json(reading);
};

// POST /api/devices/:id/insight -> AI (or rule-based fallback) summary of the device's health.
exports.insight = async (req, res) => {
  const device = await Device.findById(req.params.id);
  if (!device) return notFound(res);
  res.json(await getInsight(device));
};
