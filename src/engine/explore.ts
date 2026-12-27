/**
 * Walk mode and drive mode rules (`docs/specs/walk-mode.md`, `drive-mode.md`; approved 2026-11-19).
 *
 * Everything here is pure and works in **map metres** (0 to size × cellMeters on both axes, y up).
 * The scene converts to its own centred space. Nothing in this file touches the simulation, the
 * clock or the save: exploring is only looking. Numbers live in `src/data/explore.json`.
 *
 * - Walk: a circle that slides along buildings, props, trees and water edges, a last safe point for
 *   cliffs, and a stuck timer that teleports to the nearest street.
 * - Drive: a *kinematic* car (owner answer 2026-11-19: no physics engine). It is held on the drivable
 *   road cells, takes its height from the road (so a bridge, viaduct or tunnel deck is followed),
 *   turns back at the map edge, and resets a fall after three seconds.
 */
import data from '../data/explore.json';
import { CELL_METERS, type TerrainWorld } from './world';
import { edgeHeightAt } from './roads';
import { carRoad } from './roadWalk';
import { vehicleKind } from './vehicles';

export const EXPLORE = data;
export const WALK = data.walk;
export const DRIVE = data.drive;

/** The two refusal messages both modes share (walk-mode.md §3, drive-mode.md §3). */
export const MSG_NO_SPOT = 'msg.walk.noSpot';
export const MSG_NO_ROAD = 'msg.walk.noRoad';

const TAU = Math.PI * 2;

/** Wrap an angle into -π..π. */
export function wrapAngle(angle: number): number {
  let a = angle % TAU;
  if (a > Math.PI) a -= TAU;
  if (a < -Math.PI) a += TAU;
  return a;
}

/** Turn `from` towards `to` by a fraction of the way, the short way round. */
export function easeYaw(from: number, to: number, amount: number): number {
  return from + wrapAngle(to - from) * Math.min(1, Math.max(0, amount));
}

/** What the player is asking for this frame. `look*` are radians since last frame and are consumed. */
export interface ExploreInput {
  /** -1..1: forward / back (walk) or throttle / reverse (drive). */
  moveY: number;
  /** -1..1: right / left (walk) or steering (drive, +1 = right). */
  moveX: number;
  run: boolean;
  brake: boolean;
  lookX: number;
  lookY: number;
}

export function emptyInput(): ExploreInput {
  return { moveY: 0, moveX: 0, run: false, brake: false, lookX: 0, lookY: 0 };
}

// ---- Road frames and heights -------------------------------------------------

export interface RoadFrame {
  edgeId: string;
  structure: 'bridge' | 'viaduct' | 'tunnel' | null;
  /** 0..1 along the edge's chord. */
  t: number;
  /** Distance from the chord in metres. */
  lateral: number;
  /** Unit direction of the edge, from its start node to its end node. */
  dirX: number;
  dirZ: number;
  /** The road's own height here. */
  y: number;
}

/** The road edge that owns the cell under a point and where on it the point is, or null. */
export function roadFrameAt(world: TerrainWorld, x: number, z: number): RoadFrame | null {
  const cx = Math.floor(x / CELL_METERS);
  const cz = Math.floor(z / CELL_METERS);
  if (!world.inBounds(cx, cz)) return null;
  let best: RoadFrame | null = null;
  for (const edgeId of world.roads.edgesAtCell(world.cellIndex(cx, cz))) {
    const edge = world.roads.edges.get(edgeId);
    if (!edge) continue;
    const from = world.roads.nodes.get(edge.from);
    const to = world.roads.nodes.get(edge.to);
    if (!from || !to) continue;
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const lengthSq = dx * dx + dz * dz;
    const length = Math.sqrt(lengthSq) || 1;
    const t = lengthSq > 0 ? Math.max(0, Math.min(1, ((x - from.x) * dx + (z - from.z) * dz) / lengthSq)) : 0;
    const px = from.x + dx * t;
    const pz = from.z + dz * t;
    const lateral = Math.hypot(x - px, z - pz);
    if (best && best.lateral <= lateral) continue;
    const structure = edge.structure ?? null;
    const onDeck = structure !== null || (edge.profile !== 'follow' && edge.levels.length >= 2);
    best = {
      edgeId,
      structure,
      t,
      lateral,
      dirX: dx / length,
      dirZ: dz / length,
      y: onDeck ? edgeHeightAt(world, edge, from, to, t) : world.surfaceHeightAt(x / CELL_METERS, z / CELL_METERS),
    };
  }
  return best;
}

