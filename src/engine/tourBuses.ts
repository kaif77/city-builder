/**
 * Decorative tour buses (`docs/specs/tourism.md` §6, Phase 15B).
 *
 * The spec asks for "a few decorative tour buses" and keeps visitors as counts. These buses are
 * picture only, on the same vehicle stream the cars use: nothing here changes a number, a save or
 * the traffic model. A bus circles a loop through the **road cells beside the city's landmarks**, so
 * it really visits them; there is one bus per landmark up to the data's `max`, and none at all while
 * the tourism module is switched off.
 *
 * Every number is in `src/data/tourism.json` → `tourBuses`.
 */
import tourismData from '../data/tourism.json';
import { standing } from './landmarks';
import { carRoad, neighboursOf, roadPath } from './roadWalk';
import { roadBesideCells } from './services';
import { type TerrainWorld } from './world';

export const TOUR_BUS_RULES = tourismData.tourBuses;

/** A loop and how many buses share it. */
export interface TourRoute {
  /** A closed loop: the last cell is the first one, so a bus wraps without a jump. */
  path: number[];
  count: number;
}

/** The module is on unless the player turned it off (`tourism.ts` keeps the switch). */
function tourismOn(world: TerrainWorld): boolean {
  return world.tourism?.enabled !== false;
}

/** The drivable road cell a landmark is visited from, or null when no road runs beside it. */
function visitCell(world: TerrainWorld, record: { x0: number; z0: number; x1: number; z1: number }): number | null {
  for (const tile of roadBesideCells(world, record)) {
    const cell = world.cellIndex(tile.x, tile.z);
    if (carRoad(world, cell)) return cell;
  }
  return null;
}

/**
 * A loop that calls at each cell in order and comes back to the first. Null when any leg has no
 * road: the caller then tries a shorter list of landmarks.
 */
function loopThrough(world: TerrainWorld, cells: number[]): number[] | null {
  const loop: number[] = [];
  for (let index = 0; index < cells.length; index += 1) {
    const from = cells[index];
    const to = cells[(index + 1) % cells.length];
    const leg = roadPath(world, from, to, TOUR_BUS_RULES.routeCells);
    if (!leg) return null;
    for (const cell of leg) {
      if (loop[loop.length - 1] !== cell) loop.push(cell);
    }
  }
  return loop.length >= 2 ? loop : null;
}

/**
 * One landmark is not enough for a loop, so the bus rides a short stretch of its street out and
 * back: it passes the landmark at the start of every circle.
 */
function outAndBack(world: TerrainWorld, start: number): number[] | null {
  const walk = [start];
  let cell = start;
  while (walk.length < TOUR_BUS_RULES.visitCells) {
    const next = neighboursOf(world, cell).filter((option) => !walk.includes(option));
    if (next.length === 0) break;
    cell = next[0];
    walk.push(cell);
  }
  if (walk.length < 2) return null;
  return [...walk, ...walk.slice(0, -1).reverse()];
}

/**
 * The tour bus loop and its bus count, or null when there is nothing to see: the module is off, no
 * landmark has a road beside it, or the landmarks are not joined by one road network.
 */
export function tourRoute(world: TerrainWorld): TourRoute | null {
  if (!tourismOn(world)) return null;
  const visits: number[] = [];
  for (const record of standing(world)) {
    const cell = visitCell(world, record);
    if (cell === null || visits.includes(cell)) continue;
    visits.push(cell);
  }
  if (visits.length === 0) return null;
  // A loop through every landmark; when one cannot be reached by road, the ones before it still
  // get a bus, and a loop that would be too long for a decorative drive is cut back the same way.
  for (let count = visits.length; count >= 2; count -= 1) {
    const path = loopThrough(world, visits.slice(0, count));
    if (path && path.length <= TOUR_BUS_RULES.loopCells) {
      return { path, count: Math.min(TOUR_BUS_RULES.max, count) };
    }
  }
  const single = outAndBack(world, visits[0]);
  return single ? { path: single, count: 1 } : null;
}
