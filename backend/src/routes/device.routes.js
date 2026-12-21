const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const rules = require('../validators/device.validators');
const readingRules = require('../validators/reading.validators');
const devices = require('../controllers/device.controller');
const readings = require('../controllers/reading.controller');

router.use(authenticate); // every route needs a login

// Any logged-in user can look.
router.get('/', rules.listRules, validate, devices.list);
router.get('/:id', devices.getOne);

// Only admins can create, edit, delete and assign.
router.post('/', authorize('admin'), rules.createDeviceRules, validate, devices.create);
router.put('/:id', authorize('admin'), rules.updateDeviceRules, validate, devices.update);
router.delete('/:id', authorize('admin'), devices.remove);
router.patch('/:id/assign', authorize('admin'), rules.assignRules, validate, devices.assign);

// Admin or the assigned user (checked inside the controller, it needs the device).
// Status (online/offline) has no route: only MQTT data and the offline watcher change it.
router.patch('/:id/switch', rules.switchRules, validate, devices.setSwitch);

// Device telemetry readings (Voltage & Current).
router.get('/:id/readings', readingRules.listReadingRules, validate, readings.list);
router.post('/:id/readings', readingRules.createReadingRules, validate, readings.create);

// AI insight for one device (any logged-in user).
router.post('/:id/insight', readings.insight);

module.exports = router;
