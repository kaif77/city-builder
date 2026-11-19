import scenariosData from '../data/scenarios.json';
import type { DifficultyId, TerrainWorld } from './world';

/**
 * Campaigns, challenges and the Daily Challenge — Phase 12, pieces P-12.1 … P-12.5.
 *
 * Everything a scenario is lives in `src/data/scenarios.json`; this file only reads the city and
 * moves the runner from one stage to the next. The rules, in plain words:
 *
 * - A **stage** is cleared when all of its goals are true at the same hour. A goal with
 *   `holdHours` must stay true that long, and its counter resets the moment it breaks.
 * - A **bonus** is an optional goal; it never blocks the stage, it earns a star later.
 * - A **fork** is offered between two stages; the choice is saved and cannot be changed.
 * - A **deadline** (`hours`) fails an Advanced stage; in Casual it only costs the par mark, which
 *   costs the third star.
 * - **Stars**: ★ clear, ★★ every bonus, ★★★ every stage inside its par hours.
 * - The **Daily Challenge** is the same for everyone by seeding from the UTC date.
 *
 * The runner is called once per game hour from the game screen, so "holding… 4 h to go" counts in
 * game hours and a paused clock never moves it.
 */

export type GoalType =
  | 'budgetPositiveFor'
  | 'treasuryAtLeast'
  | 'netPerDayAtLeast'
  | 'debtBelow'
  | 'approvalAtLeast'
  | 'populationAtLeast'
  | 'trafficJamBelow'
  | 'waterOkFor'
  | 'noAbandoned'
  | 'avgTaxAtMost'
  | 'serviceCoverageAtLeast';

export interface ScenarioGoalDef {
  type: GoalType;
  value: number;
  holdHours?: number;
  /** How much of the daily score this goal is worth (a multiplier, 1 by default). */
  points?: number;
  /** For `serviceCoverageAtLeast`: which service. */
  service?: string;
}

export interface ScenarioStageDef {
  id: string;
  titleKey: string;
  introKey: string;
  hours?: number;
  parHours?: number;
  goals: ScenarioGoalDef[];
  bonuses?: ScenarioGoalDef[];
}

export interface ForkOptionDef {
  id: string;
  labelKey: string;
  descKey: string;
  /** Coins added to the treasury when the choice is made. */
  money?: number;
  stagePatch?: Partial<ScenarioStageDef>;
}

export interface ScenarioForkDef {
  /** 0-based stage index: the fork is offered when this stage is cleared. */
  stage: number;
  promptKey: string;
  options: ForkOptionDef[];
}

export interface ScenarioDef {
  id: string;
  kind: 'campaign' | 'challenge' | 'daily';
  nameKey: string;
  descKey: string;
  coverKey?: string;
  mapId: string;
  size: number;
  startMoney: number;
  difficultyDefault?: DifficultyId;
  /** Challenge rule id (`scenarioRules.ts`). */
  rule?: { id: string; labelKey: string; blockKey?: string; taxCap?: number; everyHours?: number };
  hours?: number;
  parHours?: number;
  goals?: ScenarioGoalDef[];
  bonuses?: ScenarioGoalDef[];
  stages?: ScenarioStageDef[];
  fork?: ScenarioForkDef;
}

export const SCENARIOS = scenariosData;
export const CAMPAIGNS = scenariosData.campaigns as ScenarioDef[];
export const CHALLENGES = scenariosData.challenges as ScenarioDef[];
export const DAILY = scenariosData.daily;
export const SCORING = scenariosData.scoring;
export const DIFFICULTY_RULES = scenariosData.difficulties;

/** Which stage list a scenario runs: campaigns have stages, challenges and the daily one stage. */
export function stagesOf(def: ScenarioDef): ScenarioStageDef[] {
  if (def.stages && def.stages.length > 0) return def.stages;
  return [
    {
      id: def.id,
      titleKey: def.nameKey,
      introKey: def.descKey,
      hours: def.hours,
      parHours: def.parHours,
      goals: def.goals ?? [],
      bonuses: def.bonuses ?? [],
    },
  ];
}

export function scenarioById(id: string): ScenarioDef | undefined {
  return CAMPAIGNS.find((item) => item.id === id) ?? CHALLENGES.find((item) => item.id === id);
}

