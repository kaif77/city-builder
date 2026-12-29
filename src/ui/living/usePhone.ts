import { useEffect, useState } from 'react';
import living from '../../data/livingMap.json';

const query = `(max-width: ${living.phoneMaxWidth}px)`;

/** A screen too narrow for the wheel and a panel side by side: panels become sheets and the wheel folds away. */
export function isNarrow(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.(query).matches;
}

export function usePhone(): boolean {
  const [narrow, setNarrow] = useState(isNarrow);
  useEffect(() => {
    const media = window.matchMedia?.(query);
    if (!media?.addEventListener) return undefined;
    const change = () => setNarrow(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  return narrow;
}
