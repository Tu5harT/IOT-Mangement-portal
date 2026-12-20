const { validationResult } = require('express-validator');

// Runs after the rules in src/validators. Replies 400 with one message per bad field.
module.exports = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const errors = result.array().map((e) => ({ field: e.path, message: e.msg }));
  res.status(400).json({ message: 'Validation failed', errors });
};
