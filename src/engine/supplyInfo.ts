import type { Sentence } from './lotReason';
import { siteNote } from './builders';
import buildingData from '../data/buildings.json';
import { goodAreaOf, taxOf, upkeepOf } from './budget';
import type { BuildingRecord } from './buildings';
import { levelInfoOf, needsMet, type LevelInfo } from './levels';
import { supplyGaps, worstGap, type RoadGap } from './roadGaps';
import { placedCard, placedCapacity } from './placedBuildings';
import {
  powerByWeather,
  solveUtilities,
  utilityCard,
  utilityNeed,
  type UtilityCategoryId,
  type UtilityCard,
  type UtilityRecord,
  type UtilityReport,
} from './utilities';
import type { TerrainWorld, TileCoord } from './world';

/**
 * What the utilities say, in a form a player can act on (docs/reviews/2026-11-19-sandbox-all-cards-
 * and-utility-coverage.md, R1 and R3): a checklist in the order that matters, and a plain account
 * of one building's or one plant's supply. Nothing here decides a rule — every number is read from
 * `solveUtilities`, the same solve the HUD counter and the badges use.
 */

/** Power and water switch a building off, sewage is the slow one, garbage never blocks. */
export const CHECKLIST_ORDER: UtilityCategoryId[] = ['power', 'water', 'sewage', 'garbage'];

export interface ChecklistRow {
  kind: UtilityCategoryId;
  /** Buildings this utility does not reach. */
  missing: number;
  /** True when this is the first row with a problem: "do this next". */
  next: boolean;
  /** What the running plants make and what the city asks for, in the utility's own unit. */
  supply: number;
  demand: number;
  /** How much more is needed, or 0 when the plants could serve everyone and only the reach is wrong. */
  short: number;
  /** The broken road that cuts off the most buildings, and how many it cuts off. */
  broken: { gap: RoadGap; buildings: number } | null;
  /** Finished plants of this kind that stand still because no road touches them. */
  waiting: UtilityRecord[];
  /** What is already being built: how much it will add, and the days until all of it runs. */
  coming: { output: number; days: number } | null;
  /** What is being built closes the whole gap, so there is nothing more to buy. */
  covered: boolean;
}

export interface Checklist {
  rows: ChecklistRow[];
  /** Finished buildings that count towards the totals. */
  built: number;
  /** Every row is fine. */
  allGood: boolean;
}

export function utilityChecklist(world: TerrainWorld): Checklist {
  const report = solveUtilities(world);
  const missing: Record<UtilityCategoryId, number> = {
    power: report.missing.power,
    water: report.missing.water,
    sewage: report.missing.sewage,
    garbage: report.missing.garbage,
  };
  let nextSet = false;
  const rows = CHECKLIST_ORDER.map((kind) => {
    const supply = kind === 'garbage' ? report.garbage.capacity : report[kind].supply;
    const demand = kind === 'garbage' ? report.garbage.produced : report[kind].demand;
    const short = Math.max(0, demand - supply);
    const plants = world.utilities.filter((record) => record.categoryId === kind);
    const waiting = plants.filter((record) => record.state === 'waitingRoad');
    const rising = plants.filter((record) => record.state === 'constructing');
    const coming = rising.length > 0
      ? { output: rising.reduce((sum, record) => sum + (utilityCard(record.cardId)?.output ?? 0), 0), days: Math.max(...rising.map((record) => record.daysLeft)) }
      : null;
    const covered = short > 0 && coming !== null && coming.output >= short;
    const next = !nextSet && (missing[kind] > 0 || waiting.length > 0) && !covered;
    if (next) nextSet = true;
    return { kind, missing: missing[kind], next, supply, demand, short, broken: missing[kind] > 0 ? worstGap(world, kind) : null, waiting, coming, covered };
  });
  return { rows, built: world.buildings.filter((building) => building.state === 'built').length, allGood: rows.every((row) => row.missing === 0 && row.waiting.length === 0) };
}

/** Whole numbers when they are big, one decimal when they are small: "3.9 of 4", "112 of 240". */
export function supplyNumber(value: number): number {
  return value >= 20 ? Math.round(value) : Math.round(value * 10) / 10;
}

export type MeterState = 'idle' | 'ok' | 'near' | 'short';

export interface UtilityMeter {
  kind: UtilityCategoryId;
  used: number;
  made: number;
  /** Share of the supply that is asked for, 0 to 100 and more; 0 when nothing is asked. */
  percent: number;
  /** Buildings that go without. */
  missing: number;
  /** What is left on the worst day the weather can bring; the same as `made` for all but power. */
  worst: number;
  /** True when only the weather makes it short: the plants would do on an ordinary day. */
  weather: boolean;
  state: MeterState;
}

export const SUPPLY_WARNING = buildingData.utilityWarning;

