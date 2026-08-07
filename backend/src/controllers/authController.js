/**
 * Auth controllers - thin HTTP adapters.
 * Controllers only: extract validated input -> call service -> shape response.
 */
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const authService = require('../services/authService');

module.exports = {
  register: asyncHandler(async (req, res) => {
    const { name, email, password } = req.body;
    const result = await authService.register({ name, email, password });
    ApiResponse.created(res, 'Account created successfully', result);
  }),

  login: asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const result = await authService.login({ email, password });
    ApiResponse.send(res, { message: 'Logged in successfully', data: result });
  }),

  // GET /auth/me - lets the frontend restore a session from a stored token.
  me: asyncHandler(async (req, res) => {
    ApiResponse.send(res, { message: 'Current user', data: { user: req.user.toJSON() } });
  }),

  // POST /auth/forgot-password - emails a reset link.
  // Responds identically for known and unknown emails (anti-enumeration).
  forgotPassword: asyncHandler(async (req, res) => {
    const result = await authService.requestPasswordReset(req.body.email);
    ApiResponse.send(res, {
      message: 'If an account exists for that email, a reset link has been sent.',
      data: result,
    });
  }),

  // POST /auth/reset-password - consumes the token and signs the user in.
  resetPassword: asyncHandler(async (req, res) => {
    const result = await authService.resetPassword(req.body.token, req.body.newPassword);
    ApiResponse.send(res, { message: 'Password reset successfully', data: result });
  }),
};
