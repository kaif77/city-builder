import { BUILDERS, buildersOn, jobDone, privateBuilders, syncBuilders, waitsForTeam, workRate } from './builders';
import { savedBuiltWith, type BuiltWith } from './buildersState';
import { growthPace } from './cityNeeds';
import balance from '../data/balance.json';
import buildingData from '../data/buildings.json';
import type { Command } from './commands';
import { decorCard } from './decor';
import { districtPolicyOn, growthPausedAt } from './heritage';
import { type LotEdge, type ZoneLot, frontageOf, lotsOf } from './lots';
import { demandFrom } from './population';
import { zoneAtValue, zoneValue } from './zones';
import type { ModeId, TerrainWorld, TileCoord } from './world';

/**
 * Grown buildings (aspects 2, 3 and 20 of `docs/specs/buildings.md`).
 *
 * A waiting lot with road access and demand starts construction, takes its configured days
 * **only while the clock runs**, and becomes a Built L1 building that moves its residents or
 * workers in over one day. Every number lives in `src/data/buildings.json`.
 *
 * Phase 3 shipped a small stand-in for demand; Phase 7 (P-7.1) replaced it in place with the real
 * model in `population.ts`. `demandFor` stays here as the single seam every caller already uses.
 */

/**
 * A building's life (buildings.md §20): under construction, working, or abandoned.
 *
 * "Declining" is a condition rather than a state: a declining building still stands and still has
 * its people, so every rule that used to ask `state === 'built'` keeps working, and the decline is
 * carried by `declining` plus its counters (P-7.3).
 */
export type BuildingState = 'constructing' | 'built' | 'abandoned';

export interface BuildingForm {
  nameKey: string;
  /** Which parametric shape the renderer draws: house, row, block, shop, office, workshop. */
  form: string;
  floors: number;
  /** The most floors its upgrades may give it. */
  maxFloors: number;
  residents: number;
  jobs: number;
}

export interface BuildingRecord extends BuiltWith {
  id: string;
  typeId: string;
  densityId: string;
  nameKey: string;
  form: string;
  /** The zone byte this building was grown for: painting anything else over it is "wrong zone". */
  zoneValue: number;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  cells: TileCoord[];
  floors: number;
  level: number;
  state: BuildingState;
  builtDay: number;
  /** Construction days still to go; 0 once built. */
  daysLeft: number;
  /** Days still to go before everyone has moved in; 0 once they are there. */
  moveInLeft: number;
  /** How many residents (homes) or jobs (the rest) the finished building holds. */
  capacity: number;
  residents: number;
  jobs: number;
  /** Growth put it here on its own; the player placed it from a card (P-3.5). */
  placedBy: 'growth' | 'player';
  /** The card a placed building came from (null when it grew). */
  cardId: string | null;
  /** Which look of the card it uses (0 when it grew). */
  variant: number;
  /** The side its front faces; a grown lot faces its road. */
  front: LotEdge | null;
  /** What the player paid for it, for the refund rule; 0 when it grew. */
  paid: number;
  /** The day it was placed; 0 when it grew. */
  placedDay: number;
  /**
   * Days this building has gone without sewage (sewage.md §2). Homes empty at 14; the building
   * itself is never demolished.
   */
  noSewageDays: number;
  /**
   * P-7.3 counters. They are written by `startBuilding` and by the save loader, so a live building
   * always has them; they are optional in the type only so an older test fixture stays valid, and
   * every read treats a missing one as zero.
   */
  /** True while a need has gone unmet long enough to show (buildings.md §20). */
  declining?: boolean;
  /** Days its next level has been available (3 levels it up). */
  levelUpDays?: number;
  /** Days its level's requirement has been lost (14 levels it down). */
  levelDownDays?: number;
  /** Days a need has been unmet: 7 marks it Declining, 21 abandons it. */
  needDays?: number;
  /** Days it has stood on a zone that is no longer its own (7 abandons it). */
  wrongZoneDays?: number;
  /** The day it was abandoned; 0 while it is not. */
  abandonedDay?: number;
  /**
   * The style pen of the district it was started in (Phase 13, `city-styles.md` §10). Optional so
   * every older save and fixture loads unchanged; a missing one means the map's own style.
   */
  styleId?: string;
  /** A Rebuild now order: the style it will become, and the days of re-skinning left (P-13.2). */
  restyleTo?: string | null;
  restyleDays?: number;
  /**
   * A home painted with another homes density (2026-12-28): it waits to be rebuilt as `value`. `perDay` is how
   * many homes of that brush stroke may start in a day, `begun` how many of them already gave way. Missing on every
   * other building and in older saves.
   */
  rebuild?: { value: number; perDay: number; stroke: number; begun?: number };
  /** A building site that replaces homes painted with another density: it has builders of its own (builder-teams.md §2). Gone once it is built. */
  replaces?: true;
}

