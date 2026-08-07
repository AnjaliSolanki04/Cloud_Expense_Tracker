/**
 * User profile business logic.
 */
const ApiError = require('../utils/ApiError');
const userRepository = require('../repositories/userRepository');
const activityRepository = require('../repositories/activityRepository');

module.exports = {
  async updateProfile(userId, { name, currency, monthlyBudget, budgetMode, avatarColor }) {
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (currency !== undefined) updates.currency = currency;
    if (monthlyBudget !== undefined) updates.monthlyBudget = monthlyBudget;
    if (budgetMode !== undefined) updates.budgetMode = budgetMode;
    if (avatarColor !== undefined) updates.avatarColor = avatarColor;

    const user = await userRepository.updateProfile(userId, updates);
    if (!user) throw ApiError.notFound('User not found');

    await activityRepository.record(userId, 'PROFILE_UPDATED');
    return user.toJSON();
  },

  async changePassword(userId, { currentPassword, newPassword }) {
    const user = await userRepository.findById(userId, { withPassword: true });
    if (!user) throw ApiError.notFound('User not found');

    const valid = await user.comparePassword(currentPassword);
    if (!valid) throw ApiError.unauthorized('Current password is incorrect');

    // Assign + save (not findByIdAndUpdate) so the pre-save bcrypt hook runs.
    user.password = newPassword;
    await user.save();

    await activityRepository.record(userId, 'PASSWORD_CHANGED');
  },

  getActivity(userId, limit) {
    return activityRepository.findRecent(userId, limit);
  },
};
