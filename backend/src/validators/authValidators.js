/**
 * express-validator chains for auth endpoints.
 *
 * Validation happens BEFORE controllers run. Every field is also
 * sanitised (trim/normalize/escape-free typing), which - combined with
 * Mongoose's typed schemas - is our NoSQL-injection defence: an object
 * like {"$gt": ""} fails `isString`/`isEmail` and never reaches a query.
 */
const { body } = require('express-validator');

const PASSWORD_RULES =
  'Password must be at least 8 characters and include an uppercase letter, a lowercase letter, and a number';

const passwordChain = (field) =>
  body(field)
    .isString()
    .isLength({ min: 8, max: 128 })
    .matches(/[a-z]/)
    .matches(/[A-Z]/)
    .matches(/\d/)
    .withMessage(PASSWORD_RULES);

const registerRules = [
  body('name')
    .isString()
    .trim()
    .isLength({ min: 2, max: 60 })
    .withMessage('Name must be 2-60 characters'),
  body('email').isEmail().withMessage('A valid email is required').normalizeEmail(),
  passwordChain('password'),
];

const loginRules = [
  body('email').isEmail().withMessage('A valid email is required').normalizeEmail(),
  body('password').isString().notEmpty().withMessage('Password is required'),
];

const changePasswordRules = [
  body('currentPassword').isString().notEmpty().withMessage('Current password is required'),
  passwordChain('newPassword'),
];

const forgotPasswordRules = [
  body('email').isEmail().withMessage('A valid email is required').normalizeEmail(),
];

const resetPasswordRules = [
  body('token').isString().isLength({ min: 32, max: 128 }).withMessage('Invalid reset token'),
  passwordChain('newPassword'),
];

module.exports = {
  registerRules,
  loginRules,
  changePasswordRules,
  forgotPasswordRules,
  resetPasswordRules,
};
