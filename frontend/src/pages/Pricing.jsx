import { Link } from 'react-router-dom';
import Icon from '../components/ui/Icon';
import useDocumentTitle from '../hooks/useDocumentTitle';

const PLANS = [
  {
    name: 'Personal',
    price: '₹0',
    period: 'forever',
    highlight: false,
    features: ['Unlimited expenses', 'Receipt uploads to S3', 'Dashboard analytics', 'CSV exports', 'Dark mode'],
    cta: 'Start free',
  },
  {
    name: 'Pro',
    price: '₹199',
    period: 'per month',
    highlight: true,
    features: ['Everything in Personal', 'PDF report exports', 'Custom date-range reports', 'Monthly budget alerts', 'Priority support'],
    cta: 'Go Pro (demo)',
  },
  {
    name: 'Team',
    price: '₹499',
    period: 'per month',
    highlight: false,
    features: ['Everything in Pro', 'Shared team workspaces*', 'Approval workflows*', 'Admin analytics*', '(*planned roadmap)'],
    cta: 'Contact sales (demo)',
  },
];

export default function Pricing() {
  useDocumentTitle('Pricing');
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      <h1 className="text-center text-3xl font-bold">Simple, honest pricing</h1>
      <p className="mx-auto mt-3 max-w-xl text-center text-ink-500 dark:text-ink-400">
        This is a portfolio demo — every plan is free, and “Pro” features are already unlocked. The
        page exists to show a real SaaS pricing layout.
      </p>

      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {PLANS.map((plan) => (
          <div
            key={plan.name}
            className={`card relative flex flex-col ${plan.highlight ? 'border-accent-500 ring-1 ring-accent-500' : ''}`}
          >
            {plan.highlight && (
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-accent-600 px-3 py-0.5 text-xs font-semibold text-white">
                Most popular
              </span>
            )}
            <h2 className="font-semibold">{plan.name}</h2>
            <p className="mt-2">
              <span className="text-3xl font-extrabold">{plan.price}</span>
              <span className="text-sm text-ink-400"> / {plan.period}</span>
            </p>
            <ul className="mt-4 flex-1 space-y-2 text-sm text-ink-600 dark:text-ink-300">
              {plan.features.map((feature) => (
                <li key={feature} className="flex gap-2">
                  <Icon name="check" size="xs" className="mt-0.5 shrink-0 text-positive-600 dark:text-positive-400" strokeWidth={2.5} /> {feature}
                </li>
              ))}
            </ul>
            <Link
              to="/register"
              className={`mt-6 rounded-lg px-4 py-2 text-center text-sm font-semibold transition ${
                plan.highlight
                  ? 'bg-accent-600 text-white hover:bg-accent-700'
                  : 'border border-ink-300 hover:bg-ink-50 dark:border-ink-700 dark:hover:bg-ink-800'
              }`}
            >
              {plan.cta}
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
