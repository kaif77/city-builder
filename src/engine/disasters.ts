import data from '../data/disasters.json';
import { buildingDef, constructionDaysFor, type BuildingRecord } from './buildings';
import { markUrgent } from './builders';
import { ALREADY_BURNING_KEY, isBurning, rememberBuilding, startFire, type FireRecord, type RuinRecord } from './fire';
import { CELL_METERS, type TerrainWorld, type TileCoord } from './world';

/**
 * Disasters (`docs/specs/disasters.md`, Phase 10).
 *
 * Fire, tornado, earthquake, meteor and flood. This module owns the whole life of one: what a
 * disaster would hit (the hover preview), what it does when it runs, the aftermath it leaves
 * (ruins and wrecked street tiles), the tools that clear it, the approval dip, the random
 * schedule the modes use, and the Sandbox snapshot that puts a city back.
 *
 * Two rules from the spec shape everything here:
 *
 * - **A disaster is an event, not an edit.** It writes no undo step (`disasters.md` §11); Sandbox
 *   gets the one-hour restore instead.
 * - **Damage is computed in one tick** (§12): a tornado or an earthquake finishes in the call that
 *   starts it, so a test can run one in an instant and a reload never resumes a half-applied hit.
 *
 * A meteor keeps a warning phase: the shadow lands `meteor.warnSeconds` real seconds after the
 * click, and `impactMeteor` applies the crater's damage when it does.
 *
 * All the numbers live in `src/data/disasters.json`.
 */

export const DISASTERS = data;
export const DISASTER_TOOL = 'disaster';
export const CLEAR_RUBBLE_TOOL = 'clearRubble';
export const REPAIR_STREETS_TOOL = 'repairStreets';
/** The one-ruin rebuild is a map click, so the panel can arm it like any other tool. */
export const REBUILD_RUIN_TOOL = 'rebuildRuin';

export type DisasterKind = 'fire' | 'tornado' | 'earthquake' | 'meteor' | 'flood';
export const DISASTER_KINDS = data.kinds as DisasterKind[];

export interface ActiveDisaster {
  id: string;
  kind: DisasterKind;
  /** Where it landed, in cells. */
  x: number;
  z: number;
  radiusMeters: number;
  /** The tornado's path (every disaster has a path; only the tornado uses more than one cell). */
  path: TileCoord[];
  day: number;
  minute: number;
  /** A meteor waits for its shadow; everything else is already done when it is listed. */
  phase: 'warning' | 'impacted';
}

export interface WreckedTile {
  x: number;
  z: number;
  day: number;
}

/** A building a flood closed for a few days: its people are out and come back when it reopens. */
export interface ClosedBuilding {
  buildingId: string;
  untilDay: number;
  residents: number;
  jobs: number;
}

/** What Sandbox keeps for its one-hour restore (§11). Never saved. */
export interface RestoreSnapshot {
  day: number;
  minute: number;
  buildings: BuildingRecord[];
  population: number;
  fires: FireRecord[];
  ruins: RuinRecord[];
  wrecked: WreckedTile[];
  closed: ClosedBuilding[];
  active: ActiveDisaster[];
}

export interface DisasterState {
  active: ActiveDisaster[];
  wrecked: WreckedTile[];
  closed: ClosedBuilding[];
  /** Days left of the −10 approval dip (§7). Counted down by the daily pass. */
  approvalHitDays: number;
  /** The day the last random disaster was thrown, so `random.minGapDays` can hold. */
  lastRandomDay: number;
  /** Classic's own switch (§9): off by default, on if the player turns it on. */
  classicRandom: boolean;
  nextId: number;
  restore: RestoreSnapshot | null;
}

export function defaultDisasters(): DisasterState {
  return {
    active: [],
    wrecked: [],
    closed: [],
    approvalHitDays: 0,
    lastRandomDay: 0,
    classicRandom: data.random.classicDefault,
    nextId: 1,
    restore: null,
  };
}

/** The disaster block of a world, made on first use so an older save needs no migration step. */
export function disastersOf(world: TerrainWorld): DisasterState {
  if (!world.disasters) world.disasters = defaultDisasters();
  return world.disasters;
}

export function disasterNameKey(kind: DisasterKind): string {
  return `disaster.kind.${kind}`;
}

export function disasterIntroKey(kind: DisasterKind): string {
  return `disaster.intro.${kind}`;
}

const absMinutes = (day: number, minute: number): number => (Math.max(1, day) - 1) * 1440 + Math.max(0, Math.min(1439, minute));

/** True once the day has passed the restore window (Sandbox only, `sandboxRestoreHours`). */
function restoreWindowOpen(state: DisasterState, day: number, minute: number): boolean {
  if (!state.restore) return false;
  const elapsed = absMinutes(day, minute) - absMinutes(state.restore.day, state.restore.minute);
  return elapsed >= 0 && elapsed <= data.sandboxRestoreHours * 60;
}

// ---------------------------------------------------------------------------
// The target and its damage
// ---------------------------------------------------------------------------

/** Buildings whose footprint touches one of these cells. */
function buildingsAtCells(world: TerrainWorld, cells: TileCoord[]): BuildingRecord[] {
  const wanted = new Set(cells.map((cell) => world.cellIndex(cell.x, cell.z)));
  return world.buildings.filter((building) =>
    building.cells.some((cell) => wanted.has(world.cellIndex(cell.x, cell.z))),
  );
}

