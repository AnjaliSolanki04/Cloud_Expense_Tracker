/**
 * Authenticated app shell: a quiet sidebar, a slim topbar, and the page.
 *
 * The sidebar groups navigation by intent (money in/out vs tools vs
 * account) instead of one flat list - at nine items a flat list starts to
 * read as a dump.
 */
import { useEffect, useState } from 'react';
import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useCurrency } from '../../context/CurrencyContext';
import Icon from '../ui/Icon';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [{ to: '/dashboard', label: 'Dashboard', icon: 'dashboard' }],
  },
  {
    label: 'Money',
    items: [
      { to: '/expenses', label: 'Expenses', icon: 'wallet' },
      { to: '/income', label: 'Income', icon: 'income' },
      { to: '/autopay', label: 'Autopay', icon: 'repeat' },
    ],
  },
  {
    label: 'Tools',
    items: [
      { to: '/expenses/new', label: 'Add expense', icon: 'plus' },
      { to: '/expenses/import', label: 'Import statement', icon: 'upload' },
      { to: '/reports', label: 'Reports', icon: 'report' },
    ],
  },
  {
    label: 'Account',
    items: [
      { to: '/profile', label: 'Profile', icon: 'user' },
      { to: '/settings', label: 'Settings', icon: 'settings' },
    ],
  },
];

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-2.5 px-2">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent-600 text-white">
        <Icon name="cloud" size="sm" strokeWidth={2} />
      </span>
      <span className="text-[15px] font-semibold tracking-tight">CloudLedger</span>
    </Link>
  );
}

export default function AppLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { display, isConverted } = useCurrency();
  const location = useLocation();

  // Close the mobile drawer whenever the route changes.
  useEffect(() => setDrawerOpen(false), [location.pathname]);

  const navLinkClass = ({ isActive }) =>
    `group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
      isActive
        ? 'bg-accent-500/10 font-medium text-accent-700 dark:bg-accent-500/15 dark:text-accent-300'
        : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900 dark:text-ink-400 dark:hover:bg-ink-800/70 dark:hover:text-ink-100'
    }`;

  const sidebar = (
    <div className="flex h-full flex-col gap-6 overflow-y-auto py-5">
      <Brand />

      <nav className="flex flex-1 flex-col gap-5 px-2">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="eyebrow mb-1.5 px-3">{group.label}</p>
            <div className="flex flex-col gap-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/expenses' || item.to === '/dashboard'}
                  className={navLinkClass}
                >
                  {({ isActive }) => (
                    <>
                      {/* Active marker rail */}
                      <span
                        className={`absolute left-0 h-5 w-0.5 rounded-full bg-accent-600 transition-opacity ${
                          isActive ? 'opacity-100' : 'opacity-0'
                        }`}
                      />
                      <Icon name={item.icon} size="sm" />
                      {item.label}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="px-2">
        <button
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-ink-600 transition hover:bg-negative-500/10 hover:text-negative-600 dark:text-ink-400 dark:hover:text-negative-400"
        >
          <Icon name="logout" size="sm" />
          Log out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-ink-50 dark:bg-ink-950">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 border-r border-ink-200 bg-white lg:block dark:border-ink-800 dark:bg-ink-900">
        {sidebar}
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div
            className="absolute inset-0 bg-ink-950/40 backdrop-blur-[2px] animate-fade-in"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-[264px] border-r border-ink-200 bg-white shadow-pop animate-fade-in dark:border-ink-800 dark:bg-ink-900">
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-ink-200 bg-white/85 px-4 backdrop-blur-md sm:px-6 dark:border-ink-800 dark:bg-ink-950/85">
          <button
            className="-ml-1 rounded-lg p-2 text-ink-600 transition hover:bg-ink-100 lg:hidden dark:text-ink-300 dark:hover:bg-ink-800"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation"
          >
            <Icon name="menu" size="lg" />
          </button>

          <p className="hidden text-sm muted lg:block">
            Welcome back,{' '}
            <span className="font-medium text-ink-900 dark:text-white">
              {user?.name?.split(' ')[0]}
            </span>
          </p>

          <div className="ml-auto flex items-center gap-1.5">
            {/* Currency chip - makes the active display currency obvious. */}
            <Link
              to="/profile"
              title={isConverted ? `Showing amounts converted to ${display}` : `Amounts in ${display}`}
              className="hidden items-center gap-1.5 rounded-lg border border-ink-200 px-2.5 py-1.5 text-xs font-medium text-ink-600 transition hover:border-ink-300 hover:text-ink-900 sm:flex dark:border-ink-700 dark:text-ink-400 dark:hover:text-ink-100"
            >
              <Icon name="globe" size="xs" />
              {display}
              {isConverted && <span className="h-1.5 w-1.5 rounded-full bg-accent-500" />}
            </Link>

            <button
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="rounded-lg p-2 text-ink-600 transition hover:bg-ink-100 dark:text-ink-300 dark:hover:bg-ink-800"
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size="md" />
            </button>

            <Link to="/profile" className="ml-0.5" aria-label="Profile">
              <span
                className="grid h-8 w-8 place-items-center rounded-full text-[13px] font-semibold text-white ring-2 ring-white transition hover:opacity-90 dark:ring-ink-900"
                style={{ backgroundColor: user?.avatarColor || '#5a3fea' }}
              >
                {user?.name?.charAt(0)?.toUpperCase() || '?'}
              </span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
