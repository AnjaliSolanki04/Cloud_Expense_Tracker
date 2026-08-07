/**
 * Labelled select. The native chevron is hidden and redrawn so the control
 * matches Input across browsers (Safari's default arrow is very off-style).
 */
import Icon from './Icon';

export default function Select({
  label,
  error,
  id,
  options = [],
  placeholder,
  className = '',
  children,
  ...props
}) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="label">
          {label}
        </label>
      )}
      <div className="relative">
        <select
          id={id}
          className={`input cursor-pointer appearance-none pr-9 ${
            error ? 'border-negative-500 focus:border-negative-500 focus:ring-negative-500/10' : ''
          }`}
          aria-invalid={Boolean(error)}
          {...props}
        >
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
          {children}
        </select>
        <Icon
          name="chevronDown"
          size="sm"
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-400"
        />
      </div>
      {error && (
        <p className="mt-1.5 flex items-center gap-1 text-xs text-negative-600 dark:text-negative-400">
          <Icon name="alert" size="xs" />
          {error}
        </p>
      )}
    </div>
  );
}
