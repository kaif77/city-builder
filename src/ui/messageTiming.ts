import { useEffect, useRef } from 'react';

const STEP_MS = 100;

/** Calls `onDone` after `seconds` real seconds of reading time; the count stands still while `running` is false. */
export function useReading(key: string | null, seconds: number, running: boolean, onDone: () => void): void {
  // The parent redraws several times a second: neither may start the count again.
  const done = useRef(onDone);
  done.current = onDone;
  const live = useRef(running);
  live.current = running;
  useEffect(() => {
    if (key === null) return undefined;
    let left = seconds * 1000;
    const timer = window.setInterval(() => {
      if (!live.current) return;
      left -= STEP_MS;
      if (left > 0) return;
      window.clearInterval(timer);
      done.current();
    }, STEP_MS);
    return () => window.clearInterval(timer);
  }, [key, seconds]);
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const overlaps = (a: Box, b: Box): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/**
 * Where the messages may stand: never over an open panel. The top middle first, then the sides, then under
 * whatever is in the way. Null when the screen has no free spot of that size.
 */
export function freeSpot(size: { width: number; height: number }, area: Box, taken: readonly Box[], current: { left: number; top: number } | null = null): { left: number; top: number } | null {
  const gap = 8;
  const fits = (left: number, top: number): boolean => {
    const box = { left, top, right: left + size.width, bottom: top + size.height };
    return left >= area.left && box.right <= area.right && top >= area.top && box.bottom <= area.bottom && !taken.some((item) => overlaps(box, item));
  };
  const xs = [(area.left + area.right - size.width) / 2, area.left, area.right - size.width];
  if (fits(xs[0], area.top)) return { left: xs[0], top: area.top };
  // Do not jump about while the present spot still does.
  if (current && fits(current.left, current.top)) return current;
  for (const top of [area.top, ...taken.map((item) => item.bottom + gap).sort((a, b) => a - b)]) {
    for (const left of xs) if (fits(left, top)) return { left, top };
  }
  return null;
}
