/**
 * Rezoning lived-in homes rebuilds them in place (owner decision 2026-12-28, `zoning.md` §21).
 *
 * Painting a homes density over homes of another density marks them. A marked home keeps its people, its tax
 * and its services until its own turn comes, a few a day; then its people leave the city and the new building
 * starts on the plot the new zone cuts out. Every other change of zone keeps the 7-day rule.
 */
import zoneData from '../data/zones.json';
import type { Command } from './commands';
import { buildingDef, demandFor, startBuilding, type BuildingRecord } from './buildings';
import { districtPolicyOn } from './heritage';
import { growthPausedAt, heritageAt } from './heritage';
import { lotsOf, type ZoneLot } from './lots';
import type { Sentence } from './lotReason';
import { SUPPLY_WARNING } from './supplyInfo';
import { solveUtilities } from './utilities';
import type { TerrainWorld, TileCoord } from './world';
import {
  planZoneFill,
  planZoneStroke,
  planZoneTrail,
  zoneAtValue,
  zoneCommand,
  type ZoneBrush,
  type ZonePlan,
  type ZonePlanOptions,
} from './zones';

export const REBUILD_RULES = zoneData.rebuild;

/** What a brush does to the homes under it. */
export interface HomesUnderBrush {
  /** Homes that will be rebuilt. */
  mark: BuildingRecord[];
  /** Homes that already hold as many people as the new kind would: they stay, on the new zone. */
  keep: BuildingRecord[];
  /** Marked homes whose order this stroke cancels. */
  free: BuildingRecord[];
  /** People who will move out, one home at a time. */
  people: number;
  /** Room in those homes now, and about how much the new ones will have at level 1. */
  roomBefore: number;
  roomAfter: number;
}

export type BrushPlan = ZonePlan & { homes: HomesUnderBrush };

const rank = (value: number): number => value & 15;

export interface BrushStroke {
  brush: ZoneBrush;
  start: TileCoord;
  end: TileCoord;
  trail?: TileCoord[] | null;
}

/** The one plan for every zone brush: the hover label, the click and the undo all read it. */
export function planZoneBrush(world: TerrainWorld, tool: 'zone' | 'dezone', stroke: BrushStroke, value: number, options: ZonePlanOptions): BrushPlan {
  const plan =
    stroke.brush === 'fill'
      ? planZoneFill(world, tool, stroke.end, value, options)
      : stroke.brush === 'paint'
        ? planZoneTrail(world, tool, stroke.trail?.length ? stroke.trail : [stroke.start], value, options)
        : planZoneStroke(world, tool, stroke.start, stroke.end, value, options);
  return withHomes(world, plan);
}

