/**
 * /api/v1/rates - live foreign-exchange rates for display conversion.
 */
const { Router } = require('express');
const auth = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const ratesService = require('../services/ratesService');

const router = Router();

router.use(auth);

/**
 * GET /rates?base=INR
 * Returns conversion factors FROM the user's base currency TO every
 * supported currency, plus the list of currencies for the picker.
 */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const base = req.query.base || req.user.baseCurrency || 'INR';
    const result = await ratesService.getRates(base);

    ApiResponse.send(res, {
      message: result.unavailable
        ? 'Live rates are temporarily unavailable; amounts are shown unconverted'
        : 'Exchange rates fetched',
      data: { ...result, currencies: ratesService.SUPPORTED_CURRENCIES },
    });
  })
);

module.exports = router;
