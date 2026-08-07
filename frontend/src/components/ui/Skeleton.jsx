/**
 * Loading placeholders. Shapes mirror the real content so nothing shifts
 * when data arrives.
 */
export function SkeletonLine({ className = '' }) {
  return <div className={`skeleton h-3.5 ${className}`} />;
}

export function SkeletonCard({ lines = 3 }) {
  return (
    <div className="card space-y-3">
      <SkeletonLine className="w-1/3" />
      {Array.from({ length: Math.max(1, lines - 1) }).map((_, i) => (
        <SkeletonLine key={i} className={i === lines - 2 ? 'w-2/3' : 'w-full'} />
      ))}
    </div>
  );
}

/** Mirrors the stat-card grid on the dashboard. */
export function SkeletonStats({ count = 4 }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card space-y-3">
          <SkeletonLine className="w-24" />
          <SkeletonLine className="h-6 w-32" />
          <SkeletonLine className="w-20" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 6 }) {
  return (
    <div className="overflow-hidden rounded-xl border border-ink-200 bg-white dark:border-ink-800 dark:bg-ink-900">
      <div className="border-b border-ink-200 px-4 py-3 dark:border-ink-800">
        <SkeletonLine className="w-40" />
      </div>
      <div className="divide-y divide-ink-100 dark:divide-ink-800">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3.5">
            <SkeletonLine className="w-1/3" />
            <SkeletonLine className="w-20" />
            <SkeletonLine className="ml-auto w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}
