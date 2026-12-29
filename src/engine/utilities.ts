import ideas from '../data/buildingIdeas.json';
import { applySavedStore } from './buildingIdeas';
import { decisionFactor, decisionKey } from './decisionEffects';
import { oldSaveWear, wearOutput } from './wear';
import { levelRubbish, plannedRubbish, rubbishCareRuns } from './growingCare';
import buildingData from '../data/buildings.json';
import garbageData from '../data/garbage.json';
import serviceData from '../data/services.json';
import pollutionData from '../data/pollution.json';
import trafficData from '../data/traffic.json';
import powerData from '../data/power.json';
import sewageData from '../data/sewage.json';
import waterData from '../data/water.json';
import type { Command } from './commands';
import { streetCellsOf } from './access';
import { fundingShare } from './funding';
import { savedBuiltWith, type BuiltWith } from './buildersState';
import { buildRefusal } from './ladder';
import { advanceWork, jobDone, lineNote, lineRefusal, notBegun, savedWork, syncBuilders, waitsForTeam, workRate, type Work } from './builders';
import { garbageShare } from './policies';
import type { BuildingRecord } from './buildings';
import { CELL_METERS, type ModeId, type TerrainWorld, type TileCoord } from './world';
import { possibleWeather, weatherEffectsOf, weatherOf, weatherAhead, type WeatherId, type WeatherState } from './weather';
import { congestionVersion, publishedCongestion } from './congestionState';
import { redoCheck } from './redoCheck';

/**
 * Utilities (Phase 4): power, water, sewage, garbage and the pollution grids.
 *
 * The rules live in `docs/specs/power.md`, `water.md`, `sewage.md`, `garbage.md` and
 * `pollution.md`; every number is in `src/data/*.json`. The owner's rule of 2026-11-17 is built
 * into all of it: **a utility never blocks a build**. A finished building with no power or water
 * sits inactive (`power.md` §20a); sewage is the delayed one (`sewage.md` §2).
 */

export type UtilityCategoryId = 'power' | 'water' | 'sewage' | 'garbage';

/** One row of a spec's variant table: a plant, a tower, an outfall, a landfill. */
export interface UtilityCard {
  id: string;
  categoryId: UtilityCategoryId;
  nameKey: string;
  w: number;
  d: number;
  cost: number;
  /** MW (power), K m³/day (water, sewage) or t/day (garbage). */
  output: number;
  upkeep: number;
  radiusTiles: number;
  unlockResidents: number;
  needs: string;
  /** It may stand in the water it needs, as long as one tile stays on the bank (play-test 20k: 55). */
  inWater?: boolean;
  look: string;
  airPollution?: number;
  groundPollution?: number;
  waterPollution?: number;
  storage?: number;
  reachOnly?: boolean;
  cityVolumePercent?: number;
}

const CARDS: UtilityCard[] = [
  ...(powerData.cards as UtilityCard[]),
  ...(waterData.cards as UtilityCard[]),
  ...(sewageData.cards as UtilityCard[]),
  ...(garbageData.cards as UtilityCard[]),
];

const CARD_BY_ID = new Map(CARDS.map((card) => [card.id, card]));

export const UTILITY_CATEGORIES: Array<{ id: UtilityCategoryId; nameKey: string }> = [
  { id: 'power', nameKey: 'utility.tab.power' },
  { id: 'water', nameKey: 'utility.tab.water' },
  { id: 'sewage', nameKey: 'utility.tab.sewage' },
  { id: 'garbage', nameKey: 'utility.tab.garbage' },
];

export function utilityCard(id: string): UtilityCard | undefined {
  return CARD_BY_ID.get(id);
}

export function utilityCards(categoryId: string | null | undefined): UtilityCard[] {
  if (!categoryId) return [];
  return CARDS.filter((card) => card.categoryId === categoryId);
}

export const POWER_PLACE_TOOL = 'utility';
export const POWER_LINE_TOOL = 'powerLine';

export type UtilityState = 'constructing' | 'waitingRoad' | 'running' | 'broken';

export interface UtilityRecord extends BuiltWith {
  id: string;
  cardId: string;
  categoryId: UtilityCategoryId;
  nameKey: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  cells: TileCoord[];
  state: UtilityState;
  daysLeft: number;
  builtDay: number;
  paid: number;
  /** Landfill only: tonnes stored. */
  stored: number;
  /** Days of wear since it was new or repaired (wear.ts); a missing one is new. */
  wear?: number;
  /** A power store beside the plant (buildingIdeas.ts): MWh in it, and what it gives this hour. */
  store?: { charge: number; giving: number };
  /** A repair the builders are working on (builders.ts). */
  work?: Work;
}

/** A stretch of power line over empty land (its cells are conductors, never roads). */
export interface PowerLine {
  id: string;
  cells: TileCoord[];
  builtDay: number;
  paid: number;
}

/** A utility building and its cells are worked out again on load, so only the rectangle is saved. */
export type SavedUtility = Omit<UtilityRecord, 'cells'>;

export const UTILITY_RULES = {
  lineCostPerTile: powerData.lineCostPerTile,
  lineUpkeepPerTile: powerData.lineUpkeepPerTile,
  maxLineCells: powerData.maxSegmentCells,
  constructionDays: powerData.constructionDays,
  windSwingPercent: powerData.wind.swingPercent,
  sewageShareOfWater: sewageData.sewageShareOfWater,
  noSewageHappiness: sewageData.noSewage.happinessPenalty,
  noSewageEmptyDays: sewageData.noSewage.emptyAfterDays,
  garbagePerPerson: garbageData.perPersonPerDayTonnes,
  garbagePerJob: garbageData.perJobPerDayTonnes,
  landfillFullPercent: garbageData.fullWarnPercent,
} as const;

export const UTILITY_USE = {
  powerPerResident: buildingData.utilityUse.powerPerResident,
  powerPerJob: buildingData.utilityUse.powerPerJob,
  waterPerResident: buildingData.utilityUse.waterPerResident,
  waterPerJob: buildingData.utilityUse.waterPerJob,
} as const;

function cellsOf(x0: number, z0: number, x1: number, z1: number): TileCoord[] {
  const cells: TileCoord[] = [];
  for (let z = z0; z <= z1; z += 1) {
    for (let x = x0; x <= x1; x += 1) cells.push({ x, z });
  }
  return cells;
}

/** Round to whole coins, so every price the panel shows is the price charged. */
export function roundMoney(value: number): number {
  return Math.round(value);
}

// ---------------------------------------------------------------------------
// Placement
// ---------------------------------------------------------------------------

export interface UtilityPlan {
  card: UtilityCard;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  tiles: TileCoord[];
  price: number;
  allowed: boolean;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
  /** Allowed, but worth saying: this plant will not work until a road reaches it. */
  warningKey?: string;
}

export interface UtilityPlaceOptions {
  /** Put in the place of this plant, whose price counts towards the new one. */
  replaces?: { id: string; worth: number };
  mode: ModeId;
  money: number | null;
  residents: number;
  day: number;
}

/** A cell is wet when it holds water. */
function anyWater(world: TerrainWorld, tiles: TileCoord[]): boolean {
  return tiles.some((cell) => world.isWater(cell.x, cell.z));
}

/** True when the footprint touches a water body (4-neighbours or the cell itself). */
function touchesWater(world: TerrainWorld, tiles: TileCoord[]): boolean {
  for (const cell of tiles) {
    if (world.isWater(cell.x, cell.z)) return true;
    if (world.isWater(cell.x - 1, cell.z)) return true;
    if (world.isWater(cell.x + 1, cell.z)) return true;
    if (world.isWater(cell.x, cell.z - 1)) return true;
    if (world.isWater(cell.x, cell.z + 1)) return true;
  }
  return false;
}

function needsKey(card: UtilityCard): string | null {
  if (card.categoryId === 'power') return 'msg.power.needsRiver';
  if (card.categoryId === 'sewage') return 'msg.sewage.needsWater';
  return 'msg.water.needsWater';
}

/**
 * What one click would put down, and why not when it cannot. Every utility, like every other
 * build tool, is checked before the click so the footprint is green or red with a reason.
 *
 * A utility never refuses because of the city's other utilities, and none of them asks for a road:
 * a plant with no street still builds (it just waits for one), exactly like a building.
 */
