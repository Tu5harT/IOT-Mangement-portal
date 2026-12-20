const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { createUserRules, updateUserRules } = require('../validators/user.validators');
const users = require('../controllers/user.controller');

// Every route below needs a valid token AND the admin role.
router.use(authenticate, authorize('admin'));

// Reads left to right like an assembly line: rules -> validate -> controller.
router.route('/').get(users.list).post(createUserRules, validate, users.create);
router
  .route('/:id')
  .get(users.getOne)
  .put(updateUserRules, validate, users.update)
  .delete(users.remove);

module.exports = router;
