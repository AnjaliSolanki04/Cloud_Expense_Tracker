/**
 * /api/v1/incomes - all routes require authentication.
 */
const { Router } = require('express');
const incomeController = require('../controllers/incomeController');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  idParamRule,
  createIncomeRules,
  updateIncomeRules,
  listIncomeRules,
} = require('../validators/incomeValidators');

const router = Router();

router.use(auth);

// Static paths before '/:id' so they aren't parsed as ObjectIds.
router.get('/meta', incomeController.meta);
router.get('/overview', incomeController.overview);
router.get('/position', incomeController.position);

router.get('/', listIncomeRules, validate, incomeController.list);
router.post('/', createIncomeRules, validate, incomeController.create);

router.get('/:id', idParamRule, validate, incomeController.getById);
router.put('/:id', updateIncomeRules, validate, incomeController.update);
router.delete('/:id', idParamRule, validate, incomeController.remove);

module.exports = router;
