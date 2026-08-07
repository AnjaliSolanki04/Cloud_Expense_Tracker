/**
 * Accent colour selection.
 *
 * The chosen palette is written to :root as CSS custom properties, so every
 * `accent-*` Tailwind class re-colours instantly without a re-render. The
 * choice persists in localStorage and is applied before first paint by a
 * small inline script in index.html (avoids a flash of the default colour).
 */
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ACCENTS, DEFAULT_ACCENT, applyAccent } from '../theme/accents';

const AccentContext = createContext(null);
const STORAGE_KEY = 'cloudledger_accent';

export function AccentProvider({ children }) {
  const [accent, setAccentState] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved && ACCENTS[saved] ? saved : DEFAULT_ACCENT;
  });

  useEffect(() => {
    applyAccent(accent);
    localStorage.setItem(STORAGE_KEY, accent);
  }, [accent]);

  const setAccent = useCallback((key) => {
    if (ACCENTS[key]) setAccentState(key);
  }, []);

  return (
    <AccentContext.Provider value={{ accent, setAccent, accents: ACCENTS }}>
      {children}
    </AccentContext.Provider>
  );
}

export const useAccent = () => useContext(AccentContext);
