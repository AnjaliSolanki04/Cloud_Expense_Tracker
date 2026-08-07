/**
 * Live foreign-exchange rates.
 *
 * Source: open.er-api.com — free, no API key, no signup, updated daily.
 * That keeps the project deployable by anyone who clones it (an API key
 * would be one more secret to provision).
 *
 * IMPORTANT — how currency works in CloudLedger:
 *   Amounts are STORED in the user's base currency (whatever they typed).
 *   The `currency` on their profile is a DISPLAY preference. Switching it
 *   converts figures for display at today's rate; it never rewrites stored
 *   data. That means switching back and forth is lossless, and historical
 *   amounts stay exactly as entered.
 *
 * Caching: rates move slowly (this feed updates once a day), so a 6-hour
 * in-memory cache avoids hammering the API on every dashboard load. A
 * stale-but-usable copy is kept indefinitely as a fallback, because
 * showing yesterday's rate beats showing an error.
 */
const logger = require('../utils/logger');

const API_URL = 'https://open.er-api.com/v6/latest';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const FETCH_TIMEOUT_MS = 6000;

// base currency -> { rates, fetchedAt }
const cache = new Map();

/** Currencies offered in the UI. Kept small and relevant rather than all ~160. */
const SUPPORTED_CURRENCIES = [
  { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
  { code: 'USD', name: 'US Dollar', symbol: '$' },
  { code: 'EUR', name: 'Euro', symbol: '€' },
  { code: 'GBP', name: 'British Pound', symbol: '£' },
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$' },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF' },
];

const SUPPORTED_CODES = SUPPORTED_CURRENCIES.map((c) => c.code);

/** Trims the upstream response to the currencies we actually offer. */
function pickSupported(rates) {
  const picked = {};
  for (const code of SUPPORTED_CODES) {
    if (typeof rates[code] === 'number') picked[code] = rates[code];
  }
  return picked;
}

async function fetchRates(base) {
  // AbortController stops a hung upstream request from blocking a response.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_URL}/${base}`, { signal: controller.signal });
    if (!response.ok) throw new Error(`FX API responded ${response.status}`);

    const payload = await response.json();
    if (payload.result !== 'success' || !payload.rates) {
      throw new Error('FX API returned an unexpected payload');
    }
    return pickSupported(payload.rates);
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  SUPPORTED_CURRENCIES,
  SUPPORTED_CODES,

  /**
   * Rates FROM `base` TO every supported currency.
   * Always resolves - never throws - so a currency-API outage can't break
   * the dashboard. Degrades to: fresh -> stale cache -> identity (1:1).
   *
   * @returns {{ base, rates, fetchedAt, stale }}
   */
  async getRates(base = 'INR') {
    const code = String(base).toUpperCase();
    const safeBase = SUPPORTED_CODES.includes(code) ? code : 'INR';
    const cached = cache.get(safeBase);

    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      return { base: safeBase, rates: cached.rates, fetchedAt: cached.fetchedAt, stale: false };
    }

    try {
      const rates = await fetchRates(safeBase);
      const fetchedAt = Date.now();
      cache.set(safeBase, { rates, fetchedAt });
      return { base: safeBase, rates, fetchedAt, stale: false };
    } catch (err) {
      logger.warn(`FX rate fetch failed for ${safeBase}: ${err.message}`);

      // Expired cache is still far better than nothing.
      if (cached) {
        return { base: safeBase, rates: cached.rates, fetchedAt: cached.fetchedAt, stale: true };
      }

      // Last resort: identity rates. Amounts display unconverted rather
      // than the page erroring out.
      const identity = Object.fromEntries(SUPPORTED_CODES.map((c) => [c, c === safeBase ? 1 : 1]));
      return { base: safeBase, rates: identity, fetchedAt: Date.now(), stale: true, unavailable: true };
    }
  },

  /** Converts a single amount between currencies (used by PDF/CSV exports). */
  async convert(amount, from, to) {
    if (from === to) return amount;
    const { rates } = await module.exports.getRates(from);
    const rate = rates[to];
    if (!rate) return amount;
    return Math.round(amount * rate * 100) / 100;
  },
};
