import { Link } from 'react-router-dom';
import useDocumentTitle from '../hooks/useDocumentTitle';

const SECTIONS = [
  {
    title: 'Expense management',
    items: [
      ['Full CRUD', 'Create, view, edit, and delete expenses with instant validation feedback.'],
      ['Rich records', 'Title, amount, category, payment method, date, notes, and up to 10 tags.'],
      ['13 categories', 'From Food & Dining to Subscriptions — analytics stay meaningful.'],
    ],
  },
  {
    title: 'Receipts on AWS S3',
    items: [
      ['Direct-to-cloud upload', 'JPEG, PNG, WebP, or PDF up to 5 MB, streamed through the API to S3.'],
      ['Private by design', 'The bucket blocks all public access; files are AES-256 encrypted at rest.'],
      ['Expiring links', 'Receipts are viewed through presigned URLs that die after one hour.'],
      ['Replace & delete', 'Swap a receipt anytime — old files are cleaned up automatically.'],
    ],
  },
  {
    title: 'Search, filters & reports',
    items: [
      ['Live search', 'Debounced full-text search across titles, descriptions, notes, and tags.'],
      ['Layered filters', 'Category, payment method, date range, and amount range — combined freely.'],
      ['Flexible sorting', 'By date, amount, or title, ascending or descending, with pagination.'],
      ['CSV & PDF exports', 'Weekly, monthly, yearly, or custom-range reports generated server-side.'],
    ],
  },
  {
    title: 'Dashboard & insights',
    items: [
      ['Stat cards', 'Total spend, monthly spend vs budget, top category, highest expense.'],
      ['Three chart types', 'Category doughnut, monthly bars, and a 6-month trend line (Chart.js).'],
      ['Activity feed', 'A transparent audit trail of logins, edits, uploads, and exports.'],
    ],
  },
];

export default function Features() {
  useDocumentTitle('Features');
  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
      <h1 className="text-center text-3xl font-bold">Features</h1>
      <p className="mx-auto mt-3 max-w-xl text-center text-ink-500 dark:text-ink-400">
        Everything in CloudLedger, in detail.
      </p>

      <div className="mt-12 space-y-12">
        {SECTIONS.map((section) => (
          <section key={section.title}>
            <h2 className="text-xl font-bold">{section.title}</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {section.items.map(([title, text]) => (
                <div key={title} className="card">
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">{text}</p>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-16 text-center">
        <Link to="/register" className="rounded-xl bg-accent-600 px-6 py-3 font-semibold text-white hover:bg-accent-700">
          Try every feature free →
        </Link>
      </div>
    </div>
  );
}