export function planUtilityPlacement(
  world: TerrainWorld,
  cardId: string,
  tile: TileCoord,
  options: UtilityPlaceOptions,
): UtilityPlan | null {
  const card = CARD_BY_ID.get(cardId);
  if (!card) return null;
  const x0 = tile.x;
  const z0 = tile.z;
  const x1 = tile.x + card.w - 1;
  const z1 = tile.z + card.d - 1;
  const tiles = x1 < world.size && z1 < world.size ? cellsOf(x0, z0, x1, z1) : [];
  const free = options.mode === 'sandbox' || options.money === null;
  const price = free ? 0 : roundMoney(Math.max(0, card.cost - (options.replaces?.worth ?? 0)));
  const plan: UtilityPlan = {
    card,
    x0,
    z0,
    x1,
    z1,
    tiles,
    price,
    allowed: false,
    reasonKey: null,
  };

  if (tiles.length === 0 || !world.inBounds(x0, z0) || !world.inBounds(x1, z1)) {
    return { ...plan, reasonKey: 'msg.place.outside' };
  }

  // Site rules from the spec's "Needs" column, checked before the generic ones so the player
  // hears the useful reason first.
  if (card.needs === 'water') {
    if (!touchesWater(world, tiles)) return { ...plan, reasonKey: needsKey(card) };
    if (!card.inWater && anyWater(world, tiles)) return { ...plan, reasonKey: 'msg.place.water' };
    if (tiles.every((cell) => world.isWater(cell.x, cell.z))) return { ...plan, reasonKey: 'msg.power.damBank' };
  } else {
    if (anyWater(world, tiles)) return { ...plan, reasonKey: 'msg.place.water' };
  }

  if (card.needs === 'groundwater') {
    const rock = tiles.some((cell) => world.typeAt(cell.x, cell.z).id === 'rock');
    if (rock) return { ...plan, reasonKey: 'msg.water.noGroundwater' };
  }

  if (card.needs === 'flat') {
    const maxSlope = card.categoryId === 'garbage' ? 20 : 3;
    if (tiles.some((cell) => world.slopePercent(cell.x, cell.z) > maxSlope)) {
      return {
        ...plan,
        reasonKey: card.categoryId === 'garbage' ? 'msg.garbage.landfillSite' : 'msg.place.tooSteep',
      };
    }
  }

  const blocked = tiles.filter(
    (cell) => (world.occupantAt(cell.x, cell.z) && world.occupantAt(cell.x, cell.z)?.id !== options.replaces?.id) || world.roadCells.has(world.cellIndex(cell.x, cell.z)),
  );
  if (blocked.length > 0) {
    const first = blocked[0];
    const occupant = world.occupantAt(first.x, first.z);
    const name = occupant?.nameKey ?? 'map.blocker.road';
    // "and N more" counts other things in the way, not the other tiles of the same building.
    const things = new Set(
      blocked.map((cell) => world.occupantKeyAt(cell.x, cell.z) ?? 'road'),
    );
    const more = things.size - 1;
    return {
      ...plan,
      reasonKey: more > 0 ? 'msg.place.blockedMore' : 'msg.place.blocked',
      reasonVars: more > 0 ? { name, n: more } : { name },
    };
  }

  if (options.mode !== 'sandbox' && options.residents < card.unlockResidents) {
    return { ...plan, reasonKey: 'msg.lock.population', reasonVars: { n: card.unlockResidents } };
  }
  // A plant is a new build like any other, so the failure ladder refuses it in the red (P-5.8).
  const refusal = free ? null : buildRefusal(world, options.money, price);
  if (refusal) return { ...plan, reasonKey: refusal, reasonVars: { cost: price } };
  // A plant put in the place of another goes before the line, like a repair.
  const line = options.replaces ? null : lineRefusal(world, card.id);
  if (line) return { ...plan, reasonKey: line.key, reasonVars: line.vars };

  return { ...plan, allowed: true, warningKey: roadNear(world, tiles) ? lineNote(world, card.id) : 'msg.utility.noRoad' };
}

/** True when a road cell lies beside (8-neighbour) the footprint. */
export function roadNear(world: TerrainWorld, tiles: TileCoord[]): boolean {
  for (const cell of tiles) {
    for (let dz = -1; dz <= 1; dz += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const x = cell.x + dx;
        const z = cell.z + dz;
        if (world.inBounds(x, z) && world.roadCells.has(world.cellIndex(x, z))) return true;
      }
    }
  }
  return false;
}

/** Place a utility building: its record, its cells, the charge and one undo step. */
export function placeUtilityCommand(
  world: TerrainWorld,
  plan: UtilityPlan,
  options: { day: number },
): Command | null {
  if (!plan.allowed || plan.tiles.length === 0) return null;
  const id = `u${world.nextUtilityId}`;
  world.nextUtilityId += 1;
  const cells = plan.tiles.map((cell) => ({ ...cell }));
  const record: UtilityRecord = {
    id,
    cardId: plan.card.id,
    categoryId: plan.card.categoryId,
    nameKey: plan.card.nameKey,
    x0: plan.x0,
    z0: plan.z0,
    x1: plan.x1,
    z1: plan.z1,
    cells,
    state: 'constructing',
    daysLeft: UTILITY_RULES.constructionDays,
    builtDay: options.day,
    paid: plan.price,
    stored: 0,
    wear: 0,
  };
  const pay = (sign: 1 | -1) => {
    if (world.treasury === null || plan.price === 0) return;
    world.treasury = Math.round((world.treasury - sign * plan.price) * 100) / 100;
  };
  return {
    labelKey: 'cmd.utility',
    moneyDelta: -plan.price,
    canUndo: () => ({ ok: true }),
    canRedo: () => redoCheck(world, cells, plan.price),
    do: () => {
      world.utilities = [...world.utilities, record];
      for (const cell of cells) world.addBuildingCell(cell.x, cell.z, record.nameKey, id);
      world.markCellsDirty(cells);
      world.touchUtilities();
      pay(1);
    },
    undo: () => {
      world.utilities = world.utilities.filter((item) => item.id !== id);
      for (const cell of cells) world.removeBuildingCell(cell.x, cell.z);
      world.markCellsDirty(cells);
      world.touchUtilities();
      pay(-1);
    },
  };
}

/** Bulldoze a utility: the same-day refund rule, one undo step (bulldoze-undo.md). */
export function bulldozeUtilityCommand(
  world: TerrainWorld,
  record: UtilityRecord,
  options: { day: number },
): Command {
  const cells = record.cells.map((cell) => ({ ...cell }));
  const sameDay = options.day === record.builtDay || notBegun(world, record.id);
  const refund = world.treasury === null ? 0 : Math.round(record.paid * (sameDay ? 1 : 0.5));
  return {
    labelKey: 'cmd.bulldoze',
    moneyDelta: refund,
    canUndo: () => ({ ok: true }),
    do: () => {
      world.utilities = world.utilities.filter((item) => item.id !== record.id);
      for (const cell of cells) world.removeBuildingCell(cell.x, cell.z);
      world.markCellsDirty(cells);
      world.touchUtilities();
      if (world.treasury !== null) world.treasury = Math.round((world.treasury + refund) * 100) / 100;
    },
    undo: () => {
      world.utilities = [...world.utilities, record];
      for (const cell of cells) world.addBuildingCell(cell.x, cell.z, record.nameKey, record.id);
      world.markCellsDirty(cells);
      world.touchUtilities();
      if (world.treasury !== null) world.treasury = Math.round((world.treasury - refund) * 100) / 100;
    },
  };
}

/**
 * One day of utility work: construction finishes (it never waits for power), then a finished plant
 * is Running when a road reaches it and WaitingRoad when it is not.
 */
export function advanceUtilities(world: TerrainWorld, days: number): UtilityRecord[] {
  if (!Number.isFinite(days) || days <= 0) return [];
  const finished: UtilityRecord[] = [];
  syncBuilders(world);
  advanceWork(world, world.utilities, days, (record) => {
    record.wear = 0;
    if (record.state === 'broken') record.state = roadNear(world, record.cells) ? 'running' : 'waitingRoad';
    world.markCellsDirty(record.cells);
    world.touchUtilities();
  });
  for (const record of world.utilities) {
    if (record.state === 'constructing') {
      if (waitsForTeam(world, record.id)) continue;
      record.daysLeft = Math.max(0, record.daysLeft - days * workRate(world, record));
      if (record.daysLeft > 0) continue;
      jobDone(world, record.id, record);
      record.state = roadNear(world, record.cells) ? 'running' : 'waitingRoad';
      finished.push(record);
      world.touchUtilities();
      continue;
    }
    if (record.state === 'waitingRoad' && roadNear(world, record.cells)) {
      record.state = 'running';
      world.touchUtilities();
    }
  }
  return finished;
}

/**
 * Start every finished plant that has a road beside it now. Asked after each road edit, so a plant joined
 * while the game is paused stops saying "no road" at once (play-test 20k: 50). True when one started.
 */
export function startJoinedPlants(world: TerrainWorld): boolean {
  let started = false;
  for (const record of world.utilities) {
    if (record.state !== 'waitingRoad' || !roadNear(world, record.cells)) continue;
    record.state = 'running';
    started = true;
  }
  if (started) world.touchUtilities();
  return started;
}

// ---------------------------------------------------------------------------
// Power lines
// ---------------------------------------------------------------------------

export interface LinePlan {
  cells: TileCoord[];
  price: number;
  allowed: boolean;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
  /** Cells that already carry a line (they cost nothing and change nothing). */
  existing: number;
}

