import tutorialData from '../data/tutorial.json';
import type { ModeId } from './world';

/**
 * The first-steps guide (`tutorial.md`, approved 2026-11-19).
 *
 * The ten steps are data (`tutorial.json`): each one names the **signals** that complete it, so a
 * step ticks when the player does the thing, in any order. Nothing here touches the simulation;
 * the screen reports a signal and this module says which step is next.
 */

/** Every action the guide listens for; one per step, except water, which needs two. */
export type TutorialSignal =
  | 'look'
  | 'road'
  | 'homes'
  | 'power'
  | 'water'
  | 'sewage'
  | 'speed'
  | 'budget'
  | 'school'
  | 'approval'
  | 'style';

export const TUTORIAL_SIGNALS: readonly TutorialSignal[] = [
  'look',
  'road',
  'homes',
  'power',
  'water',
  'sewage',
  'speed',
  'budget',
  'school',
  'approval',
  'style',
];

export interface TutorialStep {
  id: string;
  signals: TutorialSignal[];
  titleKey: string;
  textKey: string;
  /** What Show me opens (a panel id, or null) and the element it pulses. */
  show: { panel: string | null; selector: string };
}

export const TUTORIAL_STEPS: TutorialStep[] = tutorialData.steps as TutorialStep[];
export const TUTORIAL_GUIDE = tutorialData.guide;

/** This player's guide state, kept in the profile (`tutorial.md` §10). */
export interface TutorialState {
  signals: TutorialSignal[];
  /** "I know this, hide it" — the card stays away until Settings restarts it. */
  hidden: boolean;
  /** The quick tour of the screen was finished or skipped (§22). */
  tour: boolean;
}

export function emptyTutorial(): TutorialState {
  return { signals: [], hidden: false, tour: false };
}

function isSignal(value: string): value is TutorialSignal {
  return (TUTORIAL_SIGNALS as readonly string[]).includes(value);
}

/** One signal, never twice, never one this build does not know. */
export function noteSignal(signals: readonly TutorialSignal[], signal: string): TutorialSignal[] {
  if (!isSignal(signal) || signals.includes(signal)) return [...signals];
  return [...signals, signal];
}

/** Junk in, empty out: signals are known names only, in the table's order. */
export function sanitizeSignals(value: unknown): TutorialSignal[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set(value.filter((item): item is string => typeof item === 'string'));
  return TUTORIAL_SIGNALS.filter((signal) => seen.has(signal));
}

export function sanitizeTutorial(raw: unknown): TutorialState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return emptyTutorial();
  const item = raw as Record<string, unknown>;
  return { signals: sanitizeSignals(item.signals), hidden: item.hidden === true, tour: item.tour === true };
}

/** "Skip this step": the step counts as done, and only this step (play-test 4). */
export function skipStep(state: TutorialState, step: TutorialStep): TutorialState {
  const signals = new Set<TutorialSignal>([...state.signals, ...step.signals]);
  return { ...state, signals: TUTORIAL_SIGNALS.filter((signal) => signals.has(signal)) };
}

export function stepDone(step: TutorialStep, signals: ReadonlySet<string>): boolean {
  return step.signals.every((signal) => signals.has(signal));
}

/** The first step with something still to do, or null when all ten are done. */
export function currentStep(signals: readonly TutorialSignal[]): TutorialStep | null {
  const done = new Set<string>(signals);
  return TUTORIAL_STEPS.find((step) => !stepDone(step, done)) ?? null;
}

export function doneCount(signals: readonly TutorialSignal[]): number {
  const done = new Set<string>(signals);
  return TUTORIAL_STEPS.filter((step) => stepDone(step, done)).length;
}

/**
 * The card shows in free play only (`tutorial.md` §9): not in a scenario, not in an editor test
 * play, and not once the player has hidden it or finished the ten steps.
 */
export function tutorialShows(mode: ModeId, state: TutorialState, testPlay = false): boolean {
  if (testPlay || state.hidden) return false;
  if (mode === 'scenario') return false;
  return currentStep(state.signals) !== null;
}

/** The quick tour opens by itself once: in a new free city of a player who never finished or skipped it (§22). */
export function tourOpens(mode: ModeId, state: TutorialState, fresh: boolean, testPlay = false): boolean {
  return fresh && !testPlay && mode !== 'scenario' && !state.tour;
}
