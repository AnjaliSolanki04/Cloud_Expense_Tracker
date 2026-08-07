/**
 * Activity log collection - an append-only audit trail.
 *
 * Every security-relevant or data-mutating action is recorded so the
 * "Recent Activity" feed can render it and so suspicious behaviour can be
 * investigated. A TTL index caps storage: entries expire after 90 days.
 */
const mongoose = require('mongoose');
const { ACTIVITY_ACTIONS } = require('../constants');

const activityLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    action: { type: String, required: true, enum: ACTIVITY_ACTIONS },
    // Small free-form payload, e.g. { expenseId, title, amount }
    detail: { type: Object, default: {} },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

// Newest-first feed per user.
activityLogSchema.index({ user: 1, createdAt: -1 });
// Auto-purge after 90 days (TTL index) - keeps the collection bounded.
activityLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });

module.exports = mongoose.model('ActivityLog', activityLogSchema);
