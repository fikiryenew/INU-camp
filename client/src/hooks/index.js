import { useEffect, useState } from 'react';

export function useDebouncedValue(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · INU CampServe` : 'INU CampServe';
  }, [title]);
}
