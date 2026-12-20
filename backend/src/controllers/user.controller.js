const User = require('../models/User');
const Device = require('../models/Device');
const { emitDeviceEvent } = require('../socket');

const notFound = (res) => res.status(404).json({ message: 'User not found' });

exports.list = async (req, res) => res.json(await User.find().sort('-createdAt'));

exports.getOne = async (req, res) => {
  const user = await User.findById(req.params.id);
  return user ? res.json(user) : notFound(res);
};

exports.create = async (req, res) => {
  const { name, email, password, role } = req.body; // pick fields explicitly, ignore anything else
  res.status(201).json(await User.create({ name, email, password, role }));
};

exports.update = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) return notFound(res);

  for (const field of ['name', 'email', 'role', 'password']) {
    if (req.body[field] !== undefined) user[field] = req.body[field];
  }
  await user.save(); // save() (not findByIdAndUpdate) so validation and password hashing run
  res.json(user);
};

exports.remove = async (req, res) => {
  if (req.params.id === req.user.id) {
    return res.status(400).json({ message: "You can't delete your own account" });
  }
  const user = await User.findByIdAndDelete(req.params.id);
  if (!user) return notFound(res);

  // No device may keep pointing at a user who no longer exists.
  const updated = await Device.updateMany({ assignedTo: user._id }, { assignedTo: null });
  if (updated.modifiedCount > 0) emitDeviceEvent('devices:refresh');
  res.status(204).end();
};