/** A straight line of cells from `a` to `b`, corner-to-corner (Bresenham). */
export function lineCells(a: TileCoord, b: TileCoord): TileCoord[] {
  const cells: TileCoord[] = [];
  let x = a.x;
  let z = a.z;
  const dx = Math.abs(b.x - a.x);
  const dz = Math.abs(b.z - a.z);
  const sx = a.x < b.x ? 1 : -1;
  const sz = a.z < b.z ? 1 : -1;
  let err = dx - dz;
  for (let guard = 0; guard < 4096; guard += 1) {
    cells.push({ x, z });
    if (x === b.x && z === b.z) break;
    const e2 = err * 2;
    if (e2 > -dz) {
      err -= dz;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      z += sz;
    }
  }
  return cells;
}

/** What a power-line drag would build: a straight run of pylons over empty land. */
export function planPowerLine(
  world: TerrainWorld,
  a: TileCoord,
  b: TileCoord,
  options: { mode: ModeId; money: number | null },
): LinePlan {
  const cells = lineCells(a, b);
  const free = options.mode === 'sandbox' || options.money === null;
  const plan: LinePlan = { cells, price: 0, allowed: false, reasonKey: null, existing: 0 };
  if (!world.inBounds(a.x, a.z) || !world.inBounds(b.x, b.z)) {
    return { ...plan, reasonKey: 'msg.place.outside' };
  }
  if (cells.length > UTILITY_RULES.maxLineCells) {
    return { ...plan, reasonKey: 'msg.power.lineTooLong' };
  }
  const before = new Set(world.powerLines.flatMap((line) => line.cells.map((cell) => `${cell.x},${cell.z}`)));
  let fresh = 0;
  for (const cell of cells) {
    // A pylon may cross water and grass, but never a building or a prop.
    const occupant = world.occupantAt(cell.x, cell.z);
    if (occupant) {
      return {
        ...plan,
        allowed: false,
        reasonKey: 'msg.place.blocked',
        reasonVars: { name: occupant.nameKey },
      };
    }
    if (!before.has(`${cell.x},${cell.z}`)) fresh += 1;
  }
  const price = free ? 0 : roundMoney(fresh * UTILITY_RULES.lineCostPerTile);
  const refusal = free ? null : buildRefusal(world, options.money, price);
  if (refusal) return { ...plan, price, reasonKey: refusal, reasonVars: { cost: price } };
  return { ...plan, price, allowed: fresh > 0, existing: cells.length - fresh, reasonKey: fresh > 0 ? null : 'msg.power.lineExists' };
}

/** Build a power line in one undo step. */
export function buildPowerLineCommand(world: TerrainWorld, plan: LinePlan, options: { day: number }): Command | null {
  if (!plan.allowed) return null;
  const known = new Set(world.powerLines.flatMap((line) => line.cells.map((cell) => `${cell.x},${cell.z}`)));
  const cells = plan.cells.map((cell) => ({ ...cell })).filter((cell) => !known.has(`${cell.x},${cell.z}`));
  if (cells.length === 0) return null;
  const line: PowerLine = { id: `l${world.nextLineId}`, cells, builtDay: options.day, paid: plan.price };
  world.nextLineId += 1;
  const pay = (sign: 1 | -1) => {
    if (world.treasury === null || plan.price === 0) return;
    world.treasury = Math.round((world.treasury - sign * plan.price) * 100) / 100;
  };
  return {
    labelKey: 'cmd.powerLine',
    moneyDelta: -plan.price,
    canUndo: () => ({ ok: true }),
    canRedo: () => redoCheck(world, [], plan.price),
    do: () => {
      world.powerLines = [...world.powerLines, line];
      world.touchUtilities();
      pay(1);
    },
    undo: () => {
      world.powerLines = world.powerLines.filter((item) => item.id !== line.id);
      world.touchUtilities();
      pay(-1);
    },
  };
}

// ---------------------------------------------------------------------------
// The solver
// ---------------------------------------------------------------------------

export interface KindReport {
  supply: number;
  demand: number;
  /** Buildings this utility does not serve. */
  unserved: string[];
  /** The ones of those a plant does reach: they wait only because it is full. */
  waiting: string[];
  /** Connected networks (power/water only). */
  networks: number;
  /**
   * Power and water: how each road cell stands (`ROAD_OK` reached with enough supply, `ROAD_SHORT` reached
   * but the network is short, `ROAD_NONE` a road beside a building that no source reaches). Cells with
   * nothing to say are absent. The map layer paints it so a player sees WHERE supply stops.
   */
  roads?: Map<number, number>;
}

export const ROAD_OK = 0;
export const ROAD_SHORT = 1;
export const ROAD_NONE = 2;

export interface BuildingSupply {
  power: boolean;
  water: boolean;
  sewage: boolean;
  garbage: boolean;
  /** No power or no water: the building is built but works not at all. */
  inactive: boolean;
}

export interface GarbageReport {
  produced: number;
  collected: number;
  capacity: number;
  unserved: string[];
  /** The ones of those a truck could reach: the sites are full for the day. */
  waiting: string[];
  /** Days before the first landfill is full (`null` when nothing is filling). */
  daysToFull: number | null;
  storageLeft: number;
  storageTotal: number;
}

export interface UtilityReport {
  power: KindReport;
  water: KindReport;
  sewage: KindReport;
  garbage: GarbageReport;
  byBuilding: Record<string, BuildingSupply>;
  missing: { power: number; water: number; sewage: number; garbage: number; total: number };
  /** Every building that is missing at least one utility. */
  affected: string[];
  /** Every finished building that lacks any of the four, garbage included: the HUD count and the map pins. */
  attention: string[];
  /** Intakes whose water is dirty (an outfall is close in the same water body). */
  dirtySources: string[];
}

class Disjoint {
  private readonly parent: Int32Array;

  constructor(size: number) {
    this.parent = new Int32Array(size);
    for (let i = 0; i < size; i += 1) this.parent[i] = i;
  }

  find(a: number): number {
    let root = a;
    while (this.parent[root] !== root) root = this.parent[root];
    let node = a;
    while (this.parent[node] !== node) {
      const next = this.parent[node];
      this.parent[node] = root;
      node = next;
    }
    return root;
  }

  union(a: number, b: number): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent[rb] = ra;
  }
}

/** Road cell → road type id, read from the graph's own claimed cells. */
function roadTypeByCell(world: TerrainWorld): Map<number, string> {
  const map = new Map<number, string>();
  for (const edge of world.roads.edges.values()) {
    for (const index of edge.cells) if (!map.has(index)) map.set(index, edge.typeId);
  }
  return map;
}

function demandPower(building: BuildingRecord): number {
  return building.capacity * (building.typeId === 'homes' ? UTILITY_USE.powerPerResident : UTILITY_USE.powerPerJob);
}

function demandWater(building: BuildingRecord): number {
  return building.capacity * (building.typeId === 'homes' ? UTILITY_USE.waterPerResident : UTILITY_USE.waterPerJob);
}

/**
 * How much rubbish a building puts out. The Recycling programme's 25 % cut (P-5.6) scales it, so
 * the landfill lasts longer and fewer trucks are needed for the same city.
 */
function demandGarbage(world: TerrainWorld, building: BuildingRecord): number {
  const perPerson = building.typeId === 'homes' ? UTILITY_RULES.garbagePerPerson : UTILITY_RULES.garbagePerJob;
  return building.capacity * perPerson * garbageShare(world) * levelRubbish(world, building);
}

/** Tonnes a day once higher levels count, and what the trucks can take: the warning looks ahead with it. */
export function rubbishAhead(world: TerrainWorld): { made: number; capacity: number } {
  const real = rubbishCareRuns(world);
  const made = demandBuildings(world).reduce((sum, item) => sum + demandGarbage(world, item) * (real ? 1 : plannedRubbish(item)), 0);
  return { made, capacity: solveUtilities(world).garbage.capacity };
}

/** Buildings that a utility serves: finished, and not a utility building itself. */
function demandBuildings(world: TerrainWorld): BuildingRecord[] {
  return world.buildings.filter((building) => building.state === 'built');
}

/**
 * Who is served first when there is not enough (owner decision 2026-12-28): the building that opened
 * first. A building that works is never switched off because a newer one was built, wherever it stands.
 */
function oldestFirst(a: BuildingRecord, b: BuildingRecord): number {
  return (a.builtDay || 0) - (b.builtDay || 0);
}

/**
 * Hand out `available` in the order given and return who has to wait. It is a queue: once one building
 * waits, so do all after it. Letting a small newer one slip past would switch it off again as soon as a
 * new plant could carry the big one in front.
 */
function queueFor<T>(list: readonly T[], available: number, need: (item: T) => number): { waiting: T[]; used: number } {
  let used = 0;
  for (let i = 0; i < list.length; i += 1) {
    const want = need(list[i]);
    if (used + want > available + 1e-9) return { waiting: list.slice(i), used };
    used += want;
  }
  return { waiting: [], used };
}

