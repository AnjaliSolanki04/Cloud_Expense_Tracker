/**
 * /api/v1/expenses - all routes require authentication.
 *
 * Middleware chain per route (the "request lifecycle" in code):
 *   auth -> [multer] -> validation rules -> validate -> controller
 */
const { Router } = require('express');
const expenseController = require('../controllers/expenseController');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { uploadReceipt, uploadStatement, uploadScan } = require('../middleware/upload');
const {
  idParamRule,
  createExpenseRules,
  updateExpenseRules,
  listExpenseRules,
  importCommitRules,
  bulkDeleteRules,
} = require('../validators/expenseValidators');

const router = Router();

// Every expense route is protected.
router.use(auth);

// Static/aggregate endpoints are registered BEFORE '/:id' so Express does
// not try to cast "meta" or "dashboard" as an ObjectId.
router.get('/meta', expenseController.meta);
router.get('/dashboard', expenseController.dashboard);

// Bank-statement import: preview parses the CSV, commit bulk-inserts the
// reviewed rows. Registered before '/:id' like the other static paths.
// Bulk delete a selection. POST (not DELETE) because it carries a body,
// and it sits before '/:id' so "bulk-delete" isn't read as an ObjectId.
router.post('/bulk-delete', bulkDeleteRules, validate, expenseController.removeMany);

// OCR a bill photo/PDF into suggested fields (nothing is saved).
router.post('/scan', uploadScan, expenseController.scanReceipt);

router.post('/import/preview', uploadStatement, expenseController.importPreview);
router.post('/import', importCommitRules, validate, expenseController.importCommit);

router.get('/', listExpenseRules, validate, expenseController.list);
// Multer runs before validation: it parses multipart/form-data so the
// text fields exist on req.body for express-validator to check.
router.post('/', uploadReceipt, createExpenseRules, validate, expenseController.create);

router.get('/:id', idParamRule, validate, expenseController.getById);
router.put('/:id', updateExpenseRules, validate, expenseController.update);
router.delete('/:id', idParamRule, validate, expenseController.remove);

// Receipt sub-resource: upload/replace and delete.
router.post('/:id/receipt', idParamRule, validate, uploadReceipt, expenseController.attachReceipt);
router.delete('/:id/receipt', idParamRule, validate, expenseController.removeReceipt);

module.exports = router;