export function dailyDef(): ScenarioDef {
  return {
    id: DAILY.id,
    kind: 'daily',
    nameKey: DAILY.nameKey,
    descKey: DAILY.descKey,
    mapId: DAILY.mapId,
    size: DAILY.size,
    startMoney: DAILY.startMoney,
    hours: DAILY.hours,
    parHours: DAILY.parHours,
    goals: DAILY.goals as ScenarioGoalDef[],
    bonuses: DAILY.bonuses as ScenarioGoalDef[],
  };
}

/** The saved runner state. Plain JSON, so a save round trip is exact. */
export interface ScenarioState {
  id: string;
  kind: 'campaign' | 'challenge' | 'daily';
  /** 0-based index into the resolved stage list. */
  stage: number;
  /** The stages as they stand after a fork patch, so a save keeps the chosen branch. */
  stageIds: string[];
  fork: string | null;
  /** Game day the scenario began. */
  startedDay: number;
  /** Game hours spent in the current stage. */
  hours: number;
  /** Game hours spent since the scenario began (the daily's clock). */
  totalHours: number;
  /** Hours each goal has been true, keyed `stage:goal`. */
  holds: Record<string, number>;
  /** Bonus goals met, keyed `stage:bonus`. */
  bonuses: string[];
  /** One par mark per stage (false when the stage ran long or was cleared in Casual overtime). */
  parMarks: boolean[];
  /** Stage indexes whose deadline was missed in Casual (play continues, the star is lost). */
  overtime: number[];
  status: 'playing' | 'cleared' | 'failed';
  /** A fork is waiting for the player's choice. */
  forkOpen: boolean;
  /** The challenge or scenario rule in force, or null. */
  rule: string | null;
  /** Hours since the last forced disaster (`forcedDisasters`). */
  disasterHours: number;
  /** The daily's own record: the UTC date and the seed it was built from. */
  daily?: { date: string; seed: number; score: number };
}

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/**
 * The UTC date a daily is played on, `YYYY-MM-DD`. Every player in the world gets the same one,
 * which is the only way "same seed for everyone" can be true (owner answer 2026-11-19).
 */
export function utcDateOf(now: Date): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** A small stable hash, so a date turns into the same map seed everywhere. */
export function seedFromDate(date: string): number {
  let hash = 2166136261 ^ Number(scenariosData.daily.seedSalt);
  for (let index = 0; index < date.length; index += 1) {
    hash ^= date.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0) % 1_000_000;
}

/** The date `daysAgo` before `now`, in the same UTC form (used to replay the last six days). */
export function dateDaysAgo(now: Date, daysAgo: number): string {
  return utcDateOf(new Date(now.getTime() - daysAgo * 86_400_000));
}

/** A fresh runner state for a scenario. */
export function newScenarioState(
  def: ScenarioDef,
  options: { day: number; date?: string; seed?: number } = { day: 1 },
): ScenarioState {
  const stages = stagesOf(def);
  return {
    id: def.id,
    kind: def.kind,
    stage: 0,
    stageIds: stages.map((stage) => stage.id),
    fork: null,
    startedDay: options.day,
    hours: 0,
    totalHours: 0,
    holds: {},
    bonuses: [],
    parMarks: stages.map(() => false),
    overtime: [],
    status: 'playing',
    forkOpen: false,
    rule: def.rule?.id ?? null,
    disasterHours: 0,
    ...(def.kind === 'daily' && options.date
      ? { daily: { date: options.date, seed: options.seed ?? seedFromDate(options.date), score: 0 } }
      : {}),
  };
}

/** Start a scenario on a built world: money, mode and runner. Returns false for an unknown id. */
export function startScenario(
  world: TerrainWorld,
  id: string,
  options: { day: number; date?: string; difficulty?: DifficultyId } = { day: 1 },
): boolean {
  const def = id === DAILY.id ? dailyDef() : scenarioById(id);
  if (!def) return false;
  const seed = options.date ? seedFromDate(options.date) : undefined;
  world.scenario = newScenarioState(def, { day: options.day, date: options.date, seed });
  // The scenario's own purse replaces the mode's (spec §10 and §19).
  world.treasury = Math.round(def.startMoney * startCostMult(options.difficulty ?? def.difficultyDefault ?? 'casual'));
  world.meta.mode = 'scenario';
  if (options.difficulty) world.meta.difficulty = options.difficulty;
  return true;
}

/** Advanced builds cost 0.7 of the price (spec §2). */
export function startCostMult(difficulty: DifficultyId): number {
  return difficulty === 'advanced' ? DIFFICULTY_RULES.advanced.costMult : 1;
}

