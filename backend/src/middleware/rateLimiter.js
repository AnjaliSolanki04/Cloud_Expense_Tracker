/**
 * Rate limiting - two tiers:
 *
 *  apiLimiter  : broad abuse guard for the whole API surface.
 *  authLimiter : much stricter, applied to login/register only, because
 *                those endpoints are the target of credential stuffing
 *                and brute-force attacks.
 */
const rateLimit = require('express-rate-limit');

const standardResponse = {
  standardHeaders: 'draft-7', // RateLimit-* headers for well-behaved clients
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please slow down and retry shortly.' },
};

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 300,
  ...standardResponse,
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20, // 20 auth attempts / 15 min / IP
  skipSuccessfulRequests: true, // only failed logins count toward the limit
  ...standardResponse,
  message: { success: false, message: 'Too many login attempts. Try again in 15 minutes.' },
});

module.exports = { apiLimiter, authLimiter };
