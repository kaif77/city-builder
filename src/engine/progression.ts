import balance from '../data/balance.json';
import garbageData from '../data/garbage.json';
import junctionsData from '../data/junctions.json';
import landmarksData from '../data/landmarks.json';
import placedData from '../data/placedBuildings.json';
import policiesData from '../data/policies.json';
import powerData from '../data/power.json';
import progressionData from '../data/progression.json';
import roadsData from '../data/roads.json';
import servicesData from '../data/services.json';
import sewageData from '../data/sewage.json';
import waterData from '../data/water.json';
import type { ModeId, TerrainWorld } from './world';

/**
 * Stages, unlocks and the celebration — Phase 7, piece P-7.4
 * (`docs/specs/progression.md` §2, §3, §4, §5, §6, §9, §10, §15, §17, §19, §20).
 *
 * Two things live here and nothing else:
 *
 * 1. **The stage ladder** — seven milestones by population, our own names, from
 *    `src/data/progression.json`. A stage is a label and a celebration; it never gates anything.
 * 2. **The unlock list** — every card, road type, policy, utility and roundabout size the city has
 *    ever reached, kept in `progression.unlocked[]` so a city that shrinks never loses what it
 *    already earned. The gate itself stays each item's own `unlockResidents`; this list only
 *    remembers that the gate was passed.
 *
 * Tough multiplies every threshold by 1.25 once, here (§9). Sandbox is all-unlocked.
 */

export const PROGRESSION = progressionData;

export interface StageDef {
  id: string;
  nameKey: string;
  population: number;
  examplesKey: string;
}

export const STAGES = PROGRESSION.stages as StageDef[];

export interface ProgressionState {
  /** The stage id the city has reached. */
  stage: string;
  /** Keys of everything the city has unlocked; never removed. */
  unlocked: string[];
  /** Reward-gated items earned from scenarios and achievements (Phase 12 fills this). */
  rewards: string[];
}

/** One gated thing in the game, with the number that opens it. */
export interface Gate {
  key: string;
  nameKey: string;
  unlockResidents: number;
}

interface RawCard {
  id: string;
  nameKey?: string;
  unlockResidents?: number;
}

function gatesOf(prefix: string, list: RawCard[]): Gate[] {
  return list
    .filter((item) => typeof item.unlockResidents === 'number')
    .map((item) => ({
      key: `${prefix}:${item.id}`,
      nameKey: item.nameKey ?? item.id,
      unlockResidents: item.unlockResidents as number,
    }));
}

/**
 * Every gate in the game, read from the data files themselves — never a second list that can drift
 * from the panels. A new card with an `unlockResidents` number is picked up here automatically.
 */
export const GATES: Gate[] = [
  ...gatesOf('card', (servicesData.cards ?? []) as RawCard[]),
  ...gatesOf('placed', (placedData.cards ?? []) as RawCard[]),
  ...gatesOf('utility', [
    ...((powerData.cards ?? []) as RawCard[]),
    ...((waterData.cards ?? []) as RawCard[]),
    ...((sewageData.cards ?? []) as RawCard[]),
    ...((garbageData.cards ?? []) as RawCard[]),
  ]),
  ...gatesOf('landmark', (landmarksData.cards ?? []) as RawCard[]),
  ...gatesOf('road', (roadsData.types ?? []) as RawCard[]),
  ...gatesOf('policy', (policiesData.policies ?? []) as RawCard[]),
  ...gatesOf('roundabout', (junctionsData.roundabouts ?? []) as RawCard[]),
  // The two terrain forms share one approved gate (`terrain.unlock.hillMountainResidents`).
  ...(['hill', 'mountain'] as const).map((id) => ({
    key: `terrain:${id}`,
    nameKey: `terrain.tool.${id}`,
    unlockResidents: balance.terrain.unlock.hillMountainResidents,
  })),
];

const GATE_BY_KEY = new Map(GATES.map((gate) => [gate.key, gate]));

export function gateOf(key: string): Gate | undefined {
  return GATE_BY_KEY.get(key);
}

/** The threshold a stage needs, with the approved Tough × 1.25 applied once (§9). */
export function stageThreshold(stage: StageDef, mode: ModeId): number {
  if (mode === 'tough') return Math.round(stage.population * PROGRESSION.toughMultiplier);
  return stage.population;
}

/** The stage a population has reached. */
export function stageFor(population: number, mode: ModeId): StageDef {
  let found = STAGES[0];
  for (const stage of STAGES) {
    if (population >= stageThreshold(stage, mode)) found = stage;
  }
  return found;
}

export function stageIndex(id: string): number {
  const index = STAGES.findIndex((stage) => stage.id === id);
  return index < 0 ? 0 : index;
}