interface SourceEntry {
  record: UtilityRecord;
  card: UtilityCard;
  /** Output after weather and daylight (power) — recomputed each solve. */
  output: number;
}

function runningSources(world: TerrainWorld, categoryId: UtilityCategoryId): SourceEntry[] {
  // The utility service's funding scales every plant's output (P-5.3): at 50 % a plant puts out
  // half, so the farthest buildings on its network lose their supply first (spec §2).
  const share = fundingShare(world.economy?.funding, 'utilities');
  // Seasons & weather (§2): the sun and the wind scale a plant's output. A clear day is × 1.
  const weather = weatherEffectsOf(weatherOf(world));
  const drought = categoryId === 'water' ? decisionFactor(world, 'waterMade') : 1;
  const out: SourceEntry[] = [];
  for (const record of world.utilities) {
    if (record.categoryId !== categoryId) continue;
    if (record.state !== 'running') continue;
    const card = CARD_BY_ID.get(record.cardId);
    if (!card) continue;
    // Every other plant is unaffected, so an old city reads exactly as it did.
    const natural = card.look === 'turbine' ? weather.wind : card.look === 'solar' ? weather.solar : 1;
    out.push({ record, card, output: card.output * share * natural * drought * wearOutput(record) + (record.store?.giving ?? 0) });
  }
  return out;
}

/**
 * What the running power plants make in ordinary weather and in the worst weather this city gets: fog
 * slows turbines and dark skies dim solar farms, which otherwise looks like a fault to the player.
 */
export function powerByWeather(world: TerrainWorld): { normal: number; worst: number } {
  return {
    normal: powerUnderSky(world, { wind: 1, solar: 1 }),
    worst: Math.min(...possibleWeather(weatherOf(world)).map((sky) => powerUnderSky(world, sky))),
  };
}

/** What the running power plants make under one kind of sky. */
function powerUnderSky(world: TerrainWorld, sky: { wind: number; solar: number }): number {
  const share = fundingShare(world.economy?.funding, 'utilities');
  return world.utilities.reduce((sum, record) => {
    const card = record.categoryId === 'power' && record.state === 'running' ? CARD_BY_ID.get(record.cardId) : undefined;
    if (!card) return sum;
    return sum + card.output * wearOutput(record) * share * (card.look === 'turbine' ? sky.wind : card.look === 'solar' ? sky.solar : 1);
  }, 0);
}

/** What the power stores can give for a whole day with what is in them now. */
function storeHelp(world: TerrainWorld): number {
  return world.utilities.reduce((sum, { store, state, cardId }) => (store && state === 'running' ? sum + Math.min(store.charge / 24, (CARD_BY_ID.get(cardId)?.output ?? 0) * ideas.powerStore.giveShare) : sum), 0);
}

export interface PowerForecast {
  weather: WeatherId;
  /** What the city needs now, and what it will need and make tomorrow, in MW. */
  needNow: number;
  need: number;
  made: number;
  /** Tomorrow is colder than today, so the same buildings ask for more. */
  colder: boolean;
}

/** The power of a coming day in that day's weather, for the city as it stands (play-test 20k: 120). */
export function powerAhead(world: TerrainWorld, day: number, ahead: number): PowerForecast {
  return powerUnderWeather(world, weatherAhead(world, day, ahead));
}

export function powerTomorrow(world: TerrainWorld, day: number): PowerForecast {
  return powerAhead(world, day, 1);
}

/** What the city would need and make under one weather. */
export function powerUnderWeather(world: TerrainWorld, next: WeatherState): PowerForecast {
  const sky = weatherEffectsOf(next);
  const today = weatherEffectsOf(weatherOf(world));
  const needNow = solveUtilities(world).power.demand;
  return { weather: next.state, needNow, need: (needNow / today.heating) * sky.heating, made: powerUnderSky(world, sky) + storeHelp(world), colder: sky.heating > today.heating };
}

/** Isolation among conductor cells: roads always conduct; power lines conduct only for power. */
function conductorNetwork(world: TerrainWorld, withLines: boolean): { dsu: Disjoint; isCell: Uint8Array; count: number } {
  const size = world.size;
  const n = size * size;
  const isCell = new Uint8Array(n);
  for (const index of world.roadCells) isCell[index] = 1;
  if (withLines) {
    for (const line of world.powerLines) {
      for (const cell of line.cells) {
        if (world.inBounds(cell.x, cell.z)) isCell[world.cellIndex(cell.x, cell.z)] = 1;
      }
    }
  }
  // Source nodes live past the cells, so the set needs room for both (a source joins the
  // conductor cells it reaches; without the extra room its node would fall outside the array).
  const dsu = new Disjoint(n + 256);
  let count = 0;
  for (let index = 0; index < n; index += 1) {
    if (!isCell[index]) continue;
    count += 1;
    const x = index % size;
    const z = (index - x) / size;
    if (x + 1 < size && isCell[index + 1]) dsu.union(index, index + 1);
    if (z + 1 < size && isCell[index + size]) dsu.union(index, index + size);
  }
  return { dsu, isCell, count };
}

/** Cells of a circle round a unit's footprint, clipped to the map. */
function reachCells(world: TerrainWorld, record: UtilityRecord, radius: number): number[] {
  const out: number[] = [];
  const cx = (record.x0 + record.x1) / 2;
  const cz = (record.z0 + record.z1) / 2;
  const r = radius + Math.max(record.x1 - record.x0, record.z1 - record.z0) / 2;
  const x0 = Math.max(0, Math.floor(cx - r));
  const x1 = Math.min(world.size - 1, Math.ceil(cx + r));
  const z0 = Math.max(0, Math.floor(cz - r));
  const z1 = Math.min(world.size - 1, Math.ceil(cz + r));
  for (let z = z0; z <= z1; z += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const dx = x + 0.5 - (cx + (record.x1 - record.x0 + 1) / 2);
      const dz = z + 0.5 - (cz + (record.z1 - record.z0 + 1) / 2);
      if (Math.hypot(dx, dz) <= r) out.push(z * world.size + x);
    }
  }
  return out;
}

/** The tiles inside a plant's circle, for the map. */
export function reachCellsOf(world: TerrainWorld, record: UtilityRecord, radius: number): TileCoord[] {
  return reachCells(world, record, radius).map((index) => world.cellFromIndex(index));
}

/** A building's cells are in a unit's own square neighbourhood, so a plant covers its own site. */
export function inReach(record: UtilityRecord, building: BuildingRecord, radius: number): boolean {
  const cx = (record.x0 + record.x1 + 1) / 2;
  const cz = (record.z0 + record.z1 + 1) / 2;
  for (const cell of building.cells) {
    if (Math.hypot(cell.x + 0.5 - cx, cell.z + 0.5 - cz) <= radius) return true;
  }
  return false;
}

function centreOf(record: { x0: number; z0: number; x1: number; z1: number }): { x: number; z: number } {
  return { x: (record.x0 + record.x1 + 1) / 2, z: (record.z0 + record.z1 + 1) / 2 };
}

function distanceToRecord(record: UtilityRecord, building: BuildingRecord): number {
  const cx = (record.x0 + record.x1 + 1) / 2;
  const cz = (record.z0 + record.z1 + 1) / 2;
  let best = Infinity;
  for (const cell of building.cells) {
    best = Math.min(best, Math.hypot(cell.x + 0.5 - cx, cell.z + 0.5 - cz));
  }
  return best;
}

/** Cells that may carry a pipe or cable to a building: those round its footprint, and the street its lot is on. */
function ringCells(world: TerrainWorld, building: BuildingRecord): number[] {
  const out: number[] = [];
  for (let z = building.z0 - 1; z <= building.z1 + 1; z += 1) {
    for (let x = building.x0 - 1; x <= building.x1 + 1; x += 1) {
      if (!world.inBounds(x, z)) continue;
      if (x >= building.x0 && x <= building.x1 && z >= building.z0 && z <= building.z1) continue;
      out.push(world.cellIndex(x, z));
    }
  }
  for (const cell of streetCellsOf(world, building)) out.push(world.cellIndex(cell.x, cell.z));
  return out;
}

/**
 * Solve one network kind (power or water).
 *
 * A building is served when it stands inside a source's own circle, or when a road (or, for power,
 * a power line) beside it reaches a source's circle. Supply is shared inside each connected network;
 * when a network is short, its newest buildings wait (spec §2, `oldestFirst`).
 */
