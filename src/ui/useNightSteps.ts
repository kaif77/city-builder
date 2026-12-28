import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import balance from '../data/balance.json';

/**
 * The work of midnight, one piece on each screen update instead of all of it at once
 * (DECISIONS 2026-12-28, "Smooth up to 50,000 residents": the midnight pause under 0.1 seconds).
 *
 * The pieces keep the order they always had and the clock waits until the last one is done, so the day
 * comes out exactly the same. A small city does everything at once, as before.
 */
export const NIGHT_ORDER = [
  'weather',
  'tourism',
  'lots',
  'region',
  'budget',
  'fire',
  'health',
  'education',
  'needs',
  'progress',
  'scenario',
  'quests',
  'land',
  'feed',
  'demand',
  'deathcare',
  'growth',
] as const;
export type NightStep = (typeof NIGHT_ORDER)[number];

interface Night {
  /** The day that is being worked out, or is finished. */
  day: number;
  /** The last day that was finished before it. */
  from: number;
  /** How many pieces are done; all of them means the day is finished. */
  done: number;
}

const ALL = NIGHT_ORDER.length;

/** Which day a piece may work on: today when its turn has come, yesterday until then. */
export function dayFor(night: Night, today: number, step: NightStep): number {
  if (night.day !== today) return Math.min(night.from, night.day);
  return night.done > NIGHT_ORDER.indexOf(step) ? night.day : night.from;
}

export function useNightSteps(today: number, population: number) {
  const [night, setNight] = useState<Night>({ day: today, from: today, done: ALL });
  const people = useRef(population);
  people.current = population;

  useEffect(() => {
    if (night.day !== today) {
      const spread = people.current >= balance.performance.spreadNightFrom;
      // A clock set back (another city, a test) has no night to work through.
      setNight({ day: today, from: today < night.day ? today : night.from, done: today < night.day || !spread ? ALL : 1 });
      return undefined;
    }
    if (night.done >= ALL) {
      if (night.from !== night.day) setNight({ ...night, from: night.day });
      return undefined;
    }
    const next = () => setNight((now) => (now.day === night.day && now.done === night.done ? { ...now, done: now.done + 1 } : now));
    // A hidden page draws nothing, so it gets no animation frames.
    if (document.hidden) {
      const timer = window.setTimeout(next, 0);
      return () => window.clearTimeout(timer);
    }
    const frame = requestAnimationFrame(next);
    return () => cancelAnimationFrame(frame);
  }, [night, today]);

  const busy = night.day !== today || night.done < ALL;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const todayRef = useRef(today);
  todayRef.current = today;

  /** Do the rest of the night now, before a save: half a day must never be written down. */
  const finishNight = useCallback(() => {
    if (!busyRef.current) return;
    flushSync(() => setNight((now) => ({ day: todayRef.current, from: now.from, done: ALL })));
  }, []);

  return { busy, busyRef, finishNight, dayOf: (step: NightStep) => dayFor(night, today, step) };
}