/** The next stage, or null at the top of the ladder. */
export function nextStage(id: string): StageDef | null {
  const index = stageIndex(id);
  return STAGES[index + 1] ?? null;
}

/** How far the city is towards its next stage, 0–1 (1 at the top of the ladder). */
export function stageProgress(population: number, mode: ModeId, current: StageDef = stageFor(population, mode)): number {
  const next = nextStage(current.id);
  if (!next) return 1;
  const from = stageThreshold(current, mode);
  const to = stageThreshold(next, mode);
  if (to <= from) return 1;
  return Math.min(1, Math.max(0, (population - from) / (to - from)));
}

/** A fresh progression block for a city of this size (a new city, or a save from before v15). */
export function seedProgression(population: number, mode: ModeId): ProgressionState {
  const stage = stageFor(population, mode);
  const unlocked = GATES.filter((gate) => population >= gate.unlockResidents).map((gate) => gate.key);
  return { stage: stage.id, unlocked, rewards: [] };
}

/** The progression block of a world, made on first use so an old save needs no migration step. */
export function progressionOf(world: TerrainWorld): ProgressionState {
  if (!world.progression) world.progression = seedProgression(world.population, world.meta.mode);
  return world.progression;
}

/**
 * Is this gated thing usable? Sandbox always; otherwise the list first (an unlock is never taken
 * back), then the item's own population gate.
 */
export function isUnlocked(world: TerrainWorld, key: string, unlockResidents: number): boolean {
  if (world.meta.mode === 'sandbox') return true;
  const state = progressionOf(world);
  if (state.unlocked.includes(key)) return true;
  return world.population >= unlockResidents;
}

/**
 * The population a tool's lock is measured against: today's people, or the biggest gate the city has
 * already passed. An unlock is never taken back, so a city that shrinks keeps its tools.
 */
export function gateResidents(world: TerrainWorld): number {
  const earned = new Set(progressionOf(world).unlocked);
  let most = world.population;
  for (const gate of GATES) {
    if (gate.unlockResidents > most && earned.has(gate.key)) most = gate.unlockResidents;
  }
  return most;
}

/**
 * The same question for a panel that only has plain numbers (no world): the list, the gate and the
 * mode. Kept here so a panel and the engine can never answer differently.
 */
export function isLocked(
  unlocked: readonly string[] | undefined,
  key: string,
  unlockResidents: number,
  residents: number,
  sandbox: boolean,
): boolean {
  if (sandbox) return false;
  if (unlocked?.includes(key)) return false;
  return residents < unlockResidents;
}

export interface ProgressionEvents {
  /** The stage the city reached today, or null. */
  stage: StageDef | null;
  /** The stage it left, or null. */
  from: StageDef | null;
  /** The gates that opened today, in data order. */
  unlocked: Gate[];
}

/**
 * One day of progression: record every gate the city has passed, and say when a stage is reached.
 * Called from the same daily pass as growth, so the clock is the only thing that can cause it.
 */
export function advanceProgression(world: TerrainWorld): ProgressionEvents {
  const state = progressionOf(world);
  const events: ProgressionEvents = { stage: null, from: null, unlocked: [] };

  const known = new Set(state.unlocked);
  const passed = Math.max(-1, ...GATES.filter((gate) => known.has(gate.key)).map((gate) => gate.unlockResidents));
  for (const gate of GATES) {
    if (world.population < gate.unlockResidents) continue;
    if (state.unlocked.includes(gate.key)) continue;
    state.unlocked.push(gate.key);
    // Something an update added below a gate the city passed long ago is recorded, not announced as news.
    if (gate.unlockResidents > passed) events.unlocked.push(gate);
  }

  const reached = stageFor(world.population, world.meta.mode);
  if (stageIndex(reached.id) > stageIndex(state.stage)) {
    events.from = STAGES[stageIndex(state.stage)];
    events.stage = reached;
    state.stage = reached.id;
  }
  return events;
}

/** The city card's numbers: the stage, the next one and how far along the city is. */
export function stageReport(world: TerrainWorld): {
  stage: StageDef;
  next: StageDef | null;
  threshold: number;
  nextThreshold: number | null;
  progress: number;
} {
  const state = progressionOf(world);
  const stage = STAGES[stageIndex(state.stage)];
  const next = nextStage(stage.id);
  return {
    stage,
    next,
    threshold: stageThreshold(stage, world.meta.mode),
    nextThreshold: next ? stageThreshold(next, world.meta.mode) : null,
    // From the stage the city holds: it moves up at midnight, and until then the way there is full, not empty.
    progress: stageProgress(world.population, world.meta.mode, stage),
  };
}

/** The names of the gates that opened, for the celebration card (at most `limit`). */
export function unlockedNames(gates: Gate[], limit = 4): string[] {
  return gates.slice(0, limit).map((gate) => gate.nameKey);
}
