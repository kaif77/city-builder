/**
 * What a bulldozer click would take away (`bulldoze-undo.md` §2, §4 and the refund table in §19).
 *
 * One read answers the hover label, the confirm question and the click itself, so the three can never
 * disagree. Roads have their own planner (`planRoadBulldoze`); everything else that stands on the map
 * is here: grown and placed buildings, services, utilities, landmarks, power lines, yard pieces and
 * the map's own old buildings.
 */
import type { Command, UndoCheck } from './commands';
import { bulldozeBuildingCommand } from './buildings';
import { notBegun } from './builders';
import { decorCard, removeDecorCommand } from './decor';
import { heritageAt } from './heritage';
import { landmarkCard } from './landmarks';
import { bulldozeRoadCommand, planRoadBulldozeBox, planRoadTiles, type RoadBulldozeOptions, type RoadBulldozePlan, type TileBox } from './roads';
import { needsConfirm, refundAmount } from './refunds';
import { bulldozeServiceCommand } from './services';
import { bulldozeUtilityCommand } from './utilities';
import type { TerrainWorld, TileCoord } from './world';

export type BulldozeTargetKind = 'building' | 'service' | 'utility' | 'landmark' | 'line' | 'decor' | 'scenery';

export interface BulldozeTarget {
  kind: BulldozeTargetKind;
  id: string;
  nameKey: string;
  /** Every cell it stands on, so the whole footprint lights up. */
  tiles: TileCoord[];
  /** Coins that come back (0 in Sandbox, and for anything the player never paid for). */
  refund: number;
  /** A service, a utility or a landmark asks once before it goes. */
  confirm: boolean;
}

const rectCells = (rect: { x0: number; z0: number; x1: number; z1: number }): TileCoord[] => {
  const cells: TileCoord[] = [];
  for (let z = rect.z0; z <= rect.z1; z += 1) for (let x = rect.x0; x <= rect.x1; x += 1) cells.push({ x, z });
  return cells;
};

/** What stands on this cell, apart from a road. Null when a click would find nothing to remove. */
export function bulldozeTarget(world: TerrainWorld, tile: TileCoord, day: number): BulldozeTarget | null {
  // Something that still waits for a team has cost nobody any work: all of the money comes back.
  const paidBack = (paid: number, builtDay: number, id = '') =>
    world.treasury === null ? 0 : refundAmount(paid, 'placed', { sameDay: day === builtDay || notBegun(world, id) });
  const occupant = world.occupantAt(tile.x, tile.z);
  if (occupant?.kind === 'scenery') {
    const item = world.sceneryById(occupant.id);
    if (!item) return null;
    const tiles = rectCells({ x0: item.x, z0: item.z, x1: item.x + item.w - 1, z1: item.z + item.d - 1 });
    return { kind: 'scenery', id: occupant.id, nameKey: occupant.nameKey, tiles, refund: 0, confirm: false };
  }
  if (occupant) {
    const base = { id: occupant.id, nameKey: occupant.nameKey };
    const building = world.buildingById(occupant.id);
    if (building) {
      const refund = building.paid > 0 ? paidBack(building.paid, building.placedDay, building.id) : 0;
      return { ...base, kind: 'building', tiles: building.cells, refund, confirm: false };
    }
    const service = world.serviceById(occupant.id);
    if (service) {
      return { ...base, kind: 'service', tiles: rectCells(service), refund: paidBack(service.paid, service.builtDay, service.id), confirm: needsConfirm(1, true) };
    }
    const utility = world.utilities.find((item) => item.id === occupant.id);
    if (utility) {
      return { ...base, kind: 'utility', tiles: utility.cells, refund: paidBack(utility.paid, utility.builtDay, utility.id), confirm: needsConfirm(1, true) };
    }
    const landmark = world.landmarks.find((item) => item.id === occupant.id);
    if (landmark) {
      return { ...base, kind: 'landmark', tiles: rectCells(landmark), refund: paidBack(landmark.paid, landmark.builtDay, landmark.id), confirm: needsConfirm(1, true) };
    }
    return null;
  }
  // A road wins over a line that hangs above it: the player sees the road first.
  if (world.roadCells.has(world.cellIndex(tile.x, tile.z))) return null;
  const prop = world.decor.find((item) => item.x === tile.x && item.z === tile.z);
  if (prop) {
    return { kind: 'decor', id: prop.id, nameKey: decorCard(prop.cardId)?.nameKey ?? 'decor.title', tiles: [tile], refund: 0, confirm: false };
  }
  const line = world.powerLines.find((item) => item.cells.some((cell) => cell.x === tile.x && cell.z === tile.z));
  if (line) {
    return { kind: 'line', id: line.id, nameKey: 'msg.bulldoze.powerLine', tiles: line.cells, refund: paidBack(line.paid, line.builtDay), confirm: false };
  }
  return null;
}