/** The height a person or car stands at: the road deck on a structure, the drawn ground elsewhere. */
export function groundY(world: TerrainWorld, x: number, z: number): number {
  const frame = roadFrameAt(world, x, z);
  if (frame) return frame.y;
  return world.surfaceHeightAt(x / CELL_METERS, z / CELL_METERS);
}

function isRoadAt(world: TerrainWorld, x: number, z: number): boolean {
  const cx = Math.floor(x / CELL_METERS);
  const cz = Math.floor(z / CELL_METERS);
  return world.inBounds(cx, cz) && world.roadCells.has(world.cellIndex(cx, cz));
}

// ---- Spots ---------------------------------------------------------------------

export interface Spot {
  x: number;
  z: number;
  yaw: number;
}

export type SpotResult = ({ ok: true } & Spot) | { ok: false; reasonKey: string };

/** The centre of a cell, in metres. */
export function cellCentre(cx: number, cz: number): { x: number; z: number } {
  return { x: (cx + 0.5) * CELL_METERS, z: (cz + 0.5) * CELL_METERS };
}

function nearestCell(
  world: TerrainWorld,
  wantX: number,
  wantZ: number,
  accept: (cx: number, cz: number) => boolean,
  maxRing = world.size,
): { x: number; z: number } | null {
  const sx = Math.min(world.size - 1, Math.max(0, Math.floor(wantX)));
  const sz = Math.min(world.size - 1, Math.max(0, Math.floor(wantZ)));
  for (let ring = 0; ring <= maxRing; ring += 1) {
    let best: { x: number; z: number; d: number } | null = null;
    for (let dz = -ring; dz <= ring; dz += 1) {
      for (let dx = -ring; dx <= ring; dx += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
        const cx = sx + dx;
        const cz = sz + dz;
        if (!world.inBounds(cx, cz) || !accept(cx, cz)) continue;
        const d = Math.hypot(cx + 0.5 - wantX, cz + 0.5 - wantZ);
        if (!best || d < best.d) best = { x: cx, z: cz, d };
      }
    }
    if (best) return { x: best.x, z: best.z };
  }
  return null;
}

function edgeYaw(world: TerrainWorld, x: number, z: number): number {
  const frame = roadFrameAt(world, x, z);
  return frame ? Math.atan2(frame.dirX, frame.dirZ) : 0;
}

/**
 * Where walk mode starts. `cell` is the tile under the pointer, or null to start at the road nearest
 * the city's start. Water or a building under the pointer is `msg.walk.noSpot`; a map with no road
 * at all is `msg.walk.noRoad` (walk-mode.md §3).
 */
export function walkSpot(world: TerrainWorld, cell: { x: number; z: number } | null): SpotResult {
  if (world.roadCells.size === 0) return { ok: false, reasonKey: MSG_NO_ROAD };
  if (cell) {
    const valid =
      world.inBounds(cell.x, cell.z) &&
      !world.isWater(cell.x, cell.z) &&
      !world.occupantAt(cell.x, cell.z) &&
      (world.roadCells.has(world.cellIndex(cell.x, cell.z)) || isPavedCell(world, cell.x, cell.z));
    if (!valid) return { ok: false, reasonKey: MSG_NO_SPOT };
    const at = cellCentre(cell.x, cell.z);
    return { ok: true, x: at.x, z: at.z, yaw: edgeYaw(world, at.x, at.z) };
  }
  const near = nearestCell(world, world.start.x, world.start.z, (cx, cz) => world.roadCells.has(world.cellIndex(cx, cz)));
  if (!near) return { ok: false, reasonKey: MSG_NO_ROAD };
  const at = cellCentre(near.x, near.z);
  return { ok: true, x: at.x, z: at.z, yaw: edgeYaw(world, at.x, at.z) };
}

/** A cell the player painted with a surface (a path, a plaza): walkable although it is not a street. */
function isPavedCell(world: TerrainWorld, cx: number, cz: number): boolean {
  return Boolean(world.surfaces && world.surfaces[world.cellIndex(cx, cz)] > 0);
}

/**
 * Where drive mode starts: the nearest drivable cell to the start (or to a cell the player picked),
 * preferring a plain road on the ground over a ramp, bridge, viaduct or tunnel edge so the car never
 * starts on an edge (drive-mode.md §3). No drivable road at all is `msg.walk.noRoad`.
 */