/** The four small meters of the top bar: how much of each utility is in use, and who goes without. */
export function utilityMeters(world: TerrainWorld): UtilityMeter[] {
  const sky = powerByWeather(world);
  return utilityChecklist(world).rows.map((row) => {
    const percent = row.demand <= 0 ? 0 : row.supply <= 0 ? 100 : (row.demand / row.supply) * 100;
    let state: MeterState = 'ok';
    if (row.missing > 0) state = 'short';
    else if (row.demand <= 0 && row.supply <= 0) state = 'idle';
    else if (percent >= SUPPLY_WARNING.nearFullPercent) state = 'near';
    const worst = row.kind === 'power' ? Math.min(sky.worst, row.supply) : row.supply;
    const risky = row.supply > 0 && row.demand > worst + 1e-9;
    if (state === 'ok' && risky) state = 'near';
    const enoughNormally = row.kind === 'power' && row.demand <= sky.normal + 1e-9;
    const weather = enoughNormally && (row.demand > row.supply + 1e-9 || (risky && percent < SUPPLY_WARNING.nearFullPercent));
    return { kind: row.kind, used: row.demand, made: row.supply, percent, missing: row.missing, worst, weather, state };
  });
}

/**
 * Which utility to warn about now, if any. `told` remembers what was said, so a warning comes once and
 * again only after use has dropped well below the line. Only running plants can be "nearly full": a
 * utility the city has not started on is the guide's business.
 */
export function supplyNews(meters: readonly UtilityMeter[], told: Set<UtilityCategoryId>): UtilityMeter | null {
  let news: UtilityMeter | null = null;
  for (const meter of meters) {
    const risky = meter.used > meter.worst + 1e-9;
    if (meter.percent < SUPPLY_WARNING.clearPercent && !risky) told.delete(meter.kind);
    if (meter.made <= 0 || (meter.percent < SUPPLY_WARNING.nearFullPercent && !risky) || told.has(meter.kind)) continue;
    if (news) continue;
    told.add(meter.kind);
    news = meter;
  }
  return news;
}

/** The buildings that lack one utility, in map order from the oldest: what "Show next" walks through. */
export function lackingBuildings(world: TerrainWorld, kind: UtilityCategoryId): string[] {
  const report = solveUtilities(world);
  return [...(kind === 'garbage' ? report.garbage.unserved : report[kind].unserved)];
}

/** The one after `current` in a list, wrapping round; the first when `current` is not in it. */
export function nextOf(ids: readonly string[], current: string | null): string | null {
  if (ids.length === 0) return null;
  return ids[(ids.indexOf(current ?? '') + 1) % ids.length];
}

/** How many ordinary houses a plant can carry, or null for one that makes nothing itself. */
export function housesServed(card: UtilityCard): number | null {
  const house = placedCard('cottage');
  if (!house || card.output <= 0) return null;
  const people = placedCapacity(house, house.default.w * house.default.d, house.floors.default);
  return Math.floor(card.output / utilityNeed(card.categoryId, 'homes', people) + 1e-9);
}

/**
 * Why a building goes without: `none` no plant at all, `building` one is going up, `noRoad` the plants
 * have no street to run on, `full` it is reached but newer than the supply goes, `weather` the same but only for today, `gap` a road
 * runs there but is broken on the way, `reach` too far.
 */
export type SupplyReason = 'ok' | 'none' | 'building' | 'noRoad' | 'full' | 'weather' | 'gap' | 'reach' | 'broken';

function supplyReason(world: TerrainWorld, report: UtilityReport, kind: UtilityCategoryId, id: string): SupplyReason {
  if (!report[kind].unserved.includes(id)) return 'ok';
  const plants = world.utilities.filter((record) => record.categoryId === kind);
  if (plants.some((record) => record.state === 'running')) {
    if (report[kind].waiting.includes(id)) return 'full';
    return kind !== 'sewage' && supplyGaps(world)[kind].has(id) ? 'gap' : 'reach';
  }
  if (plants.some((record) => record.state === 'constructing')) return 'building';
  if (plants.some((record) => record.state === 'broken')) return 'broken';
  return plants.length > 0 ? 'noRoad' : 'none';
}

export interface BuildingSupplyRow {
  kind: UtilityCategoryId;
  ok: boolean;
  reason: SupplyReason;
  /** What the plants of this kind make and what the city asks for. */
  used: number;
  made: number;
  /** Any running plant of this kind exists. */
  hasSource: boolean;
  /** Tiles to the nearest running plant of this kind (null when there is none). */
  nearestTiles: number | null;
  /** The break in the road to join, when that is the reason, and how far from the building it is. */
  gap: RoadGap | null;
  gapTiles: number;
}

export interface BuildingSupplyInfo {
  id: string;
  nameKey: string;
  rows: BuildingSupplyRow[];
  inactive: boolean;
  state: BuildingRecord['state'];
  typeId: string;
  /** Who lives or works here now, and how many fit. */
  people: number;
  capacity: number;
  /** What it pays and costs a day right now. */
  tax: number;
  upkeep: number;
  /** How many percent a good area adds to its tax; 0 when it adds nothing. */
  goodArea: number;
  /** Its level and what the next one waits for; null for a building that never upgrades. */
  level: LevelInfo | null;
}

