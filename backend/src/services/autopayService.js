/**
 * Autopay (scheduled transactions) business logic.
 *
 * The scheduling model: each rule stores `nextRunDate`. Whenever the user
 * opens the app, processDue() finds their rules whose nextRunDate has
 * passed and settles them:
 *
 *   autoConfirm true  -> create the Expense/Income immediately
 *   autoConfirm false -> push an entry onto `pending` for the user to confirm
 *
 * Either way nextRunDate advances by the frequency, looping until it is in
 * the future - so an app left unopened for three months still produces all
 * three missed occurrences rather than silently skipping them.
 *
 * Why lazy instead of a cron job: the API sleeps on free hosting tiers, so
 * a timer inside the process is not guaranteed to fire. Tying processing to
 * user activity means the numbers are always correct when someone actually
 * looks at them. (A production system with always-on workers would move
 * this to a scheduled job - documented in DEVELOPER_GUIDE.)
 */
const ApiError = require('../utils/ApiError');
const Autopay = require('../models/Autopay');
const Expense = require('../models/Expense');
const Income = require('../models/Income');
const activityRepository = require('../repositories/activityRepository');
const logger = require('../utils/logger');

/** Advances a date by one frequency step. */
function advance(date, frequency) {
  const next = new Date(date);
  switch (frequency) {
    case 'weekly':
      next.setDate(next.getDate() + 7);
      break;
    case 'monthly':
      next.setMonth(next.getMonth() + 1);
      break;
    case 'quarterly':
      next.setMonth(next.getMonth() + 3);
      break;
    case 'yearly':
      next.setFullYear(next.getFullYear() + 1);
      break;
    default:
      return null; // 'once' never repeats
  }
  return next;
}

/** Materialises one occurrence of a rule as a real transaction. */
async function post(rule, dueDate, amount) {
  if (rule.type === 'income') {
    await Income.create({
      user: rule.user,
      title: rule.title,
      amount,
      source: rule.source || 'Other',
      date: dueDate,
      description: 'Scheduled income (autopay)',
      notes: rule.notes,
      autopay: rule._id,
    });
  } else {
    await Expense.create({
      user: rule.user,
      title: rule.title,
      amount,
      category: rule.category || 'Other',
      paymentMethod: rule.paymentMethod || 'Other',
      date: dueDate,
      description: 'Scheduled payment (autopay)',
      notes: rule.notes,
      tags: ['autopay'],
    });
  }
}