export function carSpot(world: TerrainWorld, cell: { x: number; z: number } | null = null): SpotResult {
  const wantX = cell ? cell.x + 0.5 : world.start.x + 0.5;
  const wantZ = cell ? cell.z + 0.5 : world.start.z + 0.5;
  const drivable = (cx: number, cz: number) => carRoad(world, world.cellIndex(cx, cz));
  const plain = nearestCell(world, wantX, wantZ, (cx, cz) => {
    if (!drivable(cx, cz)) return false;
    const at = cellCentre(cx, cz);
    const frame = roadFrameAt(world, at.x, at.z);
    return frame === null || frame.structure === null;
  });
  const near = plain ?? nearestCell(world, wantX, wantZ, drivable);
  if (!near) return { ok: false, reasonKey: MSG_NO_ROAD };
  const at = cellCentre(near.x, near.z);
  // Face the way with more road ahead, so a car put at the end of a street does not start nose to the wall.
  const along = edgeYaw(world, at.x, at.z);
  const forward = roadAhead(world, at.x, at.z, along);
  const back = roadAhead(world, at.x, at.z, along + Math.PI);
  return { ok: true, x: at.x, z: at.z, yaw: back > forward ? wrapAngle(along + Math.PI) : along };
}

/** How many metres (up to 40) of drivable road lie straight ahead of a point. */
function roadAhead(world: TerrainWorld, x: number, z: number, yaw: number): number {
  let metres = 0;
  for (let d = 1; d <= 40; d += 1) {
    if (!drivableAt(world, x + Math.sin(yaw) * d, z + Math.cos(yaw) * d)) break;
    metres = d;
  }
  return metres;
}

// ---- Walk -------------------------------------------------------------------------

export interface WalkCollider {
  /** True when a prop (a decor item) stands on this cell. */
  propAt: (cx: number, cz: number) => boolean;
  /** Is a tree trunk within `radius` of this point? */
  treeNear: (x: number, z: number, radius: number) => boolean;
}

/** Build the prop and tree lookups once, when walk mode starts. */
export function buildWalkCollider(world: TerrainWorld): WalkCollider {
  const props = new Set<number>();
  for (const item of world.decor) if (world.inBounds(item.x, item.z)) props.add(world.cellIndex(item.x, item.z));
  const trees = new Map<number, Array<{ x: number; z: number }>>();
  for (const tree of world.trees) {
    const cx = Math.floor(tree.x);
    const cz = Math.floor(tree.z);
    if (!world.inBounds(cx, cz)) continue;
    const index = world.cellIndex(cx, cz);
    const list = trees.get(index);
    const point = { x: tree.x * CELL_METERS, z: tree.z * CELL_METERS };
    if (list) list.push(point);
    else trees.set(index, [point]);
  }
  return {
    propAt: (cx, cz) => world.inBounds(cx, cz) && props.has(world.cellIndex(cx, cz)),
    treeNear: (x, z, radius) => {
      const cx = Math.floor(x / CELL_METERS);
      const cz = Math.floor(z / CELL_METERS);
      for (let dz = -1; dz <= 1; dz += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (!world.inBounds(cx + dx, cz + dz)) continue;
          const list = trees.get(world.cellIndex(cx + dx, cz + dz));
          if (!list) continue;
          for (const tree of list) if (Math.hypot(tree.x - x, tree.z - z) < radius) return true;
        }
      }
      return false;
    },
  };
}

function blockedPoint(world: TerrainWorld, collider: WalkCollider, x: number, z: number): boolean {
  const cx = Math.floor(x / CELL_METERS);
  const cz = Math.floor(z / CELL_METERS);
  if (!world.inBounds(cx, cz)) return true;
  const index = world.cellIndex(cx, cz);
  if (world.roadCells.has(index)) {
    // A tunnel is walked on its sidewalks only (walk-mode.md §4).
    const frame = roadFrameAt(world, x, z);
    return frame !== null && frame.structure === 'tunnel' && frame.lateral < WALK.tunnelSidewalkMeters;
  }
  if (world.isWater(cx, cz)) return true;
  if (world.occupantAt(cx, cz)) return true;
  if (collider.propAt(cx, cz)) return true;
  return false;
}

/** Can a person of this radius stand here? Checks the centre and four points round the body. */
export function walkBlocked(world: TerrainWorld, collider: WalkCollider, x: number, z: number, radius = WALK.radius): boolean {
  if (blockedPoint(world, collider, x, z)) return true;
  if (
    blockedPoint(world, collider, x + radius, z) ||
    blockedPoint(world, collider, x - radius, z) ||
    blockedPoint(world, collider, x, z + radius) ||
    blockedPoint(world, collider, x, z - radius)
  ) {
    return true;
  }
  return collider.treeNear(x, z, WALK.treeRadius);
}

export type ExploreEvent = 'fell' | 'stuck' | 'edge' | 'bump' | 'reset';