function centre(record: { x0: number; z0: number; x1: number; z1: number }) {
  return { x: (record.x0 + record.x1 + 1) / 2, z: (record.z0 + record.z1 + 1) / 2 };
}

function nearestSource(world: TerrainWorld, kind: UtilityCategoryId, from: { x: number; z: number }) {
  let best: number | null = null;
  for (const record of world.utilities) {
    if (record.categoryId !== kind || record.state !== 'running') continue;
    const c = centre(record);
    const d = Math.hypot(c.x - from.x, c.z - from.z);
    if (best === null || d < best) best = d;
  }
  return best === null ? { hasSource: false, nearestTiles: null } : { hasSource: true, nearestTiles: Math.round(best) };
}

export function buildingSupplyInfo(world: TerrainWorld, building: BuildingRecord): BuildingSupplyInfo {
  const report = solveUtilities(world);
  const from = centre(building);
  const usage = new Map(utilityMeters(world).map((meter) => [meter.kind, meter]));
  return {
    id: building.id,
    nameKey: building.nameKey,
    inactive: report.byBuilding[building.id]?.inactive ?? false,
    state: building.state,
    typeId: building.typeId,
    people: building.typeId === 'homes' ? building.residents : building.jobs,
    capacity: building.capacity,
    tax: taxOf(world, building),
    upkeep: upkeepOf(building),
    goodArea: Math.round((goodAreaOf(world, building) - 1) * 100),
    level: levelInfoOf(world, building, needsMet(world, building, () => !(report.byBuilding[building.id]?.inactive ?? false))),
    rows: CHECKLIST_ORDER.map((kind) => {
      const why = supplyReason(world, report, kind, building.id);
      const reason = why === 'full' && usage.get(kind)?.weather ? 'weather' : why;
      const gap = reason === 'gap' && kind !== 'sewage' ? (supplyGaps(world)[kind].get(building.id) ?? null) : null;
      return {
        kind,
        gap,
        gapTiles: gap ? Math.max(1, Math.round(Math.hypot(gap.tiles[0].x + 0.5 - from.x, gap.tiles[0].z + 0.5 - from.z))) : 0,
        ok: reason === 'ok',
        reason,
        used: usage.get(kind)?.used ?? 0,
        made: usage.get(kind)?.made ?? 0,
        ...nearestSource(world, kind, from),
      };
    }),
  };
}

export interface PlantInfo {
  id: string;
  nameKey: string;
  kind: UtilityCategoryId;
  state: UtilityRecord['state'];
  /** Days until it is finished; 0 once it stands. */
  daysLeft: number;
  /** The team at work here, or the place in line. */
  site: Sentence | null;
  /** What this plant is rated for (MW, K m³/day or t/day). */
  output: number;
  /** What every plant of this kind makes and what the city asks for. */
  citySupply: number;
  cityDemand: number;
  radiusTiles: number;
  /** Finished buildings whose centre lies inside this plant's circle. */
  inReach: number;
}

export function plantInfo(world: TerrainWorld, record: UtilityRecord): PlantInfo | null {
  const card = utilityCard(record.cardId);
  if (!card) return null;
  const report = solveUtilities(world);
  const kindReport = record.categoryId === 'garbage' ? null : report[record.categoryId];
  const c = centre(record);
  let inReach = 0;
  for (const building of world.buildings) {
    if (building.state !== 'built') continue;
    const b = centre(building);
    if (Math.hypot(b.x - c.x, b.z - c.z) <= card.radiusTiles) inReach += 1;
  }
  return {
    id: record.id,
    nameKey: record.nameKey,
    kind: record.categoryId,
    state: record.state,
    daysLeft: record.daysLeft,
    site: siteNote(world, record.id),
    output: card.output,
    citySupply: kindReport ? kindReport.supply : report.garbage.capacity,
    cityDemand: kindReport ? kindReport.demand : report.garbage.produced,
    radiusTiles: card.radiusTiles,
    inReach,
  };
}

export type SupplyTarget = { type: 'building'; id: string } | { type: 'plant'; id: string };

/** The building or plant standing on a tile, if any. */
export function supplyTargetAt(world: TerrainWorld, tile: TileCoord): SupplyTarget | null {
  for (const record of world.utilities) {
    if (tile.x >= record.x0 && tile.x <= record.x1 && tile.z >= record.z0 && tile.z <= record.z1) {
      return { type: 'plant', id: record.id };
    }
  }
  for (const building of world.buildings) {
    if (tile.x >= building.x0 && tile.x <= building.x1 && tile.z >= building.z0 && tile.z <= building.z1) {
      return { type: 'building', id: building.id };
    }
  }
  return null;
}