/** The stage definitions of a running scenario, after its fork patch. */
export function currentStages(def: ScenarioDef, state: ScenarioState): ScenarioStageDef[] {
  return stagesOf(def).map((stage, index) => {
    if (state.stageIds[index] !== stage.id && index === forkTargetIndex(def)) {
      const option = def.fork?.options.find((item) => item.id === state.fork);
      if (option?.stagePatch) return { ...stage, ...option.stagePatch } as ScenarioStageDef;
    }
    return stage;
  });
}

function forkTargetIndex(def: ScenarioDef): number {
  return (def.fork?.stage ?? -1) + 1;
}

export interface ScenarioGoalRow {
  def: ScenarioGoalDef;
  /** The city's reading right now. */
  reading: number;
  met: boolean;
  /** Hours still needed when the goal must be held, else null. */
  holdLeft: number | null;
  bonus: boolean;
}

export interface ScenarioReport {
  def: ScenarioDef;
  state: ScenarioState;
  stage: ScenarioStageDef;
  stageIndex: number;
  stageCount: number;
  difficulty: DifficultyId;
  goals: ScenarioGoalRow[];
  hoursLeft: number | null;
  overtime: boolean;
  stars: number;
  /** The fork waiting for a choice, if any. */
  fork: ScenarioForkDef | null;
  finished: boolean;
}

// ---------------------------------------------------------------------------
// Reading the city
// ---------------------------------------------------------------------------

function abandonedCount(world: TerrainWorld): number {
  let count = 0;
  for (const building of world.buildings) if (building.state === 'abandoned') count += 1;
  return count;
}

function averageTax(world: TerrainWorld): number {
  const rates = world.economy.taxRates;
  return (rates.homes + rates.shops + rates.offices + rates.industry) / 4;
}

/** Everything owed today, interest included (`loans.ts` keeps the number on each record). */
function totalOwed(world: TerrainWorld): number {
  let owed = 0;
  for (const loan of world.economy.loans) owed += loan.remaining;
  return owed;
}

function jamPercent(world: TerrainWorld): number {
  // A light import at call time keeps the traffic model out of the module graph until it is needed.
  const report = trafficReportLazy(world);
  if (!report || report.roadCells <= 0) return 0;
  return (report.jammedCells / report.roadCells) * 100;
}

type TrafficLike = { jammedCells: number; roadCells: number };
type TrafficReader = (world: TerrainWorld) => TrafficLike;

let trafficReader: TrafficReader | null = null;

/** The game screen registers the real traffic reader once, so this module never imports it. */
export function setTrafficReader(reader: TrafficReader): void {
  trafficReader = reader;
}

function trafficReportLazy(world: TerrainWorld): TrafficLike | null {
  if (!trafficReader) return null;
  try {
    return trafficReader(world);
  } catch {
    return null;
  }
}

type CoverageLike = { byService: Record<string, { served: number; uncovered: number }> };
type CoverageReader = (world: TerrainWorld) => CoverageLike;

let coverageReader: CoverageReader | null = null;

/** Same trick for the service coverage, which walks the road network. */
export function setCoverageReader(reader: CoverageReader): void {
  coverageReader = reader;
}

type UtilityLike = { missing: { water: number }; dirtySources: string[] };
type UtilityReader = (world: TerrainWorld) => UtilityLike;

let utilityReader: UtilityReader | null = null;

export function setUtilityReader(reader: UtilityReader): void {
  utilityReader = reader;
}

type ApprovalReader = (world: TerrainWorld) => number | null;
let approvalReader: ApprovalReader | null = null;

export function setApprovalReader(reader: ApprovalReader): void {
  approvalReader = reader;
}

type NetReader = (world: TerrainWorld) => number;
let netReader: NetReader | null = null;

export function setNetReader(reader: NetReader): void {
  netReader = reader;
}

/** The city's reading of one goal, in the goal's own unit. */
export function goalReading(world: TerrainWorld, goal: ScenarioGoalDef): number {
  switch (goal.type) {
    case 'populationAtLeast':
      return world.population;
    case 'treasuryAtLeast':
      return world.treasury ?? Number.POSITIVE_INFINITY;
    case 'approvalAtLeast':
      return approvalReader ? (approvalReader(world) ?? 0) : 0;
    case 'netPerDayAtLeast':
      return netReader ? netReader(world) : 0;
    case 'budgetPositiveFor':
      return netReader && netReader(world) > 0 ? 1 : 0;
    case 'debtBelow':
      return totalOwed(world);
    case 'noAbandoned':
      return abandonedCount(world);
    case 'avgTaxAtMost':
      return averageTax(world);
    case 'trafficJamBelow':
      return jamPercent(world);
    case 'waterOkFor': {
      if (!utilityReader) return 0;
      const report = utilityReader(world);
      return report.missing.water === 0 && report.dirtySources.length === 0 ? 1 : 0;
    }
    case 'serviceCoverageAtLeast': {
      if (!coverageReader) return 0;
      const summary = coverageReader(world).byService[goal.service ?? 'education'];
      if (!summary) return 0;
      const total = summary.served + summary.uncovered;
      return total <= 0 ? 100 : (summary.served / total) * 100;
    }
    default:
      return 0;
  }
}

