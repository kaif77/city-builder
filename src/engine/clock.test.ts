import { describe, expect, it } from 'vitest';
import {
  advanceClock,
  clampMinutesPerDay,
  createClock,
  formatClock,
  gameMinutesPerRealSecond,
  isDawnBoundary,
  isDuskBoundary,
  phaseOf,
  sanitizeClock,
  setPreset,
  setSpeed,
  shouldClockRun,
  togglePause,
  type Speed,
} from './clock';

describe('game clock', () => {
  it('starts on day 1 at the configured hour', () => {
    const clock = createClock();
    expect(clock.day).toBe(1);
    expect(clock.minute).toBe(8 * 60);
    expect(clock.speed).toBe(1);
    expect(clock.minutesPerDay).toBe(2);
  });

  // Variants: speed rows from day-night spec aspect 19.
  const speedRows: Array<[Speed, number]> = [
    [0, 0],
    [1, 60],
    [2, 120],
    [4, 240],
  ];

  // Five real seconds: at the default 2 minutes per day, 1x is 12 game minutes a second.
  it.each(speedRows)('at speed x%i, five real seconds advance %i game minutes', (speed, expected) => {
    const clock = setSpeed(createClock({ minute: 0 }), speed);
    expect(Math.round(advanceClock(clock, 5).minute)).toBe(expected);
  });

  it('at the default 2 minutes per day, x1 advances twelve game minutes per real second', () => {
    expect(gameMinutesPerRealSecond(createClock())).toBe(12);
  });

  it('rolls into the next day instead of passing 24:00', () => {
    const clock = createClock({ minute: 1439.5, speed: 1 });
    const next = advanceClock(clock, 1);
    expect(next.day).toBe(2);
    expect(next.minute).toBeCloseTo(11.5);
  });

  it('never moves backwards', () => {
    const clock = createClock({ minute: 500, speed: 4 });
    expect(advanceClock(clock, -10)).toBe(clock);
  });

  it('pauses with speed 0', () => {
    const clock = setSpeed(createClock({ minute: 100 }), 0);
    expect(advanceClock(clock, 60).minute).toBe(100);
  });

  it('clamps the minutes-per-day slider to 1..10', () => {
    expect(clampMinutesPerDay(0.2)).toBe(1);
    expect(clampMinutesPerDay(999)).toBe(10);
    expect(clampMinutesPerDay(4)).toBe(4);
  });

  it('at 6 minutes per day, one real second advances four game minutes', () => {
    const clock = createClock({ minutesPerDay: 6, speed: 1, minute: 0 });
    expect(advanceClock(clock, 1).minute).toBe(4);
  });

  // Lifecycle transitions.
  it('crosses Night -> Dawn at 05:30', () => {
    expect(isDawnBoundary(329, 330)).toBe(true);
    expect(isDawnBoundary(330, 331)).toBe(false);
    expect(phaseOf(createClock({ minute: 329 }))).toBe('night');
    expect(phaseOf(createClock({ minute: 330 }))).toBe('dawn');
  });

  it('crosses Day -> Dusk at 18:30', () => {
    expect(isDuskBoundary(1109, 1110)).toBe(true);
    expect(isDuskBoundary(1110, 1111)).toBe(false);
    expect(phaseOf(createClock({ minute: 1109 }))).toBe('day');
    expect(phaseOf(createClock({ minute: 1110 }))).toBe('dusk');
  });

  it('keeps a fixed preset when the cycle is off', () => {
    const clock = setPreset({ ...createClock(), cycleOn: false }, 'night');
    expect(clock.fixedPreset).toBe('night');
    expect(clock.cycleOn).toBe(false);
  });

  it('freezes while a menu is open when pause-in-menus is on', () => {
    expect(shouldClockRun(false, true, true)).toBe(false);
    expect(shouldClockRun(false, true, false)).toBe(true);
    expect(shouldClockRun(true, false, true)).toBe(false);
    expect(shouldClockRun(false, false, true)).toBe(true);
  });

  it('formats 24 hour time by default and 12 hour on request', () => {
    const clock = createClock({ minute: 14 * 60 + 5 });
    expect(formatClock(clock)).toBe('14:05');
    expect(formatClock(clock, true)).toBe('2:05 PM');
  });

  it('sanitizes corrupt load data and clamps values', () => {
    const loaded = sanitizeClock({
      day: -4,
      minute: 99999,
      speed: 7 as Speed,
      minutesPerDay: 0.2,
      fixedPreset: 'bogus' as never,
    });
    expect(loaded.day).toBe(1);
    expect(loaded.minute).toBeLessThan(1440);
    expect(loaded.speed).toBe(1);
    expect(loaded.minutesPerDay).toBe(1);
    expect(loaded.fixedPreset).toBeNull();
  });
});

describe('the Pause key (play-test finding 19)', () => {
  it('stops the clock and goes back to the speed it had', () => {
    const running = setSpeed(createClock(), 4);
    const stopped = togglePause(running);
    expect(stopped.speed).toBe(0);
    expect(togglePause(stopped).speed).toBe(4);
    expect(togglePause(setSpeed(createClock(), 0)).speed).toBe(1);
  });
});