/** Buildings within `radiusMeters` of a cell (measured to the nearest footprint cell). */
function buildingsWithin(world: TerrainWorld, centre: TileCoord, radiusMeters: number): BuildingRecord[] {
  const reach = radiusMeters / CELL_METERS;
  const found: BuildingRecord[] = [];
  for (const building of world.buildings) {
    let best = Infinity;
    for (const cell of building.cells) {
      best = Math.min(best, Math.hypot(cell.x - centre.x, cell.z - centre.z));
    }
    if (best <= reach + 1e-9) found.push(building);
  }
  return found;
}

/** Road cells within `radiusMeters` of a cell. */
function roadsWithin(world: TerrainWorld, centre: TileCoord, radiusMeters: number): TileCoord[] {
  const reach = radiusMeters / CELL_METERS;
  const out: TileCoord[] = [];
  for (const index of world.roadCells) {
    const cell = world.cellFromIndex(index);
    if (Math.hypot(cell.x - centre.x, cell.z - centre.z) <= reach + 1e-9) out.push(cell);
  }
  return out;
}

/** Is there water within `metres` of this cell? (The flood needs a river or a coast, §19.) */
export function waterNear(world: TerrainWorld, tile: TileCoord, metres: number): boolean {
  const reach = Math.ceil(metres / CELL_METERS);
  for (let dz = -reach; dz <= reach; dz += 1) {
    for (let dx = -reach; dx <= reach; dx += 1) {
      const x = tile.x + dx;
      const z = tile.z + dz;
      if (!world.inBounds(x, z)) continue;
      if (world.isWater(x, z)) return true;
    }
  }
  return false;
}

/** True when the tile is a low cell for the flood: within `flood.lowMeters` of the water level. */
function isLowCell(world: TerrainWorld, x: number, z: number): boolean {
  let level = -Infinity;
  const reach = Math.ceil(data.flood.waterNearMeters / CELL_METERS);
  for (let dz = -reach; dz <= reach; dz += 1) {
    for (let dx = -reach; dx <= reach; dx += 1) {
      const nx = x + dx;
      const nz = z + dz;
      if (!world.inBounds(nx, nz) || !world.isWater(nx, nz)) continue;
      level = Math.max(level, world.waterLevelAt(nx, nz));
    }
  }
  if (!Number.isFinite(level)) return false;
  return world.cellHeight(x, z) <= level + data.flood.lowMeters;
}

/** The price of putting one ruin back: half of what it cost, or the grown building's flat price. */
export function ruinRebuildCost(_world: TerrainWorld, ruin: RuinRecord): number {
  if (typeof ruin.rebuildCost === 'number' && Number.isFinite(ruin.rebuildCost)) {
    return Math.max(0, Math.round(ruin.rebuildCost));
  }
  return data.prices.grownRebuild;
}

function rebuildCostOf(building: BuildingRecord): number {
  if (building.paid > 0) return Math.max(0, Math.round(building.paid * data.prices.rebuildShare));
  return data.prices.grownRebuild;
}

/** Turn a building into a ruin: the footprint is kept so the lot can grow again (§21). */
function ruinBuilding(world: TerrainWorld, building: BuildingRecord, day: number): RuinRecord {
  const ruin: RuinRecord = {
    x0: building.x0,
    z0: building.z0,
    x1: building.x1,
    z1: building.z1,
    day,
    nameKey: building.nameKey,
    was: rememberBuilding(building),
    rebuildCost: rebuildCostOf(building),
  };
  if (building.typeId === 'homes') {
    world.population = Math.max(0, world.population - building.residents);
  }
  world.buildings = world.buildings.filter((record) => record.id !== building.id);
  for (const cell of building.cells) world.removeBuildingCell(cell.x, cell.z);
  // A building that was on fire cannot keep burning once it is a ruin.
  world.fires = world.fires.filter((fire) => fire.buildingId !== building.id);
  world.ruins.push(ruin);
  world.markCellsDirty(building.cells);
  world.touchBuildings();
  world.touchFires();
  return ruin;
}

/** Wreck one street tile. A wrecked tile is closed to every road walk until it is repaired. */
function wreckTile(world: TerrainWorld, cell: TileCoord, day: number): boolean {
  const index = world.cellIndex(cell.x, cell.z);
  if (!world.roadCells.has(index)) return false;
  if (world.wreckedCells.has(index)) return false;
  const state = disastersOf(world);
  world.wreckedCells.add(index);
  state.wrecked.push({ x: cell.x, z: cell.z, day });
  return true;
}

function closeBuilding(world: TerrainWorld, building: BuildingRecord, day: number): boolean {
  const state = disastersOf(world);
  if (state.closed.some((entry) => entry.buildingId === building.id)) return false;
  state.closed.push({
    buildingId: building.id,
    untilDay: day + data.flood.closedDays,
    residents: building.residents,
    jobs: building.jobs,
  });
  if (building.typeId === 'homes') {
    world.population = Math.max(0, world.population - building.residents);
  }
  building.residents = 0;
  building.jobs = 0;
  world.markCellsDirty(building.cells);
  world.touchBuildings();
  return true;
}