/** `atMost` / `below` goals are met downwards; every other goal is met upwards. */
export function goalIsMet(type: GoalType, reading: number, value: number): boolean {
  switch (type) {
    case 'avgTaxAtMost':
    case 'trafficJamBelow':
    case 'debtBelow':
    case 'noAbandoned':
      return reading <= value + 1e-9;
    default:
      return reading >= value - 1e-9;
  }
}

// ---------------------------------------------------------------------------
// The report the HUD draws
// ---------------------------------------------------------------------------

function stageOfRun(def: ScenarioDef, state: ScenarioState): { stages: ScenarioStageDef[]; stage: ScenarioStageDef } {
  const stages = currentStages(def, state);
  const index = Math.min(stages.length - 1, Math.max(0, state.stage));
  return { stages, stage: stages[index] };
}

export function scenarioReport(world: TerrainWorld): ScenarioReport | null {
  const state = world.scenario;
  if (!state) return null;
  const def = state.kind === 'daily' ? dailyDef() : scenarioById(state.id);
  if (!def) return null;
  const { stages, stage } = stageOfRun(def, state);
  const goalRows: ScenarioGoalRow[] = stage.goals.map((goal, index) => {
    const reading = goalReading(world, goal);
    const met = goalIsMet(goal.type, reading, goal.value);
    const key = `${state.stage}:${index}`;
    const held = state.holds[key] ?? 0;
    const holdLeft = goal.holdHours ? Math.max(0, goal.holdHours - (met ? held : 0)) : null;
    return { def: goal, reading, met, holdLeft, bonus: false };
  });
  const bonusRows: ScenarioGoalRow[] = (stage.bonuses ?? []).map((goal, index) => {
    const reading = goalReading(world, goal);
    return {
      def: goal,
      reading,
      met: state.bonuses.includes(`${state.stage}:${index}`),
      holdLeft: null,
      bonus: true,
    };
  });
  const difficulty = world.meta.difficulty;
  const hoursLeft = stage.hours ? Math.max(0, stage.hours - state.hours) : null;
  return {
    def,
    state,
    stage,
    stageIndex: state.stage,
    stageCount: stages.length,
    difficulty,
    goals: [...goalRows, ...bonusRows],
    hoursLeft,
    overtime: state.overtime.includes(state.stage),
    stars: starsOf(def, state),
    fork: state.forkOpen ? (def.fork ?? null) : null,
    finished: state.status !== 'playing',
  };
}

/** ★1 clear, ★2 every bonus, ★3 every stage inside its par hours (spec §2). */
export function starsOf(def: ScenarioDef, state: ScenarioState): number {
  if (state.status !== 'cleared') return 0;
  const stages = stagesOf(def);
  const totalBonuses = stages.reduce((sum, stage) => sum + (stage.bonuses?.length ?? 0), 0);
  const allBonuses = totalBonuses === 0 || state.bonuses.length >= totalBonuses;
  const allPar = state.parMarks.every(Boolean);
  return 1 + (allBonuses ? 1 : 0) + (allPar ? 1 : 0);
}

/** The daily score, exactly as §2 of the spec writes it. */
export function scoreOf(
  def: ScenarioDef,
  state: ScenarioState,
  world: TerrainWorld,
  stars: number,
): number {
  const stage = stageOfRun(def, state).stage;
  const goalsMet = stage.goals.length;
  const bonusesMet = (stage.bonuses ?? []).length > 0
    ? state.bonuses.filter((key) => key.startsWith(`${state.stage}:`)).length
    : 0;
  const hoursLeft = stage.hours ? Math.max(0, stage.hours - state.hours) : 0;
  const population = Math.max(0, world.population);
  const treasury = Math.max(0, world.treasury ?? 0);
  const raw =
    SCORING.pointsPerGoal * goalsMet +
    SCORING.pointsPerBonus * bonusesMet +
    population / SCORING.populationDivisor +
    SCORING.pointsPerHourLeft * hoursLeft +
    treasury / SCORING.treasuryDivisor +
    SCORING.starBonus * stars;
  return Math.max(0, Math.floor(raw));
}