export interface WalkerState {
  x: number;
  z: number;
  y: number;
  /** The way the character faces. */
  yaw: number;
  /** The way the camera looks (horizontal), and its pitch. */
  camYaw: number;
  camPitch: number;
  /** Walk-cycle phase in radians, for the legs and the head bob. */
  phase: number;
  /** Metres per second right now. */
  speed: number;
  safeX: number;
  safeZ: number;
  safeTimer: number;
  stuckTimer: number;
  stuckAnchorX: number;
  stuckAnchorZ: number;
  /** The last thing that moved the player without being asked, for the toast and the tests. */
  lastEvent: ExploreEvent | null;
  eventCount: number;
}

export function createWalker(world: TerrainWorld, spot: Spot): WalkerState {
  return {
    x: spot.x,
    z: spot.z,
    y: groundY(world, spot.x, spot.z),
    yaw: spot.yaw,
    camYaw: spot.yaw,
    camPitch: WALK.camera.pitchStart,
    phase: 0,
    speed: 0,
    safeX: spot.x,
    safeZ: spot.z,
    safeTimer: 0,
    stuckTimer: 0,
    stuckAnchorX: spot.x,
    stuckAnchorZ: spot.z,
    lastEvent: null,
    eventCount: 0,
  };
}

function raise(state: { lastEvent: ExploreEvent | null; eventCount: number }, event: ExploreEvent): void {
  state.lastEvent = event;
  state.eventCount += 1;
}

/** The street cell centre nearest the player, for the stuck teleport ("nearest sidewalk"). */
export function nearestSidewalk(world: TerrainWorld, x: number, z: number): { x: number; z: number } | null {
  const near = nearestCell(world, x / CELL_METERS, z / CELL_METERS, (cx, cz) => world.roadCells.has(world.cellIndex(cx, cz)), 24);
  return near ? cellCentre(near.x, near.z) : null;
}

/** One frame of walking. Mutates the walker and returns the event it caused, if any. */
export function stepWalker(
  world: TerrainWorld,
  collider: WalkCollider,
  walker: WalkerState,
  input: ExploreInput,
  dt: number,
  lookScale = 1,
): ExploreEvent | null {
  const step = Math.max(0, Math.min(0.1, dt));
  walker.camYaw -= input.lookX * lookScale;
  walker.camPitch = Math.min(WALK.camera.pitchMax, Math.max(WALK.camera.pitchMin, walker.camPitch + input.lookY * lookScale));

  const fx = Math.sin(walker.camYaw);
  const fz = Math.cos(walker.camYaw);
  let mx = fx * input.moveY - fz * input.moveX;
  let mz = fz * input.moveY + fx * input.moveX;
  const mag = Math.min(1, Math.hypot(input.moveX, input.moveY));
  const length = Math.hypot(mx, mz);
  if (length > 0) {
    mx /= length;
    mz /= length;
  }
  const speed = (input.run ? WALK.runSpeed : WALK.walkSpeed) * mag;
  let distance = speed * step;
  const startX = walker.x;
  const startZ = walker.z;
  let event: ExploreEvent | null = null;
  const before = groundY(world, walker.x, walker.z);

  // Small steps so a fast walker cannot jump a thin wall; each step slides along what blocks it.
  while (distance > 1e-6) {
    const s = Math.min(0.2, distance);
    distance -= s;
    const nx = walker.x + mx * s;
    const nz = walker.z + mz * s;
    if (!walkBlocked(world, collider, nx, nz)) {
      walker.x = nx;
      walker.z = nz;
    } else if (!walkBlocked(world, collider, nx, walker.z)) {
      walker.x = nx;
    } else if (!walkBlocked(world, collider, walker.x, nz)) {
      walker.z = nz;
    } else {
      break;
    }
  }
  const moved = Math.hypot(walker.x - startX, walker.z - startZ);
  walker.speed = step > 0 ? moved / step : 0;
  if (moved > 1e-4) {
    walker.yaw = easeYaw(walker.yaw, Math.atan2(mx, mz), 1 - Math.exp(-step * 12));
    walker.phase += (moved / (input.run ? 1.2 : 0.9)) * Math.PI;
  }

  // A cliff: the ground drops away faster than a person can walk down it (walk-mode.md §4).
  const after = groundY(world, walker.x, walker.z);
  if (moved > 1e-4 && ((before - after) / moved) * 100 > WALK.cliffPercent) {
    walker.x = walker.safeX;
    walker.z = walker.safeZ;
    walker.stuckAnchorX = walker.x;
    walker.stuckAnchorZ = walker.z;
    walker.stuckTimer = 0;
    event = 'fell';
  }

  // Remember a safe place every half second while standing on gentle ground.
  walker.safeTimer += step;
  if (walker.safeTimer >= WALK.safeEverySeconds && event === null) {
    walker.safeTimer = 0;
    const cx = Math.floor(walker.x / CELL_METERS);
    const cz = Math.floor(walker.z / CELL_METERS);
    if (world.slopePercent(cx, cz) <= WALK.safeSlopePercent) {
      walker.safeX = walker.x;
      walker.safeZ = walker.z;
    }
  }

  // Pushing against something for five seconds without getting anywhere: back to a street.
  if (mag > 0.1 && event === null) {
    walker.stuckTimer += step;
    if (Math.hypot(walker.x - walker.stuckAnchorX, walker.z - walker.stuckAnchorZ) > WALK.stuckMoveMeters) {
      walker.stuckTimer = 0;
      walker.stuckAnchorX = walker.x;
      walker.stuckAnchorZ = walker.z;
    } else if (walker.stuckTimer >= WALK.stuckSeconds) {
      const spot = nearestSidewalk(world, walker.x, walker.z);
      if (spot) {
        walker.x = spot.x;
        walker.z = spot.z;
      } else {
        walker.x = walker.safeX;
        walker.z = walker.safeZ;
      }
      walker.stuckTimer = 0;
      walker.stuckAnchorX = walker.x;
      walker.stuckAnchorZ = walker.z;
      event = 'stuck';
    }
  } else if (mag <= 0.1) {
    walker.stuckTimer = 0;
    walker.stuckAnchorX = walker.x;
    walker.stuckAnchorZ = walker.z;
  }

  walker.y = groundY(world, walker.x, walker.z);
  if (event) raise(walker, event);
  return event;
}