export type DemandTypeId = 'homes' | 'shops' | 'offices' | 'industry';
export type Demand = Record<DemandTypeId, number>;

/** `zone` is saved only for a home left standing on another homes density than its own. */
export type SavedBuilding = Omit<BuildingRecord, 'cells' | 'zoneValue'> & { zone?: number };

export const BUILDING_RULES = {
  requiresUtilities: buildingData.requiresUtilities,
  minDays: buildingData.construction.minDays,
  maxDays: buildingData.construction.maxDays,
  daysPerFloor: buildingData.construction.daysPerFloor,
  daysPerCell: buildingData.construction.daysPerCell,
  moveInDays: buildingData.construction.moveInDays,
  /** Share of a building's places that fills again each day after people left. */
  refillSharePerDay: buildingData.construction.refillSharePerDay,
} as const;

const DEMAND_MAX = balance.demand.max;

const TYPES = buildingData.types as Record<string, Record<string, BuildingForm>>;

export function buildingDef(typeId: string, densityId: string): BuildingForm | null {
  return TYPES[typeId]?.[densityId] ?? null;
}

/** Days a finished building takes to fill: the denser the homes, the longer (play-test 20k: 81, 92). */
export function moveInDaysOf(typeId: string, densityId: string): number {
  const byDensity = buildingData.construction.homesMoveInDays as Record<string, number>;
  return typeId === 'homes' ? (byDensity[densityId] ?? BUILDING_RULES.moveInDays) : BUILDING_RULES.moveInDays;
}

/** Construction days from the size of the lot and the floors the form needs (0.5 to 2 days). */
export function constructionDaysFor(def: BuildingForm, cells: number): number {
  return constructionDaysForSize(cells, def.floors);
}

/** Construction time for any footprint: a placed building picks its own floors (P-3.5). */
export function constructionDaysForSize(cells: number, floors: number): number {
  const raw = floors * BUILDING_RULES.daysPerFloor + cells * BUILDING_RULES.daysPerCell;
  const clamped = Math.min(BUILDING_RULES.maxDays, Math.max(BUILDING_RULES.minDays, raw));
  return Math.round(clamped * 100) / 100;
}

/** How far a building site is, from 0 to 1. */
export const siteProgress = (site: Pick<BuildingRecord, 'daysLeft' | 'cells' | 'floors'>): number =>
  Math.min(1, Math.max(0, 1 - site.daysLeft / Math.max(0.01, constructionDaysForSize(site.cells.length, site.floors))));

/**
 * The four demand bars (`population-demand.md` §2). The formula lives in `population.ts`; this
 * function is the one seam every caller has used since Phase 3, so it stays and delegates.
 */
export function demandFor(world: TerrainWorld, mode: ModeId): Demand {
  // The city acts on the bars as they stand; `advanceDemand` walks them towards the formula by the hour.
  return mode === 'sandbox' || !world.demandNow ? demandFrom(world, mode) : world.demandNow;
}

/** True when a lot already has a grown building on it (its cells are occupied by one). */
export function lotHasBuilding(world: TerrainWorld, lot: ZoneLot): boolean {
  for (const cell of lot.cells) {
    if (world.occupantAt(cell.x, cell.z)?.kind === 'building') return true;
  }
  return false;
}