// ---------------------------------------------------------------------------
// The hover preview and the run
// ---------------------------------------------------------------------------

export interface DisasterPlan {
  allowed: boolean;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
  /** The cells the disaster would touch, for the red/green footprint. */
  tiles: TileCoord[];
  radiusMeters: number;
  affected: number;
  /** The building a Fire tool would set alight, so the pill can name it. */
  nameKey?: string;
}

/**
 * What the disaster tool would do at this cell, before the click. Green when the disaster can run
 * here, red with one reason when it cannot (`disasters.md` §3). The footprint is the disaster's own
 * shape: a crater, a radius, a path or one building.
 */
export function disasterPlan(
  world: TerrainWorld,
  kind: DisasterKind,
  tile: TileCoord | null,
  path: TileCoord[] = [],
): DisasterPlan {
  if (!tile) {
    return { allowed: false, reasonKey: 'msg.place.offMap', tiles: [], radiusMeters: 0, affected: 0 };
  }
  if (!world.inBounds(tile.x, tile.z)) {
    return { allowed: false, reasonKey: 'msg.place.outside', tiles: [], radiusMeters: 0, affected: 0 };
  }
  const centre = [{ x: tile.x, z: tile.z }];
  if (kind === 'fire') {
    const target = buildingsAtCells(world, centre)[0];
    if (!target) {
      return { allowed: false, reasonKey: 'msg.disasters.noTarget', tiles: centre, radiusMeters: 0, affected: 0 };
    }
    // The spec's own guard: a building that is already burning is refused by name (§3).
    if (isBurning(world, target.id)) {
      return {
        allowed: false,
        reasonKey: ALREADY_BURNING_KEY,
        reasonVars: { name: target.nameKey },
        tiles: centre,
        radiusMeters: 0,
        affected: 1,
      };
    }
    return { allowed: true, reasonKey: null, tiles: centre, radiusMeters: 0, affected: 1, nameKey: target.nameKey };
  }
  if (kind === 'tornado') {
    const trail = path.length > 0 ? path : straightPath(world, tile, data.tornado.pathCells);
    return { allowed: true, reasonKey: null, tiles: trail, radiusMeters: data.tornado.radiusMeters, affected: buildingsAtCells(world, trail).length };
  }
  if (kind === 'earthquake') {
    const radius = data.earthquake.radiusMeters;
    return {
      allowed: true,
      reasonKey: null,
      tiles: circleCells(world, tile, radius),
      radiusMeters: radius,
      affected: buildingsWithin(world, tile, radius).length,
    };
  }
  if (kind === 'meteor') {
    const radius = data.meteor.craterRadiusMeters;
    return {
      allowed: true,
      reasonKey: null,
      tiles: circleCells(world, tile, radius),
      radiusMeters: radius,
      affected: buildingsWithin(world, tile, radius).length,
    };
  }
  // Flood needs water nearby and hits the low ground around the point.
  if (!waterNear(world, tile, data.flood.waterNearMeters)) {
    return { allowed: false, reasonKey: 'msg.disasters.noWater', tiles: centre, radiusMeters: 0, affected: 0 };
  }
  return {
    allowed: true,
    reasonKey: null,
    tiles: circleCells(world, tile, data.flood.radiusMeters),
    radiusMeters: data.flood.radiusMeters,
    affected: buildingsWithin(world, tile, data.flood.radiusMeters).length,
  };
}

/**
 * The outline of a circle in cells: a cheap footprint for the green/red frame. Drawing every cell
 * inside a 300 m radius would be thousands of quads on every pointer move; the ring reads the same.
 */
function circleCells(world: TerrainWorld, centre: TileCoord, radiusMeters: number): TileCoord[] {
  const reach = Math.round(radiusMeters / CELL_METERS);
  if (reach <= 0) return [{ x: centre.x, z: centre.z }];
  const out: TileCoord[] = [];
  const seen = new Set<number>();
  const add = (x: number, z: number) => {
    if (!world.inBounds(x, z)) return;
    const index = world.cellIndex(x, z);
    if (seen.has(index)) return;
    seen.add(index);
    out.push({ x, z });
  };
  for (let step = 0; step < reach * 8; step += 1) {
    const angle = (step / (reach * 8)) * Math.PI * 2;
    add(Math.round(centre.x + Math.cos(angle) * reach), Math.round(centre.z + Math.sin(angle) * reach));
  }
  return out;
}

/** The path a plain tornado click takes: `cells` cells east (the approved wind), inside the map. */
function straightPath(world: TerrainWorld, tile: TileCoord, cells: number): TileCoord[] {
  const path: TileCoord[] = [];
  for (let step = 0; step < cells; step += 1) {
    const x = tile.x + step;
    if (x >= world.size) break;
    path.push({ x, z: tile.z });
  }
  return path;
}

export interface DisasterResult {
  ok: boolean;
  kind: DisasterKind;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
  ruined: RuinRecord[];
  wrecked: TileCoord[];
  closed: string[];
  fires: FireRecord[];
  /** A meteor that is only warning: it has not landed yet. */
  warning: ActiveDisaster | null;
  /** The building the Fire tool set alight, so the alert and the feed can name it. */
  nameKey?: string;
  x: number;
  z: number;
}

