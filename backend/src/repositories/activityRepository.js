/**
 * Activity log repository.
 */
const ActivityLog = require('../models/ActivityLog');

module.exports = {
  record(userId, action, detail = {}) {
    return ActivityLog.create({ user: userId, action, detail });
  },

  findRecent(userId, limit = 10) {
    return ActivityLog.find({ user: userId }).sort({ createdAt: -1 }).limit(Math.min(limit, 50));
  },
};
