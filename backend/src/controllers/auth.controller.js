const jwt = require('jsonwebtoken');
const User = require('../models/User');

// The token only carries the user's id; the server loads the user on each request.
const sign = (user) => jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '1d' });

exports.register = async (req, res) => {
  // role is deliberately not read from the body: nobody can make themselves admin.
  const { name, email, password } = req.body;
  const user = await User.create({ name, email, password });
  res.status(201).json({ token: sign(user), user });
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

  // Same message for "no such email" and "wrong password", so attackers can't tell which emails exist.
  if (!user || !(await user.matchPassword(password))) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }
  res.json({ token: sign(user), user });
};