function emptyResult(kind: DisasterKind, tile: TileCoord | null): DisasterResult {
  return {
    ok: false,
    kind,
    reasonKey: null,
    ruined: [],
    wrecked: [],
    closed: [],
    fires: [],
    warning: null,
    x: tile?.x ?? 0,
    z: tile?.z ?? 0,
  };
}

/**
 * Run a disaster now. `path` is the tornado's dragged trail; a click without a drag walks east.
 * The damage is applied in this one call (§12) except for a meteor, which only warns and lands
 * when `impactMeteor` is called.
 */
export function runDisaster(
  world: TerrainWorld,
  kind: DisasterKind,
  tile: TileCoord,
  options: { day: number; minute?: number; path?: TileCoord[]; random?: () => number },
): DisasterResult {
  const result = emptyResult(kind, tile);
  const random = options.random ?? Math.random;
  const plan = disasterPlan(world, kind, tile, options.path ?? []);
  if (!plan.allowed) {
    result.reasonKey = plan.reasonKey;
    return result;
  }
  const state = disastersOf(world);
  const day = options.day;
  const minute = options.minute ?? 0;

  if (kind === 'fire') {
    const target = buildingsAtCells(world, [{ x: tile.x, z: tile.z }])[0];
    // The tool is allowed in every mode, Sandbox included: `force` skips the random-fire guards.
    const fire = target ? startFire(world, target.id, { day, minute, force: true }) : null;
    // `fire.maxFires` can refuse the ignition. Say so, rather than announce a fire that never began.
    if (!fire) {
      result.reasonKey = 'msg.disasters.fireLimit';
      return result;
    }
    // The dip lands on every disaster that happens (§7).
    state.approvalHitDays = Math.max(state.approvalHitDays, data.approval.days);
    result.ok = true;
    result.fires.push(fire);
    result.nameKey = target?.nameKey;
    return result;
  }

  // The dip lands on every disaster, meteor or not (§7).
  state.approvalHitDays = Math.max(state.approvalHitDays, data.approval.days);
  result.ok = true;

  if (kind === 'tornado') {
    const path = options.path && options.path.length > 0 ? options.path.slice(0, data.tornado.maxPathCells) : straightPath(world, tile, data.tornado.pathCells);
    const hit = buildingsAtCells(world, path);
    for (const building of hit) {
      if (random() >= data.tornado.ruinChance) continue;
      result.ruined.push(ruinBuilding(world, building, day));
    }
    for (const cell of path) {
      if (random() < data.tornado.wreckChance && wreckTile(world, cell, day)) result.wrecked.push(cell);
    }
    const active: ActiveDisaster = {
      id: `d${state.nextId}`,
      kind,
      x: tile.x,
      z: tile.z,
      radiusMeters: data.tornado.radiusMeters,
      path,
      day,
      minute,
      phase: 'impacted',
    };
    state.nextId += 1;
    state.active.push(active);
    return result;
  }

  if (kind === 'earthquake') {
    for (const building of buildingsWithin(world, tile, data.earthquake.radiusMeters)) {
      if (random() >= data.earthquake.ruinChance) continue;
      result.ruined.push(ruinBuilding(world, building, day));
    }
    for (const cell of roadsWithin(world, tile, data.earthquake.radiusMeters)) {
      if (random() < data.earthquake.wreckChance && wreckTile(world, cell, day)) result.wrecked.push(cell);
    }
    // Secondary fires (§4): a few houses in the shaken area catch on.
    const standing = buildingsWithin(world, tile, data.earthquake.radiusMeters);
    for (let index = 0; index < data.earthquake.secondaryFires && standing.length > 0; index += 1) {
      const pick = standing[Math.min(standing.length - 1, Math.floor(random() * standing.length))];
      if (!pick || random() >= data.earthquake.secondaryFireChance) continue;
      const fire = startFire(world, pick.id, { day, minute, force: true });
      if (fire) result.fires.push(fire);
    }
    const active: ActiveDisaster = {
      id: `d${state.nextId}`,
      kind,
      x: tile.x,
      z: tile.z,
      radiusMeters: data.earthquake.radiusMeters,
      path: [{ x: tile.x, z: tile.z }],
      day,
      minute,
      phase: 'impacted',
    };
    state.nextId += 1;
    state.active.push(active);
    return result;
  }

  if (kind === 'meteor') {
    const active: ActiveDisaster = {
      id: `d${state.nextId}`,
      kind,
      x: tile.x,
      z: tile.z,
      radiusMeters: data.meteor.craterRadiusMeters,
      path: [{ x: tile.x, z: tile.z }],
      day,
      minute,
      phase: 'warning',
    };
    state.nextId += 1;
    state.active.push(active);
    result.warning = active;
    return result;
  }

  // Flood: the low buildings within reach are closed for a few days.
  for (const building of buildingsWithin(world, tile, data.flood.radiusMeters)) {
    if (!isLowCell(world, building.x0, building.z0)) continue;
    if (closeBuilding(world, building, day)) result.closed.push(building.id);
  }
  const active: ActiveDisaster = {
    id: `d${state.nextId}`,
    kind,
    x: tile.x,
    z: tile.z,
    radiusMeters: data.flood.radiusMeters,
    path: [{ x: tile.x, z: tile.z }],
    day,
    minute,
    phase: 'impacted',
  };
  state.nextId += 1;
  state.active.push(active);
  return result;
}