function withHomes(world: TerrainWorld, plan: ZonePlan): BrushPlan {
  const homes: HomesUnderBrush = { mark: [], keep: [], free: [], people: 0, roomBefore: 0, roomAfter: 0 };
  if (!plan.allowed) return { ...plan, homes };
  const target = plan.tool === 'zone' ? zoneAtValue(plan.value) : null;
  const def = target?.typeId === 'homes' ? buildingDef('homes', target.densityId) : null;
  const seen = new Set<string>();
  const extra: TileCoord[] = [];
  const inPlan = new Set(plan.cells.map((cell) => world.cellIndex(cell.x, cell.z)));
  let ground = 0;
  for (const cell of plan.tiles) {
    const occupant = world.occupantAt(cell.x, cell.z);
    if (occupant?.kind !== 'building' || seen.has(occupant.id)) continue;
    seen.add(occupant.id);
    const home = world.buildingById(occupant.id);
    if (!home || home.typeId !== 'homes' || home.placedBy === 'player') continue;
    if (!def) {
      // Shops over a marked home, or no zone at all: the order goes and the 7-day rule takes over.
      if (home.rebuild && home.cells.some((tile) => inPlan.has(world.cellIndex(tile.x, tile.z)))) homes.free.push(home);
      continue;
    }
    // A home goes as a whole: the brush takes in the rest of its tiles.
    for (const tile of home.cells) {
      const index = world.cellIndex(tile.x, tile.z);
      if (inPlan.has(index) || world.zoneValueAt(tile.x, tile.z) === plan.value) continue;
      inPlan.add(index);
      extra.push(tile);
    }
    if (home.zoneValue === plan.value) {
      if (home.rebuild) homes.free.push(home);
      continue;
    }
    if (home.rebuild?.value === plan.value) continue;
    const denser = rank(plan.value) > rank(home.zoneValue);
    if (heritageAt(world, home.x0, home.z0) || (home.state !== 'abandoned' && (home.densityId === target!.densityId || (denser && home.capacity >= def.residents)))) {
      homes.keep.push(home);
      continue;
    }
    homes.mark.push(home);
    homes.people += home.residents;
    homes.roomBefore += home.capacity;
    ground += home.cells.length;
  }
  if (homes.mark.length > 0 && def) {
    homes.roomAfter = Math.max(1, Math.round(ground / zoneData.zoneNeeds.tilesPerLot)) * def.residents;
  }
  const touched = new Set([...homes.mark, ...homes.keep].map((home) => home.id));
  let standing = plan.standing;
  if (touched.size > 0 || homes.free.length > 0) {
    const others = new Set<string>();
    for (const cell of plan.cells) {
      const building = world.buildingById(world.occupantAt(cell.x, cell.z)?.id ?? '');
      if (!building || building.placedBy === 'player' || building.zoneValue === plan.value) continue;
      if (!(def && building.typeId === 'homes')) others.add(building.id);
    }
    standing = others.size;
  }
  return {
    ...plan,
    cells: extra.length > 0 ? [...plan.cells, ...extra] : plan.cells,
    tiles: extra.length > 0 ? [...plan.tiles, ...extra] : plan.tiles,
    standing,
    homes,
  };
}

/** The stroke as one undo step: the zone bytes, and what happens to the homes that stand on them. */
export function zoneBrushCommand(world: TerrainWorld, plan: BrushPlan): Command | null {
  if (!plan.allowed) return null;
  const { mark, keep, free } = plan.homes;
  const zones = zoneCommand(world, plan);
  if (mark.length + keep.length + free.length === 0) return zones;
  const before = [...mark, ...keep, ...free].map((home) => ({ id: home.id, zone: home.zoneValue, rebuild: home.rebuild }));
  const stroke = 1 + world.buildings.reduce((most, item) => Math.max(most, item.rebuild?.stroke ?? 0), 0);
  const perDay = Math.max(1, Math.ceil((mark.length * REBUILD_RULES.sharePerDayPercent) / 100));
  const previous = plan.cells.map((cell) => world.zoneValueAt(cell.x, cell.z));
  return {
    labelKey: plan.tool === 'dezone' ? 'cmd.dezone' : 'cmd.zone',
    moneyDelta: 0,
    do: () => {
      zones?.do();
      for (const { id } of mark) {
        const home = world.buildingById(id);
        if (home) home.rebuild = { value: plan.value, perDay, stroke };
      }
      for (const { id } of keep) {
        const home = world.buildingById(id);
        if (!home) continue;
        home.zoneValue = plan.value;
        delete home.rebuild;
      }
      for (const { id } of free) delete world.buildingById(id)?.rebuild;
      world.touchBuildings();
    },
    undo: () => {
      const old = new Set(before.map((item) => item.id));
      // Homes that already gave way stay as they are: the ground under the new building keeps its zone.
      plan.cells.forEach((cell, index) => {
        const building = world.buildingById(world.occupantAt(cell.x, cell.z)?.id ?? '');
        if (building?.typeId === 'homes' && !old.has(building.id) && building.zoneValue === plan.value) return;
        world.setZoneValue(cell.x, cell.z, previous[index]);
      });
      for (const item of before) {
        const home = world.buildingById(item.id);
        if (!home) continue;
        home.zoneValue = item.zone;
        if (item.rebuild) home.rebuild = item.rebuild;
        else delete home.rebuild;
      }
      world.markCellsDirty(plan.cells);
      world.touch();
      world.touchBuildings();
    },
  };
}

