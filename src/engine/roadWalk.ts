/**
 * The road-cell walk that traffic and bus routing share (Phase 11, P-11.1).
 *
 * The road graph (`roadGraph.ts`) stores curved edges in metres; a vehicle and a bus route need the
 * much simpler question "which neighbouring cell can I drive to next". This file answers that once,
 * so `traffic.ts` and `transit.ts` never disagree about which cells a car may use, how long a cell
 * takes or how many vehicles it carries.
 *
 * Everything here is read-only: nothing is stored on the world.
 */
import roadsData from '../data/roads.json';
import trafficData from '../data/traffic.json';
import { type TerrainWorld } from './world';

/** Every number this file and its callers use, from `src/data/traffic.json` (approved 2026-11-19). */
export const TRAFFIC_RULES = trafficData;

interface RoadTypeRow {
  id: string;
  lanes: number;
  capacity: number;
}

const ROAD_TYPES = new Map<string, RoadTypeRow>(
  (roadsData.types as RoadTypeRow[]).map((row) => [row.id, row]),
);

/** Roads a car may not use at all (the people-only paving). */
export const NO_CARS = new Set<string>(trafficData.noCars as string[]);

export const NEIGHBOURS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/**
 * The first road type on a cell, people-only included. A road cell with no edge (an old save mid-load,
 * or a test's `addRoadCell`) counts as a plain street, so traffic never silently disappears.
 */
export function roadTypeAt(world: TerrainWorld, index: number): string | null {
  for (const edgeId of world.roads.edgesAtCell(index)) {
    const edge = world.roads.edges.get(edgeId);
    if (edge) return edge.typeId;
  }
  return world.roadCells.has(index) ? 'street' : null;
}

/** The first road type on a cell that a car may drive on, or null. */
export function carTypeAt(world: TerrainWorld, index: number): string | null {
  for (const edgeId of world.roads.edgesAtCell(index)) {
    const edge = world.roads.edges.get(edgeId);
    if (edge && !NO_CARS.has(edge.typeId)) return edge.typeId;
  }
  if (world.roadCells.has(index)) {
    const typeId = roadTypeAt(world, index);
    if (typeId && !NO_CARS.has(typeId)) return typeId;
  }
  return null;
}

/** Vehicles an hour the road type carries (`roads.json` capacity, approved 2026-11-13). */
export function carCapacity(typeId: string): number {
  return ROAD_TYPES.get(typeId)?.capacity ?? 0;
}

/** The road's speed in km/h (`traffic.json` speeds, approved 2026-11-19). */
export function speedKph(typeId: string): number {
  const speeds = trafficData.speeds as Record<string, number>;
  return speeds[typeId] ?? speeds.street;
}

const STREET_SPEED = (trafficData.speeds as Record<string, number>).street;

/**
 * How long one cell of this road takes with no traffic, in the game's commute minutes.
 *
 * A street cell is one minute — the unit the approved commute table (approval.md §19) and the
 * 60-minute limit already use — and faster roads cost proportionally less.
 */
export function cellMinutes(typeId: string): number {
  return STREET_SPEED / speedKph(typeId);
}

/** Curbside parking spaces on this road type (`traffic.json` parking.curbSpaces). */
export function curbSpaces(typeId: string): number {
  const table = trafficData.parking.curbSpaces as Record<string, number>;
  return table[typeId] ?? 0;
}

/** Is this cell part of the drivable network right now? Wrecked tiles are closed (Phase 10). */
export function carRoad(world: TerrainWorld, index: number): boolean {
  if (!world.roadCells.has(index) || world.wreckedCells.has(index)) return false;
  return carTypeAt(world, index) !== null;
}

/** The drivable neighbours of a cell, in no particular order. */
export function neighboursOf(world: TerrainWorld, index: number): number[] {
  const { x, z } = world.cellFromIndex(index);
  const out: number[] = [];
  for (const [dx, dz] of NEIGHBOURS) {
    const nx = x + dx;
    const nz = z + dz;
    if (!world.inBounds(nx, nz)) continue;
    const next = world.cellIndex(nx, nz);
    if (carRoad(world, next)) out.push(next);
  }
  return out;
}

/**
 * The shortest drive from one cell to another, as the cells it passes through (start and goal
 * included), or null when no road joins them. `limitCells` keeps a huge map cheap.
 */
export function roadPath(
  world: TerrainWorld,
  start: number,
  goal: number,
  limitCells = 512,
): number[] | null {
  if (start === goal) return carRoad(world, start) ? [start] : null;
  if (!carRoad(world, start) || !carRoad(world, goal)) return null;
  const prev = new Map<number, number>([[start, -1]]);
  const queue: number[] = [start];
  let head = 0;
  while (head < queue.length) {
    const current = queue[head];
    head += 1;
    if (current === goal) break;
    for (const next of neighboursOf(world, current)) {
      if (prev.has(next)) continue;
      prev.set(next, current);
      if (prev.size > limitCells) continue;
      queue.push(next);
    }
  }
  if (!prev.has(goal)) return null;
  const path: number[] = [];
  for (let cell = goal; cell !== -1; cell = prev.get(cell) ?? -1) {
    path.push(cell);
    if (path.length > limitCells + 1) return null;
  }
  return path.reverse();
}

/** Free-flow minutes to drive a list of cells. */
export function pathMinutes(world: TerrainWorld, cells: number[]): number {
  let sum = 0;
  for (const cell of cells) {
    const typeId = carTypeAt(world, cell);
    if (typeId) sum += cellMinutes(typeId);
  }
  return sum;
}
