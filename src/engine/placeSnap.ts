import { planServicePlacement, type ServicePlaceOptions } from './services';
import { planUtilityPlacement, utilityCard, type UtilityPlaceOptions } from './utilities';
import type { TerrainWorld, TileCoord } from './world';

/** Straight neighbours first, so a plant moves the way the player would nudge it. */
const RING_ONE = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]] as const;
const RING_TWO = [[0, -2], [2, 0], [0, 2], [-2, 0]] as const;

interface Plan {
  allowed: boolean;
  warningKey?: string;
}

/**
 * Where a click really puts a plant or a station: on the pointer, or on a spot one tile away that touches
 * a road when the pointer's own spot does not (play-test 20k: 74). A riverside plant may move two tiles,
 * because it has to meet the water and the road at once. A spot that already works never moves.
 */
function snap(tile: TileCoord, plan: (at: TileCoord) => Plan | null, far: boolean): TileCoord {
  const here = plan(tile);
  if (!here || (here.allowed && !here.warningKey)) return tile;
  for (const [dx, dz] of far ? [...RING_ONE, ...RING_TWO] : RING_ONE) {
    const at = { x: tile.x + dx, z: tile.z + dz };
    const there = plan(at);
    if (there?.allowed && !there.warningKey) return at;
  }
  return tile;
}

export function snapUtility(world: TerrainWorld, cardId: string, tile: TileCoord, options: UtilityPlaceOptions): TileCoord {
  const here = planUtilityPlacement(world, cardId, tile, options);
  const river = utilityCard(cardId)?.needs === 'water';
  // Only a missing road, or a riverside plant that misses the bank, is worth a nudge.
  if (!here || (!here.allowed && !river) || here.reasonKey === 'msg.lock.population') return tile;
  return snap(tile, (at) => (at.x < 0 || at.z < 0 ? null : planUtilityPlacement(world, cardId, at, options)), river);
}

export function snapService(world: TerrainWorld, cardId: string, tile: TileCoord, options: ServicePlaceOptions): TileCoord {
  const here = planServicePlacement(world, cardId, tile, options);
  if (!here?.allowed) return tile;
  return snap(tile, (at) => (at.x < 0 || at.z < 0 ? null : planServicePlacement(world, cardId, at, options)), false);
}

const LOOK_TILES = 10;

/**
 * The bank tiles near the pointer where a riverside plant may stand (play-test 20k: 39, 63): the spots that
 * also touch a road when there are any, else every spot the ground allows.
 */
export function riverSpots(world: TerrainWorld, cardId: string, around: TileCoord): TileCoord[] {
  const joined = new Map<number, TileCoord>();
  const loose = new Map<number, TileCoord>();
  for (let dz = -LOOK_TILES; dz <= LOOK_TILES; dz += 1) {
    for (let dx = -LOOK_TILES; dx <= LOOK_TILES; dx += 1) {
      const at = { x: around.x + dx, z: around.z + dz };
      if (!world.inBounds(at.x, at.z)) continue;
      const plan = planUtilityPlacement(world, cardId, at, { mode: 'sandbox', money: null, residents: 0, day: 1 });
      if (!plan?.allowed) continue;
      for (const cell of plan.tiles) (plan.warningKey ? loose : joined).set(world.cellIndex(cell.x, cell.z), cell);
    }
  }
  return [...(joined.size > 0 ? joined : loose).values()];
}