/** Why the rebuilding stands still in the whole city; null while it may go on. Utilities never stop it (owner rule 2026-12-29). */
function rebuildHold(world: TerrainWorld): Sentence | null {
  const percent = Math.round(demandFor(world, world.meta.mode).homes);
  return percent < REBUILD_RULES.minHomesDemand ? { key: 'rebuild.wait.demand', vars: { percent, needed: REBUILD_RULES.minHomesDemand } } : null;
}

/** The first utility that is nearly full. The new homes go up anyway; the player is only told. */
function nearlyFull(world: TerrainWorld): Sentence | null {
  const report = solveUtilities(world);
  const kind = (['power', 'water', 'sewage'] as const).find((id) => report[id].demand > 0 && report[id].demand >= (report[id].supply * SUPPLY_WARNING.nearFullPercent) / 100);
  return kind ? { key: 'rebuild.supply', names: { kind: `supply.kind.${kind}` } } : null;
}

/** A district that forbids high-rise keeps its homes until the ban is lifted. */
const banned = (world: TerrainWorld, home: BuildingRecord): boolean =>
  zoneAtValue(home.rebuild!.value)?.densityId === 'high' && districtPolicyOn(world, home.x0, home.z0, 'highRiseBan');

/** The plot on each tile. */
function lotAt(world: TerrainWorld): Map<number, ZoneLot> {
  const lots = new Map<number, ZoneLot>();
  for (const lot of lotsOf(world)) for (const cell of lot.cells) lots.set(world.cellIndex(cell.x, cell.z), lot);
  return lots;
}

/** No road reaches the new plot under this home. */
const noWay = (home: BuildingRecord, lot: ZoneLot | undefined): boolean => !lot || lot.value !== home.rebuild!.value || !lot.frontage;

/** The plot of the new zone a home stands on, or its own ground when a building that stays is in the way. */
function plotFor(world: TerrainWorld, home: BuildingRecord, lots: Map<number, ZoneLot>): { lot: ZoneLot; homes: BuildingRecord[] } | 'waits' {
  const own = (): { lot: ZoneLot; homes: BuildingRecord[] } => {
    const base = lots.get(world.cellIndex(home.x0, home.z0))!;
    return { lot: { ...base, x0: home.x0, z0: home.z0, x1: home.x1, z1: home.z1, cells: home.cells }, homes: [home] };
  };
  const lot = lots.get(world.cellIndex(home.x0, home.z0));
  if (!lot || noWay(home, lot)) return 'waits';
  const homes = new Map<string, BuildingRecord>();
  for (const cell of lot.cells) {
    const occupant = world.occupantAt(cell.x, cell.z);
    if (!occupant) continue;
    const other = world.buildingById(occupant.id);
    if (!other || other.rebuild?.value !== lot.value) return own();
    homes.set(other.id, other);
  }
  return { lot, homes: [...homes.values()] };
}

/**
 * One midnight of rebuilding: each stroke starts its share, oldest stroke first. Returns the homes that gave way
 * and the building sites that took their place.
 */
