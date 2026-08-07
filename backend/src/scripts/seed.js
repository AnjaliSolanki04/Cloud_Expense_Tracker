/**
 * Development seed script.
 *
 * Creates a demo user (demo@cloudledger.app / Demo@1234) with ~60
 * realistic expenses spread over the last 6 months so the dashboard,
 * charts, filters, and reports all have data to show.
 *
 * Usage:  npm run seed          (from backend/)
 * Safe to re-run: it wipes only the demo user's data first.
 */
require('dotenv').config();
const mongoose = require('mongoose');

const env = require('../config/env');
const User = require('../models/User');
const Expense = require('../models/Expense');
const ActivityLog = require('../models/ActivityLog');
const { EXPENSE_CATEGORIES, PAYMENT_METHODS } = require('../constants');

const DEMO = { name: 'Demo User', email: 'demo@cloudledger.app', password: 'Demo@1234' };

const SAMPLE_TITLES = {
  'Food & Dining': ['Lunch at cafe', 'Dinner with friends', 'Coffee run', 'Pizza night'],
  Transportation: ['Uber to office', 'Metro card recharge', 'Fuel refill', 'Cab to airport'],
  'Housing & Rent': ['Monthly rent', 'Maintenance charges'],
  Utilities: ['Electricity bill', 'Internet bill', 'Water bill', 'Mobile recharge'],
  Groceries: ['Weekly groceries', 'Vegetables & fruits', 'Supermarket run'],
  Healthcare: ['Pharmacy', 'Doctor consultation', 'Health checkup'],
  Entertainment: ['Movie tickets', 'Concert', 'Gaming subscription'],
  Shopping: ['New shoes', 'Clothes shopping', 'Headphones'],
  Travel: ['Weekend trip', 'Flight tickets', 'Hotel booking'],
  Education: ['Online course', 'Books', 'Certification exam'],
  Subscriptions: ['Netflix', 'Spotify', 'Cloud storage'],
  Business: ['Domain renewal', 'Software license'],
  Other: ['Gift for family', 'Charity donation'],
};

const rand = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randBetween = (min, max) => Math.round((min + Math.random() * (max - min)) * 100) / 100;

async function seed() {
  await mongoose.connect(env.MONGODB_URI);
  console.log('Connected to MongoDB');

  const existing = await User.findOne({ email: DEMO.email });
  if (existing) {
    await Expense.deleteMany({ user: existing._id });
    await ActivityLog.deleteMany({ user: existing._id });
    await User.deleteOne({ _id: existing._id });
    console.log('Removed previous demo data');
  }

  const user = await User.create({ ...DEMO, monthlyBudget: 40000 });
  console.log(`Created demo user: ${DEMO.email} / ${DEMO.password}`);

  const expenses = [];
  const now = new Date();
  for (let i = 0; i < 60; i += 1) {
    const category = rand(EXPENSE_CATEGORIES);
    const daysAgo = Math.floor(Math.random() * 180);
    const date = new Date(now);
    date.setDate(now.getDate() - daysAgo);

    expenses.push({
      user: user._id,
      title: rand(SAMPLE_TITLES[category] || SAMPLE_TITLES.Other),
      amount:
        category === 'Housing & Rent'
          ? randBetween(12000, 18000)
          : category === 'Travel'
            ? randBetween(2000, 15000)
            : randBetween(50, 3000),
      category,
      paymentMethod: rand(PAYMENT_METHODS),
      date,
      description: 'Seeded demo expense',
      tags: ['demo'],
    });
  }

  await Expense.insertMany(expenses);
  await ActivityLog.create({ user: user._id, action: 'USER_REGISTERED' });
  console.log(`Inserted ${expenses.length} demo expenses`);

  await mongoose.disconnect();
  console.log('Done.');
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
