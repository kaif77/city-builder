import { describe, expect, it } from 'vitest';
import tutorialData from '../data/tutorial.json';
import {
  TUTORIAL_SIGNALS,
  TUTORIAL_STEPS,
  currentStep,
  doneCount,
  emptyTutorial,
  noteSignal,
  sanitizeSignals,
  sanitizeTutorial,
  stepDone,
  tourOpens,
  tutorialShows,
  skipStep,
} from './tutorial';

/** The first-steps guide (tutorial.md §17: one case per step, plus out-of-order and hide/restart). */
describe('the first-steps guide', () => {
  it('has the ten approved steps, in order, each with a known signal and its own keys', () => {
    expect(TUTORIAL_STEPS).toHaveLength(10);
    expect(TUTORIAL_STEPS.map((step) => step.id)).toEqual([
      'look',
      'street',
      'homes',
      'power',
      'water',
      'speed',
      'budget',
      'school',
      'approval',
      'style',
    ]);
    const ids = new Set(TUTORIAL_STEPS.map((step) => step.id));
    expect(ids.size).toBe(10);
    for (const step of TUTORIAL_STEPS) {
      expect(step.signals.length).toBeGreaterThan(0);
      for (const signal of step.signals) expect(TUTORIAL_SIGNALS).toContain(signal);
      expect(step.titleKey).toBe(`tutorial.steps.${step.id}.title`);
      expect(step.textKey).toBe(`tutorial.steps.${step.id}.text`);
      expect(step.show.selector.length).toBeGreaterThan(0);
    }
    expect(tutorialData.guide).toBe('guide');
  });

  it('ticks a step only when every one of its signals is in', () => {
    const water = TUTORIAL_STEPS.find((step) => step.id === 'water')!;
    expect(stepDone(water, new Set(['water']))).toBe(false);
    expect(stepDone(water, new Set(['sewage']))).toBe(false);
    expect(stepDone(water, new Set(['water', 'sewage']))).toBe(true);
    expect(stepDone(TUTORIAL_STEPS[0], new Set())).toBe(false);
    expect(stepDone(TUTORIAL_STEPS[0], new Set(['look']))).toBe(true);
  });

  it('walks the steps in order as each one is done', () => {
    let signals: ReturnType<typeof noteSignal> = [];
    expect(currentStep(signals)?.id).toBe('look');
    signals = noteSignal(signals, 'look');
    expect(currentStep(signals)?.id).toBe('street');
    expect(doneCount(signals)).toBe(1);
  });

  it('ticks steps done out of order and shows the first one still open', () => {
    const signals = noteSignal(noteSignal(noteSignal([], 'speed'), 'budget'), 'style');
    expect(doneCount(signals)).toBe(3);
    // Step one is still open, so that is what the card shows.
    expect(currentStep(signals)?.id).toBe('look');
  });

  it('reaches null once all ten are done', () => {
    let signals: ReturnType<typeof noteSignal> = [];
    for (const signal of TUTORIAL_SIGNALS) signals = noteSignal(signals, signal);
    expect(currentStep(signals)).toBeNull();
    expect(doneCount(signals)).toBe(10);
  });

  it('records a signal once and ignores one it does not know', () => {
    const once = noteSignal([], 'road');
    expect(noteSignal(once, 'road')).toEqual(['road']);
    expect(noteSignal(once, 'nonsense')).toEqual(['road']);
  });

  it('reads stored signals without trusting them', () => {
    expect(sanitizeSignals(['road', 'road', 'nope', 4])).toEqual(['road']);
    expect(sanitizeSignals('road')).toEqual([]);
    // The table's order wins, so a shuffle in storage cannot reorder the guide.
    expect(sanitizeSignals(['style', 'look'])).toEqual(['look', 'style']);
    expect(sanitizeTutorial({ signals: ['budget'], hidden: 'yes' })).toEqual({ signals: ['budget'], hidden: false, tour: false });
    expect(sanitizeTutorial(null)).toEqual(emptyTutorial());
  });

  it('shows in free play only, never in a scenario or a test play', () => {
    const fresh = emptyTutorial();
    expect(tutorialShows('classic', fresh)).toBe(true);
    expect(tutorialShows('tough', fresh)).toBe(true);
    expect(tutorialShows('sandbox', fresh)).toBe(true);
    expect(tutorialShows('scenario', fresh)).toBe(false);
    expect(tutorialShows('classic', fresh, true)).toBe(false);
    expect(tutorialShows('classic', { ...fresh, hidden: true, tour: false })).toBe(false);
    const finished = { signals: [...TUTORIAL_SIGNALS], hidden: false, tour: false };
    expect(tutorialShows('classic', finished)).toBe(false);
  });
});

describe('skip one step (play-test 4)', () => {
  it('ticks only the step on the card, keeps the guide, and works for a step with two signals', () => {
    const water = TUTORIAL_STEPS.find((step) => step.id === 'water')!;
    const next = skipStep({ signals: ['speed'], hidden: false, tour: false }, water);
    expect(next).toEqual({ signals: ['water', 'sewage', 'speed'], hidden: false, tour: false });
  });
});

describe('when the quick tour opens by itself (tutorial.md §22)', () => {
  const seen = { ...emptyTutorial(), tour: true };
  it('in the first new free city, whatever the ten steps say', () => {
    for (const mode of ['classic', 'tough', 'sandbox'] as const) {
      expect(tourOpens(mode, emptyTutorial(), true)).toBe(true);
      expect(tourOpens(mode, { ...emptyTutorial(), hidden: true }, true)).toBe(true);
      expect(tourOpens(mode, seen, true)).toBe(false);
    }
  });
  it('never in a loaded city, a scenario or a test play', () => {
    expect(tourOpens('classic', emptyTutorial(), false)).toBe(false);
    expect(tourOpens('scenario', emptyTutorial(), true)).toBe(false);
    expect(tourOpens('classic', emptyTutorial(), true, true)).toBe(false);
  });
});
