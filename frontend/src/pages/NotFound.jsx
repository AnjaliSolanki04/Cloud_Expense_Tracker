import { Link } from 'react-router-dom';
import useDocumentTitle from '../hooks/useDocumentTitle';

export default function NotFound() {
  useDocumentTitle('Page not found');
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-7xl font-extrabold text-accent-600 dark:text-accent-400">404</p>
      <h1 className="text-2xl font-bold">This page wandered off the ledger</h1>
      <p className="max-w-md text-ink-500 dark:text-ink-400">
        The page you're looking for doesn't exist or has been moved.
      </p>
      <div className="flex gap-3">
        <Link to="/" className="rounded-lg bg-accent-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-700">
          Go home
        </Link>
        <Link to="/dashboard" className="rounded-lg border border-ink-300 px-5 py-2.5 text-sm font-semibold hover:bg-ink-50 dark:border-ink-700 dark:hover:bg-ink-800">
          Open dashboard
        </Link>
      </div>
    </div>
  );
}
