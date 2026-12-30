import { useEffect, useRef } from 'react';
import messages from '../data/messages.json';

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
 * whatever is in the way. A tall pile keeps off the middle of a wide screen, where "Show" puts what it points
 * at, as long as there is room beside it. Null when the screen has no free spot of that size.
 */
export function freeSpot(size: { width: number; height: number }, area: Box, taken: readonly Box[], current: { left: number; top: number } | null = null): { left: number; top: number } | null {
  return besideSpot(size, area, taken, current) ?? placeIn(size, area, taken, current);
}

/** The same, but only beside the middle of a wide screen. */
export function besideSpot(size: { width: number; height: number }, area: Box, taken: readonly Box[], current: { left: number; top: number } | null = null): { left: number; top: number } | null {
  const middle = middleOf(area, size.width);
  return middle && placeIn(size, area, [...taken, middle], current);
}

/** Wide enough for messages to stand beside the map's middle. */
export function isWide(area: Box): boolean {
  return area.right - area.left >= messages.middleFreeFromWidth;
}

/** The strip of a wide screen where the player builds and Show puts its place; null on a phone, which has no sides. */
function middleOf(area: Box, pile: number): Box | null {
  if (!isWide(area)) return null;
  const width = area.right - area.left;
  // On a smaller laptop the strip gives way before the pile has to stand in it.
  const edge = Math.max((width * (1 - messages.middleFreeShare)) / 2, pile);
  return { left: area.left + edge, right: area.right - edge, top: area.top, bottom: area.bottom };
}

/** Does a pile that stands here still stand well? Then it stays: a button that jumps away is a missed click. */
export function stillGood(size: { width: number; height: number }, area: Box, taken: readonly Box[], spot: { left: number; top: number }): boolean {
  const middle = middleOf(area, size.width);
  return fitsAt(size, area, middle ? [...taken, middle] : taken, spot.left, spot.top);
}

function fitsAt(size: { width: number; height: number }, area: Box, taken: readonly Box[], left: number, top: number): boolean {
  const box = { left, top, right: left + size.width, bottom: top + size.height };
  return left >= area.left && box.right <= area.right && top >= area.top && box.bottom <= area.bottom && !taken.some((item) => overlaps(box, item));
}

function placeIn(size: { width: number; height: number }, area: Box, taken: readonly Box[], current: { left: number; top: number } | null): { left: number; top: number } | null {
  const gap = 8;
  const fits = (left: number, top: number): boolean => fitsAt(size, area, taken, left, top);
  const xs = [(area.left + area.right - size.width) / 2, area.left, area.right - size.width];
  if (fits(xs[0], area.top)) return { left: xs[0], top: area.top };
  // Do not jump about while the present spot still does.
  if (current && fits(current.left, current.top)) return current;
  for (const top of [area.top, ...taken.map((item) => item.bottom + gap).sort((a, b) => a - b)]) {
    for (const left of xs) if (fits(left, top)) return { left, top };
  }
  return null;
}
