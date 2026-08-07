/**
 * Debounces a fast-changing value (e.g. the live-search input) so API
 * calls fire only after the user pauses typing.
 */
import { useEffect, useState } from 'react';

export default function useDebounce(value, delayMs = 400) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
