/**
 * Sets the browser tab title per page - small SEO/UX touch.
 */
import { useEffect } from 'react';

export default function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · CloudLedger` : 'CloudLedger';
  }, [title]);
}
