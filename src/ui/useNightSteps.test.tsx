import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useEffect } from 'react';
import { dayFor, NIGHT_ORDER, useNightSteps, type NightStep } from './useNightSteps';

let frames: Array<() => void> = [];

/** The game's own pattern: every piece remembers the last day it worked on. */
function useGame(today: number, people: number, log: string[]) {
  const night = useNightSteps(today, people);
  for (const step of NIGHT_ORDER) {
    const day = night.dayOf(step);
    // The list never changes, so the order of the hooks does not either.
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useEffect(() => {
      log.push(`${step}:${day}`);
    }, [day, log, step]);
  }
  return night;
}

function frame() {
  const now = frames;
  frames = [];
  act(() => now.forEach((run) => run()));
}

describe('the midnight work, one piece at a time', () => {
  beforeEach(() => {
    frames = [];
    vi.stubGlobal('requestAnimationFrame', (run: () => void) => frames.push(run));
    vi.stubGlobal('cancelAnimationFrame', (id: number) => {
      frames[id - 1] = () => undefined;
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  const start = (people: number) => {
    const log: string[] = [];
    const hook = renderHook(({ today }) => useGame(today, people, log), { initialProps: { today: 5 } });
    log.length = 0;
    return { log, ...hook };
  };

  it('does everything at once in a small city, in the fixed order', () => {
    const { log, rerender, result } = start(1999);
    rerender({ today: 6 });
    expect(log).toEqual(NIGHT_ORDER.map((step) => `${step}:6`));
    expect(result.current.busy).toBe(false);
  });

  it('does one piece on each screen update from 2,000 residents, in the same order', () => {
    const { log, rerender, result } = start(2000);
    rerender({ today: 6 });
    expect(log).toEqual(['weather:6']);
    expect(result.current.busy).toBe(true);
    for (let i = 1; i < NIGHT_ORDER.length; i += 1) {
      frame();
      expect(log).toHaveLength(i + 1);
    }
    expect(log).toEqual(NIGHT_ORDER.map((step) => `${step}:6`));
    expect(result.current.busy).toBe(false);
    frame();
    expect(log).toHaveLength(NIGHT_ORDER.length);
  });

  it('finishes the night at once when a save asks for it', () => {
    const { log, rerender, result } = start(9000);
    rerender({ today: 6 });
    frame();
    act(() => result.current.finishNight());
    expect(log).toEqual(NIGHT_ORDER.map((step) => `${step}:6`));
    expect(result.current.busyRef.current).toBe(false);
  });

  it('still does every piece when a second day turns before the first is finished', () => {
    const { log, rerender, result } = start(9000);
    rerender({ today: 6 });
    frame();
    rerender({ today: 8 });
    for (let i = 0; i < NIGHT_ORDER.length + 2; i += 1) frame();
    expect(result.current.busy).toBe(false);
    for (const step of NIGHT_ORDER) expect(log.filter((line) => line.startsWith(`${step}:`)).at(-1)).toBe(`${step}:8`);
  });

  it('starts afresh when the clock is set back', () => {
    const { rerender, result } = start(9000);
    rerender({ today: 2 });
    expect(result.current.busy).toBe(false);
    expect(result.current.dayOf('growth')).toBe(2);
  });

  it('never gives a piece the new day before its turn', () => {
    const night = { day: 9, from: 8, done: 3 };
    const at = (step: NightStep) => dayFor(night, 9, step);
    expect(at('lots')).toBe(9);
    expect(at('region')).toBe(8);
    expect(dayFor({ day: 8, from: 8, done: 16 }, 9, 'weather')).toBe(8);
  });
});