/** A meteor's shadow has moved off: the crater lands, and every building in it is ruined. */
export function impactMeteor(
  world: TerrainWorld,
  id: string,
  options: { day: number; random?: () => number },
): DisasterResult {
  const state = disastersOf(world);
  const active = state.active.find((entry) => entry.id === id && entry.phase === 'warning');
  if (!active) {
    const empty = emptyResult('meteor', null);
    empty.reasonKey = 'msg.disasters.unknown';
    return empty;
  }
  const result = emptyResult('meteor', { x: active.x, z: active.z });
  result.ok = true;
  const tile = { x: active.x, z: active.z };
  for (const building of buildingsWithin(world, tile, data.meteor.craterRadiusMeters)) {
    result.ruined.push(ruinBuilding(world, building, options.day));
  }
  for (const cell of roadsWithin(world, tile, data.meteor.craterRadiusMeters)) {
    if (wreckTile(world, cell, options.day)) result.wrecked.push(cell);
  }
  active.phase = 'impacted';
  return result;
}

/** The meteor waiting for its shadow right now, if any (the screen shows the countdown). */
export function pendingMeteor(world: TerrainWorld): ActiveDisaster | null {
  return disastersOf(world).active.find((entry) => entry.phase === 'warning') ?? null;
}

// ---------------------------------------------------------------------------
// Aftermath tools
// ---------------------------------------------------------------------------

export interface AftermathResult {
  ok: boolean;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
  /** How many things were cleared or repaired. */
  count: number;
  price: number;
}

/** "Clear the rubble": every ruin at once, `prices.clearRuin` each (§2). */
export function clearRuins(world: TerrainWorld, options: { day: number; free?: boolean }): AftermathResult {
  const state = disastersOf(world);
  const count = world.ruins.length;
  if (count === 0) return { ok: false, reasonKey: 'msg.disasters.noRuins', count: 0, price: 0 };
  const price = options.free || world.treasury === null ? 0 : count * data.prices.clearRuin;
  if (price > (world.treasury ?? 0)) {
    return { ok: false, reasonKey: 'msg.money.notEnough', reasonVars: { cost: price }, count, price };
  }
  if (price > 0) world.treasury = (world.treasury ?? 0) - price;
  world.ruins = [];
  // Clearing the rubble also clears the last disaster's record from the panel.
  if (state.active.every((entry) => entry.phase === 'impacted')) state.active = [];
  world.touchBuildings();
  return { ok: true, reasonKey: null, count, price };
}

/** Put the building that stood here back up, empty: its people return once it is finished. */
function buildAgain(world: TerrainWorld, ruin: RuinRecord): boolean {
  const { was } = ruin;
  const def = was ? buildingDef(was.typeId, was.densityId) : null;
  if (!was || !def) return false;
  const cells: TileCoord[] = [];
  for (let z = ruin.z0; z <= ruin.z1; z += 1) for (let x = ruin.x0; x <= ruin.x1; x += 1) cells.push({ x, z });
  if (cells.some((cell) => !world.inBounds(cell.x, cell.z) || world.occupantAt(cell.x, cell.z) || world.roadCells.has(world.cellIndex(cell.x, cell.z)))) return false;
  const id = `b${world.nextBuildingId}`;
  world.nextBuildingId += 1;
  const building: BuildingRecord = {
    ...was, id, cells, state: 'constructing', daysLeft: constructionDaysFor(def, cells.length), moveInLeft: 0, residents: 0, jobs: 0,
    noSewageDays: 0, declining: false, needDays: 0, wrongZoneDays: 0, abandonedDay: 0,
  };
  world.buildings = [...world.buildings, building];
  for (const cell of cells) world.addBuildingCell(cell.x, cell.z, building.nameKey, id);
  world.markCellsDirty(cells);
  markUrgent(world, id);
  return true;
}

/** One ruin rebuilt: its own price, and the same building goes up again (an old ruin only frees its lot). */
export function rebuildRuin(world: TerrainWorld, index: number, options: { free?: boolean }): AftermathResult {
  const ruin = world.ruins[index];
  if (!ruin) return { ok: false, reasonKey: 'msg.disasters.noRuins', count: 0, price: 0 };
  const price = options.free || world.treasury === null ? 0 : ruinRebuildCost(world, ruin);
  if (price > (world.treasury ?? 0)) {
    return { ok: false, reasonKey: 'msg.money.notEnough', reasonVars: { cost: price }, count: 1, price };
  }
  if (price > 0) world.treasury = (world.treasury ?? 0) - price;
  world.ruins = world.ruins.filter((entry) => entry !== ruin);
  buildAgain(world, ruin);
  world.touchBuildings();
  return { ok: true, reasonKey: null, count: 1, price };
}