/** Undo may only put a thing back on ground that is still free: a lot can regrow in between. */
function spaceCheck(world: TerrainWorld, tiles: TileCoord[]): UndoCheck {
  return tiles.some((cell) => world.isBlockedCell(cell.x, cell.z)) ? { ok: false, reasonKey: 'msg.undo.blockedByLater' } : { ok: true };
}

/** One command that removes the target and pays its refund; one undo step puts both back. */
export function bulldozeTargetCommand(world: TerrainWorld, target: BulldozeTarget, day: number): Command | null {
  const pay = (sign: 1 | -1) => {
    if (world.treasury === null || target.refund === 0) return;
    world.treasury = Math.round((world.treasury + sign * target.refund) * 100) / 100;
  };
  const tiles = target.tiles.map((cell) => ({ ...cell }));
  const canUndo = () => spaceCheck(world, tiles);
  if (target.kind === 'building') {
    const building = world.buildingById(target.id);
    if (!building) return null;
    const inner = bulldozeBuildingCommand(world, building);
    return {
      ...inner,
      moneyDelta: target.refund,
      canUndo,
      do: () => {
        inner.do();
        pay(1);
      },
      undo: () => {
        inner.undo();
        pay(-1);
      },
    };
  }
  if (target.kind === 'service') {
    const service = world.serviceById(target.id);
    return service ? { ...bulldozeServiceCommand(world, service, { day }), canUndo } : null;
  }
  if (target.kind === 'utility') {
    const utility = world.utilities.find((item) => item.id === target.id);
    return utility ? { ...bulldozeUtilityCommand(world, utility, { day }), canUndo } : null;
  }
  if (target.kind === 'landmark') {
    const record = world.landmarks.find((item) => item.id === target.id);
    if (!record) return null;
    const nameKey = landmarkCard(record.cardId)?.nameKey ?? 'map.blocker.building';
    return {
      labelKey: 'cmd.bulldoze',
      moneyDelta: target.refund,
      canUndo,
      do: () => {
        world.landmarks = world.landmarks.filter((item) => item.id !== record.id);
        for (const cell of tiles) world.removeBuildingCell(cell.x, cell.z);
        world.markCellsDirty(tiles);
        world.touchLandmarks();
        pay(1);
      },
      undo: () => {
        world.landmarks = [...world.landmarks, record];
        for (const cell of tiles) world.addBuildingCell(cell.x, cell.z, nameKey, record.id);
        world.markCellsDirty(tiles);
        world.touchLandmarks();
        pay(-1);
      },
    };
  }
  if (target.kind === 'line') {
    const line = world.powerLines.find((item) => item.id === target.id);
    if (!line) return null;
    return {
      labelKey: 'cmd.bulldoze',
      moneyDelta: target.refund,
      canUndo: () => ({ ok: true }),
      do: () => {
        world.powerLines = world.powerLines.filter((item) => item.id !== line.id);
        world.touchUtilities();
        pay(1);
      },
      undo: () => {
        world.powerLines = [...world.powerLines, line];
        world.touchUtilities();
        pay(-1);
      },
    };
  }
  if (target.kind === 'decor') return removeDecorCommand(world, target.id);
  const item = world.sceneryById(target.id);
  if (!item) return null;
  return {
    labelKey: 'cmd.bulldoze',
    moneyDelta: 0,
    canUndo,
    do: () => world.removeScenery(item),
    undo: () => world.restoreScenery(item),
  };
}

