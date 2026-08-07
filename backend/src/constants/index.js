/**
 * Domain constants shared by models, validators, and services.
 * Defined once so the API, validation, and database enums can never drift.
 */

const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Transportation',
  'Housing & Rent',
  'Utilities',
  'Groceries',
  'Healthcare',
  'Entertainment',
  'Shopping',
  'Travel',
  'Education',
  'Subscriptions',
  'Business',
  'Other',
];

const PAYMENT_METHODS = ['Cash', 'Credit Card', 'Debit Card', 'UPI', 'Net Banking', 'Wallet', 'Other'];

// Income sources. Kept separate from expense categories because money coming
// IN is analysed differently from money going OUT.
const INCOME_SOURCES = [
  'Salary',
  'Freelance',
  'Business',
  'Investments',
  'Rental',
  'Interest',
  'Bonus',
  'Refund',
  'Gift',
  'Other',
];

// How often a scheduled (autopay) item repeats. 'once' fires a single time.
const AUTOPAY_FREQUENCIES = ['once', 'weekly', 'monthly', 'quarterly', 'yearly'];

// An autopay can schedule money going out (expense) or coming in (income,
// e.g. salary credited on the 1st of every month).
const AUTOPAY_TYPES = ['expense', 'income'];

const REPORT_PERIODS = ['weekly', 'monthly', 'yearly', 'category', 'custom'];

// Receipt uploads: images + PDF only. Enforced by Multer BEFORE the file
// reaches S3, so malicious executables never leave the request pipeline.
const ALLOWED_RECEIPT_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

const ACTIVITY_ACTIONS = [
  'USER_REGISTERED',
  'USER_LOGIN',
  'PASSWORD_CHANGED',
  'PROFILE_UPDATED',
  'EXPENSE_CREATED',
  'EXPENSE_UPDATED',
  'EXPENSE_DELETED',
  'RECEIPT_UPLOADED',
  'RECEIPT_DELETED',
  'REPORT_EXPORTED',
  'STATEMENT_IMPORTED',
  'INCOME_ADDED',
  'INCOME_UPDATED',
  'INCOME_DELETED',
  'AUTOPAY_CREATED',
  'AUTOPAY_DELETED',
  'AUTOPAY_POSTED',
  'RECEIPT_SCANNED',
  'PASSWORD_RESET_REQUESTED',
  'PASSWORD_RESET_COMPLETED',
];

module.exports = {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  INCOME_SOURCES,
  AUTOPAY_FREQUENCIES,
  AUTOPAY_TYPES,
  REPORT_PERIODS,
  ALLOWED_RECEIPT_MIME_TYPES,
  ACTIVITY_ACTIONS,
};
