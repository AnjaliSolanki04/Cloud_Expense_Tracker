/**
 * User profile controllers.
 */
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const userService = require('../services/userService');

module.exports = {
  updateProfile: asyncHandler(async (req, res) => {
    const user = await userService.updateProfile(req.user._id, req.body);
    ApiResponse.send(res, { message: 'Profile updated', data: { user } });
  }),

  changePassword: asyncHandler(async (req, res) => {
    await userService.changePassword(req.user._id, req.body);
    ApiResponse.send(res, { message: 'Password changed successfully', data: null });
  }),

  activity: asyncHandler(async (req, res) => {
    const activity = await userService.getActivity(req.user._id, req.query.limit || 10);
    ApiResponse.send(res, { message: 'Activity fetched', data: { activity } });
  }),
};