// ---------------------------------------------------------------------------
// The runner
// ---------------------------------------------------------------------------

export interface ScenarioEvent {
  kind: 'stageCleared' | 'campaignCleared' | 'failed' | 'goalLost' | 'starLost' | 'forcedDisaster';
  stageIndex: number;
  stars?: number;
  score?: number;
}

export interface ScenarioAdvance {
  events: ScenarioEvent[];
}

function goalKey(stageIndex: number, goalIndex: number): string {
  return `${stageIndex}:${goalIndex}`;
}

/** All of a stage's goals true at this hour, hold counters included. */
function stageGoalsMet(world: TerrainWorld, state: ScenarioState, stageIndex: number, stage: ScenarioStageDef): boolean {
  return stage.goals.every((goal, index) => {
    const reading = goalReading(world, goal);
    if (!goalIsMet(goal.type, reading, goal.value)) return false;
    if (!goal.holdHours) return true;
    return (state.holds[goalKey(stageIndex, index)] ?? 0) >= goal.holdHours;
  });
}

/**
 * One game hour of the runner. `hours` lets a fast clock catch up: the loop must never skip a
 * stage boundary, so it steps one hour at a time.
 */
export function advanceScenario(world: TerrainWorld, hours = 1): ScenarioAdvance {
  const result: ScenarioAdvance = { events: [] };
  const state = world.scenario;
  if (!state || state.status !== 'playing') return result;
  const def = state.kind === 'daily' ? dailyDef() : scenarioById(state.id);
  if (!def) {
    // An unknown scenario id on load leaves the city as Classic with a notice (spec §15).
    world.scenario = null;
    world.meta.mode = 'classic';
    return result;
  }
  const stages = currentStages(def, state);

  for (let step = 0; step < Math.max(0, Math.floor(hours)); step += 1) {
    if (state.status !== 'playing') break;
    state.hours += 1;
    state.totalHours += 1;
    state.disasterHours += 1;
    const stage = stages[Math.min(state.stage, stages.length - 1)];

    // Forced disasters (challenge rule): the screen spawns one for each event.
    const forced = def.rule?.id === 'forcedDisasters' ? def.rule.everyHours : undefined;
    if (forced && state.disasterHours >= forced) {
      state.disasterHours = 0;
      result.events.push({ kind: 'forcedDisaster', stageIndex: state.stage });
    }

    // Hold counters move once an hour, and only while the city still satisfies the goal.
    stage.goals.forEach((goal, index) => {
      if (!goal.holdHours) return;
      const key = goalKey(state.stage, index);
      const met = goalIsMet(goal.type, goalReading(world, goal), goal.value);
      state.holds[key] = met ? (state.holds[key] ?? 0) + 1 : 0;
    });

    // Bonuses are remembered the first hour they are true.
    (stage.bonuses ?? []).forEach((goal, index) => {
      const key = goalKey(state.stage, index);
      if (state.bonuses.includes(key)) return;
      if (goalIsMet(goal.type, goalReading(world, goal), goal.value)) state.bonuses.push(key);
    });

    // The deadline. Advanced fails; Casual carries on with the star lost.
    if (stage.hours && state.hours >= stage.hours && !stageGoalsMet(world, state, state.stage, stage)) {
      if (world.meta.difficulty === 'advanced') {
        state.status = 'failed';
        result.events.push({ kind: 'failed', stageIndex: state.stage });
        break;
      }
      if (!state.overtime.includes(state.stage)) {
        state.overtime.push(state.stage);
        result.events.push({ kind: 'starLost', stageIndex: state.stage });
      }
    }

    if (!stageGoalsMet(world, state, state.stage, stage)) continue;

    // The stage is cleared.
    state.parMarks[state.stage] = Boolean(stage.parHours) && state.hours <= (stage.parHours ?? Infinity);
    result.events.push({ kind: 'stageCleared', stageIndex: state.stage });

    if (state.stage >= stages.length - 1) {
      state.status = 'cleared';
      const stars = starsOf(def, state);
      if (state.daily) state.daily.score = scoreOf(def, state, world, stars);
      result.events.push({
        kind: 'campaignCleared',
        stageIndex: state.stage,
        stars,
        score: state.daily?.score,
      });
      break;
    }

    state.stage += 1;
    state.hours = 0;
    state.holds = {};
    // A fork is offered on the way into the stage after the fork's own stage.
    state.forkOpen = Boolean(def.fork && !state.fork && def.fork.stage === state.stage - 1);
  }

  return result;
}

