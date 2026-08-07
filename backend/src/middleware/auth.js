/**
 * JWT authentication middleware.
 *
 * Flow: read "Authorization: Bearer <token>" -> verify signature + expiry
 * -> load the user -> attach to req.user. Any failure short-circuits with
 * 401 before the route handler ever runs.
 *
 * The user is re-fetched from the database on every request (not trusted
 * from the token payload) so a deleted account is locked out immediately
 * even if its token has not expired.
 */
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const userRepository = require('../repositories/userRepository');

module.exports = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw ApiError.unauthorized('Missing or malformed Authorization header');
  }

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch (err) {
    throw err.name === 'TokenExpiredError'
      ? ApiError.unauthorized('Session expired, please log in again')
      : ApiError.unauthorized('Invalid authentication token');
  }

  const user = await userRepository.findById(payload.sub);
  if (!user) throw ApiError.unauthorized('Account no longer exists');

  req.user = user;
  next();
});
