/**
 * /api/v1/users - authenticated profile management.
 */
const { Router } = require('express');
const userController = require('../controllers/userController');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  updateProfileRules,
  activityQueryRules,
} = require('../validators/userValidators');
const { changePasswordRules } = require('../validators/authValidators');

const router = Router();

router.use(auth);

router.put('/profile', updateProfileRules, validate, userController.updateProfile);
router.put('/password', changePasswordRules, validate, userController.changePassword);
router.get('/activity', activityQueryRules, validate, userController.activity);

module.exports = router;
