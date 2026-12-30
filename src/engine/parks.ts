import balance from '../data/balance.json';
import type { Command } from './commands';
import {
  SERVICE_RULES,
  serviceCard,
  serviceCoverage,
  serviceSupplyCheck,
  type ServiceId,
  type ServiceRecord,
  type ServicesReport,
} from './services';
import type { ModeId, TerrainWorld } from './world';
import { redoCheck } from './redoCheck';

/**
 * Parks (parks.md, P-6.9).
 *
 * The eleven park items are ordinary service cards: walking reach, capacity and crowding all come
 * from the shared solve (`services.md` §2), so a park can never promise more than the engine does.
 * This file adds the three things the park service needs on top of that:
 *
 * 1. **Land value** (`parks.md` §2 and §8): a derived per-building bonus with a cap, because the
 *    land-value grid is Phase 7's. Nothing is stored, and the function is what Phase 7 will read.
 * 2. **The area generator** (`parks.md` §2 and §3): draw an area, the game fills it with parks; an
 *    area smaller than 2×2 cells is refused with `msg.parks.tooSmall`.
 * 3. **The memorial park** (owner decision 2026-11-18): a closed cemetery covers homes as a park
 *    with a smaller bonus, and keeps the +5 land value `deathcareLandValue` already reports.
 */

/** The tool the parks panel's "Fill an area" button arms. */
export const PARK_AREA_TOOL = 'park-area';

export interface ParkRules {
  /** A building's land-value bonus from parks and trees never exceeds this. */
  landValueCap: number;
  /** What a memorial park adds for the homes it covers, next to a park's own card value. */
  memorialBonus: number;
  /** Trees and fields add their own card land value within this many metres. */
  decorRadiusMeters: number;
  /** The smallest area the generator accepts, in cells. */
  areaMinSide: number;
}

export const PARK_RULES: ParkRules = balance.parks as ParkRules;

const PARKS: ServiceId = 'parks';

/** Parks, and closed cemeteries, as the one park service (a memorial park counts as a park). */
export function parkRecords(world: TerrainWorld): ServiceRecord[] {
  return world.services.filter(
    (record) => record.serviceId === PARKS || (record.serviceId === 'deathcare' && record.closedAsPark === true),
  );
}

export function isMemorialPark(record: ServiceRecord): boolean {
  return record.serviceId === 'deathcare' && record.closedAsPark === true;
}

/**
 * The park service's coverage, with memorial parks joining it. A closed cemetery's record is
 * handed to the solve as a park without touching the world: the report is local.
 */
export function parksCoverage(world: TerrainWorld): ServicesReport {
  const records = parkRecords(world).map((record) =>
    isMemorialPark(record) ? { ...record, serviceId: PARKS } : record,
  );
  return serviceCoverage(world, records, {
    funding: world.economy.funding,
    supply: serviceSupplyCheck(world),
  });
}

export interface ParkLandValue {
  /** The bonus each built building gets from parks, memorial parks, trees and fields. */
  byBuilding: Record<string, number>;
  /** How many buildings sit at the cap. */
  atCap: number;
  average: number;
}

/**
 * The land-value bonus parks give (`parks.md` §2, §8).
 *
 * A building gets the card land value of every park covering it (a memorial park gives its smaller
 * fixed bonus instead of the cemetery's −5), plus the card land value of trees and fields within
 * `decorRadiusMeters`. The total is capped so park spam cannot run away. Nothing is stored: Phase 7
 * reads this function when it builds the land-value grid.
 */
