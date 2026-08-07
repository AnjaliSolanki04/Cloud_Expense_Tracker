/**
 * Labelled input with optional leading icon and inline error.
 * Errors are announced to screen readers via aria-describedby.
 */
import Icon from './Icon';

export default function Input({ label, error, hint, id, icon, className = '', ...props }) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="label">
          {label}
        </label>
      )}
      <div className="relative">
        {icon && (
          <Icon
            name={icon}
            size="sm"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"
          />
        )}
        <input
          id={id}
          className={`input ${icon ? 'pl-9' : ''} ${
            error ? 'border-negative-500 focus:border-negative-500 focus:ring-negative-500/10' : ''
          }`}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          {...props}
        />
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 flex items-center gap-1 text-xs text-negative-600 dark:text-negative-400">
          <Icon name="alert" size="xs" />
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
