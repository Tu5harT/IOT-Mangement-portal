const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const dashboard = require('../controllers/dashboard.controller');

router.use(authenticate); // any logged-in user can view the dashboard summary

router.get('/summary', dashboard.summary);

module.exports = router;