/** Where the walk camera sits and looks (third person behind the character, a gentle bob when asked). */
export interface CameraPose {
  x: number;
  y: number;
  z: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  fov: number;
}

export function walkCamera(walker: WalkerState, comfort: boolean): CameraPose {
  const cam = WALK.camera;
  const pitch = walker.camPitch;
  const back = cam.distance * Math.cos(pitch);
  const bob = comfort || walker.speed < 0.2 ? 0 : Math.sin(walker.phase * 2) * WALK.bob.amount;
  return {
    x: walker.x - Math.sin(walker.camYaw) * back,
    y: walker.y + 1.4 + Math.sin(pitch) * cam.distance + (cam.height - 1.4) * 0.3 + bob,
    z: walker.z - Math.cos(walker.camYaw) * back,
    lookX: walker.x,
    lookY: walker.y + 1.3,
    lookZ: walker.z,
    fov: comfort ? cam.comfortFov : cam.fov,
  };
}

// ---- Ambient walkers -----------------------------------------------------------------

export interface AmbientWalker {
  id: number;
  x: number;
  z: number;
  y: number;
  yaw: number;
  phase: number;
  turnIn: number;
  /** Index into `WALK.looks`. */
  look: number;
}

function randomRoadNear(world: TerrainWorld, x: number, z: number, rand: () => number, minRadius: number, radius: number): { x: number; z: number } | null {
  for (let i = 0; i < WALK.ambient.spawnTries; i += 1) {
    const angle = rand() * TAU;
    const dist = minRadius + rand() * (radius - minRadius);
    const px = x + Math.sin(angle) * dist;
    const pz = z + Math.cos(angle) * dist;
    if (isRoadAt(world, px, pz) && !walkBlockedRoadOnly(world, px, pz)) return { x: px, z: pz };
  }
  return null;
}

function walkBlockedRoadOnly(world: TerrainWorld, x: number, z: number): boolean {
  const frame = roadFrameAt(world, x, z);
  return frame !== null && frame.structure === 'tunnel' && frame.lateral < WALK.tunnelSidewalkMeters;
}

/**
 * The people strolling near the player. They are decoration only (walk-mode.md §2): they never
 * count against the population, traffic or any rule, and they keep to street cells.
 */
