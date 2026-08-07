/**
 * Date helpers.
 *
 * IMPORTANT: never use `toISOString().slice(0, 10)` to render a calendar
 * date. It converts to UTC first, so local midnight in IST (+5:30) becomes
 * 18:30 the PREVIOUS day - every date silently shifts back by one.
 * These helpers read the local calendar parts instead.
 */

/** Date -> "YYYY-MM-DD" using local calendar parts. */
function toLocalIso(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Date -> "YYYY-MM" using local calendar parts. */
function toLocalMonth(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

module.exports = { toLocalIso, toLocalMonth };
