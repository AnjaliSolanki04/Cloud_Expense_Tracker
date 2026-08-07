/**
 * Brand mark. One component so the logo can never drift between the
 * marketing site, the app shell, and the auth screens.
 */
import { Link } from 'react-router-dom';
import Icon from './Icon';

export default function Logo({ to = '/', size = 'md', className = '' }) {
  const dims = {
    sm: { box: 'h-7 w-7', icon: 'xs', text: 'text-sm' },
    md: { box: 'h-8 w-8', icon: 'sm', text: 'text-[15px]' },
    lg: { box: 'h-10 w-10', icon: 'md', text: 'text-lg' },
  }[size];

  const content = (
    <>
      <span className={`grid ${dims.box} place-items-center rounded-lg bg-accent-600 text-white`}>
        <Icon name="cloud" size={dims.icon} strokeWidth={2} />
      </span>
      <span className={`${dims.text} font-semibold tracking-tight`}>CloudLedger</span>
    </>
  );

  const classes = `inline-flex items-center gap-2.5 ${className}`;
  return to ? (
    <Link to={to} className={classes}>
      {content}
    </Link>
  ) : (
    <span className={classes}>{content}</span>
  );
}
