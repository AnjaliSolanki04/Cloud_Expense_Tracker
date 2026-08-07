/**
 * User repository - the ONLY module that touches the User model.
 *
 * The repository layer isolates persistence details from business logic:
 * services call named intent-revealing methods, never Mongoose directly.
 * Swapping MongoDB for another store would only touch this folder.
 */
const User = require('../models/User');

module.exports = {
  create(data) {
    return User.create(data);
  },

  findByEmail(email, { withPassword = false } = {}) {
    const query = User.findOne({ email: email.toLowerCase() });
    // Password hash is select:false by default; login must opt in.
    return withPassword ? query.select('+password') : query;
  },

  findById(id, { withPassword = false } = {}) {
    const query = User.findById(id);
    return withPassword ? query.select('+password') : query;
  },

  updateProfile(id, updates) {
    return User.findByIdAndUpdate(id, updates, { new: true, runValidators: true });
  },

  /**
   * Looks up a user by the HASH of a reset token (the raw token only ever
   * exists in the user's email), rejecting expired ones at query level.
   */
  findByResetTokenHash(hash) {
    return User.findOne({
      resetTokenHash: hash,
      resetTokenExpires: { $gt: new Date() },
    }).select('+password +resetTokenHash +resetTokenExpires');
  },

  setResetToken(id, hash, expires) {
    return User.findByIdAndUpdate(id, { resetTokenHash: hash, resetTokenExpires: expires });
  },
};
