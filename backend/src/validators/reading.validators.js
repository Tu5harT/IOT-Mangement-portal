const { body, query } = require('express-validator');

exports.createReadingRules = [
  body('voltage')
    .isFloat({ min: 0, max: 1000 })
    .withMessage('Voltage must be a number between 0 and 1000')
    .toFloat(),
  body('current')
    .isFloat({ min: 0, max: 500 })
    .withMessage('Current must be a number between 0 and 500')
    .toFloat(),
  body('timestamp')
    .optional()
    .isISO8601()
    .withMessage('Timestamp must be a valid ISO date')
    .toDate(),
];

exports.listReadingRules = [
  query('limit')
    .optional()
    .isInt({ min: 1, max: 200 })
    .withMessage('limit must be an integer between 1 and 200')
    .toInt(),
];
