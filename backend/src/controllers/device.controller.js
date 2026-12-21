const Device = require('../models/Device');
const User = require('../models/User');
const { emitDeviceEvent } = require('../socket');
const { sendSwitchCommand } = require('../services/mqtt.service');

const notFound = (res) => res.status(404).json({ message: 'Device not found' });
const OWNER_FIELDS = 'name email';
// Search text is matched literally, so "." or "(" can't act as regex symbols.
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

exports.list = async (req, res) => {
  const { search, status, type } = req.query;
  const filter = {};
  if (status) filter.status = status;
  if (type) filter.type = type;
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: rx }, { serialNumber: rx }];
  }
  // shortcut: no pagination, fine for hundreds of devices; add skip/limit if the list grows
  res.json(await Device.find(filter).populate('assignedTo', OWNER_FIELDS).sort('-createdAt'));
};

exports.getOne = async (req, res) => {
  const device = await Device.findById(req.params.id).populate('assignedTo', OWNER_FIELDS);
  return device ? res.json(device) : notFound(res);
};

exports.create = async (req, res) => {
  const { name, type, serialNumber } = req.body; // pick fields explicitly, ignore anything else
  const device = await Device.create({ name, type, serialNumber });
  emitDeviceEvent('device:created', device);
  res.status(201).json(device);
};

exports.update = async (req, res) => {
  const device = await Device.findById(req.params.id);
  if (!device) return notFound(res);

  for (const field of ['name', 'type', 'serialNumber']) {
    if (req.body[field] !== undefined) device[field] = req.body[field];
  }
  await device.save();
  await device.populate('assignedTo', OWNER_FIELDS);
  emitDeviceEvent('device:updated', device);
  res.json(device);
};

exports.remove = async (req, res) => {
  const device = await Device.findByIdAndDelete(req.params.id);
  if (!device) return notFound(res);
  emitDeviceEvent('device:deleted', { _id: device._id.toString() });
  res.status(204).end();
};

// Body { userId } assigns the device; { userId: null } unassigns it.
exports.assign = async (req, res) => {
  const { userId } = req.body;
  if (userId && !(await User.exists({ _id: userId }))) {
    return res.status(404).json({ message: 'User not found' });
  }
  const device = await Device.findById(req.params.id);
  if (!device) return notFound(res);

  device.assignedTo = userId;
  await device.save();
  await device.populate('assignedTo', OWNER_FIELDS);
  emitDeviceEvent('device:updated', device);
  res.json(device);
};

// The ON/OFF switch (e.g. a street lamp's light). Allowed for admins and for the user the device is assigned to.
// It does not change status: an OFF lamp is still connected and still sends voltage/current.
exports.setSwitch = async (req, res) => {
  const device = await Device.findById(req.params.id);
  if (!device) return notFound(res);
  if (device.type === 'computer') return res.status(400).json({ message: 'Computers have no ON/OFF switch' });

  const isOwner = device.assignedTo && device.assignedTo.equals(req.user._id);
  if (req.user.role !== 'admin' && !isOwner) {
    return res.status(403).json({ message: 'You can only switch devices assigned to you' });
  }

  device.isOn = req.body.isOn;
  await device.save();
  await device.populate('assignedTo', OWNER_FIELDS);
  sendSwitchCommand(device.serialNumber, device.isOn); // tell the real device over MQTT
  emitDeviceEvent('device:updated', device);
  res.json(device);
};