/** A waiting lot with road access, demand above zero and nothing built on it yet. */
export function lotReadyToGrow(world: TerrainWorld, lot: ZoneLot, demand: Demand): boolean {
  if (lot.state !== 'waiting' || !lot.frontage) return false;
  // Rubble has to be cleared first (disasters.md §21, Phase 10 owner answer 12): a home never rises
  // out of its own ruin.
  if (
    world.ruins.some((ruin) =>
      lot.cells.some((cell) => cell.x >= ruin.x0 && cell.x <= ruin.x1 && cell.z >= ruin.z0 && cell.z <= ruin.z1),
    )
  ) {
    return false;
  }
  if (lotHasBuilding(world, lot)) return false;
  // A district's high-rise ban refuses high-density growth inside it (Phase 13B, answer 17a), so
  // the policy's land-value bonus is paid for with the towers the district gives up.
  const cx = Math.floor((lot.x0 + lot.x1) / 2);
  const cz = Math.floor((lot.z0 + lot.z1) / 2);
  if (lot.densityId === 'high' && districtPolicyOn(world, cx, cz, 'highRiseBan')) return false;
  if (growthPausedAt(world, cx, cz)) return false;
  const type = lot.typeId as DemandTypeId;
  return (demand[type] ?? 0) > 0;
}

/** Trees under a new building are cut, the same as under a road (P-3.4, found while playing). */
export function cutTreesAt(world: TerrainWorld, cells: TileCoord[]): void {
  const keys = new Set(cells.map((cell) => `${cell.x},${cell.z}`));
  const kept = world.trees.filter((tree) => !keys.has(`${Math.floor(tree.x)},${Math.floor(tree.z)}`));
  if (kept.length === world.trees.length) return;
  world.trees.length = 0;
  world.trees.push(...kept);
  world.markCellsDirty(cells);
}

/** Start construction on a lot: one record, its cells occupied, nothing paid (grown). */
export function startBuilding(world: TerrainWorld, lot: ZoneLot): BuildingRecord | null {
  const def = buildingDef(lot.typeId, lot.densityId);
  if (!def) return null;
  const id = `b${world.nextBuildingId}`;
  world.nextBuildingId += 1;
  const cells: TileCoord[] = lot.cells.map((cell) => ({ ...cell }));
  // Decor standing where the building grows is displaced and its price refunded
  // (`decoration-surfaces.md` §4). Sandbox refunds nothing, because nothing was paid.
  const displaced = world.decor.filter((item) => cells.some((cell) => cell.x === item.x && cell.z === item.z));
  if (displaced.length > 0) {
    const refund = displaced.reduce((sum, item) => sum + (decorCard(item.cardId)?.price ?? 0), 0);
    const gone = new Set(displaced.map((item) => item.id));
    world.decor = world.decor.filter((item) => !gone.has(item.id));
    if (world.treasury !== null && refund > 0) {
      world.treasury = Math.round((world.treasury + refund) * 100) / 100;
    }
    world.markCellsDirty(displaced.map((item) => ({ x: item.x, z: item.z })));
    world.touchDecor();
  }
  const isHome = lot.typeId === 'homes';
  // The district's style pen decides how this building will look (P-13.1). Read straight from the
  // world so buildings.ts needs no import from districts.ts (which imports this file's type).
  const centreX = Math.floor((lot.x0 + lot.x1) / 2);
  const centreZ = Math.floor((lot.z0 + lot.z1) / 2);
  const districtId = world.districtCells[world.cellIndex(centreX, centreZ)] ?? 0;
  const districtStyle = districtId ? world.districts.find((district) => district.id === districtId)?.styleId : undefined;
  const building: BuildingRecord = {
    id,
    typeId: lot.typeId,
    densityId: lot.densityId,
    nameKey: def.nameKey,
    form: def.form,
    zoneValue: lot.value,
    x0: lot.x0,
    z0: lot.z0,
    x1: lot.x1,
    z1: lot.z1,
    cells,
    styleId: districtStyle ?? world.styleId,
    floors: def.floors,
    level: 1,
    state: 'constructing',
    builtDay: 0,
    daysLeft: constructionDaysFor(def, cells.length),
    moveInLeft: 0,
    capacity: isHome ? def.residents : def.jobs,
    residents: 0,
    jobs: 0,
    placedBy: 'growth',
    cardId: null,
    variant: 0,
    front: lot.frontage?.edge ?? null,
    paid: 0,
    placedDay: 0,
    noSewageDays: 0,
    declining: false,
    levelUpDays: 0,
    levelDownDays: 0,
    needDays: 0,
    wrongZoneDays: 0,
    abandonedDay: 0,
  };
  world.buildings.push(building);
  for (const cell of cells) world.addBuildingCell(cell.x, cell.z, def.nameKey, id);
  cutTreesAt(world, cells);
  world.touchBuildings();
  return building;
}

