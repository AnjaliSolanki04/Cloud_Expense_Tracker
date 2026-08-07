/**
 * Authentication business logic.
 *
 * Register: validate (done upstream) -> create user (model hashes the
 * password with bcrypt) -> sign JWT -> return token + profile.
 *
 * Login: fetch user WITH hash -> bcrypt.compare -> sign JWT.
 * The same "Invalid email or password" message is returned whether the
 * email is unknown or the password is wrong, so attackers cannot use the
 * login form to enumerate registered emails.
 */
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const userRepository = require('../repositories/userRepository');
const activityRepository = require('../repositories/activityRepository');
const emailService = require('./emailService');

function signToken(user) {
  // Minimal payload: just the subject claim. Anything else (name, email)
  // could go stale; the auth middleware loads fresh user data per request.
  return jwt.sign({ sub: user._id.toString() }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

module.exports = {
  async register({ name, email, password }) {
    const existing = await userRepository.findByEmail(email);
    if (existing) {
      throw ApiError.conflict('An account with this email already exists');
    }

    const user = await userRepository.create({ name, email, password });
    await activityRepository.record(user._id, 'USER_REGISTERED');

    return { token: signToken(user), user: user.toJSON() };
  },

  async login({ email, password }) {
    const user = await userRepository.findByEmail(email, { withPassword: true });

    // Note: bcrypt.compare only runs when the user exists; response timing
    // differences are negligible at this threat level, while the identical
    // error message blocks straightforward enumeration.
    const valid = user && (await user.comparePassword(password));
    if (!valid) {
      throw ApiError.unauthorized('Invalid email or password');
    }

    await activityRepository.record(user._id, 'USER_LOGIN');
    return { token: signToken(user), user: user.toJSON() };
  },

  /**
   * Starts a password reset.
   *
   * ALWAYS resolves the same way whether or not the email exists - the
   * endpoint must not reveal which addresses are registered. The raw token
   * is emailed; only its SHA-256 hash is stored, so a database leak cannot
   * be used to take over accounts.
   */
  async requestPasswordReset(email) {
    const user = await userRepository.findByEmail(email);

    if (user) {
      // 32 random bytes = 256 bits of entropy; unguessable by brute force.
      const rawToken = crypto.randomBytes(32).toString('hex');
      const hash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const expires = new Date(Date.now() + env.RESET_TOKEN_TTL_MINUTES * 60 * 1000);

      await userRepository.setResetToken(user._id, hash, expires);
      await activityRepository.record(user._id, 'PASSWORD_RESET_REQUESTED');

      const resetUrl = `${env.APP_URL}/reset-password?token=${rawToken}`;
      const result = await emailService.sendPasswordReset(user.email, user.name, resetUrl);

      // In development without SMTP, hand the link back so the flow is
      // testable. Never leaked in production.
      if (!result.delivered && env.NODE_ENV !== 'production') {
        return { devResetUrl: resetUrl };
      }
    }

    return {};
  },

  /** Completes a reset: verifies the token, sets the new password, clears the token. */
  async resetPassword(rawToken, newPassword) {
    const hash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const user = await userRepository.findByResetTokenHash(hash);

    if (!user) {
      throw ApiError.badRequest('This reset link is invalid or has expired. Please request a new one.');
    }

    // Assign + save so the model's bcrypt pre-save hook runs.
    user.password = newPassword;
    // Single-use: burn the token immediately.
    user.resetTokenHash = null;
    user.resetTokenExpires = null;
    await user.save();

    await activityRepository.record(user._id, 'PASSWORD_RESET_COMPLETED');

    // Log them straight in - they just proved control of the inbox.
    return { token: signToken(user), user: user.toJSON() };
  },
};
