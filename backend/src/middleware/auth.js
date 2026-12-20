const jwt = require('jsonwebtoken');
const User = require('../models/User');

// "Who are you?" Reads `Authorization: Bearer <token>` and puts the user on req.user.
exports.authenticate = async (req, res, next) => {
  const token = (req.headers.authorization || '').replace('Bearer ', '');

  let id;
  try {
    ({ id } = jwt.verify(token, process.env.JWT_SECRET));
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token, please log in' });
  }

  // Looking the user up each time means a deleted user or a changed role takes effect immediately.
  req.user = await User.findById(id);
  if (!req.user) return res.status(401).json({ message: 'User no longer exists' });
  next();
};

// "Are you allowed?" Use after authenticate: authorize('admin').
exports.authorize = (...roles) => (req, res, next) =>
  roles.includes(req.user.role)
    ? next()
    : res.status(403).json({ message: 'You are not allowed to do this' });
