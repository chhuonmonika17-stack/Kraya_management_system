const express = require('express');
const ctrl = require('../controllers/auth.controller');
const validate = require('../middleware/validate');
const { authAllowPasswordChange } = require('../middleware/auth');
const { loginLimiter, passwordLimiter } = require('../middleware/rateLimiter');
const v = require('../validators/auth.validator');

const router = express.Router();

router.post('/login', loginLimiter, validate(v.login), ctrl.login);
// These two are authenticated by the httpOnly refresh cookie (the access token may have expired).
router.post('/refresh', ctrl.refresh);
router.post('/logout', ctrl.logout);
router.get('/me', authAllowPasswordChange, ctrl.me);
router.post('/change-password', authAllowPasswordChange, passwordLimiter, validate(v.changePassword), ctrl.changePassword);

module.exports = router;
