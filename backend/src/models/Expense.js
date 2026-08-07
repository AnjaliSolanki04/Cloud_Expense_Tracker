/**
 * Expense collection - the core domain entity.
 *
 * Design decisions:
 *  - `user` is a reference, and every query in the repository is scoped by
 *    it: users can never see each other's expenses (broken-access control
 *    is the #1 OWASP risk).
 *  - `receipt.key` stores the S3 object KEY, not a URL. Presigned URLs are
 *    minted on read, so the bucket can stay fully private.
 *  - Amount is stored as a Number of currency units with 2-decimal
 *    validation (sufficient for a tracker; a payments system would use
 *    integer minor units).
 */
const mongoose = require('mongoose');
const { EXPENSE_CATEGORIES, PAYMENT_METHODS } = require('../constants');

const receiptSchema = new mongoose.Schema(
  {
    key: { type: String, required: true }, // S3 object key
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true }, // bytes
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const expenseSchema = new mongoose.Schema(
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
      max: [10000000, 'Amount exceeds maximum'],
      set: (v) => Math.round(v * 100) / 100,
    },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    category: {
      type: String,
      required: true,
      enum: { values: EXPENSE_CATEGORIES, message: 'Invalid category' },
    },
    paymentMethod: {
      type: String,
      required: true,
      enum: { values: PAYMENT_METHODS, message: 'Invalid payment method' },
    },
    date: { type: Date, required: [true, 'Date is required'], default: Date.now },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
    tags: {
      type: [{ type: String, trim: true, lowercase: true, maxlength: 30 }],
      validate: [(tags) => tags.length <= 10, 'Maximum 10 tags allowed'],
      default: [],
    },
    receipt: { type: receiptSchema, default: null },
  },
  { timestamps: true }
);

// Compound index: the dashboard, list view, and reports all query
// "this user's expenses sorted/filtered by date".
expenseSchema.index({ user: 1, date: -1 });
// Category analytics per user (pie chart, category report).
expenseSchema.index({ user: 1, category: 1 });
// Text index powers the live-search box.
expenseSchema.index({ title: 'text', description: 'text', notes: 'text', tags: 'text' });

expenseSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Expense', expenseSchema);