export interface BulldozeBoxPlan {
  allowed: boolean;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
  /** Everything but roads that goes, whole buildings at a time. */
  targets: BulldozeTarget[];
  /** The tiles that light up: every building that goes, to its last corner. */
  tiles: TileCoord[];
  /** Residents who lose their home. */
  people: number;
  /** What comes back for the buildings. */
  refund: number;
  /** Buildings the box touches that may not go (heritage). */
  kept: number;
  /** The road in the box: it stays unless the player says so. */
  roads: RoadBulldozePlan;
}

const boxTiles = (box: TileBox): TileCoord[] =>
  rectCells({ x0: Math.min(box.minX, box.maxX), x1: Math.max(box.minX, box.maxX), z0: Math.min(box.minZ, box.maxZ), z1: Math.max(box.minZ, box.maxZ) });

/**
 * A bulldozer box over a district (play-test 25, 102, 112): every building it touches goes in one step, after one
 * question. The roads in it are counted but stay, unless the player ticks them: a street is never lost by a near
 * miss. A box with nothing but road in it is the road tool's own box, as before.
 */
export function planBulldozeBox(world: TerrainWorld, box: TileBox, options: RoadBulldozeOptions): BulldozeBoxPlan {
  const tiles = boxTiles(box);
  const none = { targets: [], people: 0, refund: 0, kept: 0 };
  if (tiles.some((tile) => !world.inBounds(tile.x, tile.z))) {
    const roads = planRoadBulldozeBox(world, box, options);
    return { ...none, allowed: false, reasonKey: 'msg.place.outOfBounds', tiles: tiles.filter((tile) => world.inBounds(tile.x, tile.z)), roads };
  }
  const found = new Map<string, BulldozeTarget>();
  const kept = new Set<string>();
  let people = 0;
  for (const tile of tiles) {
    const occupant = world.occupantAt(tile.x, tile.z);
    if (occupant && (found.has(occupant.id) || kept.has(occupant.id))) continue;
    const target = bulldozeTarget(world, tile, options.day);
    // A power line runs far beyond the box: it goes by a click on the line itself.
    if (!target || target.kind === 'line') continue;
    if (occupant && (occupant.protected || (occupant.kind === 'building' && heritageAt(world, tile.x, tile.z)))) {
      kept.add(occupant.id);
      continue;
    }
    found.set(target.id, target);
    if (target.kind === 'building') people += world.buildingById(target.id)?.residents ?? 0;
  }
  const targets = [...found.values()];
  const roads = planRoadTiles(world, tiles, options);
  if (targets.length === 0) {
    const allowed = roads.allowed && kept.size === 0;
    return { ...none, kept: kept.size, allowed, reasonKey: allowed ? null : kept.size > 0 ? 'msg.bulldoze.allKept' : roads.reasonKey, reasonVars: roads.reasonVars, tiles, roads };
  }
  return {
    allowed: true,
    reasonKey: null,
    targets,
    tiles: targets.flatMap((target) => target.tiles),
    people,
    refund: Math.round(targets.reduce((sum, target) => sum + target.refund, 0) * 100) / 100,
    kept: kept.size,
    roads,
  };
}

/** The whole box as one undo step. */
export function bulldozeBoxCommand(world: TerrainWorld, plan: BulldozeBoxPlan, options: { day: number; withRoads: boolean }): Command | null {
  if (!plan.allowed) return null;
  const parts = plan.targets.map((target) => bulldozeTargetCommand(world, target, options.day)).filter((item): item is Command => item !== null);
  const road = options.withRoads && plan.roads.allowed ? bulldozeRoadCommand(world, plan.roads) : null;
  if (road) parts.push(road);
  if (parts.length === 0) return null;
  return {
    labelKey: 'cmd.bulldoze',
    moneyDelta: parts.reduce((sum, part) => sum + part.moneyDelta, 0),
    canUndo: () => {
      for (const part of parts) {
        const check = part.canUndo?.() ?? { ok: true };
        if (!check.ok) return check;
      }
      return { ok: true };
    },
    do: () => {
      for (const part of parts) part.do();
    },
    undo: () => {
      for (const part of [...parts].reverse()) part.undo();
    },
  };
}
