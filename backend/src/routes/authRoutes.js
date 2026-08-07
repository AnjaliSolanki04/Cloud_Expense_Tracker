/**
 * /api/v1/auth
 *
 * Register and login are public but sit behind the strict authLimiter
 * (brute-force protection). /me requires a valid JWT.
 */
const { Router } = require('express');
const authController = require('../controllers/authController');
const {
  registerRules,
  loginRules,
  forgotPasswordRules,
  resetPasswordRules,
} = require('../validators/authValidators');
const validate = require('../middleware/validate');
const auth = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimiter');

const router = Router();

router.post('/register', authLimiter, registerRules, validate, authController.register);
router.post('/login', authLimiter, loginRules, validate, authController.login);
router.get('/me', auth, authController.me);

// Password reset. Rate-limited like login: these endpoints are an email
// -enumeration and spam vector if left open.
router.post('/forgot-password', authLimiter, forgotPasswordRules, validate, authController.forgotPassword);
router.post('/reset-password', authLimiter, resetPasswordRules, validate, authController.resetPassword);

module.exports = router;
