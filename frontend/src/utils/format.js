/**
 * Shared formatting helpers - one source of truth for money/date display.
 */
export const formatMoney = (amount, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(amount ?? 0);

export const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '—';

export const formatDateTime = (value) =>
  value
    ? new Date(value).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

export const formatBytes = (bytes) => {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
};

export const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-07" style key -> "Jul 2026" label for chart axes. */
export const monthLabel = ({ year, month }) => `${MONTH_NAMES[month - 1]} ${year}`;

/** Human labels for activity-log action codes. */
export const ACTIVITY_LABELS = {
  USER_REGISTERED: 'Account created',
  USER_LOGIN: 'Logged in',
  PASSWORD_CHANGED: 'Password changed',
  PROFILE_UPDATED: 'Profile updated',
  EXPENSE_CREATED: 'Added an expense',
  EXPENSE_UPDATED: 'Updated an expense',
  EXPENSE_DELETED: 'Deleted an expense',
  RECEIPT_UPLOADED: 'Uploaded a receipt',
  RECEIPT_DELETED: 'Removed a receipt',
  REPORT_EXPORTED: 'Exported a report',
  STATEMENT_IMPORTED: 'Imported a bank statement',
  INCOME_ADDED: 'Added income',
  INCOME_UPDATED: 'Updated an income entry',
  INCOME_DELETED: 'Deleted an income entry',
  AUTOPAY_CREATED: 'Scheduled an autopay',
  AUTOPAY_DELETED: 'Deleted an autopay',
  AUTOPAY_POSTED: 'Autopay posted a transaction',
  RECEIPT_SCANNED: 'Scanned a bill',
  PASSWORD_RESET_REQUESTED: 'Requested a password reset',
  PASSWORD_RESET_COMPLETED: 'Completed a password reset',
};