export interface GrowthOptions {
  day: number;
  mode: ModeId;
  /** Overrides the stand-in demand (tests, and the dev panel later). */
  demand?: Demand;
  /**
   * Whether a building may take people in (Phase 4: no power or no water means inactive). A building
   * that is inactive stays built and empty, and turns active by itself when supply arrives.
   */
  isActive?: (building: BuildingRecord) => boolean;
}

export interface GrowthEvents {
  started: BuildingRecord[];
  completed: BuildingRecord[];
  movedIn: BuildingRecord[];
}

/** Part-people waiting to arrive: the clock ticks many times a day, so a small step is carried over. */
const refillCarry = new WeakMap<BuildingRecord, number>();

/**
 * Empty places fill again (owner play-test 2026-12-27). People who left through illness or bad days
 * used to leave their home empty for ever, so a city shrank while its homes demand read 100 %. A
 * finished, supplied building now takes in `refillSharePerDay` of its places a day while its kind
 * is in demand.
 */
function refillBuildings(
  world: TerrainWorld,
  days: number,
  demand: Demand,
  isActive?: (building: BuildingRecord) => boolean,
  /** How fast people move into homes (`growthPace`). */
  pace = 1,
): void {
  for (const building of world.buildings) {
    if (building.state !== 'built' || building.declining || building.moveInLeft > 0) continue;
    const homes = building.typeId === 'homes';
    const empty = building.capacity - (homes ? building.residents : building.jobs);
    if (empty <= 0) {
      refillCarry.delete(building);
      continue;
    }
    if ((demand[building.typeId as DemandTypeId] ?? 0) <= 0) continue;
    if (isActive && !isActive(building)) continue;
    const due = (refillCarry.get(building) ?? 0) + building.capacity * BUILDING_RULES.refillSharePerDay * days * (homes ? pace : 1);
    const arriving = Math.min(empty, Math.floor(due + 1e-9));
    refillCarry.set(building, arriving === empty ? 0 : due - arriving);
    if (arriving <= 0) continue;
    if (homes) {
      building.residents += arriving;
      world.population += arriving;
    } else {
      building.jobs += arriving;
    }
  }
}

/** Builders on their way, per zone type: part-starts carried from one small clock step to the next. */
const startCarry = new WeakMap<TerrainWorld, Partial<Record<DemandTypeId, number>>>();

/** How many waiting lots of one zone type start building in a day (owner request 2026-12-28). */
export function startsPerDay(waiting: number, demand: number): number {
  const pace = buildingData.startPace;
  const share = Math.min(1, Math.max(0, demand / DEMAND_MAX));
  return (pace.basePerDay + pace.shareOfWaiting * waiting) * (pace.lowDemandFactor + (1 - pace.lowDemandFactor) * share);
}

