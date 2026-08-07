/**
 * Autopay collection - scheduled/standing transactions.
 *
 * An autopay is a RULE, not a transaction: "₹649 to Netflix, monthly, on
 * the 12th". When its nextRunDate arrives the rule produces a real Expense
 * (or Income) document, then advances nextRunDate by its frequency.
 *
 * `autoConfirm` decides how that happens:
 *   true  - post silently on the due date (fixed amounts: Netflix, rent)
 *   false - queue as a pending approval the user confirms, optionally
 *           editing the amount first (variable bills: electricity, phone)
 *
 * Processing is LAZY (triggered when the user opens the app) rather than
 * cron-driven, because free hosting tiers sleep idle services - a cron that
 * never fires would silently skip payments. See autopayService.processDue.
 */
const mongoose = require('mongoose');
const {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  INCOME_SOURCES,
  AUTOPAY_FREQUENCIES,
  AUTOPAY_TYPES,
} = require('../constants');

const autopaySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Amount must be positive'],
      max: [100000000, 'Amount exceeds maximum'],
      set: (v) => Math.round(v * 100) / 100,
    },
    type: {
      type: String,
      required: true,
      enum: { values: AUTOPAY_TYPES, message: 'Type must be expense or income' },
      default: 'expense',
    },
    frequency: {
      type: String,
      required: true,
      enum: { values: AUTOPAY_FREQUENCIES, message: 'Invalid frequency' },
      default: 'monthly',
    },
    // Next date this rule is due to fire (start date when first created).
    nextRunDate: { type: Date, required: [true, 'Start date is required'], index: true },
    // Optional stop date - the rule deactivates itself after this.
    endDate: { type: Date, default: null },

    // Expense-only fields (ignored when type === 'income')
    category: { type: String, enum: { values: EXPENSE_CATEGORIES, message: 'Invalid category' } },
    paymentMethod: { type: String, enum: { values: PAYMENT_METHODS, message: 'Invalid payment method' } },
    // Income-only field (ignored when type === 'expense')
    source: { type: String, enum: { values: INCOME_SOURCES, message: 'Invalid income source' } },

    notes: { type: String, trim: true, maxlength: 500, default: '' },

    // Post automatically vs wait for the user to confirm each occurrence.
    autoConfirm: { type: Boolean, default: true },
    // Paused rules keep their history but stop producing transactions.
    active: { type: Boolean, default: true },

    lastRunDate: { type: Date, default: null },
    runCount: { type: Number, default: 0 },

    /**
     * Occurrences that came due while autoConfirm was false and are waiting
     * for the user. Embedded (not a separate collection) because they are
     * few, short-lived, and only ever read together with their rule.
     */
    pending: [
      {
        dueDate: { type: Date, required: true },
        amount: { type: Number, required: true },
        createdAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

// "Which of this user's rules are due?" - the query processDue runs on load.
autopaySchema.index({ user: 1, active: 1, nextRunDate: 1 });

autopaySchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Autopay', autopaySchema);