export function stepAmbient(
  world: TerrainWorld,
  walkers: AmbientWalker[],
  player: { x: number; z: number },
  dt: number,
  rand: () => number,
  wanted: number = WALK.ambient.count,
): void {
  const step = Math.max(0, Math.min(0.1, dt));
  while (walkers.length > wanted) walkers.pop();
  let nextId = walkers.reduce((top, w) => Math.max(top, w.id), 0) + 1;
  while (walkers.length < wanted) {
    const spot = randomRoadNear(world, player.x, player.z, rand, WALK.ambient.minRadius, WALK.ambient.radius);
    if (!spot) break;
    walkers.push({
      id: nextId,
      x: spot.x,
      z: spot.z,
      y: groundY(world, spot.x, spot.z),
      yaw: rand() * TAU,
      phase: rand() * TAU,
      turnIn: 1 + rand() * 4,
      look: Math.floor(rand() * WALK.looks.length),
    });
    nextId += 1;
  }
  for (const w of walkers) {
    w.turnIn -= step;
    if (w.turnIn <= 0) {
      const [lo, hi] = WALK.ambient.turnEverySeconds;
      w.turnIn = lo + rand() * (hi - lo);
      w.yaw += (rand() - 0.5) * 2.4;
    }
    const nx = w.x + Math.sin(w.yaw) * WALK.ambient.speed * step;
    const nz = w.z + Math.cos(w.yaw) * WALK.ambient.speed * step;
    if (isRoadAt(world, nx, nz) && !walkBlockedRoadOnly(world, nx, nz)) {
      w.x = nx;
      w.z = nz;
      w.phase += step * WALK.ambient.speed * 3.4;
    } else {
      w.yaw += Math.PI * (0.6 + rand() * 0.8);
    }
    w.y = groundY(world, w.x, w.z);
    // One that wandered far away is replaced near the player, out of the way of the character.
    if (Math.hypot(w.x - player.x, w.z - player.z) > WALK.ambient.radius * 1.4) {
      const spot = randomRoadNear(world, player.x, player.z, rand, WALK.ambient.minRadius, WALK.ambient.radius);
      if (spot) {
        w.x = spot.x;
        w.z = spot.z;
        w.y = groundY(world, spot.x, spot.z);
      }
    }
  }
}

// ---- Drive ------------------------------------------------------------------------------

export interface CarDef {
  id: string;
  kind: string;
  labelKey: string;
  topKph: number;
  accelPerSecond: number;
  steerRate: number;
  grip: number;
  handlingKey: string;
}

export const CARS = DRIVE.cars as CarDef[];
export const CAR_COLOURS = DRIVE.colours as number[];

export function carDef(id: string | null | undefined): CarDef {
  return CARS.find((car) => car.id === id) ?? CARS[1];
}

/** Top speed of a car in metres per second after the world-scale factor. */
export function topSpeedMs(car: CarDef): number {
  return ((car.topKph * DRIVE.speedScale) / 3.6) * 1;
}

/** The speed a speedometer shows, in km/h (the scale factor is undone so the numbers match the spec). */
export function speedometerKph(speedMs: number): number {
  return Math.round(Math.abs((speedMs * 3.6) / DRIVE.speedScale));
}

export interface CarState {
  carId: string;
  colour: number;
  x: number;
  z: number;
  y: number;
  yaw: number;
  pitch: number;
  speed: number;
  /** Seconds since the car lost its road, or null while it holds one. */
  falling: number | null;
  stuckTimer: number;
  safeX: number;
  safeZ: number;
  safeYaw: number;
  safeTimer: number;
  lastEvent: ExploreEvent | null;
  eventCount: number;
  /** Camera: chase or bumper. */
  camera: 'chase' | 'bumper';
}

export function createCar(world: TerrainWorld, spot: Spot, carId: string, colour: number): CarState {
  const y = groundY(world, spot.x, spot.z);
  return {
    carId: carDef(carId).id,
    colour,
    x: spot.x,
    z: spot.z,
    y,
    yaw: spot.yaw,
    pitch: 0,
    speed: 0,
    falling: null,
    stuckTimer: 0,
    safeX: spot.x,
    safeZ: spot.z,
    safeYaw: spot.yaw,
    safeTimer: 0,
    lastEvent: null,
    eventCount: 0,
    camera: 'chase',
  };
}

function drivableAt(world: TerrainWorld, x: number, z: number): boolean {
  const cx = Math.floor(x / CELL_METERS);
  const cz = Math.floor(z / CELL_METERS);
  return world.inBounds(cx, cz) && carRoad(world, world.cellIndex(cx, cz));
}

function insideMap(world: TerrainWorld, x: number, z: number): boolean {
  const size = world.size * CELL_METERS;
  return x >= 0 && z >= 0 && x < size && z < size;
}