/** A smaller number builds sooner: the street side first, then the plots nearest the city's start, a little mixed. */
function startOrder(world: TerrainWorld, lot: ZoneLot): number {
  const front = lot.frontage;
  const back = front
    ? Math.max(lot.x0 - front.x, front.x - lot.x1, lot.z0 - front.z, front.z - lot.z1, 1) - 1
    : 0;
  const away = Math.hypot((lot.x0 + lot.x1) / 2 - world.start.x, (lot.z0 + lot.z1) / 2 - world.start.z);
  const mix = (Math.imul(lot.x0 * 73 + lot.z0 * 179 + (world.meta.seed ?? 1), 0x9e3779b1) >>> 0) / 2 ** 32;
  return back * world.size * 2 + away + mix * buildingData.startPace.shuffleCells;
}

/**
 * Start building on some of the lots that can, never all at once: a painted street fills in plot by
 * plot. The first plot starts straight away, so the player sees that zoning worked.
 */
function startWaitingLots(world: TerrainWorld, days: number, demand: Demand, pace: number): BuildingRecord[] {
  const ready = new Map<DemandTypeId, ZoneLot[]>();
  for (const lot of lotsOf(world)) {
    if (!lotReadyToGrow(world, lot, demand)) continue;
    const type = lot.typeId as DemandTypeId;
    const list = ready.get(type);
    if (list) list.push(lot);
    else ready.set(type, [lot]);
  }
  // With builder teams on, the private builders are the one limit: so many sites at once (builder-teams.md §2).
  if (buildersOn(world)) return startWithBuilders(world, days, ready, demand, pace);
  const before = startCarry.get(world) ?? {};
  // A type with nothing waiting is left out, so its next plot starts straight away again.
  const after: Partial<Record<DemandTypeId, number>> = {};
  const started: BuildingRecord[] = [];
  for (const [type, lots] of ready) {
    const carried = before[type];
    const due = (carried ?? 1) + startsPerDay(lots.length, demand[type]) * days * (type === 'homes' ? pace : 1);
    const count = Math.min(lots.length, Math.floor(due + 1e-9));
    if (count < lots.length) after[type] = due - count;
    if (count <= 0) continue;
    const order = new Map(lots.map((lot) => [lot, startOrder(world, lot)]));
    lots.sort((a, b) => order.get(a)! - order.get(b)!);
    for (const lot of lots.slice(0, count)) {
      const building = startBuilding(world, lot);
      if (building) started.push(building);
    }
  }
  startCarry.set(world, after);
  return started;
}

/** Share of full speed a zone type builds at: from lowDemandFactor with no demand to 1 with full demand. */
const demandShare = (demand: number): number =>
  buildingData.startPace.lowDemandFactor + (1 - buildingData.startPace.lowDemandFactor) * Math.min(1, Math.max(0, demand / DEMAND_MAX));

/** Free private builders take the next plots; the type people want most gets the next site. */
function startWithBuilders(world: TerrainWorld, days: number, ready: Map<DemandTypeId, ZoneLot[]>, demand: Demand, pace: number): BuildingRecord[] {
  const started: BuildingRecord[] = [];
  const { most, busy } = privateBuilders(world);
  let free = most - busy;
  const before = startCarry.get(world) ?? {};
  const after: Partial<Record<DemandTypeId, number>> = {};
  startCarry.set(world, after);
  if (ready.size === 0) return started;
  const sites: Partial<Record<DemandTypeId, number>> = {};
  for (const building of world.buildings) {
    if (building.state === 'constructing' && building.placedBy !== 'player' && !building.replaces) sites[building.typeId as DemandTypeId] = (sites[building.typeId as DemandTypeId] ?? 0) + 1;
  }
  const types = [...ready].map(([type, lots]) => {
    const order = new Map(lots.map((lot) => [lot, startOrder(world, lot)]));
    const share = demandShare(demand[type]) * (type === 'homes' ? pace : 1);
    // They do not all arrive in the same minute: the first plot at once, the others spread over part of a day.
    const due = Math.min(most, (before[type] ?? 1) + (most / BUILDERS.privateFillDays) * share * days);
    return { type, share, due, lots: lots.sort((a, b) => order.get(b)! - order.get(a)!), room: Math.max(1, Math.round(most * share)) - (sites[type] ?? 0), at: sites[type] ?? 0 };
  });
  while (free > 0) {
    const next = types.filter((item) => item.room > 0 && item.lots.length > 0 && item.due >= 1).sort((a, b) => b.share / (b.at + 1) - a.share / (a.at + 1))[0];
    if (!next) break;
    const building = startBuilding(world, next.lots.pop()!);
    if (!building) continue;
    started.push(building);
    next.at += 1;
    next.due -= 1;
    next.room -= 1;
    free -= 1;
  }
  // Starts are not saved up while there are no builders for them.
  for (const { type, due, lots } of types) if (lots.length > 0) after[type] = Math.min(1, due);
  return started;
}