/** "Repair the streets": every wrecked tile, `prices.repairTile` each. */
export function repairStreets(world: TerrainWorld, options: { free?: boolean }): AftermathResult {
  const state = disastersOf(world);
  const count = state.wrecked.length;
  if (count === 0) return { ok: false, reasonKey: 'msg.disasters.noWrecked', count: 0, price: 0 };
  const price = options.free || world.treasury === null ? 0 : count * data.prices.repairTile;
  if (price > (world.treasury ?? 0)) {
    return { ok: false, reasonKey: 'msg.money.notEnough', reasonVars: { cost: price }, count, price };
  }
  if (price > 0) world.treasury = (world.treasury ?? 0) - price;
  for (const tile of state.wrecked) world.wreckedCells.delete(world.cellIndex(tile.x, tile.z));
  state.wrecked = [];
  world.touch();
  return { ok: true, reasonKey: null, count, price };
}

/** What the panel's two aftermath buttons would charge right now. */
export function aftermathPrices(world: TerrainWorld): { clear: number; repair: number; ruins: number; wrecked: number } {
  const state = disastersOf(world);
  return {
    clear: world.ruins.length * data.prices.clearRuin,
    repair: state.wrecked.length * data.prices.repairTile,
    ruins: world.ruins.length,
    wrecked: state.wrecked.length,
  };
}

// ---------------------------------------------------------------------------
// Sandbox: put the city back
// ---------------------------------------------------------------------------

function copyBuilding(building: BuildingRecord): BuildingRecord {
  return {
    ...building,
    cells: building.cells.map((cell) => ({ ...cell })),
  };
}

/** Remember the city as it stands before a disaster (Sandbox only, §11). */
export function snapshotCity(world: TerrainWorld, options: { day: number; minute?: number }): void {
  const state = disastersOf(world);
  state.restore = {
    day: options.day,
    minute: options.minute ?? 0,
    buildings: world.buildings.map(copyBuilding),
    population: world.population,
    fires: world.fires.map((fire) => ({ ...fire })),
    ruins: world.ruins.map((ruin) => ({ ...ruin })),
    wrecked: state.wrecked.map((tile) => ({ ...tile })),
    closed: state.closed.map((entry) => ({ ...entry })),
    active: state.active.map((entry) => ({ ...entry, path: entry.path.map((cell) => ({ ...cell })) })),
  };
}

export function canRestore(world: TerrainWorld, options: { day: number; minute?: number }): boolean {
  const state = disastersOf(world);
  return world.meta.mode === 'sandbox' && restoreWindowOpen(state, options.day, options.minute ?? 0);
}

/** Put the city back to the snapshot. Sandbox only, inside `sandboxRestoreHours` of the disaster. */
export function restoreCity(world: TerrainWorld, options: { day: number; minute?: number }): AftermathResult {
  const state = disastersOf(world);
  if (world.meta.mode !== 'sandbox' || !restoreWindowOpen(state, options.day, options.minute ?? 0)) {
    return { ok: false, reasonKey: 'msg.disasters.restoreClosed', count: 0, price: 0 };
  }
  const snapshot = state.restore as RestoreSnapshot;
  const keep = new Set(snapshot.buildings.map((building) => building.id));
  for (const building of world.buildings) {
    if (keep.has(building.id)) continue;
    for (const cell of building.cells) world.removeBuildingCell(cell.x, cell.z);
  }
  world.buildings = snapshot.buildings.map(copyBuilding);
  for (const building of world.buildings) {
    for (const cell of building.cells) {
      world.addBuildingCell(cell.x, cell.z, 'map.blocker.building', building.id);
    }
  }
  world.population = snapshot.population;
  world.fires = snapshot.fires.map((fire) => ({ ...fire }));
  world.ruins = snapshot.ruins.map((ruin) => ({ ...ruin }));
  state.wrecked = snapshot.wrecked.map((tile) => ({ ...tile }));
  state.closed = snapshot.closed.map((entry) => ({ ...entry }));
  state.active = snapshot.active.map((entry) => ({ ...entry, path: entry.path.map((cell) => ({ ...cell })) }));
  world.wreckedCells.clear();
  for (const tile of state.wrecked) world.wreckedCells.add(world.cellIndex(tile.x, tile.z));
  state.restore = null;
  world.touchBuildings();
  world.touchFires();
  world.touch();
  return { ok: true, reasonKey: null, count: world.buildings.length, price: 0 };
}

// ---------------------------------------------------------------------------
// The clock: reopen closed buildings, count the dip down, roll the random ones
// ---------------------------------------------------------------------------

export interface DisasterDayEvents {
  reopened: BuildingRecord[];
  random: DisasterResult | null;
}

/** One daily pass: flooded buildings reopen, the approval dip ticks, and a random one may strike. */
export function advanceDisasterDays(
  world: TerrainWorld,
  days: number,
  options: { day: number; minute?: number; random?: () => number; onRandom?: (result: DisasterResult) => void },
): DisasterDayEvents {
  const state = disastersOf(world);
  const reopened: BuildingRecord[] = [];
  if (!Number.isFinite(days) || days <= 0) return { reopened, random: null };
  for (const entry of [...state.closed]) {
    if (options.day < entry.untilDay) continue;
    const building = world.buildings.find((record) => record.id === entry.buildingId);
    state.closed = state.closed.filter((item) => item !== entry);
    if (!building) continue;
    if (building.typeId === 'homes') world.population += entry.residents;
    building.residents = entry.residents;
    building.jobs = entry.jobs;
    world.markCellsDirty(building.cells);
    world.touchBuildings();
    reopened.push(building);
  }
  // The dip counts down with the days that passed (§7: ten points for three days).
  state.approvalHitDays = Math.max(0, state.approvalHitDays - Math.floor(days));
  const random = maybeRandomDisaster(world, { day: options.day, minute: options.minute, random: options.random });
  if (random) options.onRandom?.(random);
  return { reopened, random };
}