function solveKind(world: TerrainWorld, categoryId: UtilityCategoryId): KindReport {
  const withLines = categoryId === 'power';
  const { dsu, isCell } = conductorNetwork(world, withLines);
  const sources = runningSources(world, categoryId);
  const n = world.size * world.size;
  const injected = new Uint8Array(n);
  const sourceNode = (index: number) => n + index;

  // Join each source to the conductor cells it reaches, and to the buildings it covers directly.
  for (let s = 0; s < sources.length; s += 1) {
    const { record, card } = sources[s];
    for (const index of reachCells(world, record, card.radiusTiles)) {
      if (!isCell[index]) continue;
      dsu.union(index, sourceNode(s));
      injected[index] = 1;
    }
    // Two units whose circles overlap are one network (one network, not two).
    for (let t = s + 1; t < sources.length; t += 1) {
      const other = sources[t];
      const a = centreOf(record);
      const b = centreOf(other.record);
      if (Math.hypot(a.x - b.x, a.z - b.z) <= card.radiusTiles + other.card.radiusTiles) {
        dsu.union(sourceNode(s), sourceNode(t));
      }
    }
  }

  // Substations (reachOnly) carry a network they touch out to their own circle.
  for (let pass = 0; pass < 2; pass += 1) {
    for (let s = 0; s < sources.length; s += 1) {
      const { record, card } = sources[s];
      if (!card.reachOnly) continue;
      const cells = reachCells(world, record, card.radiusTiles);
      const touched = cells.filter((index) => isCell[index] && injected[index] === 1);
      if (touched.length === 0) continue;
      const root = dsu.find(touched[0]);
      for (const index of touched) dsu.union(root, index);
      for (const index of cells) {
        if (!isCell[index]) continue;
        dsu.union(root, index);
        injected[index] = 1;
      }
    }
  }

  // Distance through the conductor network from its own source(s), per network root.
  const distance = new Map<number, Map<number, number>>();
  const fieldFor = (root: number): Map<number, number> => {
    const cached = distance.get(root);
    if (cached) return cached;
    const field = new Map<number, number>();
    const queue: number[] = [];
    for (let index = 0; index < n; index += 1) {
      if (injected[index] === 1 && isCell[index] && dsu.find(index) === root) {
        field.set(index, 0);
        queue.push(index);
      }
    }
    for (let head = 0; head < queue.length; head += 1) {
      const index = queue[head];
      const d = field.get(index) as number;
      const x = index % world.size;
      const z = (index - x) / world.size;
      const push = (next: number) => {
        if (next < 0 || next >= n) return;
        if (!isCell[next] || dsu.find(next) !== root) return;
        if (field.has(next)) return;
        field.set(next, d + 1);
        queue.push(next);
      };
      if (x > 0) push(index - 1);
      if (x + 1 < world.size) push(index + 1);
      if (z > 0) push(index - world.size);
      if (z + 1 < world.size) push(index + world.size);
    }
    distance.set(root, field);
    return field;
  };

  interface Entry {
    building: BuildingRecord;
    root: number;
    d: number;
    /** Direct circle coverage: the building does not need a road at all. */
    direct: UtilityRecord | null;
  }
  const entries: Entry[] = [];
  const buildings = demandBuildings(world);

  for (const building of buildings) {
    let direct: UtilityRecord | null = null;
    let directD = Infinity;
    for (const { record, card } of sources) {
      if (card.radiusTiles <= 0) continue;
      if (!inReach(record, building, card.radiusTiles)) continue;
      const d = distanceToRecord(record, building);
      if (d < directD) {
        direct = record;
        directD = d;
      }
    }
    if (direct) {
      const index = sources.findIndex((entry) => entry.record.id === direct?.id);
      entries.push({ building, root: dsu.find(sourceNode(index)), d: directD, direct });
      continue;
    }
    let best: { root: number; d: number } | null = null;
    for (const index of ringCells(world, building)) {
      if (!isCell[index]) continue;
      const root = dsu.find(index);
      if (!injected[index] && !hasInjection(fieldFor, root)) continue;
      const field = fieldFor(root);
      const d = (field.get(index) ?? Infinity) + 1;
      if (!best || d < best.d) best = { root, d };
    }
    entries.push({ building, root: best ? best.root : -1, d: best ? best.d : Infinity, direct: null });
  }

  // Supply per network root, shared by everything on it.
  const supplyByRoot = new Map<number, number>();
  for (let s = 0; s < sources.length; s += 1) {
    const { card, output } = sources[s];
    const root = dsu.find(sourceNode(s));
    supplyByRoot.set(root, (supplyByRoot.get(root) ?? 0) + (card.reachOnly ? 0 : output));
  }

  const byRoot = new Map<number, Entry[]>();
  const unserved: string[] = [];
  const waiting: string[] = [];
  for (const entry of entries) {
    if (entry.root < 0 || !Number.isFinite(entry.d)) {
      unserved.push(entry.building.id);
      continue;
    }
    const list = byRoot.get(entry.root) ?? [];
    list.push(entry);
    byRoot.set(entry.root, list);
  }

  let supply = 0;
  for (const value of supplyByRoot.values()) supply += value;
  // §19: snow adds a heating load, so every power consumer asks for 10 % more while it lies.
  // People who save water in a dry summer ask for less.
  const heating = categoryId === 'power' ? weatherEffectsOf(weatherOf(world)).heating : decisionFactor(world, 'waterUse');
  let demand = 0;
  for (const entry of entries) demand += demandPowerOrWater(entry.building, categoryId) * heating;

  for (const [root, list] of byRoot) {
    list.sort((a, b) => oldestFirst(a.building, b.building));
    const queue = queueFor(
      list,
      supplyByRoot.get(root) ?? 0,
      (entry) => demandPowerOrWater(entry.building, categoryId) * heating,
    );
    for (const entry of queue.waiting) waiting.push(entry.building.id);
  }
  unserved.push(...waiting);

  // How each road cell stands, for the map layer: reached + enough, reached + short, or unreached.
  const roads = new Map<number, number>();
  const shortRoots = new Set<number>();
  for (const [root, list] of byRoot) {
    let need = 0;
    for (const entry of list) need += demandPowerOrWater(entry.building, categoryId);
    if ((supplyByRoot.get(root) ?? 0) + 1e-9 < need) shortRoots.add(root);
  }
  for (let index = 0; index < n; index += 1) {
    if (!isCell[index]) continue;
    const root = dsu.find(index);
    if (fieldFor(root).has(index)) roads.set(index, shortRoots.has(root) ? ROAD_SHORT : ROAD_OK);
  }
  for (const entry of entries) {
    if (entry.root >= 0 && Number.isFinite(entry.d)) continue;
    for (const index of ringCells(world, entry.building)) {
      if (isCell[index] && !roads.has(index)) roads.set(index, ROAD_NONE);
    }
  }

  return {
    supply: Math.round(supply * 100) / 100,
    demand: Math.round(demand * 100) / 100,
    unserved,
    waiting,
    networks: new Set(entries.filter((entry) => entry.root >= 0).map((entry) => entry.root)).size,
    roads,
  };
}

function hasInjection(fieldFor: (root: number) => Map<number, number>, root: number): boolean {
  return fieldFor(root).size > 0;
}

function demandPowerOrWater(building: BuildingRecord, categoryId: UtilityCategoryId): number {
  return categoryId === 'sewage' ? demandWater(building) * UTILITY_RULES.sewageShareOfWater : categoryId === 'power' ? demandPower(building) : demandWater(building);
}

/** What a building of this kind and size asks for a day, in the utility's own unit. */
export function utilityNeed(kind: UtilityCategoryId, typeId: string, capacity: number): number {
  const home = typeId === 'homes';
  if (kind === 'garbage') return capacity * (home ? UTILITY_RULES.garbagePerPerson : UTILITY_RULES.garbagePerJob);
  return demandPowerOrWater({ typeId, capacity } as BuildingRecord, kind);
}

/** Garbage: inside a facility's circle **and** a road route from it (owner rule 2026-11-17). */
function solveGarbage(world: TerrainWorld): GarbageReport {
  const facilities = runningSources(world, 'garbage');
  const produced = demandBuildings(world).reduce((sum, building) => sum + demandGarbage(world, building), 0);
  let capacity = 0;
  let storageLeft = 0;
  let storageTotal = 0;
  for (const { card, record } of facilities) {
    capacity += card.output * wearOutput(record);
    if (card.storage) {
      storageTotal += card.storage;
      storageLeft += Math.max(0, card.storage - record.stored);
    }
  }

  // Road components, so "a river without a bridge" is a real answer.
  const { dsu, isCell } = conductorNetwork(world, false);
  const facilityRoots = facilities
    .map(({ record }) => {
      for (const index of ringCellsRaw(world, record)) {
        if (isCell[index]) return dsu.find(index);
      }
      return -1;
    });

  const entries: BuildingRecord[] = [];
  const unserved: string[] = [];
  for (const building of demandBuildings(world)) {
    const reached = facilities.some(({ record, card }, f) => {
      const root = facilityRoots[f];
      if (root < 0 || !inReach(record, building, card.radiusTiles)) return false;
      return ringCells(world, building).some((index) => isCell[index] && dsu.find(index) === root);
    });
    if (reached) entries.push(building);
    else unserved.push(building.id);
  }
  entries.sort(oldestFirst);
  const queue = queueFor(entries, capacity, (building) => demandGarbage(world, building));
  const collected = queue.used;
  const waiting = queue.waiting.map((building) => building.id);

  let daysToFull: number | null = null;
  const daily = Math.min(collected, capacity);
  if (storageTotal > 0) {
    const firstLeft = Math.min(
      ...facilities.filter(({ card }) => card.storage).map(({ card, record }) => Math.max(0, (card.storage ?? 0) - record.stored)),
    );
    if (Number.isFinite(firstLeft)) daysToFull = daily > 0 ? Math.ceil(firstLeft / daily) : null;
  }

  return {
    produced: Math.round(produced * 10) / 10,
    collected: Math.round(collected * 10) / 10,
    capacity: Math.round(capacity * 10) / 10,
    unserved: [...unserved, ...waiting],
    waiting,
    daysToFull,
    storageLeft: Math.round(storageLeft),
    storageTotal: Math.round(storageTotal),
  };
}

