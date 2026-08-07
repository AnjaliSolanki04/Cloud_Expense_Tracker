/**
 * /api/v1/reports - authenticated report generation + export.
 */
const { Router } = require('express');
const reportController = require('../controllers/reportController');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { reportQueryRules, exportQueryRules } = require('../validators/reportValidators');

const router = Router();

router.use(auth);

router.get('/', reportQueryRules, validate, reportController.getReport);
router.get('/export', exportQueryRules, validate, reportController.exportReport);

module.exports = router;