/** The mode rule: random disasters are off in Classic unless switched on, and on in Tough (§9). */
export function randomDisastersEnabled(world: TerrainWorld): boolean {
  if (world.meta.mode === 'sandbox') return false;
  if (world.meta.mode === 'tough') return true;
  return disastersOf(world).classicRandom;
}

export function setClassicRandom(world: TerrainWorld, on: boolean): void {
  const state = disastersOf(world);
  state.classicRandom = on;
}

/** True when nothing is running, so a random one may start (§4, owner answer 5). */
function randomSlotOpen(world: TerrainWorld): boolean {
  const state = disastersOf(world);
  return state.active.every((entry) => entry.phase !== 'warning');
}

function pickRandomKind(world: TerrainWorld, random: () => number): DisasterKind | null {
  const kinds = [...DISASTER_KINDS];
  // A flood needs water; without it the roll passes over it rather than wiping the city anyway.
  const usable = kinds.filter((kind) => kind !== 'flood' || waterNear(world, { x: Math.floor(world.size / 2), z: Math.floor(world.size / 2) }, world.size * CELL_METERS));
  if (usable.length === 0) return null;
  return usable[Math.min(usable.length - 1, Math.floor(random() * usable.length))];
}

function randomTarget(world: TerrainWorld, kind: DisasterKind, random: () => number): TileCoord | null {
  if (kind === 'flood') {
    // A low building beside water is the honest target; without one, the roll is wasted.
    const low = world.buildings.filter(
      (building) =>
        isLowCell(world, building.x0, building.z0) &&
        waterNear(world, { x: building.x0, z: building.z0 }, data.flood.waterNearMeters),
    );
    if (low.length === 0) return null;
    const pick = low[Math.min(low.length - 1, Math.floor(random() * low.length))];
    return pick ? { x: pick.x0, z: pick.z0 } : null;
  }
  const pool = world.buildings.filter((building) => building.state === 'built');
  if (pool.length === 0) return null;
  const pick = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
  return pick ? { x: pick.x0, z: pick.z0 } : null;
}

/**
 * A disaster the scenario asks for (Phase 12, the `forcedDisasters` challenge rule): one is picked
 * and run at once, with no weather roll and no gap, because the challenge itself is the schedule.
 * The main use of the same helpers keeps the pick and the target exactly as fair as a random one.
 */
export function forceScenarioDisaster(
  world: TerrainWorld,
  options: { day: number; minute?: number; random?: () => number },
): DisasterResult | null {
  const random = options.random ?? Math.random;
  if (!randomSlotOpen(world)) return null;
  const kind = pickRandomKind(world, random);
  if (!kind) return null;
  const tile = randomTarget(world, kind, random);
  if (!tile) return null;
  const result = runDisaster(world, kind, tile, { day: options.day, minute: options.minute, random });
  if (!result.ok) return null;
  disastersOf(world).lastRandomDay = options.day;
  return result;
}

/**
 * One roll of the random schedule: `random.toughPerYear` a year, never two inside
 * `random.minGapDays`, and never while a meteor is still waiting to land.
 */
export function maybeRandomDisaster(
  world: TerrainWorld,
  options: { day: number; minute?: number; random?: () => number },
): DisasterResult | null {
  if (!randomDisastersEnabled(world)) return null;
  const state = disastersOf(world);
  if (!randomSlotOpen(world)) return null;
  if (state.lastRandomDay > 0 && options.day - state.lastRandomDay < data.random.minGapDays) return null;
  const random = options.random ?? Math.random;
  if (random() >= data.random.toughPerYear / 365) return null;
  const kind = pickRandomKind(world, random);
  if (!kind) return null;
  const tile = randomTarget(world, kind, random);
  if (!tile) return null;
  const result = runDisaster(world, kind, tile, { day: options.day, minute: options.minute, random });
  if (!result.ok) return null;
  state.lastRandomDay = options.day;
  return result;
}

// ---------------------------------------------------------------------------
// Reading it back
// ---------------------------------------------------------------------------

/** The −10 the city feels while a disaster's aftermath is counted down (§7; approval.ts reads it). */
export function disasterApprovalHit(world: TerrainWorld): number {
  const state = world.disasters;
  if (!state || state.approvalHitDays <= 0) return 0;
  return data.approval.hit;
}

export interface DisasterReport {
  ruins: number;
  wrecked: number;
  closed: number;
  active: number;
  approvalHitDays: number;
  random: boolean;
  classicRandom: boolean;
  restore: boolean;
  clearPrice: number;
  repairPrice: number;
  km: DisasterKind[];
}

