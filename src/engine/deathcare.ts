import { ideaCommand } from './buildingIdeas';
import type { Command } from './commands';
import { findByBuilding, findById } from './lookup';
import balance from '../data/balance.json';
import type { BuildingRecord } from './buildings';
import {
  cityCoverage,
  roadBesideCells,
  serviceCard,
  type ServiceRecord,
} from './services';
import { frontageOf, placesReached, streetWalk, type Frontage } from './streetWalk';
import { CELL_METERS, type TerrainWorld } from './world';

/**
 * Deathcare (Phase 6, piece P-6.8): `docs/specs/deathcare.md` §2, §3, §4, §7, §10, §17 and §19-§21.
 *
 * People pass away at a yearly rate spread over the days. A body waits at the home it came from
 * until a cemetery or crematorium covering that home collects it: a cemetery spends one of its
 * spaces (20 at first, one more every 5 days), a crematorium uses its daily 40. A cemetery that fills up stops accepting, and a
 * player can close one so it becomes a quiet memorial park. Three days with a body nobody collects
 * costs the building 15 happiness, read as an approval complaint and never stored.
 *
 * Collection uses the shared coverage solve (road reach, farthest-first), so a hearse needs the same
 * streets a clinic does. All numbers live in `balance.json → deathcare` and the two cards' own
 * `services.json` rows.
 */

export const DEATHCARE = balance.deathcare;

/** Bodies waiting at one home. */
export interface DeathWaiting {
  buildingId: string;
  waiting: number;
  /** Days in a row with a body nobody has collected. */
  uncoveredDays: number;
}