/** Choose a fork. The money is paid at once and the branch's stage replaces the default one. */
export function chooseFork(world: TerrainWorld, optionId: string): boolean {
  const state = world.scenario;
  if (!state || !state.forkOpen) return false;
  const def = state.kind === 'daily' ? dailyDef() : scenarioById(state.id);
  if (!def?.fork) return false;
  const option = def.fork.options.find((item) => item.id === optionId);
  if (!option) return false;
  state.fork = option.id;
  state.forkOpen = false;
  if (option.money && world.treasury !== null) world.treasury += option.money;
  const target = forkTargetIndex(def);
  if (option.stagePatch?.id) state.stageIds[target] = option.stagePatch.id;
  return true;
}

/** The branch's intro text for the coming stage, so the popup can tell the story chosen. */
export function forkIntroKey(world: TerrainWorld): string | null {
  const state = world.scenario;
  if (!state || !state.fork) return null;
  const def = state.kind === 'daily' ? dailyDef() : scenarioById(state.id);
  const option = def?.fork?.options.find((item) => item.id === state.fork);
  return option?.stagePatch?.introKey ?? null;
}

/** Load a saved runner block, keeping only what is well formed. Junk means "no scenario". */
export function applySavedScenario(world: TerrainWorld, raw: unknown): void {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    world.scenario = null;
    return;
  }
  const entry = raw as Record<string, unknown>;
  const id = typeof entry.id === 'string' ? entry.id : '';
  const known = id === DAILY.id || Boolean(scenarioById(id));
  if (!known) {
    // Spec §15: an unknown scenario id on load leaves the city as Classic with a notice.
    world.scenario = null;
    if (world.meta.mode === 'scenario') world.meta.mode = 'classic';
    return;
  }
  const def = id === DAILY.id ? dailyDef() : (scenarioById(id) as ScenarioDef);
  const base = newScenarioState(def, { day: Number(entry.startedDay) || 1 });
  const stageIds = Array.isArray(entry.stageIds)
    ? (entry.stageIds as unknown[]).filter((item): item is string => typeof item === 'string')
    : base.stageIds;
  const holds = (entry.holds && typeof entry.holds === 'object' ? entry.holds : {}) as Record<string, unknown>;
  const cleanHolds: Record<string, number> = {};
  for (const [key, value] of Object.entries(holds)) {
    if (Number.isFinite(Number(value))) cleanHolds[key] = Math.max(0, Math.floor(Number(value)));
  }
  const status = entry.status === 'cleared' || entry.status === 'failed' ? entry.status : 'playing';
  world.scenario = {
    id,
    kind: def.kind,
    stage: Math.min(Math.max(0, Math.floor(Number(entry.stage) || 0)), Math.max(0, base.stageIds.length - 1)),
    stageIds: stageIds.length === base.stageIds.length ? stageIds : base.stageIds,
    fork: typeof entry.fork === 'string' ? entry.fork : null,
    startedDay: Number(entry.startedDay) || 1,
    hours: Math.max(0, Number(entry.hours) || 0),
    totalHours: Math.max(0, Number(entry.totalHours) || 0),
    holds: cleanHolds,
    bonuses: Array.isArray(entry.bonuses) ? (entry.bonuses as unknown[]).filter((item): item is string => typeof item === 'string') : [],
    parMarks: Array.isArray(entry.parMarks)
      ? base.parMarks.map((_, index) => Boolean((entry.parMarks as unknown[])[index]))
      : base.parMarks,
    overtime: Array.isArray(entry.overtime)
      ? (entry.overtime as unknown[]).filter((item): item is number => Number.isInteger(item))
      : [],
    status,
    forkOpen: entry.forkOpen === true,
    rule: def.rule?.id ?? null,
    disasterHours: Math.max(0, Number(entry.disasterHours) || 0),
    ...(entry.daily && typeof entry.daily === 'object'
      ? {
          daily: {
            date: String((entry.daily as Record<string, unknown>).date ?? ''),
            seed: Number((entry.daily as Record<string, unknown>).seed) || 0,
            score: Math.max(0, Math.floor(Number((entry.daily as Record<string, unknown>).score) || 0)),
          },
        }
      : {}),
  };
  if (!world.scenario.stageIds.length) world.scenario = clone(world.scenario);
}
