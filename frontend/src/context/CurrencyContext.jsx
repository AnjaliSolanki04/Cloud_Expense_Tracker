/**
 * Currency display + live conversion.
 *
 * Every amount in the database is stored in the user's BASE currency
 * (what they typed). This context converts those numbers into their chosen
 * DISPLAY currency at today's rate, so switching from INR to USD changes
 * the actual figures - not just the symbol.
 *
 * Usage in components:
 *   const { fmt } = useCurrency();
 *   fmt(1500)  // "₹1,500.00" or "$15.77" depending on the display currency
 *
 * Rates are fetched once per session (the backend caches for 6 hours) and
 * refetched when the display currency changes.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { rateApi } from '../api/endpoints';
import { useAuth } from './AuthContext';

const CurrencyContext = createContext(null);

// Locale per currency so grouping looks native (₹1,00,000 vs $100,000).
const LOCALES = { INR: 'en-IN', USD: 'en-US', GBP: 'en-GB', EUR: 'de-DE', JPY: 'ja-JP' };

export function CurrencyProvider({ children }) {
  const { user } = useAuth();
  const [rates, setRates] = useState(null);
  const [currencies, setCurrencies] = useState([]);
  const [stale, setStale] = useState(false);
  const [loading, setLoading] = useState(false);

  const base = user?.baseCurrency || 'INR';
  const display = user?.currency || base;

  useEffect(() => {
    if (!user) return;
    // No conversion needed when display === base; skip the network call.
    setLoading(true);
    rateApi
      .get(base)
      .then((data) => {
        setRates(data.rates);
        setCurrencies(data.currencies);
        setStale(Boolean(data.stale));
      })
      .catch(() => setStale(true))
      .finally(() => setLoading(false));
  }, [user, base]);

  /** Converts an amount from the base currency into the display currency. */
  const convert = useCallback(
    (amount) => {
      const value = Number(amount) || 0;
      if (display === base) return value;
      const rate = rates?.[display];
      // Until rates arrive (or if they failed), show the unconverted figure
      // rather than 0 - a wrong-looking number beats a wrong number.
      if (!rate) return value;
      return value * rate;
    },
    [rates, display, base]
  );

  /**
   * Formats a number that is ALREADY in the display currency.
   * Charts use this for tooltip/axis labels, because their datasets were
   * converted up front - formatting with fmt() would convert a second time.
   */
  const fmtRaw = useCallback(
    (converted, options = {}) =>
      new Intl.NumberFormat(LOCALES[display] || 'en-US', {
        style: 'currency',
        currency: display,
        // JPY has no minor units; everything else shows 2 decimals.
        maximumFractionDigits: display === 'JPY' ? 0 : 2,
        ...options,
      }).format(Number(converted) || 0),
    [display]
  );

  /** Convert + format in one step. This is what most components call. */
  const fmt = useCallback((amount, options) => fmtRaw(convert(amount), options), [convert, fmtRaw]);

  const value = useMemo(
    () => ({
      base,
      display,
      currencies,
      rates,
      // True when displaying converted (not native) figures - the UI notes this.
      isConverted: display !== base,
      rate: display === base ? 1 : rates?.[display] || null,
      stale,
      loading,
      convert,
      fmt,
      fmtRaw,
    }),
    [base, display, currencies, rates, stale, loading, convert, fmt, fmtRaw]
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export const useCurrency = () => useContext(CurrencyContext);
