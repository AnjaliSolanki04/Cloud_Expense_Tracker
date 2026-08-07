/**
 * Toast notifications (no external library).
 *
 * Toasts stack bottom-right on desktop and bottom-centre on mobile, are
 * dismissible, and auto-expire after 4.5s. Messages are announced politely
 * so screen readers pick them up without interrupting.
 */
import { createContext, useCallback, useContext, useRef, useState } from 'react';
import Icon from '../components/ui/Icon';

const ToastContext = createContext(null);

const STYLES = {
  success: {
    icon: 'check',
    ring: 'ring-positive-500/25',
    badge: 'bg-positive-500/12 text-positive-600 dark:text-positive-400',
  },
  error: {
    icon: 'alert',
    ring: 'ring-negative-500/25',
    badge: 'bg-negative-500/12 text-negative-600 dark:text-negative-400',
  },
  info: {
    icon: 'sparkles',
    ring: 'ring-accent-500/25',
    badge: 'bg-accent-500/12 text-accent-600 dark:text-accent-400',
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (type, message) => {
      const id = ++idRef.current;
      setToasts((list) => [...list, { id, type, message }]);
      setTimeout(() => dismiss(id), 4500);
    },
    [dismiss]
  );

  const toast = {
    success: (msg) => push('success', msg),
    error: (msg) => push('error', msg),
    info: (msg) => push('info', msg),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}

      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex flex-col items-center gap-2 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-[356px] sm:items-stretch"
      >
        {toasts.map((t) => {
          const style = STYLES[t.type];
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex w-full items-start gap-3 rounded-xl border border-ink-200 bg-white p-3 shadow-pop ring-1 animate-fade-up dark:border-ink-800 dark:bg-ink-900 ${style.ring}`}
            >
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${style.badge}`}>
                <Icon name={style.icon} size="sm" strokeWidth={2.25} />
              </span>
              <p className="flex-1 pt-0.5 text-sm text-ink-700 dark:text-ink-200">{t.message}</p>
              <button
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss notification"
                className="-m-1 rounded-md p-1 text-ink-400 transition hover:bg-ink-100 hover:text-ink-700 dark:hover:bg-ink-800 dark:hover:text-ink-200"
              >
                <Icon name="close" size="xs" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