export function advanceRebuilding(world: TerrainWorld): { gone: BuildingRecord[]; started: BuildingRecord[] } {
  const result: { gone: BuildingRecord[]; started: BuildingRecord[] } = { gone: [], started: [] };
  const strokes = new Map<number, BuildingRecord[]>();
  for (const home of world.buildings) {
    if (!home.rebuild) continue;
    const list = strokes.get(home.rebuild.stroke);
    if (list) list.push(home);
    else strokes.set(home.rebuild.stroke, [home]);
  }
  if (strokes.size === 0 || rebuildHold(world)) return result;
  const lots = lotAt(world);
  for (const key of [...strokes.keys()].sort((a, b) => a - b)) {
    const homes = strokes.get(key)!;
    let left = homes[0].rebuild!.perDay;
    const goneBefore = result.gone.length;
    for (const home of homes) {
      if (left <= 0) break;
      if (!home.rebuild || !world.buildingById(home.id)) continue;
      if (banned(world, home) || growthPausedAt(world, home.x0, home.z0)) continue;
      const plot = plotFor(world, home, lots);
      if (plot === 'waits') continue;
      // A plot with more homes than the day has left waits for tomorrow, unless it is the day's first.
      if (plot.homes.length > left && left < home.rebuild.perDay) continue;
      for (const old of plot.homes) {
        for (const cell of old.cells) world.removeBuildingCell(cell.x, cell.z);
        world.population = Math.max(0, world.population - old.residents);
        world.markCellsDirty(old.cells);
        delete old.rebuild;
        result.gone.push(old);
      }
      const ids = new Set(plot.homes.map((old) => old.id));
      world.buildings = world.buildings.filter((item) => !ids.has(item.id));
      left -= plot.homes.length;
      const site = startBuilding(world, plot.lot);
      if (!site) continue;
      site.replaces = true;
      result.started.push(site);
    }
    // The homes still waiting remember how many of their stroke have begun, for the progress in the Builders panel.
    const begun = result.gone.length - goneBefore;
    if (begun > 0) for (const home of homes) if (home.rebuild) home.rebuild = { ...home.rebuild, begun: (home.rebuild.begun ?? 0) + begun };
  }
  if (result.gone.length > 0) world.touchBuildings();
  return result;
}

export type RebuildStop = 'demand' | 'ban' | 'paused' | 'road';

/** Why this marked home cannot start tonight, however many builders are free; null when it only waits its turn. */
function stopOf(world: TerrainWorld, home: BuildingRecord, lots: Map<number, ZoneLot>, hold = rebuildHold(world)): { why: RebuildStop; line: Sentence } | null {
  if (banned(world, home)) return { why: 'ban', line: { key: 'rebuild.wait.ban' } };
  if (growthPausedAt(world, home.x0, home.z0)) return { why: 'paused', line: { key: 'rebuild.wait.paused' } };
  if (noWay(home, lots.get(world.cellIndex(home.x0, home.z0)))) return { why: 'road', line: { key: 'rebuild.wait.road' } };
  return hold && { why: 'demand', line: hold };
}

/** Every marked home that stands still, with its reason. A home that only waits its turn is not in it. */
export function stoppedHomes(world: TerrainWorld): Map<string, { why: RebuildStop; line: Sentence }> {
  const stops = new Map<string, { why: RebuildStop; line: Sentence }>();
  const marked = world.buildings.filter((home) => home.rebuild);
  if (marked.length === 0) return stops;
  const lots = lotAt(world);
  const hold = rebuildHold(world);
  for (const home of marked) {
    const stop = stopOf(world, home, lots, hold);
    if (stop) stops.set(home.id, stop);
  }
  return stops;
}

/** The marked homes that stand still, for the reason most of them share. Null while every one only waits its turn. */
export function stoppedRebuilding(world: TerrainWorld): { why: RebuildStop; line: Sentence; homes: BuildingRecord[] } | null {
  const groups = new Map<RebuildStop, { why: RebuildStop; line: Sentence; homes: BuildingRecord[] }>();
  const stops = stoppedHomes(world);
  if (stops.size === 0) return null;
  for (const home of world.buildings) {
    const stop = stops.get(home.id);
    if (!stop) continue;
    const group = groups.get(stop.why);
    if (group) group.homes.push(home);
    else groups.set(stop.why, { ...stop, homes: [home] });
  }
  return [...groups.values()].sort((a, b) => b.homes.length - a.homes.length)[0] ?? null;
}

/** The lines on the card of a marked home: that it waits, what for, and what the new home will lack. */
export function rebuildNote(world: TerrainWorld, home: BuildingRecord): Sentence[] {
  if (!home.rebuild) return [];
  const zone = zoneAtValue(home.rebuild.value);
  const lines: Sentence[] = [{ key: 'rebuild.note', names: { density: `zone.density.${zone?.densityId ?? 'low'}` } }];
  const stop = stopOf(world, home, lotAt(world));
  lines.push(stop?.line ?? { key: 'rebuild.soon', vars: { n: home.rebuild.perDay } });
  const full = rank(home.rebuild.value) > rank(home.zoneValue) ? nearlyFull(world) : null;
  if (full) lines.push(full);
  return lines;
}