function ringCellsRaw(world: TerrainWorld, record: UtilityRecord): number[] {
  return ringCells(world, {
    x0: record.x0,
    z0: record.z0,
    x1: record.x1,
    z1: record.z1,
  } as BuildingRecord);
}

function solveSewage(world: TerrainWorld): KindReport {
  const facilities = runningSources(world, 'sewage');
  const buildings = demandBuildings(world);
  let supply = 0;
  for (const { card, record } of facilities) supply += card.output * wearOutput(record);
  const need = (building: BuildingRecord) => demandPowerOrWater(building, 'sewage');
  const demand = buildings.reduce((sum, building) => sum + need(building), 0);
  const queue = queueFor([...buildings].sort(oldestFirst), supply, need);
  const unserved = queue.waiting.map((building) => building.id);
  return {
    supply: Math.round(supply * 10) / 10,
    demand: Math.round(demand * 10) / 10,
    unserved,
    waiting: facilities.length > 0 ? unserved : [],
    networks: facilities.length,
  };
}

export interface SupplyWarning {
  key: string;
  vars?: Record<string, string | number>;
}

/**
 * What a new building would lack here, asked before it is placed (owner play-tests 2026-12-27 and -28).
 * Plants and homes still going up are counted, so a street drawn in one go hears the truth: "full" when
 * the plants cannot carry one more, "not here" when they could but nothing brings it to this spot.
 */
export function supplyWarning(
  world: TerrainWorld,
  site: { x0: number; z0: number; x1: number; z1: number; typeId: string; capacity: number },
): SupplyWarning | undefined {
  const report = solveUtilities(world);
  const cells = cellsOf(site.x0, site.z0, site.x1, site.z1);
  const probe = { ...site, cells } as unknown as BuildingRecord;
  const lacks = (kind: 'power' | 'water'): SupplyWarning | undefined => {
    const net = report[kind];
    const coming = world.utilities.filter(
      (record) => record.categoryId === kind && record.state === 'constructing' && roadNear(world, record.cells),
    );
    const made = net.supply + coming.reduce((sum, record) => sum + (utilityCard(record.cardId)?.output ?? 0), 0);
    const nothing = kind === 'power' ? 'msg.place.noPower' : 'msg.place.noWater';
    if (made <= 0) return { key: nothing };
    let asked = net.demand;
    for (const building of world.buildings) {
      if (building.state === 'constructing') asked += demandPowerOrWater(building, kind);
    }
    const full = {
      key: kind === 'power' ? 'msg.place.powerFull' : 'msg.place.waterFull',
      vars: { used: Math.round(asked * 10) / 10, made: Math.round(made * 10) / 10 },
    };
    if (asked + demandPowerOrWater(probe, kind) > made + 1e-9) return full;
    // A plant that is still going up has no network yet, so where it will reach is not known.
    if (coming.length > 0) return undefined;
    const direct = runningSources(world, kind).some(
      ({ record, card }) => card.radiusTiles > 0 && inReach(record, probe, card.radiusTiles),
    );
    if (direct) return undefined;
    const states = ringCells(world, probe).map((index) => net.roads?.get(index));
    if (states.includes(ROAD_OK)) return undefined;
    return states.includes(ROAD_SHORT) ? full : { key: nothing };
  };
  const power = lacks('power');
  const water = lacks('water');
  return power && water ? { key: 'msg.place.noPowerWater' } : (power ?? water);
}

let cache: { world: TerrainWorld; key: string; report: UtilityReport } | null = null;

/**
 * Everything the utilities say about the city right now: supply, demand, who is unserved, and the
 * one list the HUD counter and the badges read. Cached per world revision (spec §12).
 */
export function solveUtilities(world: TerrainWorld): UtilityReport {
  // The weather is part of the key: solar and wind output and the snow heating load change with it,
  // and nothing else in this key moves when the sky does.
  const sky = weatherOf(world);
  const key = `${world.revision}:${world.buildingRevision}:${world.utilityRevision}:${world.population}:${sky.state}:${sky.season}:${sky.cosmetic ? 'look' : 'effect'}:${decisionKey(world)}`;
  if (cache && cache.world === world && cache.key === key) return cache.report;

  const power = solveKind(world, 'power');
  const water = solveKind(world, 'water');
  const sewage = solveSewage(world);
  const garbage = solveGarbage(world);

  const byBuilding: Record<string, BuildingSupply> = {};
  const affected: string[] = [];
  const attention: string[] = [];
  const missing = { power: 0, water: 0, sewage: 0, garbage: 0, total: 0 };
  const none = new Set(power.unserved);
  const noWater = new Set(water.unserved);
  const noSewage = new Set(sewage.unserved);
  const noTruck = new Set(garbage.unserved);
  for (const building of world.buildings) {
    const pw = !none.has(building.id);
    const wt = !noWater.has(building.id);
    const sw = !noSewage.has(building.id);
    const gb = !noTruck.has(building.id);
    const inactive = building.state === 'built' && (!pw || !wt);
    byBuilding[building.id] = { power: pw, water: wt, sewage: sw, garbage: gb, inactive };
    if (!pw) missing.power += 1;
    if (!wt) missing.water += 1;
    if (!sw) missing.sewage += 1;
    if (!gb) missing.garbage += 1;
    if (!pw || !wt || !sw || !gb) attention.push(building.id);
    if (!pw || !wt || !sw) {
      affected.push(building.id);
      missing.total += 1;
    }
  }

  const report: UtilityReport = {
    power,
    water,
    sewage,
    garbage,
    byBuilding,
    missing,
    affected,
    attention,
    dirtySources: dirtyIntakes(world),
  };
  cache = { world, key, report };
  return report;
}

/** An intake within 200 m of an outfall in the same water body is dirty (water.md §3). */
function dirtyIntakes(world: TerrainWorld): string[] {
  const outfalls = world.utilities.filter(
    (record) => record.cardId === 'sewageOutfall' && record.state === 'running',
  );
  if (outfalls.length === 0) return [];
  const intakes = world.utilities.filter(
    (record) => (record.cardId === 'waterIntake' || record.cardId === 'waterworks') && record.state === 'running',
  );
  const reach = waterData.dirtySource.reachMeters / CELL_METERS;
  const dirty: string[] = [];
  for (const intake of intakes) {
    for (const outfall of outfalls) {
      const d = Math.hypot(
        (intake.x0 + intake.x1) / 2 - (outfall.x0 + outfall.x1) / 2,
        (intake.z0 + intake.z1) / 2 - (outfall.z0 + outfall.z1) / 2,
      );
      if (d <= reach) {
        dirty.push(intake.id);
        break;
      }
    }
  }
  return dirty;
}

/** The supply state of one building (badges, growth and the HUD read this). */
export function supplyOf(world: TerrainWorld, buildingId: string): BuildingSupply {
  const report = solveUtilities(world);
  return report.byBuilding[buildingId] ?? { power: true, water: true, sewage: true, garbage: true, inactive: false };
}

// ---------------------------------------------------------------------------
// Pollution
// ---------------------------------------------------------------------------

export interface PollutionState {
  res: number;
  cellMeters: number;
  air: Float32Array;
  ground: Float32Array;
  noise: Float32Array;
  water: Float32Array;
  homesInSmog: number;
  smogHomes: string[];
  dirtyWaterMetres: number;
  worstAir: { x: number; z: number; value: number } | null;
  rain: boolean;
}

function gridIndex(res: number, size: number, x: number, z: number): number {
  const gx = Math.min(res - 1, Math.max(0, Math.floor((x * res) / size)));
  const gz = Math.min(res - 1, Math.max(0, Math.floor((z * res) / size)));
  return gz * res + gx;
}

/**
 * The three pollution grids (pollution.md). Phase 4 owns air, ground/water and noise.
 *
 * Air drifts **east** (the wind is fixed per map — owner decision 2026-11-17) and fades over 400 m;
 * ground fades over 200 m; noise comes from **roads by type and industry only** and does not drift.
 * Traffic exhaust and airport/rail noise are Phase 11, so nothing here reads traffic counts.
 */
let pollutionCache: { world: TerrainWorld; key: string; state: PollutionState } | null = null;

