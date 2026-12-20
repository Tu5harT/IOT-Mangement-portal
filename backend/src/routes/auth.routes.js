const router = require('express').Router();
const validate = require('../middleware/validate');
const { registerRules, loginRules } = require('../validators/user.validators');
const { register, login } = require('../controllers/auth.controller');

router.post('/register', registerRules, validate, register);
router.post('/login', loginRules, validate, login);

module.exports = router;
