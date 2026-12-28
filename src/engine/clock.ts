import balance from '../data/balance.json';

export type Speed = 0 | 1 | 2 | 4;
export type DayPhase = 'night' | 'dawn' | 'day' | 'dusk';
export type DayPreset = 'morning' | 'afternoon' | 'evening' | 'night';

export interface ClockState {
  day: number;
  minute: number;
  speed: Speed;
  minutesPerDay: number;
  cycleOn: boolean;
  fixedPreset: DayPreset | null;
  /** The speed the Pause key goes back to. Only set while the clock stands still; never saved. */
  resumeSpeed?: Speed;
}

const TIME = balance.time;

export const SPEEDS: readonly Speed[] = [0, 1, 2, 4];
export const MINUTES_PER_DAY = 1440;

export function clampMinutesPerDay(value: number): number {
  if (!Number.isFinite(value)) return TIME.minutesPerDay;
  return Math.min(TIME.minutesPerDayMax, Math.max(TIME.minutesPerDayMin, value));
}

export function createClock(overrides: Partial<ClockState> = {}): ClockState {
  const base: ClockState = {
    day: 1,
    minute: TIME.startHour * 60 + TIME.startMinute,
    speed: 1,
    minutesPerDay: TIME.minutesPerDay,
    cycleOn: true,
    fixedPreset: null,
  };
  return sanitizeClock({ ...base, ...overrides });
}

/** Game minutes that pass per real second at the current speed. */
export function gameMinutesPerRealSecond(state: ClockState): number {
  if (state.speed === 0) return 0;
  return (MINUTES_PER_DAY / (clampMinutesPerDay(state.minutesPerDay) * 60)) * state.speed;
}

function round(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

/** Advance the clock by real seconds. Never moves backwards. */
export function advanceClock(state: ClockState, realSeconds: number): ClockState {
  if (!Number.isFinite(realSeconds) || realSeconds <= 0) return state;
  const added = gameMinutesPerRealSecond(state) * realSeconds;
  if (added <= 0) return state;

  let minute = state.minute + added;
  let day = state.day;
  while (minute >= MINUTES_PER_DAY) {
    minute -= MINUTES_PER_DAY;
    day += 1;
  }
  return { ...state, day, minute: round(minute) };
}

/** Menus can freeze the clock when the "pause in menus" setting is on. */
export function shouldClockRun(paused: boolean, menuOpen: boolean, pauseInMenus: boolean): boolean {
  return !paused && !(menuOpen && pauseInMenus);
}

export function setSpeed(state: ClockState, speed: Speed): ClockState {
  return { ...state, speed };
}

/** The Pause key: stop the clock, or run it again at the speed it had. */
export function togglePause(state: ClockState): ClockState {
  if (state.speed === 0) return { ...state, speed: state.resumeSpeed || 1, resumeSpeed: undefined };
  return { ...state, speed: 0, resumeSpeed: state.speed };
}

export function setMinutesPerDay(state: ClockState, value: number): ClockState {
  return { ...state, minutesPerDay: clampMinutesPerDay(value) };
}

export function setCycle(state: ClockState, cycleOn: boolean): ClockState {
  return { ...state, cycleOn };
}

export function setPreset(state: ClockState, fixedPreset: DayPreset | null): ClockState {
  return { ...state, fixedPreset };
}

export function phaseOf(state: ClockState): DayPhase {
  const m = state.minute;
  if (m < TIME.dawnMinute) return 'night';
  if (m < TIME.dawnMinute + 120) return 'dawn';
  if (m < TIME.duskMinute) return 'day';
  if (m < TIME.duskMinute + 120) return 'dusk';
  return 'night';
}

/** Lifecycle boundaries named in the day-night spec. */
export function isDawnBoundary(previousMinute: number, nextMinute: number): boolean {
  return previousMinute < TIME.dawnMinute && nextMinute >= TIME.dawnMinute;
}

export function isDuskBoundary(previousMinute: number, nextMinute: number): boolean {
  return previousMinute < TIME.duskMinute && nextMinute >= TIME.duskMinute;
}

export function formatClock(state: ClockState, use12Hour = false): string {
  const total = Math.floor(state.minute) % MINUTES_PER_DAY;
  const hours24 = Math.floor(total / 60);
  const minutes = total % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  if (!use12Hour) return `${pad(hours24)}:${pad(minutes)}`;
  const suffix = hours24 < 12 ? 'AM' : 'PM';
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${pad(minutes)} ${suffix}`;
}

/** Load-time clamp: keeps old or corrupt clock data usable and never backwards. */
export function sanitizeClock(input: Partial<ClockState>): ClockState {
  const day = Number.isFinite(input.day) ? Math.max(1, Math.floor(input.day as number)) : 1;
  const rawMinute = Number.isFinite(input.minute) ? (input.minute as number) : 0;
  const minute = Math.min(MINUTES_PER_DAY - 0.000001, Math.max(0, rawMinute));
  const speed = SPEEDS.includes(input.speed as Speed) ? (input.speed as Speed) : 1;
  const preset = input.fixedPreset;
  const validPreset =
    preset === 'morning' || preset === 'afternoon' || preset === 'evening' || preset === 'night'
      ? preset
      : null;
  return {
    day,
    minute,
    speed,
    minutesPerDay: clampMinutesPerDay(input.minutesPerDay ?? TIME.minutesPerDay),
    cycleOn: input.cycleOn ?? true,
    fixedPreset: validPreset,
  };
}
