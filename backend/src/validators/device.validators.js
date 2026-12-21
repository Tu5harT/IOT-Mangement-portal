const mongoose = require('mongoose');
const { body, query } = require('express-validator');
const Device = require('../models/Device');

// Body field that must be text (blocks arrays/objects), then trimmed.
const text = (field) => body(field).isString().withMessage(`${field} must be text`).bail().trim();

const rule = {
  name: () => text('name').isLength({ min: 2, max: 60 }).withMessage('Name must be 2 to 60 characters'),
  type: () => text('type').isIn(Device.TYPES).withMessage(`Type must be one of: ${Device.TYPES.join(', ')}`),
  serialNumber: () =>
    text('serialNumber')
      .matches(/^[A-Za-z0-9_-]{3,30}$/)
      .withMessage('Serial number must be 3-30 characters: letters, digits, - or _'),
};

// status is not accepted here: it only changes through the toggle endpoint.
exports.createDeviceRules = [rule.name(), rule.type(), rule.serialNumber()];
exports.updateDeviceRules = [rule.name().optional(), rule.type().optional(), rule.serialNumber().optional()];

exports.switchRules = [body('isOn').isBoolean({ strict: true }).withMessage('isOn must be true or false').toBoolean()];

// userId must be present: a user id to assign, or null to unassign (a missing field is an error).
exports.assignRules = [
  body('userId')
    .custom((v) => v === null || mongoose.isObjectIdOrHexString(v))
    .withMessage('userId must be a valid user id, or null to unassign'),
];

// Filters are optional; an empty value (?status=) means "no filter".
const filter = (field) => query(field).optional({ values: 'falsy' }).isString().withMessage(`${field} must be text`).bail();
exports.listRules = [
  filter('search').isLength({ max: 50 }).withMessage('search is too long (max 50 characters)'),
  filter('status').isIn(Device.STATUSES).withMessage('status must be online or offline'),
  filter('type').isIn(Device.TYPES).withMessage(`type must be one of: ${Device.TYPES.join(', ')}`),
];
