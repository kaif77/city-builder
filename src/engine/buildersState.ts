/** What is saved about the builder teams. Kept apart from the rules so the world can hold it without a circle of imports. */
export interface BuilderTeam {
  /** 0 for the first team. Its personality is its place in the list of eight. */
  id: number;
  /** What the player called it; null for its own name. */
  name: string | null;
  /** Jobs finished. */
  built: number;
  /** The job it is on: the id of a building, a service or a plant. */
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
}

export const emptyBuilders = (on = true): BuildersState => ({ on, teams: [], queue: [], helped: [], urgent: [], milestones: 0 });
