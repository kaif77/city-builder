import motion from '../data/motion.json';
import { NEIGHBOURS, roadTypeAt } from './roadWalk';
import type { TerrainWorld } from './world';

/**
 * People on the pavements near the camera (improvement plan E5). They are decoration: nothing here is
 * saved and no rule reads it. A person keeps to the outer edge of a straight, level-ground road, walks
 * on while the road does, and turns at a corner or a dead end. Numbers: `motion.json → people`.
 */
export const PEOPLE = motion.people;
const NO_PAVEMENT = new Set<string>(PEOPLE.noPavement);

export interface Walker {
  id: number;
  /** The cell being walked to, and the way it was entered. */
  x: number;
  z: number;
  dx: number;
  dz: number;
  /** Which side of the road, seen along the walk: 1 or -1. */
  side: number;
  /** Where the person is, in cells. */
  px: number;
  pz: number;
  yaw: number;
  speed: number;
  look: number;
}

export interface CrowdSim {
  walkers: Walker[];
  nextId: number;
}

export interface CrowdView {
  /** The middle of the view, in cells, and how far around it people are kept. */
  x: number;
  z: number;
  radius: number;
  count: number;
}

export const createCrowd = (): CrowdSim => ({ walkers: [], nextId: 1 });

/** How many people the streets in view show: more in a bigger city, far fewer at night. */
export function crowdSize(population: number, zoom: number, daylight: number): number {
  if (zoom > PEOPLE.maxZoom || population <= 0) return 0;
  const awake = PEOPLE.nightShare + (1 - PEOPLE.nightShare) * Math.min(1, Math.max(0, daylight));
  return Math.round(Math.min(PEOPLE.max, population / PEOPLE.residentsPerWalker) * awake);
}

/** Can somebody walk along this cell? Curves, slanted roads, bridges and fast roads have no pavement to keep to. */
export function hasPavement(world: TerrainWorld, x: number, z: number): boolean {
  if (!world.inBounds(x, z)) return false;
  const index = world.cellIndex(x, z);
  if (!world.roadCells.has(index) || world.wreckedCells.has(index)) return false;
  if (NO_PAVEMENT.has(roadTypeAt(world, index) ?? '')) return false;
  for (const id of world.roads.edgesAtCell(index)) {
    const edge = world.roads.edges.get(id);
    const from = edge && world.roads.nodes.get(edge.from);
    const to = edge && world.roads.nodes.get(edge.to);
    if (!edge || !from || !to) continue;
    if (edge.curve || edge.structure) return false;
    if (Math.abs(from.x - to.x) > 0.5 && Math.abs(from.z - to.z) > 0.5) return false;
  }
  return true;
}

/** The point on the pavement of a cell for someone walking (dx, dz) on `side`, in cells. */
function pavementPoint(world: TerrainWorld, x: number, z: number, dx: number, dz: number, side: number) {
  const out = (0.5 * world.cellMeters - PEOPLE.edgeMeters) / world.cellMeters;
  return { x: x + 0.5 - dz * side * out, z: z + 0.5 + dx * side * out };
}

/** True when that side of the cell is the road's outer edge, not the middle of a wide road. */
function outerSide(world: TerrainWorld, x: number, z: number, dx: number, dz: number, side: number): boolean {
  const nx = x - dz * side;
  const nz = z + dx * side;
  return world.inBounds(nx, nz) && !world.roadCells.has(world.cellIndex(nx, nz));
}

function spawn(sim: CrowdSim, world: TerrainWorld, view: CrowdView, random: () => number): void {
  for (let tries = 0; tries < PEOPLE.spawnTries; tries += 1) {
    const x = Math.floor(view.x + (random() * 2 - 1) * view.radius);
    const z = Math.floor(view.z + (random() * 2 - 1) * view.radius);
    if (!hasPavement(world, x, z)) continue;
    const [dx, dz] = NEIGHBOURS[Math.floor(random() * 4) % 4];
    const side = random() < 0.5 ? 1 : -1;
    if (!hasPavement(world, x + dx, z + dz) || !outerSide(world, x, z, dx, dz, side)) continue;
    const at = pavementPoint(world, x, z, dx, dz, side);
    const [slow, fast] = PEOPLE.speed;
    sim.walkers.push({
      id: sim.nextId, x, z, dx, dz, side, px: at.x, pz: at.z, yaw: Math.atan2(dx, dz),
      speed: slow + random() * (fast - slow), look: Math.floor(random() * 1000),
    });
    sim.nextId += 1;
    return;
  }
}

/** Pick the next cell: straight on, else round the corner, else back along the other pavement. */
function advance(world: TerrainWorld, walker: Walker, random: () => number): void {
  const { x, z, dx, dz } = walker;
  const turns = random() < 0.5 ? [[-dz, dx], [dz, -dx]] : [[dz, -dx], [-dz, dx]];
  const straight = hasPavement(world, x + dx, z + dz);
  const options = straight && random() >= PEOPLE.turnChance ? [[dx, dz], ...turns] : [...turns, [dx, dz]];
  for (const [nx, nz] of options) {
    if (!hasPavement(world, x + nx, z + nz)) continue;
    // A wide road's other half is not a side street.
    if ((nx !== dx || nz !== dz) && !outerSide(world, x + nx, z + nz, nx, nz, walker.side)) continue;
    walker.dx = nx;
    walker.dz = nz;
    walker.x += nx;
    walker.z += nz;
    return;
  }
  walker.dx = -dx;
  walker.dz = -dz;
}

/** One step of the crowd: people out of view leave, new ones appear, everybody walks. */
export function stepCrowd(sim: CrowdSim, world: TerrainWorld, dt: number, view: CrowdView, random: () => number = Math.random): void {
  const keep = view.radius * 1.3;
  sim.walkers = sim.walkers
    .filter((w) => Math.abs(w.px - view.x) <= keep && Math.abs(w.pz - view.z) <= keep && hasPavement(world, w.x, w.z))
    .slice(0, view.count);
  // A few a frame, so moving the camera never stalls on a full street of newcomers.
  for (let i = 0; i < PEOPLE.spawnPerStep && sim.walkers.length < view.count; i += 1) spawn(sim, world, view, random);
  for (const walker of sim.walkers) {
    let left = (walker.speed * dt) / world.cellMeters;
    for (let guard = 0; left > 0 && guard < 4; guard += 1) {
      const goal = pavementPoint(world, walker.x, walker.z, walker.dx, walker.dz, walker.side);
      const gap = Math.hypot(goal.x - walker.px, goal.z - walker.pz);
      if (gap > 1e-6) walker.yaw = Math.atan2(goal.x - walker.px, goal.z - walker.pz);
      if (gap > left) {
        walker.px += ((goal.x - walker.px) / gap) * left;
        walker.pz += ((goal.z - walker.pz) / gap) * left;
        break;
      }
      walker.px = goal.x;
      walker.pz = goal.z;
      left -= gap;
      advance(world, walker, random);
    }
  }
}