export function disasterReport(world: TerrainWorld, options: { day?: number; minute?: number } = {}): DisasterReport {
  const state = disastersOf(world);
  return {
    ruins: world.ruins.length,
    wrecked: state.wrecked.length,
    closed: state.closed.length,
    active: state.active.filter((entry) => entry.phase === 'warning').length,
    approvalHitDays: state.approvalHitDays,
    random: randomDisastersEnabled(world),
    classicRandom: state.classicRandom,
    restore: world.meta.mode === 'sandbox' && restoreWindowOpen(state, options.day ?? 1, options.minute ?? 0),
    clearPrice: data.prices.clearRuin,
    repairPrice: data.prices.repairTile,
    km: DISASTER_KINDS,
  };
}

/** The ruin under one cell, if any (for the rebuild-by-click tool). */
export function ruinAt(world: TerrainWorld, tile: TileCoord): { ruin: RuinRecord; index: number } | null {
  for (let index = 0; index < world.ruins.length; index += 1) {
    const ruin = world.ruins[index];
    if (tile.x >= ruin.x0 && tile.x <= ruin.x1 && tile.z >= ruin.z0 && tile.z <= ruin.z1) return { ruin, index };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Saving (version 19)
// ---------------------------------------------------------------------------

export interface SavedDisasters {
  active: ActiveDisaster[];
  wrecked: WreckedTile[];
  closed: ClosedBuilding[];
  approvalHitDays: number;
  lastRandomDay: number;
  classicRandom: boolean;
  nextId: number;
}

export function disastersToSave(world: TerrainWorld): SavedDisasters {
  const state = disastersOf(world);
  return {
    active: state.active
      .filter((entry) => entry.phase === 'warning')
      .map((entry) => ({ ...entry, path: entry.path.map((cell) => ({ ...cell })) })),
    wrecked: state.wrecked.map((tile) => ({ ...tile })),
    closed: state.closed.map((entry) => ({ ...entry })),
    approvalHitDays: state.approvalHitDays,
    lastRandomDay: state.lastRandomDay,
    classicRandom: state.classicRandom,
    nextId: state.nextId,
  };
}

/** Load the disaster block. Junk is skipped, never thrown (`disasters.md` §15). */
export function applySavedDisasters(world: TerrainWorld, raw: unknown): void {
  const box = (raw && typeof raw === 'object' ? raw : {}) as Partial<SavedDisasters>;
  const state = defaultDisasters();
  const num = (value: unknown, fallback: number) =>
    Number.isFinite(Number(value)) ? Number(value) : fallback;
  for (const item of Array.isArray(box.active) ? box.active : []) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Partial<ActiveDisaster>;
    if (!DISASTER_KINDS.includes(entry.kind as DisasterKind)) continue;
    if (!Number.isFinite(Number(entry.x)) || !Number.isFinite(Number(entry.z))) continue;
    const path: TileCoord[] = [];
    for (const cell of Array.isArray(entry.path) ? entry.path : []) {
      if (cell && Number.isFinite(Number(cell.x)) && Number.isFinite(Number(cell.z))) {
        path.push({ x: Number(cell.x), z: Number(cell.z) });
      }
    }
    state.active.push({
      id: typeof entry.id === 'string' ? entry.id : `d${state.nextId}`,
      kind: entry.kind as DisasterKind,
      x: Number(entry.x),
      z: Number(entry.z),
      radiusMeters: Math.max(0, num(entry.radiusMeters, 0)),
      path: path.length > 0 ? path : [{ x: Number(entry.x), z: Number(entry.z) }],
      day: Math.max(1, num(entry.day, 1)),
      minute: Math.max(0, Math.min(1439, num(entry.minute, 0))),
      // A warning that was saved has lost its shadow on reload: it lands on the first day played.
      phase: entry.phase === 'warning' ? 'warning' : 'impacted',
    });
  }
  for (const item of Array.isArray(box.wrecked) ? box.wrecked : []) {
    if (!item || typeof item !== 'object') continue;
    const tile = item as Partial<WreckedTile>;
    if (!Number.isFinite(Number(tile.x)) || !Number.isFinite(Number(tile.z))) continue;
    if (!world.inBounds(Number(tile.x), Number(tile.z))) continue;
    if (!world.roadCells.has(world.cellIndex(Number(tile.x), Number(tile.z)))) continue;
    const record = { x: Number(tile.x), z: Number(tile.z), day: Math.max(1, num(tile.day, 1)) };
    state.wrecked.push(record);
    world.wreckedCells.add(world.cellIndex(record.x, record.z));
  }
  for (const item of Array.isArray(box.closed) ? box.closed : []) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Partial<ClosedBuilding>;
    if (typeof entry.buildingId !== 'string') continue;
    state.closed.push({
      buildingId: entry.buildingId,
      untilDay: Math.max(1, num(entry.untilDay, 1)),
      residents: Math.max(0, num(entry.residents, 0)),
      jobs: Math.max(0, num(entry.jobs, 0)),
    });
  }
  state.approvalHitDays = Math.max(0, Math.floor(num(box.approvalHitDays, 0)));
  state.lastRandomDay = Math.max(0, Math.floor(num(box.lastRandomDay, 0)));
  state.classicRandom = box.classicRandom === true;
  state.nextId = Math.max(1, Math.floor(num(box.nextId, 1)));
  world.disasters = state;
}