/**
 * What the grids read, and nothing else: the industry that emits, the roads that make noise, the
 * trees that soak air up, the plants, and the ground they sit on. Homes and shops moving in do not
 * change a grid, so a growing city rebuilds this a handful of times a year instead of every day
 * (the four grids cost about 12 ms on a 64-map sample; P-7.1's daily demand pass reads them).
 */
/** Parks and planted trees, read from the card file because `services.ts` already reads this one. */
const PARK_CARDS = new Set(serviceData.cards.filter((card) => card.serviceId === 'parks').map((card) => card.id));

function smokeParks(world: TerrainWorld): Array<{ x0: number; z0: number; x1: number; z1: number }> {
  return world.services.filter((record) => record.daysLeft <= 0 && PARK_CARDS.has(record.cardId));
}

function pollutionKey(world: TerrainWorld, rain: boolean): string {
  const MOD = 1_000_000_007;
  let industry = 0;
  let industryHash = 0;
  for (const building of world.buildings) {
    if (building.state !== 'built' || building.typeId !== 'industry') continue;
    industry += 1;
    industryHash =
      (industryHash * 31 + building.x0 * 3 + building.z0 * 5 + building.x1 * 7 + building.z1 * 11) % MOD;
  }
  let roadHash = 0;
  for (const index of world.roadCells) roadHash = (roadHash * 31 + index) % MOD;
  let treeHash = 0;
  for (const tree of world.trees) {
    treeHash = (treeHash * 31 + Math.round(tree.x) * 3 + Math.round(tree.z) * 7) % MOD;
  }
  const parks = smokeParks(world);
  const parkHash = parks.reduce((hash, park) => (hash * 31 + park.x0 * 3 + park.z0 * 7 + park.x1) % MOD, parks.length);
  return [
    world.revision,
    world.utilityRevision,
    parkHash,
    industry,
    industryHash,
    world.roadCells.size,
    roadHash,
    world.trees.length,
    treeHash,
    rain ? 'rain' : 'dry',
    world.size,
    congestionVersion(world),
  ].join(':');
}

export function pollutionGrids(world: TerrainWorld, options: { rain?: boolean } = {}): PollutionState {
  // Seasons & weather (§2): rain halves air pollution. The option still wins when a caller sets it.
  const rain = options.rain ?? weatherOf(world).state === 'rain';
  const key = pollutionKey(world, rain);
  if (pollutionCache && pollutionCache.world === world && pollutionCache.key === key) {
    return pollutionCache.state;
  }
  const state = buildPollutionGrids(world, rain);
  pollutionCache = { world, key, state };
  return state;
}

function buildPollutionGrids(world: TerrainWorld, rain: boolean): PollutionState {
  const res = Math.min(pollutionData.gridResolution, world.size);
  const n = res * res;
  const air = new Float32Array(n);
  const ground = new Float32Array(n);
  const noise = new Float32Array(n);
  const water = new Float32Array(n);
  const size = world.size;
  const cellMetersAt = (size / res) * CELL_METERS;

  const stamp = (grid: Float32Array, cx: number, cz: number, strength: number, reachMeters: number, driftX = 0) => {
    const reachCells = reachMeters / cellMetersAt;
    const gx = (cx / size) * res;
    const gz = (cz / size) * res;
    const x0 = Math.max(0, Math.floor(gx - reachCells));
    const x1 = Math.min(res - 1, Math.ceil(gx + reachCells));
    const z0 = Math.max(0, Math.floor(gz - reachCells));
    const z1 = Math.min(res - 1, Math.ceil(gz + reachCells));
    for (let z = z0; z <= z1; z += 1) {
      for (let x = x0; x <= x1; x += 1) {
        // The wind shifts the peak downwind; `driftX` arrives in metres, the grid is in cells.
        const dx = (x + 0.5 - gx - driftX / cellMetersAt) * cellMetersAt;
        const dz = (z + 0.5 - gz) * cellMetersAt;
        const d = Math.hypot(dx, dz);
        if (d > reachMeters) continue;
        grid[z * res + x] += strength * (1 - d / reachMeters);
      }
    }
  };

  const centre = (record: { x0: number; z0: number; x1: number; z1: number }) => ({
    x: (record.x0 + record.x1 + 1) / 2,
    z: (record.z0 + record.z1 + 1) / 2,
  });

  // Air and ground from industry buildings and from the plants the player put down.
  for (const building of world.buildings) {
    if (building.state !== 'built' || building.typeId !== 'industry') continue;
    const c = centre(building);
    stamp(air, c.x, c.z, pollutionData.industryAir, pollutionData.air.decayMeters, pollutionData.air.decayMeters * pollutionData.air.driftShare);
    stamp(ground, c.x, c.z, pollutionData.industryGround, pollutionData.ground.decayMeters);
  }
  for (const record of world.utilities) {
    if (record.state !== 'running') continue;
    const card = CARD_BY_ID.get(record.cardId);
    if (!card) continue;
    const c = centre(record);
    if (card.airPollution) stamp(air, c.x, c.z, card.airPollution, pollutionData.air.decayMeters, pollutionData.air.decayMeters * pollutionData.air.driftShare);
    if (card.groundPollution) stamp(ground, c.x, c.z, card.groundPollution, pollutionData.ground.decayMeters);
  }

  // Trees and parks soak up a little of the air pollution near them (10 %, approved).
  const absorb = 1 - pollutionData.air.treeAbsorbPercent / 100;
  for (const tree of world.trees) {
    const reachCells = pollutionData.air.treeReachMeters / cellMetersAt;
    const gx = Math.floor((tree.x / size) * res);
    const gz = Math.floor((tree.z / size) * res);
    for (let z = Math.max(0, gz - Math.ceil(reachCells)); z <= Math.min(res - 1, gz + Math.ceil(reachCells)); z += 1) {
      for (let x = Math.max(0, gx - Math.ceil(reachCells)); x <= Math.min(res - 1, gx + Math.ceil(reachCells)); x += 1) {
        air[z * res + x] *= absorb;
      }
    }
  }

  // The same 10 % beside a park or a tree the player put there (pollution.md: "a park beside a smoker"). It
  // counts once however many stand together, or a row of 18-Coin trees would wipe out a coal plant. Until
  // the 20k play-test only the trees the map came with counted.
  const shaded = new Uint8Array(res * res);
  const reach = pollutionData.air.treeReachMeters / cellMetersAt;
  for (const park of smokeParks(world)) {
    const [px, pz] = [((park.x0 + park.x1 + 1) / 2 / size) * res, ((park.z0 + park.z1 + 1) / 2 / size) * res];
    for (let z = Math.max(0, Math.floor(pz - reach)); z <= Math.min(res - 1, Math.floor(pz + reach)); z += 1) {
      for (let x = Math.max(0, Math.floor(px - reach)); x <= Math.min(res - 1, Math.floor(px + reach)); x += 1) shaded[z * res + x] = 1;
    }
  }
  for (let index = 0; index < shaded.length; index += 1) if (shaded[index]) air[index] *= absorb;

  // Noise: every road cell stamps its own type's noise, then a light blur carries it out 120 m.
  const types = roadTypeByCell(world);
  const noiseTable = pollutionData.noise.roadNoise as Record<string, number>;
  for (const index of world.roadCells) {
    const typeId = types.get(index) ?? 'street';
    const strength = noiseTable[typeId] ?? noiseTable.street ?? 4;
    const x = index % size;
    const z = (index - x) / size;
    const g = gridIndex(res, size, x, z);
    noise[g] += strength;
  }
  // Phase 11: a busy street is louder than an empty one and its cars add exhaust. Only the traffic
  // model knows how busy it is; it leaves that answer in `congestionState`, so this pass never
  // imports the traffic model back (that would be a circle through population).
  const levels = trafficData.levels;
  for (const index of world.roadCells) {
    const factor = publishedCongestion(world, index);
    if (factor < levels.busy) continue;
    const jammed = factor >= levels.jammed;
    const x = index % size;
    const z = (index - x) / size;
    const g = gridIndex(res, size, x, z);
    noise[g] += jammed ? trafficData.noise.jammed : trafficData.noise.busy;
    air[g] += jammed ? trafficData.exhaust.jammed : trafficData.exhaust.busy;
  }
  // Three blur passes spread each road's noise over the neighbouring cells; the decay is the spec's.
  const spread = Math.max(1, Math.round(pollutionData.noise.decayMeters / cellMetersAt / 3));
  for (let pass = 0; pass < spread; pass += 1) {
    const copy = noise.slice();
    for (let z = 0; z < res; z += 1) {
      for (let x = 0; x < res; x += 1) {
        let sum = 0;
        let count = 0;
        for (let dz = -1; dz <= 1; dz += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            const nx = x + dx;
            const nz = z + dz;
            if (nx < 0 || nz < 0 || nx >= res || nz >= res) continue;
            sum += copy[nz * res + nx];
            count += 1;
          }
        }
        noise[z * res + x] = (copy[z * res + x] + sum / Math.max(1, count)) / 2;
      }
    }
  }
  for (const building of world.buildings) {
    if (building.state !== 'built' || building.typeId !== 'industry') continue;
    const c = centre(building);
    stamp(noise, c.x, c.z, pollutionData.noise.industry, pollutionData.noise.decayMeters);
  }

  // Dirty water: an outfall pollutes the connected water body it drains into.
  for (const record of world.utilities) {
    if (record.state !== 'running') continue;
    const card = CARD_BY_ID.get(record.cardId);
    if (!card?.waterPollution) continue;
    const body = world.waterBodyCells(record.cells.filter((cell) => world.isWater(cell.x, cell.z)));
    const seeds = body.length > 0 ? body.map((index) => world.cellFromIndex(index)) : record.cells;
    for (const cell of seeds) {
      const g = gridIndex(res, size, cell.x, cell.z);
      water[g] += card.waterPollution / 10;
      if (world.isWater(cell.x, cell.z)) {
        for (const near of [cell, { x: cell.x + 1, z: cell.z }, { x: cell.x, z: cell.z + 1 }]) {
          if (!world.inBounds(near.x, near.z) || !world.isWater(near.x, near.z)) continue;
          water[gridIndex(res, size, near.x, near.z)] += card.waterPollution / 20;
        }
      }
    }
  }

  if (rain) for (let i = 0; i < n; i += 1) air[i] *= 0.5;

  const threshold = pollutionData.air.smogThreshold;
  const smogHomes: string[] = [];
  let worstAir: { x: number; z: number; value: number } | null = null;
  let dirtyWaterCells = 0;
  for (let i = 0; i < n; i += 1) {
    if (water[i] > 0.5) dirtyWaterCells += 1;
    if (air[i] > (worstAir?.value ?? 0)) {
      worstAir = {
        x: (i % res) * (size / res),
        z: Math.floor(i / res) * (size / res),
        value: air[i],
      };
    }
  }
  for (const building of world.buildings) {
    if (building.state !== 'built' || building.typeId !== 'homes') continue;
    const c = centre(building);
    if (air[gridIndex(res, size, c.x, c.z)] >= threshold) smogHomes.push(building.id);
  }

  return {
    res,
    cellMeters: cellMetersAt,
    air,
    ground,
    noise,
    water,
    homesInSmog: smogHomes.length,
    smogHomes,
    dirtyWaterMetres: Math.round(dirtyWaterCells * cellMetersAt),
    worstAir,
    rain,
  };
}