module.exports = {
  /**
   * Settles every due occurrence for this user.
   * Safe to call on every dashboard load - a rule with nothing due is a
   * no-op, and the query is index-backed ({user, active, nextRunDate}).
   *
   * @returns {{ posted: number, queued: number }}
   */
  async processDue(userId) {
    const now = new Date();
    const dueRules = await Autopay.find({
      user: userId,
      active: true,
      nextRunDate: { $lte: now },
    });

    let posted = 0;
    let queued = 0;

    for (const rule of dueRules) {
      // Guard against a malformed rule spinning forever.
      let iterations = 0;
      while (rule.active && rule.nextRunDate <= now && iterations < 60) {
        iterations += 1;
        const dueDate = new Date(rule.nextRunDate);

        // Past its end date? Deactivate without posting.
        if (rule.endDate && dueDate > rule.endDate) {
          rule.active = false;
          break;
        }

        if (rule.autoConfirm) {
          await post(rule, dueDate, rule.amount);
          posted += 1;
          rule.runCount += 1;
          rule.lastRunDate = dueDate;
        } else {
          // Don't queue the same occurrence twice if processDue runs again.
          const already = rule.pending.some(
            (p) => new Date(p.dueDate).getTime() === dueDate.getTime()
          );
          if (!already) {
            rule.pending.push({ dueDate, amount: rule.amount });
            queued += 1;
          }
        }

        const next = advance(rule.nextRunDate, rule.frequency);
        if (!next) {
          // 'once' rules retire after firing.
          rule.active = false;
          break;
        }
        rule.nextRunDate = next;
        if (rule.endDate && rule.nextRunDate > rule.endDate) rule.active = false;
      }

      try {
        await rule.save();
      } catch (err) {
        logger.error(`Failed to save autopay ${rule._id} after processing`, err);
      }
    }

    if (posted > 0) {
      await activityRepository.record(userId, 'AUTOPAY_POSTED', { count: posted });
    }
    return { posted, queued };
  },

  async create(userId, payload) {
    // Type-specific fields are required by the domain, not the schema
    // (one schema serves both shapes), so enforce them here.
    if (payload.type === 'income') {
      if (!payload.source) throw ApiError.badRequest('Income autopay needs a source');
    } else if (!payload.category || !payload.paymentMethod) {
      throw ApiError.badRequest('Expense autopay needs a category and payment method');
    }

    const rule = await Autopay.create({ ...payload, user: userId });
    await activityRepository.record(userId, 'AUTOPAY_CREATED', {
      autopayId: rule._id,
      title: rule.title,
    });

    // A start date in the past should settle immediately, not next month.
    if (rule.nextRunDate <= new Date()) {
      await module.exports.processDue(userId);
      return Autopay.findById(rule._id).then((r) => r.toJSON());
    }
    return rule.toJSON();
  },

  async list(userId) {
    const rules = await Autopay.find({ user: userId }).sort({ active: -1, nextRunDate: 1 });
    return rules.map((r) => r.toJSON());
  },

  /** All queued occurrences across rules, flattened for the dashboard. */
  async pendingApprovals(userId) {
    const rules = await Autopay.find({ user: userId, 'pending.0': { $exists: true } });
    const items = [];
    for (const rule of rules) {
      for (const p of rule.pending) {
        items.push({
          autopayId: rule._id,
          pendingId: p._id,
          title: rule.title,
          type: rule.type,
          category: rule.category,
          paymentMethod: rule.paymentMethod,
          source: rule.source,
          dueDate: p.dueDate,
          amount: p.amount,
        });
      }
    }
    return items.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
  },

  /**
   * Confirms one queued occurrence, optionally with a corrected amount
   * (the whole point of manual confirmation for variable bills).
   */
  async confirmPending(userId, autopayId, pendingId, amountOverride) {
    const rule = await Autopay.findOne({ _id: autopayId, user: userId });
    if (!rule) throw ApiError.notFound('Autopay not found');

    const entry = rule.pending.id(pendingId);
    if (!entry) throw ApiError.notFound('Pending payment not found');

    const amount = amountOverride ?? entry.amount;
    await post(rule, entry.dueDate, amount);

    entry.deleteOne();
    rule.runCount += 1;
    rule.lastRunDate = entry.dueDate;
    await rule.save();

    await activityRepository.record(userId, 'AUTOPAY_POSTED', { autopayId: rule._id, count: 1 });
    return rule.toJSON();
  },

  /** Dismisses a queued occurrence without creating a transaction. */
  async skipPending(userId, autopayId, pendingId) {
    const rule = await Autopay.findOne({ _id: autopayId, user: userId });
    if (!rule) throw ApiError.notFound('Autopay not found');

    const entry = rule.pending.id(pendingId);
    if (!entry) throw ApiError.notFound('Pending payment not found');

    entry.deleteOne();
    await rule.save();
    return rule.toJSON();
  },

  async update(userId, autopayId, updates) {
    const rule = await Autopay.findOneAndUpdate({ _id: autopayId, user: userId }, updates, {
      new: true,
      runValidators: true,
    });
    if (!rule) throw ApiError.notFound('Autopay not found');
    return rule.toJSON();
  },

  async remove(userId, autopayId) {
    const rule = await Autopay.findOneAndDelete({ _id: autopayId, user: userId });
    if (!rule) throw ApiError.notFound('Autopay not found');
    await activityRepository.record(userId, 'AUTOPAY_DELETED', { title: rule.title });
  },
};
