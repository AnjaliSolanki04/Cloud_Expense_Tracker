/**
 * Empty state: a line-art icon in a soft medallion, a short headline, one
 * sentence of guidance, and at most one action.
 */
import { Link } from 'react-router-dom';
import Icon from './Icon';

export default function EmptyState({ icon = 'inbox', title, message, actionLabel, actionTo, action }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-ink-200 bg-white/50 px-6 py-14 text-center dark:border-ink-800 dark:bg-ink-900/40">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-ink-100 text-ink-400 dark:bg-ink-800 dark:text-ink-500">
        <Icon name={icon} size="lg" />
      </span>
      <h3 className="mt-4 text-[15px] font-semibold">{title}</h3>
      {message && <p className="mt-1.5 max-w-sm text-sm muted">{message}</p>}
      {actionLabel && actionTo && (
        <Link
          to={actionTo}
          className="mt-5 inline-flex h-9 items-center gap-2 rounded-lg bg-accent-600 px-4 text-sm font-medium text-white transition hover:bg-accent-700"
        >
          <Icon name="plus" size="sm" />
          {actionLabel}
        </Link>
      )}
      {action}
    </div>
  );
}