export function parkLandValue(world: TerrainWorld, report?: ServicesReport): ParkLandValue {
  const coverage = report ?? parksCoverage(world);
  const bonusByPark: Record<string, number> = {};
  for (const record of parkRecords(world)) {
    const card = serviceCard(record.cardId);
    if (!card) continue;
    bonusByPark[record.id] = isMemorialPark(record) ? PARK_RULES.memorialBonus : Math.max(0, card.landValue ?? 0);
  }
  const decor: Array<{ x: number; z: number; value: number }> = [];
  for (const record of world.services) {
    if (record.cardId !== 'tree' && record.cardId !== 'field') continue;
    if (record.daysLeft > 0) continue;
    const card = serviceCard(record.cardId);
    if (!card || !card.landValue) continue;
    decor.push({
      x: (record.x0 + record.x1 + 1) / 2,
      z: (record.z0 + record.z1 + 1) / 2,
      value: card.landValue,
    });
  }
  const byBuilding: Record<string, number> = {};
  let atCap = 0;
  let total = 0;
  let counted = 0;
  for (const building of world.buildings) {
    if (building.state !== 'built') continue;
    let value = 0;
    for (const id of coverage.coveredBy[building.id] ?? []) value += bonusByPark[id] ?? 0;
    if (decor.length > 0) {
      const bx = (building.x0 + building.x1 + 1) / 2;
      const bz = (building.z0 + building.z1 + 1) / 2;
      for (const item of decor) {
        if (Math.hypot(item.x - bx, item.z - bz) * 8 <= PARK_RULES.decorRadiusMeters) value += item.value;
      }
    }
    value = Math.round(Math.min(PARK_RULES.landValueCap, value) * 100) / 100;
    byBuilding[building.id] = value;
    total += value;
    counted += 1;
    if (value >= PARK_RULES.landValueCap) atCap += 1;
  }
  return { byBuilding, atCap, average: counted === 0 ? 0 : Math.round((total / counted) * 100) / 100 };
}

export interface ParkReport {
  parks: number;
  memorials: number;
  homes: number;
  /** Homes with a park in reach. */
  coveredHomes: number;
  /** Homes with no park covering them. */
  uncoveredHomes: number;
  /** Parks whose every place is taken: more homes in reach than it can hold. */
  fullParks: number;
  landValue: ParkLandValue;
}

/** The numbers the Parks layer and the panel show, from the one solve. */
export function parkReport(world: TerrainWorld): ParkReport {
  const report = parksCoverage(world);
  const records = parkRecords(world);
  const homes = world.buildings.filter((building) => building.state === 'built' && building.typeId === 'homes');
  let coveredHomes = 0;
  let fullParks = 0;
  for (const building of homes) {
    if ((report.coveredBy[building.id] ?? []).some((id) => report.byBuilding[id]?.serviceId === PARKS)) {
      coveredHomes += 1;
    }
  }
  for (const record of records) {
    const item = report.byBuilding[record.id];
    if (item && item.capacity > 0 && item.load >= 1) fullParks += 1;
  }
  return {
    parks: records.filter((record) => !isMemorialPark(record)).length,
    memorials: records.filter(isMemorialPark).length,
    homes: homes.length,
    coveredHomes,
    uncoveredHomes: homes.length - coveredHomes,
    fullParks,
    landValue: parkLandValue(world, report),
  };
}

// ---------------------------------------------------------------------------
// The area generator (parks.md §2, §3)
// ---------------------------------------------------------------------------

export interface ParkAreaPlan {
  allowed: boolean;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
  /** Every cell of the drawn area, for the green/red footprint. */
  tiles: Array<{ x: number; z: number }>;
  /** One park goes on each of these 2×2 blocks. */
  blocks: Array<{ x0: number; z0: number }>;
  price: number;
  free: boolean;
}

const PARK_AREA_CARD = 'park';

function rectOf(
  from: { x: number; z: number },
  to: { x: number; z: number },
): { x0: number; x1: number; z0: number; z1: number } {
  return {
    x0: Math.min(from.x, to.x),
    x1: Math.max(from.x, to.x),
    z0: Math.min(from.z, to.z),
    z1: Math.max(from.z, to.z),
  };
}

/**
 * What the generator would do with an area. One click without a drag is a single cell, so it is
 * refused with the spec's own words rather than a generic placement message.
 */
