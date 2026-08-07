/**
 * /api/v1/autopays - scheduled transactions. All routes require auth.
 */
const { Router } = require('express');
const autopayController = require('../controllers/autopayController');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  idParamRule,
  createAutopayRules,
  updateAutopayRules,
  confirmRules,
  pendingParamRules,
} = require('../validators/autopayValidators');

const router = Router();

router.use(auth);

router.get('/meta', autopayController.meta);

router.get('/', autopayController.list);
router.post('/', createAutopayRules, validate, autopayController.create);

router.put('/:id', updateAutopayRules, validate, autopayController.update);
router.delete('/:id', idParamRule, validate, autopayController.remove);

// Pending-occurrence actions (only reachable for autoConfirm:false rules).
router.post('/:id/pending/:pendingId/confirm', confirmRules, validate, autopayController.confirm);
router.post('/:id/pending/:pendingId/skip', pendingParamRules, validate, autopayController.skip);

module.exports = router;