/** Put the car back on the last road it was safely on, stopped (the R key, a fall, a wedge). */
export function resetCar(world: TerrainWorld, car: CarState, event: ExploreEvent = 'reset'): void {
  let x = car.safeX;
  let z = car.safeZ;
  let yaw = car.safeYaw;
  if (!drivableAt(world, x, z)) {
    // The road it was last safe on is gone: the nearest drivable cell to where it is now.
    const spot = carSpot(world, { x: Math.floor(car.x / CELL_METERS), z: Math.floor(car.z / CELL_METERS) });
    if (spot.ok) {
      x = spot.x;
      z = spot.z;
      yaw = spot.yaw;
    }
  }
  car.x = x;
  car.z = z;
  car.yaw = yaw;
  car.speed = 0;
  car.falling = null;
  car.stuckTimer = 0;
  car.y = groundY(world, x, z);
  car.pitch = 0;
  raise(car, event);
}

/** One frame of driving. Mutates the car and returns the event it caused, if any. */
export function stepCar(
  world: TerrainWorld,
  car: CarState,
  input: ExploreInput,
  dt: number,
  assist = false,
): ExploreEvent | null {
  const def = carDef(car.carId);
  const step = Math.max(0, Math.min(0.1, dt));
  const top = topSpeedMs(def);
  const reverseTop = (DRIVE.reverseKph * DRIVE.speedScale) / 3.6;
  let event: ExploreEvent | null = null;

  if (car.falling !== null) {
    // The road went from under the car: it drops for three seconds, then is put back (drive-mode.md §4).
    car.falling += step;
    car.y -= 9 * step * Math.min(2, 1 + car.falling);
    car.speed *= 0.98;
    if (car.falling >= DRIVE.resetSeconds) {
      resetCar(world, car, 'fell');
      return 'fell';
    }
    return null;
  }

  // Throttle, reverse and brake.
  if (input.brake) {
    car.speed = moveToward(car.speed, 0, DRIVE.brakePerSecond * step);
  } else if (input.moveY > 0.05) {
    if (car.speed < -0.3) car.speed = moveToward(car.speed, 0, DRIVE.brakePerSecond * step);
    else car.speed += def.accelPerSecond * input.moveY * step * Math.max(0.08, 1 - Math.max(0, car.speed) / top);
  } else if (input.moveY < -0.05) {
    if (car.speed > 0.3) car.speed = moveToward(car.speed, 0, DRIVE.brakePerSecond * -input.moveY * step);
    else car.speed = Math.max(-reverseTop, car.speed + def.accelPerSecond * 0.6 * input.moveY * step);
  } else {
    car.speed = moveToward(car.speed, 0, DRIVE.coastPerSecond * step);
  }
  car.speed = Math.max(-reverseTop, Math.min(top, car.speed));

  // Steering turns the car more the faster it goes, less the grip it loses at speed.
  const turning = Math.min(1, Math.abs(car.speed) / 3);
  const rate = (def.steerRate / (1 + def.grip * Math.abs(car.speed) * 3.6)) * turning;
  car.yaw -= input.moveX * rate * step * Math.sign(car.speed || 1);
  if (assist && Math.abs(input.moveX) < 0.1 && Math.abs(car.speed) > 2) {
    const frame = roadFrameAt(world, car.x, car.z);
    if (frame) {
      let target = Math.atan2(frame.dirX, frame.dirZ);
      if (Math.abs(wrapAngle(target - car.yaw)) > Math.PI / 2) target += Math.PI;
      car.yaw = easeYaw(car.yaw, target, DRIVE.assistPullPerSecond * step);
    }
  }
  car.yaw = wrapAngle(car.yaw);

  // Move in small steps; the car may only be where a car may drive.
  const kind = vehicleKind(def.kind)?.length ?? 4.4;
  let distance = Math.abs(car.speed) * step;
  const dir = Math.sign(car.speed);
  const startX = car.x;
  const startZ = car.z;
  while (distance > 1e-6) {
    const s = Math.min(1, distance);
    distance -= s;
    const dx = Math.sin(car.yaw) * s * dir;
    const dz = Math.cos(car.yaw) * s * dir;
    const nx = car.x + dx;
    const nz = car.z + dz;
    const probeX = nx + Math.sin(car.yaw) * (kind / 2) * dir;
    const probeZ = nz + Math.cos(car.yaw) * (kind / 2) * dir;
    if (!insideMap(world, probeX, probeZ)) {
      // The map's edge: the car is turned round and slowed (drive-mode.md §4).
      car.yaw = wrapAngle(car.yaw + Math.PI);
      car.speed *= DRIVE.edgeSlowdown;
      event = 'edge';
      break;
    }
    if (drivableAt(world, nx, nz) && drivableAt(world, probeX, probeZ)) {
      car.x = nx;
      car.z = nz;
    } else if (drivableAt(world, nx, car.z) && drivableAt(world, probeX, car.z + (probeZ - nz))) {
      car.x = nx;
      car.speed *= 0.995;
    } else if (drivableAt(world, car.x, nz) && drivableAt(world, car.x + (probeX - nx), probeZ)) {
      car.z = nz;
      car.speed *= 0.995;
    } else {
      car.speed *= 0.25;
      event = event ?? 'bump';
      break;
    }
  }

  // The road under the car: its own height on a structure, the ground elsewhere. Gone: it falls.
  if (!drivableAt(world, car.x, car.z)) {
    car.falling = 0;
  } else {
    const y = groundY(world, car.x, car.z) + 0.15;
    const half = kind / 2;
    const yFront = groundY(world, car.x + Math.sin(car.yaw) * half, car.z + Math.cos(car.yaw) * half);
    const yBack = groundY(world, car.x - Math.sin(car.yaw) * half, car.z - Math.cos(car.yaw) * half);
    car.pitch = Math.atan2(yFront - yBack, kind);
    car.y += (y - car.y) * Math.min(1, step * 20);
    if (Math.abs(y - car.y) > 3) car.y = y;
  }

  // Remember the last place the car was safely on a road.
  car.safeTimer += step;
  if (car.safeTimer >= WALK.safeEverySeconds && car.falling === null && drivableAt(world, car.x, car.z)) {
    car.safeTimer = 0;
    car.safeX = car.x;
    car.safeZ = car.z;
    car.safeYaw = car.yaw;
  }

  // Wedged (throttle held, going nowhere) for three seconds: put back, as a flipped car would be.
  if (Math.abs(input.moveY) > 0.05 && !input.brake && Math.hypot(car.x - startX, car.z - startZ) < 0.1 * step) {
    car.stuckTimer += step;
    if (car.stuckTimer >= DRIVE.stuckSeconds) {
      resetCar(world, car, 'reset');
      return 'reset';
    }
  } else {
    car.stuckTimer = 0;
  }

  if (event) raise(car, event);
  return event;
}