/**
 * One day of growth: finish what was under construction, move in what finished, then start
 * construction on a few of the lots that can. Called once per game day, so it only advances while the
 * clock runs (aspect 20: "only advances while time runs").
 */
export function growCity(world: TerrainWorld, days: number, options: GrowthOptions): GrowthEvents {
  const events: GrowthEvents = { started: [], completed: [], movedIn: [] };
  if (!Number.isFinite(days) || days <= 0) return events;

  // Low approval slows moving in, never the demand bar itself, and nobody is made to leave.
  const { pace } = growthPace(world);
  world.builders.day = options.day;
  syncBuilders(world);
  for (const building of world.buildings) {
    if (building.state === 'constructing') {
      if (waitsForTeam(world, building.id)) continue;
      // Never round the remainder: the clock ticks many times a day, and rounding a small step
      // back to two decimals froze construction completely (found while measuring the pacing).
      building.daysLeft = Math.max(0, building.daysLeft - days * (building.placedBy === 'player' ? workRate(world, building) : 1));
      if (building.daysLeft > 0) continue;
      if (buildersOn(world) && building.placedBy !== 'player') {
        building.by = [];
        building.byDay = options.day;
      }
      jobDone(world, building.id, building);
      delete building.replaces;
      building.state = 'built';
      building.builtDay = options.day;
      building.moveInLeft = moveInDaysOf(building.typeId, building.densityId);
      events.completed.push(building);
      world.touchBuildings();
      continue;
    }
    if (building.moveInLeft > 0) {
      // Owner rule 2026-11-17: a building with no power or water is inactive — nobody moves in.
      // Construction itself never pauses for a utility.
      if (options.isActive && !options.isActive(building)) continue;
      // People and jobs arrive **during** the move-in day, not in one jump at the end, so a
      // finished house fills up while the player watches (owner pacing report, 2026-11-16).
      building.moveInLeft = Math.max(0, building.moveInLeft - days * (building.typeId === 'homes' ? pace : 1));
      const done = building.moveInLeft === 0;
      const target = done
        ? building.capacity
        : Math.round(
            building.capacity * (1 - building.moveInLeft / moveInDaysOf(building.typeId, building.densityId)),
          );
      const arrived = target - (building.typeId === 'homes' ? building.residents : building.jobs);
      if (arrived > 0) {
        if (building.typeId === 'homes') {
          building.residents += arrived;
          world.population += arrived;
        } else {
          building.jobs += arrived;
        }
      }
      if (done) events.movedIn.push(building);
    }
  }

  const demand = options.demand ?? demandFor(world, options.mode);
  refillBuildings(world, days, demand, options.isActive, pace);
  events.started.push(...startWaitingLots(world, days, demand, pace));
  return events;
}

export function buildingById(world: TerrainWorld, id: string): BuildingRecord | undefined {
  return world.buildings.find((building) => building.id === id);
}

/** True when the zone under a building is no longer the zone it was grown for (zoning §21). */
export function buildingWrongZone(world: TerrainWorld, building: BuildingRecord): boolean {
  // A building the player placed belongs to no zone, so no zone can be wrong under it.
  if (building.placedBy === 'player') return false;
  for (const cell of building.cells) {
    const value = world.zoneValueAt(cell.x, cell.z);
    if (value === building.zoneValue) continue;
    // A home on any homes zone is at home: another density rebuilds it in place, it is never left to decay.
    if (building.typeId === 'homes' && zoneAtValue(value)?.typeId === 'homes') continue;
    return true;
  }
  return false;
}

