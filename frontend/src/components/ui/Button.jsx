/**
 * Button.
 *
 * Variants stay deliberately few. The primary is the only saturated
 * element on most screens, which is what makes it read as *the* action.
 * Depth comes from a hairline inset highlight rather than a drop shadow.
 */
import Spinner from './Spinner';
import Icon from './Icon';

const VARIANTS = {
  primary:
    'bg-accent-600 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.16)] hover:bg-accent-700 active:bg-accent-800 disabled:bg-accent-300 dark:disabled:bg-accent-900 dark:disabled:text-ink-400',
  secondary:
    'border border-ink-200 bg-white text-ink-700 hover:border-ink-300 hover:bg-ink-50 active:bg-ink-100 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-200 dark:hover:border-ink-600 dark:hover:bg-ink-800',
  danger:
    'bg-negative-600 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.16)] hover:bg-negative-500 active:bg-negative-600 disabled:bg-negative-400/60',
  ghost:
    'text-ink-600 hover:bg-ink-100 hover:text-ink-900 dark:text-ink-300 dark:hover:bg-ink-800 dark:hover:text-white',
  // Quiet destructive action for use inside toolbars and rows.
  subtleDanger:
    'text-negative-600 hover:bg-negative-500/10 dark:text-negative-400',
};

const SIZES = {
  sm: 'h-8 gap-1.5 px-3 text-[13px]',
  md: 'h-9.5 gap-2 px-4 text-sm',
  lg: 'h-11 gap-2 px-5 text-[15px]',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  iconRight,
  disabled,
  children,
  className = '',
  ...props
}) {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex select-none items-center justify-center whitespace-nowrap rounded-lg
        font-medium transition-[background-color,border-color,color,transform] duration-150
        active:scale-[0.985] disabled:pointer-events-none disabled:opacity-60
        ${SIZES[size]} ${VARIANTS[variant]} ${className}`}
      style={{ height: size === 'md' ? '2.375rem' : undefined }}
      {...props}
    >
      {loading ? <Spinner size="sm" /> : icon ? <Icon name={icon} size="sm" /> : null}
      {children}
      {iconRight && !loading && <Icon name={iconRight} size="sm" />}
    </button>
  );
}