export interface DeathcareEvents {
  /** People who passed away this step. */
  died: number;
  /** Bodies a cemetery or crematorium collected this step. */
  collected: number;
  /** Homes where the waiting has just passed `uncollectedDays` (for the respectful alert). */
  uncollected: BuildingRecord[];
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/** How many people should pass away in `days` from this many residents, carried in fractions. */
export function deathsFor(residents: number, days: number, carried: number): { died: number; carried: number } {
  if (residents <= 0 || days <= 0) return { died: 0, carried };
  const next = carried + (residents * DEATHCARE.deathsPerYear * days) / 365;
  const died = Math.floor(next + 1e-9);
  return { died, carried: next - died };
}

/** A home record, made on demand. */
function waitingOf(world: TerrainWorld, buildingId: string): DeathWaiting | undefined {
  return findByBuilding(world.deathcare, buildingId);
}

function touchWaiting(world: TerrainWorld): void {
  world.touchDeathcare();
}

/**
 * Bring the waiting list in line with the homes that exist: homes that are gone lose their record,
 * and every other home keeps the bodies it had.
 */
export function syncDeathcare(world: TerrainWorld): DeathWaiting[] {
  const alive = new Set(
    world.buildings
      .filter((building) => building.state === 'built' && building.typeId === 'homes' && building.residents > 0)
      .map((building) => building.id),
  );
  world.deathcare = world.deathcare.filter(
    (record) => alive.has(record.buildingId) && record.waiting > 0,
  );
  return world.deathcare;
}

/** Put bodies at a home (the test hook and the browser case). */
export function buryAt(world: TerrainWorld, buildingId: string, count: number): DeathWaiting | null {
  const building = world.buildings.find((item) => item.id === buildingId);
  if (!building || building.typeId !== 'homes') return null;
  const add = Math.max(0, Math.round(count));
  if (add === 0) return waitingOf(world, buildingId) ?? null;
  let record = waitingOf(world, buildingId);
  if (!record) {
    record = { buildingId, waiting: 0, uncoveredDays: 0 };
    world.deathcare = [...world.deathcare, record];
  }
  record.waiting += add;
  touchWaiting(world);
  return record;
}

/**
 * Which homes each deathcare building reaches today. Unlike the people-counting solve this ignores
 * capacity: a crematorium's 40 is bodies a day, not people covered, so a home with 4,000 residents
 * must still be reachable by the hearse.
 */
function deathcareReach(world: TerrainWorld, coverage: ReturnType<typeof cityCoverage>): Map<string, string[]> {
  const homes = world.buildings.filter(
    (building) => building.state === 'built' && building.typeId === 'homes' && building.residents > 0,
  );
  const reach = new Map<string, string[]>();
  let front: Frontage | null = null;
  for (const record of world.services) {
    const card = serviceCard(record.cardId);
    if (!card || card.serviceId !== 'deathcare') continue;
    const info = coverage.byBuilding[record.id];
    if (!info || info.state !== 'operating') continue;
    const limit = info.reachMeters;
    if (card.reachMode !== 'radius') {
      const walk = streetWalk(world, roadBesideCells(world, record), limit);
      if (walk.cells.length === 0) continue;
      front ??= frontageOf(world, homes.map((home) => roadBesideCells(world, home).map((cell) => world.cellIndex(cell.x, cell.z))));
      reach.set(record.id, placesReached(walk, front, CELL_METERS, limit).map(({ place }) => homes[place].id));
      continue;
    }
    const parts: string[] = [];
    for (const building of homes) {
      const centre = { x: (building.x0 + building.x1 + 1) / 2 - 0.5, z: (building.z0 + building.z1 + 1) / 2 - 0.5 };
      const distance = Math.hypot(
        centre.x - (record.x0 + record.x1 + 1) / 2,
        centre.z - (record.z0 + record.z1 + 1) / 2,
      ) * CELL_METERS;
      if (distance <= limit + 1e-9) parts.push(building.id);
    }
    reach.set(record.id, parts);
  }
  return reach;
}

/** The cemeteries that have not been turned into a park. */
function activeCemeteries(world: TerrainWorld): ServiceRecord[] {
  return world.services.filter(
    (record) =>
      serviceCard(record.cardId)?.id === 'cemetery' && !record.closedAsPark,
  );
}

/** True when a cemetery has used every plot it has (`deathcare.md` §20: Open → Full). */
export function cemeteryFull(record: ServiceRecord): boolean {
  const card = serviceCard(record.cardId);
  if (!card || card.id !== 'cemetery') return false;
  return (record.plotsUsed ?? 0) >= (record.spaces ?? card.capacity);
}

/** Plots used and offered by one cemetery. */
export function cemeteryPlots(record: ServiceRecord): { used: number; capacity: number } {
  const card = serviceCard(record.cardId);
  const capacity = card && card.id === 'cemetery' ? (record.spaces ?? card.capacity) : 0;
  return { used: clamp(record.plotsUsed ?? 0, 0, capacity), capacity };
}

/** The standing cemeteries gain a space every few days. */
function openSpaces(world: TerrainWorld, days: number): void {
  for (const record of activeCemeteries(world)) {
    if (record.daysLeft > 0) continue;
    record.spaceDays = (record.spaceDays ?? 0) + days;
    const more = Math.floor(record.spaceDays / DEATHCARE.spaceEveryDays + 1e-9);
    if (more <= 0) continue;
    record.spaceDays -= more * DEATHCARE.spaceEveryDays;
    record.spaces = (record.spaces ?? serviceCard(record.cardId)!.capacity) + more;
  }
}

export interface CemeteryOutlook {
  /** Cemeteries that stand and still take people. */
  yards: ServiceRecord[];
  free: number;
  /** Days until all are full at today's pace; null when the new spaces keep up or a crematorium helps. */
  daysLeft: number | null;
  /** A crematorium works, so nobody has to wait. */
  relieved: boolean;
}

/** How long the cemeteries last (building-ideas.md). */
export function cemeteryOutlook(world: TerrainWorld): CemeteryOutlook {
  const yards = activeCemeteries(world).filter((record) => record.daysLeft <= 0);
  const free = yards.reduce((sum, record) => sum + Math.max(0, cemeteryPlots(record).capacity - (record.plotsUsed ?? 0)), 0);
  const relieved = world.services.some((record) => record.cardId === 'crematorium' && record.daysLeft <= 0 && !record.switchedOff);
  const net = (world.population * DEATHCARE.deathsPerYear) / 365 - yards.length / DEATHCARE.spaceEveryDays;
  return { yards, free, daysLeft: relieved || net <= 1e-9 ? null : Math.ceil(free / net), relieved };
}

/** Days until this cemetery's next space. */
export const nextSpaceIn = (record: ServiceRecord): number => Math.max(1, Math.ceil(DEATHCARE.spaceEveryDays - (record.spaceDays ?? 0)));

export const canExtendCemetery = (world: TerrainWorld, record: ServiceRecord): boolean =>
  record.cardId === 'cemetery' && !record.closedAsPark && record.daysLeft <= 0 && (world.treasury === null || (record.extended ?? 0) < DEATHCARE.extendTimes);
/** More ground for one cemetery. It can be undone until somebody lies there. */
export function extendCemeteryCommand(world: TerrainWorld, record: ServiceRecord): Command | null {
  if (!canExtendCemetery(world, record)) return null;
  const add = (times: 1 | -1) => {
    record.spaces = (record.spaces ?? serviceCard(record.cardId)!.capacity) + times * DEATHCARE.extendSpaces;
    record.extended = (record.extended ?? 0) + times;
    world.touchServices();
  };
  return ideaCommand(world, 'cmd.extendCemetery', world.treasury === null ? 0 : DEATHCARE.extendCost, () => add(1), () => add(-1), () => cemeteryPlots(record).capacity - (record.plotsUsed ?? 0) >= DEATHCARE.extendSpaces);
}

/**
 * Close a cemetery so it becomes a quiet memorial park (`deathcare.md` §4 and §21). A setting, like
 * switching a building off: never an undo step. Only a cemetery can be closed.
 */
export function closeCemetery(world: TerrainWorld, recordId: string): boolean {
  const record = world.services.find((item) => item.id === recordId);
  const card = record ? serviceCard(record.cardId) : undefined;
  if (!record || !card || card.id !== 'cemetery') return false;
  record.closedAsPark = true;
  world.touchServices();
  return true;
}

/**
 * What one day of deathcare does: people pass away, a cemetery or crematorium collects what it can
 * reach, and what nobody collects starts counting towards the three-day complaint.
 */
export function advanceDeathcareDays(
  world: TerrainWorld,
  days: number,
  _options: { day: number },
): DeathcareEvents {
  const events: DeathcareEvents = { died: 0, collected: 0, uncollected: [] };
  if (!Number.isFinite(days) || days <= 0) return events;
  openSpaces(world, days);

  const homes = world.buildings.filter(
    (building) => building.state === 'built' && building.typeId === 'homes' && building.residents > 0,
  );
  const residents = homes.reduce((sum, building) => sum + building.residents, 0);

  // 1. Deaths, spread over the homes by how many people live in each. Fractions are carried in
  // `world.deathsCarried`, so a small city still sees a burial now and then.
  const counted = deathsFor(residents, days, world.deathsCarried);
  world.deathsCarried = counted.carried;
  let left = counted.died;
  events.died = counted.died;
  if (left > 0 && residents > 0) {
    for (const building of homes) {
      if (left <= 0) break;
      const share = Math.floor((counted.died * building.residents) / residents);
      const add = Math.min(left, Math.max(0, share));
      if (add > 0) buryAt(world, building.id, add);
      left -= add;
    }
    // Whatever rounding left over goes to the home with the most people.
    if (left > 0 && homes.length > 0) {
      const biggest = homes.reduce((a, b) => (b.residents > a.residents ? b : a));
      buryAt(world, biggest.id, left);
    }
  }

  syncDeathcare(world);
  if (world.deathcare.length === 0) {
    touchWaiting(world);
    return events;
  }

  // 2. Collection through the shared coverage solve: a cemetery spends plots, a crematorium its
  // daily allowance (scaled by funding and staffing exactly like every other service capacity).
  const coverage = cityCoverage(world);
  const crematoriumBudget = new Map<string, number>();
  for (const record of world.services) {
    const card = serviceCard(record.cardId);
    if (!card || card.id !== 'crematorium') continue;
    const info = coverage.byBuilding[record.id];
    if (!info || info.state !== 'operating') continue;
    crematoriumBudget.set(record.id, card.capacity);
  }
  const cemeteries = new Map(activeCemeteries(world).map((record) => [record.id, record]));
  const reach = deathcareReach(world, coverage);

  for (const waiting of [...world.deathcare]) {
    if (waiting.waiting <= 0) continue;
    const covering = [...reach.entries()]
      .filter(([, homes]) => homes.includes(waiting.buildingId))
      .map(([id]) => id);
    for (const id of covering) {
      if (waiting.waiting <= 0) break;
      const cemetery = cemeteries.get(id);
      if (cemetery) {
        if (cemeteryFull(cemetery)) continue;
        const { capacity } = cemeteryPlots(cemetery);
        const used = cemetery.plotsUsed ?? 0;
        const room = capacity - used;
        if (room <= 0) continue;
        const taken = Math.min(waiting.waiting, room);
        cemetery.plotsUsed = used + taken;
        waiting.waiting -= taken;
        events.collected += taken;
        world.touchServices();
        continue;
      }
      const budget = crematoriumBudget.get(id);
      if (budget !== undefined && budget > 0) {
        const taken = Math.min(waiting.waiting, budget);
        crematoriumBudget.set(id, budget - taken);
        waiting.waiting -= taken;
        events.collected += taken;
      }
    }

    if (waiting.waiting > 0) {
      const before = waiting.uncoveredDays;
      waiting.uncoveredDays += days;
      if (before < DEATHCARE.uncollectedDays && waiting.uncoveredDays >= DEATHCARE.uncollectedDays) {
        const building = findById(world.buildings, waiting.buildingId);
        if (building) events.uncollected.push(building);
      }
    } else {
      waiting.uncoveredDays = 0;
    }
  }

  world.deathcare = world.deathcare.filter((record) => record.waiting > 0);
  touchWaiting(world);
  return events;
}

export interface DeathcareReport {
  /** Bodies waiting for collection in the whole city. */
  waiting: number;
  /** Homes with a body nobody has collected today. */
  unserved: number;
  /** Homes whose waiting has passed the three days (each costs 15 happiness). */
  complaining: number;
  /** Every cemetery's plots. */
  cemeteries: Array<{ id: string; used: number; capacity: number; closed: boolean }>;
  /** All-time plots used (a cremation uses none). */
  plotsUsed: number;
}

/** One look at the city's deathcare, for the tests, the panel and the inspector. */
export function deathcareReport(world: TerrainWorld): DeathcareReport {
  const cemeteries = world.services
    .filter((record) => serviceCard(record.cardId)?.id === 'cemetery')
    .map((record) => {
      const plots = cemeteryPlots(record);
      return { id: record.id, used: plots.used, capacity: plots.capacity, closed: record.closedAsPark === true };
    });
  let waiting = 0;
  let complaining = 0;
  for (const record of world.deathcare) {
    waiting += record.waiting;
    if (record.uncoveredDays >= DEATHCARE.uncollectedDays) complaining += 1;
  }
  return {
    waiting,
    unserved: world.deathcare.length,
    complaining,
    cemeteries,
    plotsUsed: cemeteries.reduce((sum, entry) => sum + entry.used, 0),
  };
}

/**
 * The land-value effect of deathcare (`deathcare.md` §7): a working cemetery is worth −5 nearby, a
 * closed memorial park +5. There is no land-value grid before Phase 7, so this is a plain sum the
 * grid will read; it never touches approval.
 */
export function deathcareLandValue(world: TerrainWorld): number {
  let value = 0;
  for (const record of world.services) {
    const card = serviceCard(record.cardId);
    if (!card || card.serviceId !== 'deathcare') continue;
    if (card.id === 'cemetery') {
      value += record.closedAsPark ? DEATHCARE.landValue.memorialPark : DEATHCARE.landValue.cemetery;
    }
  }
  return value;
}

/** The happiness a home loses for its uncollected bodies (0 or `happinessPenalty`). */
export function deathcarePenalty(world: TerrainWorld, buildingId: string): number {
  const record = waitingOf(world, buildingId);
  if (!record || record.waiting <= 0) return 0;
  return record.uncoveredDays >= DEATHCARE.uncollectedDays ? -DEATHCARE.happinessPenalty : 0;
}

/** The deathcare as it goes into a save file (version 14). */
export interface SavedDeathcare {
  waiting: DeathWaiting[];
  /** Fractional deaths carried between days. */
  carried: number;
}

export function deathcareToSave(world: TerrainWorld): SavedDeathcare {
  return {
    waiting: world.deathcare.map((record) => ({ ...record })),
    carried: world.deathsCarried,
  };
}

/** Load the waiting dead from a save. Junk records are skipped, never thrown (`deathcare.md` §15). */
export function applySavedDeathcare(world: TerrainWorld, raw: unknown): void {
  const box = (raw && typeof raw === 'object' ? (raw as Partial<SavedDeathcare>) : {}) as Partial<SavedDeathcare>;
  const waiting: DeathWaiting[] = [];
  for (const item of Array.isArray(box.waiting) ? box.waiting : []) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Partial<DeathWaiting>;
    if (typeof record.buildingId !== 'string') continue;
    const count = Number(record.waiting);
    const days = Number(record.uncoveredDays);
    waiting.push({
      buildingId: record.buildingId,
      waiting: Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0,
      uncoveredDays: Number.isFinite(days) ? Math.max(0, Math.round(days)) : 0,
    });
  }
  const carried = Number(box.carried);
  world.deathcare = waiting.filter((record) => record.waiting > 0);
  world.deathsCarried = Number.isFinite(carried) ? Math.max(0, carried) : 0;
  world.touchDeathcare();
}
