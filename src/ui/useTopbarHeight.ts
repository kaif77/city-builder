import { useLayoutEffect, type RefObject } from 'react';

/**
 * Shares the real height of the top bar as the CSS variable `--topbar-h`, so the headline ticker,
 * the toast and the left rail always start just under it. The bar grows when the city card wraps or
 * on a phone, so a fixed rem value used to leave them lying on top of the stats.
 */
export function useTopbarHeight(ref: RefObject<HTMLElement>): void {
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const root = document.documentElement;
    const apply = () => root.style.setProperty('--topbar-h', `${Math.ceil(element.getBoundingClientRect().height)}px`);
    apply();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', apply);
      return () => window.removeEventListener('resize', apply);
    }
    const observer = new ResizeObserver(apply);
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--topbar-h');
    };
  }, [ref]);
}