/** "16 Shops · 4 builders" style numbers for the HUD and the panel. */
export function buildingsSummary(world: TerrainWorld): {
  built: number;
  building: number;
  wrongZone: number;
  residents: number;
  jobs: number;
} {
  let built = 0;
  let building = 0;
  let wrongZone = 0;
  let residents = 0;
  let jobs = 0;
  for (const record of world.buildings) {
    if (record.state === 'built') built += 1;
    // An abandoned building is neither: it used to be counted as a building site.
    else if (record.state === 'constructing') building += 1;
    if (buildingWrongZone(world, record)) wrongZone += 1;
    residents += record.residents;
    jobs += record.jobs;
  }
  return { built, building, wrongZone, residents, jobs };
}

/**
 * Bulldoze a grown building: no refund (it was never paid for, buildings §8), its cells free
 * again and its zone kept, so the empty lot can grow again. One undo step.
 */
export function bulldozeBuildingCommand(world: TerrainWorld, building: BuildingRecord): Command {
  const cells = building.cells.map((cell) => ({ ...cell }));
  return {
    labelKey: 'cmd.bulldoze',
    moneyDelta: 0,
    canUndo: () => ({ ok: true }),
    do: () => {
      world.buildings = world.buildings.filter((item) => item.id !== building.id);
      for (const cell of cells) world.removeBuildingCell(cell.x, cell.z);
      // The record keeps its residents, so undo can put the same people back.
      world.population = Math.max(0, world.population - building.residents);
      world.markCellsDirty(cells);
      world.touchBuildings();
    },
    undo: () => {
      world.buildings = [...world.buildings, building];
      for (const cell of cells) world.addBuildingCell(cell.x, cell.z, building.nameKey, building.id);
      world.population += building.residents;
      world.markCellsDirty(cells);
      world.touchBuildings();
    },
  };
}

/** Buildings in a save: the rectangle and the state, never the cells (they are derived). */
export function buildingsToSave(world: TerrainWorld): SavedBuilding[] {
  return world.buildings.map(({ cells: _cells, zoneValue: zone, ...rest }) =>
    zone === zoneValue(rest.typeId, rest.densityId) ? { ...rest } : { ...rest, zone },
  );
}