/** Default rain for a solve: no weather yet (Phase 15), so the sun is out. */
export function pollutionForHud(world: TerrainWorld): PollutionState {
  return pollutionGrids(world);
}

// ---------------------------------------------------------------------------
// A day of consequences
// ---------------------------------------------------------------------------

export interface UtilityDayEvents {
  completed: UtilityRecord[];
  /** Homes that emptied because they had gone 14 days without sewage (sewage.md §2). */
  emptied: BuildingRecord[];
  /**
   * Plants that finished this step with no road within one tile (settled 2026-11-17: a plant needs
   * a street beside it to run). Reported so the game can say so instead of leaving a dead plant.
   */
  waitingRoad: UtilityRecord[];
}

/**
 * One day of utility consequences, called with the same clock steps as growth.
 *
 * Sewage is the delayed utility: a building with no sewage keeps working and keeps its people at
 * first, then loses happiness, and after 14 days its homes empty. The building is never demolished.
 */
export function advanceUtilityDays(world: TerrainWorld, days: number): UtilityDayEvents {
  const completed = advanceUtilities(world, days);
  const waitingRoad = completed.filter((record) => record.state === 'waitingRoad');
  const emptied: BuildingRecord[] = [];
  if (!Number.isFinite(days) || days <= 0) return { completed, emptied, waitingRoad };
  const report = solveUtilities(world);
  for (const building of world.buildings) {
    if (building.state !== 'built') continue;
    const supply = report.byBuilding[building.id];
    // `supply.sewage` is the flag that says the building HAS sewage, so the clock starts when it
    // is false (a bug found by the 14-day test).
    if (!supply || !supply.sewage || !supply.power || !supply.water) {
      // Only a missing sewage connection starts the 14-day clock; an inactive building has nobody
      // living in it to lose.
      if (supply?.power && supply.water) {
        building.noSewageDays = (building.noSewageDays ?? 0) + days;
      }
      continue;
    }
    building.noSewageDays = 0;
  }
  for (const building of world.buildings) {
    if (building.typeId !== 'homes' || building.noSewageDays < UTILITY_RULES.noSewageEmptyDays) continue;
    if (building.residents === 0) continue;
    world.population = Math.max(0, world.population - building.residents);
    building.residents = 0;
    emptied.push(building);
    world.touchBuildings();
  }
  return { completed, emptied, waitingRoad };
}

// ---------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------

export function utilitiesToSave(world: TerrainWorld): SavedUtility[] {
  return world.utilities.map(({ cells: _cells, ...rest }) => ({ ...rest }));
}

export function powerLinesToSave(world: TerrainWorld): PowerLine[] {
  return world.powerLines.map((line) => ({ ...line, cells: line.cells.map((cell) => ({ ...cell })) }));
}

/** Load utility buildings from a save. Junk records are skipped, never thrown. */
export function applySavedUtilities(world: TerrainWorld, saved: unknown): void {
  for (const old of world.utilities) {
    for (const cell of old.cells) world.removeBuildingCell(cell.x, cell.z);
  }
  world.utilities = [];
  world.nextUtilityId = 1;
  const list = Array.isArray(saved) ? saved : [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Partial<SavedUtility>;
    const card = typeof item.cardId === 'string' ? CARD_BY_ID.get(item.cardId) : undefined;
    if (!card) continue;
    const x0 = Math.floor(Number(item.x0));
    const z0 = Math.floor(Number(item.z0));
    if (!Number.isFinite(x0) || !Number.isFinite(z0)) continue;
    const x1 = x0 + card.w - 1;
    const z1 = z0 + card.d - 1;
    const cells: TileCoord[] = [];
    let inside = true;
    for (let z = z0; z <= z1 && inside; z += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (!world.inBounds(x, z)) {
          inside = false;
          break;
        }
        cells.push({ x, z });
      }
    }
    if (!inside) continue;
    const state: UtilityState =
      item.state === 'constructing' || item.state === 'waitingRoad' || item.state === 'broken' ? item.state : 'running';
    const record: UtilityRecord = {
      id: typeof item.id === 'string' && item.id ? item.id : `u${world.nextUtilityId}`,
      cardId: card.id,
      categoryId: card.categoryId,
      nameKey: card.nameKey,
      x0,
      z0,
      x1,
      z1,
      cells,
      state,
      daysLeft: state === 'constructing' ? Math.max(0, Number(item.daysLeft) || 0) : 0,
      builtDay: Number.isFinite(Number(item.builtDay)) ? Number(item.builtDay) : 0,
      paid: Number.isFinite(Number(item.paid)) ? Number(item.paid) : 0,
      stored: Number.isFinite(Number(item.stored)) ? Number(item.stored) : 0,
    };
    record.wear = Number.isFinite(Number(item.wear ?? NaN)) ? Math.max(0, Number(item.wear)) : oldSaveWear(record.id);
    applySavedStore(item.store, record);
    Object.assign(record, savedBuiltWith(item));
    const work = savedWork(item.work);
    if (work && state !== 'constructing') record.work = work;
    world.utilities.push(record);
    for (const cell of cells) world.addBuildingCell(cell.x, cell.z, record.nameKey, record.id);
    const number = Number(String(record.id).replace(/^u/, ''));
    if (Number.isFinite(number)) world.nextUtilityId = Math.max(world.nextUtilityId, number + 1);
  }
  world.touchUtilities();
}

/** Load power lines from a save. */
export function applySavedPowerLines(world: TerrainWorld, saved: unknown): void {
  world.powerLines = [];
  world.nextLineId = 1;
  const list = Array.isArray(saved) ? saved : [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Partial<PowerLine>;
    if (!Array.isArray(item.cells)) continue;
    const cells: TileCoord[] = [];
    for (const cell of item.cells) {
      const x = Math.floor(Number((cell as TileCoord)?.x));
      const z = Math.floor(Number((cell as TileCoord)?.z));
      if (world.inBounds(x, z)) cells.push({ x, z });
    }
    if (cells.length === 0) continue;
    world.powerLines.push({
      id: typeof item.id === 'string' && item.id ? item.id : `l${world.nextLineId}`,
      cells,
      builtDay: Number.isFinite(Number(item.builtDay)) ? Number(item.builtDay) : 0,
      paid: Number.isFinite(Number(item.paid)) ? Number(item.paid) : 0,
    });
    const number = Number(String(item.id ?? '').replace(/^l/, ''));
    if (Number.isFinite(number)) world.nextLineId = Math.max(world.nextLineId, number + 1);
  }
  world.touchUtilities();
}
