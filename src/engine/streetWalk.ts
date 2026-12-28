import type { TerrainWorld, TileCoord } from './world';

/**
 * One walk of the streets from one front door, shared by everybody who asks (DECISIONS 2026-12-28, "Smooth
 * up to 50,000 residents"). Health, budget, crime, tourism, land value and deathcare used to walk the
 * same streets from the same buildings eight times every midnight.
 *
 * A walk belongs to the streets as they are: one street tile more, less or wrecked, and all of them are
 * walked again. Nothing here is saved.
 */
export interface StreetWalk {
  /** The street cells reached, nearest first. */
  cells: Int32Array;
  /** The metres to each of them, in the same order. */
  metres: Float64Array;
}

/** A street cell to start from, and the metres already walked to get there. */
export type WalkStart = TileCoord & { d?: number };

interface Walks {
  streets: string;
  byStart: Map<string, StreetWalk>;
  /** `stamp[cell] === round` means this round has been there; it saves clearing a whole map each time. */
  stamp: Int32Array;
  round: number;
}

const MOST_WALKS = 400;

const kept = new WeakMap<TerrainWorld, Walks>();

/** Changes whenever a street tile is built, taken away, wrecked or repaired. */
export function streetsKey(world: TerrainWorld): string {
  return `${world.roadCells.version}:${world.wreckedCells.version}`;
}

function walksOf(world: TerrainWorld): Walks {
  const streets = streetsKey(world);
  let walks = kept.get(world);
  if (!walks) {
    walks = { streets, byStart: new Map(), stamp: new Int32Array(world.size * world.size), round: 0 };
    kept.set(world, walks);
  } else if (walks.streets !== streets) {
    walks.streets = streets;
    walks.byStart = new Map();
  }
  return walks;
}

/** Every street cell within `limitMetres` of these starts, nearest first. Do not change what it returns. */
export function streetWalk(world: TerrainWorld, starts: readonly WalkStart[], limitMetres: number): StreetWalk {
  const limit = Math.max(0, limitMetres);
  const walks = walksOf(world);
  const key = `${limit}|${starts.map((cell) => `${cell.x},${cell.z},${cell.d ?? 0}`).join(';')}`;
  const known = walks.byStart.get(key);
  if (known) return known;

  const { stamp } = walks;
  const round = (walks.round += 1);
  const size = world.size;
  const step = world.cellMeters;
  const cells: number[] = [];
  const metres: number[] = [];
  const enter = (x: number, z: number, d: number) => {
    if (x < 0 || z < 0 || x >= size || z >= size || d > limit + 1e-9) return;
    const index = world.cellIndex(x, z);
    if (stamp[index] === round) return;
    stamp[index] = round;
    // A wrecked tile is closed until it is repaired (disasters.md §2, Phase 10).
    if (!world.roadCells.has(index) || world.wreckedCells.has(index)) return;
    cells.push(index);
    metres.push(d);
  };
  // Nearest starts first: a farther one joins when the walk along the streets has come just as far.
  const waiting = starts.map((cell) => ({ x: cell.x, z: cell.z, d: cell.d ?? 0 })).sort((a, b) => a.d - b.d);
  let next = 0;
  let head = 0;
  while (head < cells.length || next < waiting.length) {
    while (next < waiting.length && (head >= cells.length || waiting[next].d <= metres[head])) {
      enter(waiting[next].x, waiting[next].z, waiting[next].d);
      next += 1;
    }
    if (head >= cells.length) continue;
    const x = cells[head] % size;
    const z = Math.floor(cells[head] / size);
    const d = metres[head] + step;
    head += 1;
    enter(x + 1, z, d);
    enter(x - 1, z, d);
    enter(x, z + 1, d);
    enter(x, z - 1, d);
  }
  const walk = { cells: Int32Array.from(cells), metres: Float64Array.from(metres) };
  // A building carried over the map asks for a new walk at every tile, so the oldest ones go.
  if (walks.byStart.size >= Math.max(MOST_WALKS, world.services.length * 3)) walks.byStart.delete(walks.byStart.keys().next().value!);
  walks.byStart.set(key, walk);
  return walk;
}

/** A list of places with the street cells each one uses, turned round: which places front on a street cell. */
export interface Frontage {
  /** `first[cell]` to `first[cell + 1]` is that cell's part of `places`. */
  first: Int32Array;
  places: Int32Array;
  count: number;
}

/** `streets[i]` are the cell indices place `i` fronts on. */
export function frontageOf(world: TerrainWorld, streets: readonly (readonly number[])[]): Frontage {
  const first = new Int32Array(world.size * world.size + 1);
  let total = 0;
  for (const cells of streets) {
    for (const cell of cells) first[cell + 1] += 1;
    total += cells.length;
  }
  for (let i = 1; i < first.length; i += 1) first[i] += first[i - 1];
  const at = first.slice(0, first.length - 1);
  const places = new Int32Array(total);
  streets.forEach((cells, place) => {
    for (const cell of cells) {
      places[at[cell]] = place;
      at[cell] += 1;
    }
  });
  return { first, places, count: streets.length };
}

/** The places a walk reaches and the metres to each door, in the order of the list (not of the distance). */
export function placesReached(walk: StreetWalk, frontage: Frontage, doorMetres: number, limitMetres: number): Array<{ place: number; metres: number }> {
  const best = new Float64Array(frontage.count).fill(Infinity);
  const { cells, metres } = walk;
  const { first, places } = frontage;
  for (let i = 0; i < cells.length; i += 1) {
    const cell = cells[i];
    for (let j = first[cell]; j < first[cell + 1]; j += 1) {
      // The walk is nearest first, so the first time a place is met is its nearest door.
      if (best[places[j]] === Infinity) best[places[j]] = metres[i] + doorMetres;
    }
  }
  const out: Array<{ place: number; metres: number }> = [];
  for (let place = 0; place < best.length; place += 1) {
    if (best[place] <= limitMetres + 1e-9) out.push({ place, metres: best[place] });
  }
  return out;
}