/** Load buildings from a save into a world that already has its zones. Never throws on junk. */
export function applySavedBuildings(world: TerrainWorld, saved: unknown): void {
  // Loading replaces the buildings: take out the people the old ones held first, so a second call
  // (or a reload into a world that already grew) cannot double the population.
  for (const old of world.buildings) {
    if (old.typeId === 'homes') world.population = Math.max(0, world.population - old.residents);
  }
  world.buildings = [];
  world.nextBuildingId = 1;
  const list = Array.isArray(saved) ? saved : [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Partial<SavedBuilding>;
    const def = buildingDef(String(item.typeId), String(item.densityId));
    if (!def) continue;
    const x0 = Math.floor(Number(item.x0));
    const z0 = Math.floor(Number(item.z0));
    const x1 = Math.floor(Number(item.x1));
    const z1 = Math.floor(Number(item.z1));
    if (![x0, z0, x1, z1].every(Number.isFinite) || x1 < x0 || z1 < z0) continue;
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
    const id = typeof item.id === 'string' && item.id ? item.id : `b${world.nextBuildingId}`;
    const state: BuildingState =
      item.state === 'constructing' ? 'constructing' : item.state === 'abandoned' ? 'abandoned' : 'built';
    const capacity = Number.isFinite(Number(item.capacity)) ? Number(item.capacity) : 0;
    const building: BuildingRecord = {
      id,
      typeId: String(item.typeId),
      densityId: String(item.densityId),
      nameKey: def.nameKey,
      form: def.form,
      zoneValue: zoneAtValue(Number(item.zone))?.typeId === item.typeId ? Number(item.zone) : zoneValue(String(item.typeId), String(item.densityId)),
      x0,
      z0,
      x1,
      z1,
      cells,
      floors: Number.isFinite(Number(item.floors)) ? Number(item.floors) : def.floors,
      level: Number.isFinite(Number(item.level)) ? Math.max(1, Math.floor(Number(item.level))) : 1,
      state,
      builtDay: Number.isFinite(Number(item.builtDay)) ? Number(item.builtDay) : 0,
      daysLeft: state === 'constructing' && Number.isFinite(Number(item.daysLeft)) ? Number(item.daysLeft) : 0,
      moveInLeft: Number.isFinite(Number(item.moveInLeft)) ? Number(item.moveInLeft) : 0,
      capacity,
      residents: Number.isFinite(Number(item.residents)) ? Number(item.residents) : 0,
      jobs: Number.isFinite(Number(item.jobs)) ? Number(item.jobs) : 0,
      // Older saves only ever held grown buildings (save version 5 and below).
      placedBy: item.placedBy === 'player' ? 'player' : 'growth',
      cardId: typeof item.cardId === 'string' && item.cardId ? item.cardId : null,
      variant: Number.isFinite(Number(item.variant)) ? Number(item.variant) : 0,
      // Cities saved before 2026-12-28 hold grown homes turned to a road at their corner: look again.
      front:
        (item.placedBy !== 'player' && frontageOf(world, x0, z0, x1, z1)?.edge) ||
        (item.front === 'N' || item.front === 'S' || item.front === 'E' || item.front === 'W' ? item.front : null),
      paid: Number.isFinite(Number(item.paid)) ? Number(item.paid) : 0,
      placedDay: Number.isFinite(Number(item.placedDay)) ? Number(item.placedDay) : 0,
      noSewageDays: Number.isFinite(Number(item.noSewageDays)) ? Number(item.noSewageDays) : 0,
      // P-7.3 counters. A version 14 city had no levels or decline, so it loads as a healthy city
      // with level 1 buildings and every counter at zero.
      declining: item.declining === true,
      levelUpDays: Number.isFinite(Number(item.levelUpDays)) ? Number(item.levelUpDays) : 0,
      levelDownDays: Number.isFinite(Number(item.levelDownDays)) ? Number(item.levelDownDays) : 0,
      needDays: Number.isFinite(Number(item.needDays)) ? Number(item.needDays) : 0,
      wrongZoneDays: Number.isFinite(Number(item.wrongZoneDays)) ? Number(item.wrongZoneDays) : 0,
      abandonedDay: Number.isFinite(Number(item.abandonedDay)) ? Number(item.abandonedDay) : 0,
      // Phase 13: a save from before version 22 has no style, so it reads as the map's own look.
      styleId: typeof item.styleId === 'string' && item.styleId ? item.styleId : undefined,
      restyleTo: typeof item.restyleTo === 'string' && item.restyleTo ? item.restyleTo : null,
      restyleDays: Number.isFinite(Number(item.restyleDays)) ? Number(item.restyleDays) : 0,
    };
    Object.assign(building, savedBuiltWith(item));
    if (state === 'constructing' && item.replaces === true) building.replaces = true;
    const order = item.rebuild;
    if (order && zoneAtValue(Number(order.value))?.typeId === 'homes') {
      building.rebuild = { value: Number(order.value), perDay: Math.max(1, Math.floor(Number(order.perDay)) || 1), stroke: Math.floor(Number(order.stroke)) || 1 };
      if (Number(order.begun) > 0) building.rebuild.begun = Math.floor(Number(order.begun));
    }
    world.buildings.push(building);
    for (const cell of cells) world.addBuildingCell(cell.x, cell.z, def.nameKey, id);
    if (building.typeId === 'homes') world.population += building.residents;
    const number = Number(String(id).replace(/^b/, ''));
    if (Number.isFinite(number)) world.nextBuildingId = Math.max(world.nextBuildingId, number + 1);
  }
  world.touchBuildings();
}
