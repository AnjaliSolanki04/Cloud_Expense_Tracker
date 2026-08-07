/**
 * Marketing-site navbar. Transparent at the top of the page, gaining a
 * border and blur once scrolled - a small cue that ties the header to the
 * content beneath it.
 */
import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import Icon from '../ui/Icon';
import Logo from '../ui/Logo';

const LINKS = [
  { to: '/features', label: 'Features' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const linkClass = ({ isActive }) =>
    `text-sm transition ${
      isActive
        ? 'font-medium text-ink-900 dark:text-white'
        : 'text-ink-500 hover:text-ink-900 dark:text-ink-400 dark:hover:text-white'
    }`;

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-300 ${
        scrolled
          ? 'border-b border-ink-200 bg-white/80 backdrop-blur-md dark:border-ink-800 dark:bg-ink-950/80'
          : 'border-b border-transparent'
      }`}
    >
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />

        <div className="hidden items-center gap-7 md:flex">
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} className={linkClass}>
              {link.label}
            </NavLink>
          ))}
        </div>

        <div className="hidden items-center gap-2 md:flex">
          <button
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="rounded-lg p-2 text-ink-500 transition hover:bg-ink-100 hover:text-ink-900 dark:hover:bg-ink-800 dark:hover:text-white"
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size="md" />
          </button>
          {user ? (
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 rounded-lg bg-accent-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-700"
            >
              Open dashboard
              <Icon name="arrowRight" size="xs" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg px-3 py-2 text-sm font-medium text-ink-600 transition hover:text-ink-900 dark:text-ink-300 dark:hover:text-white"
              >
                Log in
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-accent-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-700"
              >
                Get started
              </Link>
            </>
          )}
        </div>

        <button
          className="rounded-lg p-2 text-ink-600 md:hidden dark:text-ink-300"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label="Toggle navigation menu"
        >
          <Icon name={open ? 'close' : 'menu'} size="lg" />
        </button>
      </nav>

      {open && (
        <div className="border-t border-ink-200 bg-white px-4 py-4 md:hidden dark:border-ink-800 dark:bg-ink-950">
          <div className="flex flex-col gap-1">
            {LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className="rounded-lg px-3 py-2.5 text-sm text-ink-700 transition hover:bg-ink-100 dark:text-ink-300 dark:hover:bg-ink-800"
                onClick={() => setOpen(false)}
              >
                {link.label}
              </NavLink>
            ))}
            <div className="mt-3 flex items-center gap-2 border-t border-ink-200 pt-3 dark:border-ink-800">
              <button
                onClick={toggleTheme}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-ink-200 px-3 py-2.5 text-sm dark:border-ink-700"
              >
                <Icon name={theme === 'dark' ? 'sun' : 'moon'} size="sm" />
                {theme === 'dark' ? 'Light' : 'Dark'}
              </button>
              <Link
                to={user ? '/dashboard' : '/register'}
                onClick={() => setOpen(false)}
                className="flex-1 rounded-lg bg-accent-600 px-4 py-2.5 text-center text-sm font-medium text-white"
              >
                {user ? 'Dashboard' : 'Get started'}
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