export function planParkArea(
  world: TerrainWorld,
  from: { x: number; z: number },
  to: { x: number; z: number },
  options: { mode: ModeId; money: number | null },
): ParkAreaPlan {
  const card = serviceCard(PARK_AREA_CARD);
  const rect = rectOf(from, to);
  const tiles: Array<{ x: number; z: number }> = [];
  for (let z = rect.z0; z <= rect.z1; z += 1) {
    for (let x = rect.x0; x <= rect.x1; x += 1) tiles.push({ x, z });
  }
  const plan = (reasonKey: string | null, allowed = false, price = 0, blocks: ParkAreaPlan['blocks'] = []): ParkAreaPlan => ({
    allowed,
    reasonKey,
    tiles,
    blocks,
    price,
    free: options.mode === 'sandbox' || world.treasury === null,
  });
  if (!card) return plan('msg.place.noCard');
  if (!world.inBounds(rect.x0, rect.z0) || !world.inBounds(rect.x1, rect.z1)) return plan('msg.place.outOfBounds');
  const width = rect.x1 - rect.x0 + 1;
  const height = rect.z1 - rect.z0 + 1;
  if (width < PARK_RULES.areaMinSide || height < PARK_RULES.areaMinSide) return plan('msg.parks.tooSmall');
  for (const tile of tiles) {
    if (world.isWater(tile.x, tile.z)) return plan('msg.place.water');
    if (world.occupantAt(tile.x, tile.z)) return plan('msg.place.blocked');
    if (world.roadCells.has(world.cellIndex(tile.x, tile.z))) return plan('msg.place.blocked');
    if (world.slopePercent(tile.x, tile.z) > (card.maxSlopePercent ?? SERVICE_RULES.maxSlopePercent)) {
      return plan(card.slopeMessageKey ?? 'msg.place.tooSteep');
    }
  }
  const blocks: ParkAreaPlan['blocks'] = [];
  for (let z = rect.z0; z + 1 <= rect.z1; z += 2) {
    for (let x = rect.x0; x + 1 <= rect.x1; x += 2) blocks.push({ x0: x, z0: z });
  }
  if (blocks.length === 0) return plan('msg.parks.tooSmall');
  const price = blocks.length * card.cost;
  if (!plan('', true).free && options.money !== null && options.money < price) {
    return {
      allowed: false,
      reasonKey: 'msg.money.notEnough',
      reasonVars: { cost: price },
      tiles,
      blocks,
      price,
      free: false,
    };
  }
  return { allowed: true, reasonKey: null, tiles, blocks, price, free: plan('', true).free };
}

/** Fill the drawn area with parks: one charge, one undo step. */
export function parkAreaCommand(world: TerrainWorld, plan: ParkAreaPlan, options: { day: number }): Command | null {
  if (!plan.allowed || plan.blocks.length === 0) return null;
  const card = serviceCard(PARK_AREA_CARD);
  if (!card) return null;
  const price = plan.price;
  const made = plan.blocks.map((block, index) => ({
    id: `s${world.nextServiceId + index}`,
    block,
  }));
  world.nextServiceId += made.length;
  const pay = (sign: 1 | -1) => {
    if (world.treasury === null || price === 0) return;
    world.treasury = Math.round((world.treasury - sign * price) * 100) / 100;
  };
  const records = (): ServiceRecord[] =>
    made.map(({ id, block }) => ({
      id,
      cardId: card.id,
      serviceId: card.serviceId,
      x0: block.x0,
      z0: block.z0,
      x1: block.x0 + 1,
      z1: block.z0 + 1,
      daysLeft: SERVICE_RULES.constructionDays,
      builtDay: options.day,
      paid: card.cost,
      switchedOff: false,
      equipLevel: 0,
    }));
  return {
    labelKey: 'cmd.parksArea',
    moneyDelta: -price,
    canUndo: () => ({ ok: true }),
    canRedo: () => redoCheck(world, plan.tiles, price),
    do: () => {
      world.services = [...world.services, ...records()];
      for (const { id, block } of made) {
        for (let z = block.z0; z <= block.z0 + 1; z += 1) {
          for (let x = block.x0; x <= block.x0 + 1; x += 1) world.addBuildingCell(x, z, card.nameKey, id);
        }
      }
      world.markCellsDirty(plan.tiles);
      world.touchServices();
      pay(1);
    },
    undo: () => {
      const ids = new Set(made.map(({ id }) => id));
      world.services = world.services.filter((record) => !ids.has(record.id));
      for (const { block } of made) {
        for (let z = block.z0; z <= block.z0 + 1; z += 1) {
          for (let x = block.x0; x <= block.x0 + 1; x += 1) world.removeBuildingCell(x, z);
        }
      }
      world.markCellsDirty(plan.tiles);
      world.touchServices();
      pay(-1);
    },
  };
}
