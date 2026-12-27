import type { BuildingRecord } from './buildings';
import {
  solveUtilities,
  utilityCard,
  type UtilityCategoryId,
  type UtilityRecord,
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
    garbage: report.garbage.unserved.length,
  };
  let nextSet = false;
  const rows = CHECKLIST_ORDER.map((kind) => {
    const next = !nextSet && missing[kind] > 0;
    if (next) nextSet = true;
    const supply = kind === 'garbage' ? report.garbage.capacity : report[kind].supply;
    const demand = kind === 'garbage' ? report.garbage.produced : report[kind].demand;
    return { kind, missing: missing[kind], next, supply, demand, short: Math.max(0, demand - supply) };
  });
  return { rows, built: world.buildings.filter((building) => building.state === 'built').length, allGood: !nextSet };
}

export interface BuildingSupplyRow {
  kind: UtilityCategoryId;
  ok: boolean;
  /** Any running plant of this kind exists. */
  hasSource: boolean;
  /** Tiles to the nearest running plant of this kind (null when there is none). */
  nearestTiles: number | null;
}

export interface BuildingSupplyInfo {
  id: string;
  nameKey: string;
  rows: BuildingSupplyRow[];
  inactive: boolean;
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
  const supply = report.byBuilding[building.id];
  const garbageOk = !report.garbage.unserved.includes(building.id);
  const from = centre(building);
  const ok: Record<UtilityCategoryId, boolean> = {
    power: supply ? supply.power : true,
    water: supply ? supply.water : true,
    sewage: supply ? supply.sewage : true,
    garbage: garbageOk,
  };
  return {
    id: building.id,
    nameKey: building.nameKey,
    inactive: supply?.inactive ?? false,
    rows: CHECKLIST_ORDER.map((kind) => ({ kind, ok: ok[kind], ...nearestSource(world, kind, from) })),
  };
}

export interface PlantInfo {
  id: string;
  nameKey: string;
  kind: UtilityCategoryId;
  state: UtilityRecord['state'];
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
