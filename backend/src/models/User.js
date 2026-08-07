/**
 * User collection.
 *
 * Passwords are hashed with bcrypt in a pre-save hook so no code path can
 * ever persist a plain-text password. `select: false` keeps the hash out
 * of every query by default - it must be requested explicitly at login.
 */
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// 12 salt rounds ≈ 250ms per hash: slow enough to make brute force
// impractical, fast enough not to hurt login UX.
const SALT_ROUNDS = 12;

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true, // unique index doubles as fast login lookup
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 8,
      select: false,
    },
    // The currency amounts are STORED in. Set once, at registration.
    // Changing the display currency never rewrites stored data.
    baseCurrency: { type: String, default: 'INR', maxlength: 3, uppercase: true },
    // DISPLAY currency: figures are converted into this at today's rate.
    currency: { type: String, default: 'INR', maxlength: 3, uppercase: true },
    // Manual fallback budget. When the user has recorded income for a month,
    // that month's actual income takes precedence (see budgetService).
    monthlyBudget: { type: Number, default: 0, min: 0 },
    // 'income' = spend limit follows what you earned that month;
    // 'fixed'  = always use monthlyBudget.
    budgetMode: { type: String, enum: ['income', 'fixed'], default: 'income' },
    avatarColor: { type: String, default: '#4f46e5' },

    // Password reset: only the SHA-256 HASH of the emailed token is stored,
    // so a leaked database still cannot be used to reset anyone's password.
    // select:false keeps these out of every normal query.
    resetTokenHash: { type: String, default: null, select: false },
    resetTokenExpires: { type: Date, default: null, select: false },
  },
  { timestamps: true }
);

userSchema.pre('save', async function hashPassword(next) {
  // Only re-hash when the password actually changed (register / reset),
  // otherwise profile updates would double-hash the stored hash.
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, SALT_ROUNDS);
  next();
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

// Never expose the hash even if a populated document is serialised.
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.resetTokenHash;
    delete ret.resetTokenExpires;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
