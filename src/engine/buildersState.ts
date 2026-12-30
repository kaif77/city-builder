/** What is saved about the builder teams. Kept apart from the rules so the world can hold it without a circle of imports. */
export type Outfit = 'pink' | 'pirate' | 'dino';
export interface BuilderTeam {
  /** 0 for the first team. Its personality is its place in the list of eight. */
  id: number;
  /** What the player called it; null for its own name. */
  name: string | null;
  /** Jobs finished. */
  built: number;
  /** Stars earned on big projects, on top of those for finished jobs. */
  bonus: number;
  /** It finished a big project with three stars already: only for looks. */
  gold: boolean;
  /** What its workers wear; null for the plain helmet. Only for looks. */
  outfit: Outfit | null;
  /** The job it is on: the id of a building, a service, a plant or a landmark. */
  job: string | null;
}

export interface BuildersState {
  /** The setting from the new-city screen. */
  on: boolean;
  teams: BuilderTeam[];
  /** Jobs waiting for a team, first in line first. */
  queue: string[];
  /** Jobs that go on without a team: begun before there were teams, or by helpers from the next town. */
  helped: string[];
  /** Jobs that go before the others: repairs, and ruins built up again. */
  urgent: string[];
  /** Milestones passed, never taken back. */
  milestones: number;
  /** New buildings are built with care unless the player says otherwise. */
  careful: boolean;
  /** Today, from the clock: the day a finished building remembers. */
  day: number;
}

export type BuildSpeed = 'fast' | 'normal' | 'careful';

/** What a building remembers of how it was built (builder-teams.md §22). */
export interface BuiltWith {
  speed?: 'fast' | 'careful';
  /** Who built it: names as they were that day, or text keys of a team's own name. Empty for private builders, missing when nobody knows. */
  by?: string[];
  byDay?: number;
}

export const emptyBuilders = (on = true): BuildersState => ({ on, teams: [], queue: [], helped: [], urgent: [], milestones: 0, careful: false, day: 1 });

/** The part of a save that belongs to `BuiltWith`; junk is left out. */
export function savedBuiltWith(raw: object): BuiltWith {
  const item = raw as Partial<BuiltWith>;
  const out: BuiltWith = {};
  if (item.speed === 'fast' || item.speed === 'careful') out.speed = item.speed;
  if (Array.isArray(item.by)) out.by = item.by.filter((name) => typeof name === 'string').slice(0, 3);
  if (Number.isFinite(item.byDay)) out.byDay = Number(item.byDay);
  return out;
}
