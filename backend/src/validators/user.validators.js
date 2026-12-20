const { body } = require('express-validator');

// Each rule is a function so every route gets its own fresh copy (we call .optional() on some).
const rule = {
  name: () => body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  email: () =>
    body('email').isString().withMessage('Enter a valid email').bail().trim().isEmail().withMessage('Enter a valid email'),
  password: () =>
    body('password').isString().withMessage('Password must be at least 6 characters').bail()
      .isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  role: () => body('role').isIn(['admin', 'user']).withMessage('Role must be admin or user'),
};

exports.registerRules = [rule.name(), rule.email(), rule.password()];

exports.loginRules = [
  rule.email(),
  body('password').isString().notEmpty().withMessage('Password is required'),
];

exports.createUserRules = [rule.name(), rule.email(), rule.password(), rule.role().optional()];

// On update every field is optional: only the ones sent are checked and changed.
exports.updateUserRules = [
  rule.name().optional(),
  rule.email().optional(),
  rule.password().optional(),
  rule.role().optional(),
];