function moveToward(value: number, target: number, amount: number): number {
  if (value < target) return Math.min(target, value + amount);
  return Math.max(target, value - amount);
}

export function carCamera(car: CarState): CameraPose {
  if (car.camera === 'bumper') {
    const b = DRIVE.bumper;
    return {
      x: car.x + Math.sin(car.yaw) * b.forward,
      y: car.y + b.height,
      z: car.z + Math.cos(car.yaw) * b.forward,
      lookX: car.x + Math.sin(car.yaw) * b.lookAhead,
      lookY: car.y + b.height + Math.sin(car.pitch) * b.lookAhead,
      lookZ: car.z + Math.cos(car.yaw) * b.lookAhead,
      fov: b.fov,
    };
  }
  const c = DRIVE.chase;
  return {
    x: car.x - Math.sin(car.yaw) * c.distance,
    y: car.y + c.height,
    z: car.z - Math.cos(car.yaw) * c.distance,
    lookX: car.x + Math.sin(car.yaw) * c.lookAhead,
    lookY: car.y + 1,
    lookZ: car.z + Math.cos(car.yaw) * c.lookAhead,
    fov: c.fov,
  };
}

export function toggleCarCamera(car: CarState): void {
  car.camera = car.camera === 'chase' ? 'bumper' : 'chase';
}

/**
 * Should a traffic car at this point give way to the player's car (drive-mode.md §7)? A car within the
 * slow radius waits. It is only a look: the simulation, the counts and the flows are never touched.
 */
export function yieldsToPlayer(car: { x: number; z: number } | null, vx: number, vz: number): boolean {
  if (!car) return false;
  return Math.hypot(vx - car.x, vz - car.z) < DRIVE.slowRadiusMeters;
}

// ---- What the screen and the scene tell each other ------------------------------------

/** One session of walking or driving, as the screen asks the scene to start it. */
export interface ExploreConfig {
  /** Goes up for every new session, so the scene knows a settings change from a fresh start. */
  signal: number;
  mode: 'walk' | 'drive';
  spot: Spot;
  carId: string;
  colour: number;
  look: number;
  comfort: boolean;
  assist: boolean;
}

/** What the scene reports back a few times a second (for the speedometer and the toasts). */
export interface ExploreStatus {
  mode: 'walk' | 'drive';
  /** True while the camera is still flying down or back up. */
  flying: boolean;
  speedKph: number;
  camera: 'chase' | 'bumper';
  event: ExploreEvent | null;
  eventCount: number;
}

/** A one-shot command from a screen button. */
export type ExploreCommand = 'reset' | 'camera';
