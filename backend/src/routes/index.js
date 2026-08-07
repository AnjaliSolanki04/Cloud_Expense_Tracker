/**
 * API v1 route registry.
 */
const { Router } = require('express');

const authRoutes = require('./authRoutes');
const expenseRoutes = require('./expenseRoutes');
const incomeRoutes = require('./incomeRoutes');
const autopayRoutes = require('./autopayRoutes');
const reportRoutes = require('./reportRoutes');
const userRoutes = require('./userRoutes');
const rateRoutes = require('./rateRoutes');

const router = Router();

router.use('/auth', authRoutes);
router.use('/expenses', expenseRoutes);
router.use('/incomes', incomeRoutes);
router.use('/autopays', autopayRoutes);
router.use('/reports', reportRoutes);
router.use('/users', userRoutes);
router.use('/rates', rateRoutes);

module.exports = router;
