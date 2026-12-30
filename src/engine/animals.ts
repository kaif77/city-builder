import data from '../data/animals.json';
import { hash01 } from '../render/hash01';
import type { TerrainWorld } from './world';

/**
 * Where the city cat sleeps and when the goat runs away (cat-and-goat.md). Only for fun: nothing in the
 * simulation reads this. The clocks count real seconds and stop while the game is paused.
 */
export const CAT = data.cat;
export const GOAT = data.goat;
export const CAT_KINDS: readonly string[] = CAT.kinds;
/** Photos in the album beside the cat's places. The second is never mentioned before it is found. */
export const GOAT_PHOTO = 'goat';
export const SECRET_PHOTO = 'both';

export interface AnimalSpot {
  kind: string;
  /** In cells, so half a cell is the middle of a tile. */
  x: number;
  z: number;
  /** The building it belongs to. */
  id?: string;
}
export interface AnimalsState {
  on: boolean;
  name: string | null;
  /** Every nap and every escape takes the next number, so a city always tells its own story. */
  turn: number;
  spot: AnimalSpot | null;
  /** Real seconds left in this place. */
  left: number;
  hinted: boolean;
  album: string[];
  /** The day of the next escape; null while there is no petting farm. */
  escapeDay: number | null;
  /** Real seconds before it may escape again. */
  rest: number;
  goat: GoatOut | null;
}
export interface GoatOut extends AnimalSpot {
  left: number;
  clicks: number;
  /** The cat is asleep on its back. */
  cat: boolean;
}
export type AnimalEvent = { kind: 'hint'; spot: AnimalSpot; easy: boolean } | { kind: 'escaped'; spot: AnimalSpot } | { kind: 'home'; spot: AnimalSpot };

export const newAnimals = (): AnimalsState => ({ on: true, name: null, turn: 0, spot: null, left: 0, hinted: false, album: [], escapeDay: null, rest: 0, goat: null });
export const catFinds = (state: AnimalsState): number => CAT_KINDS.filter((kind) => state.album.includes(kind)).length;
export const hasBell = (state: AnimalsState): boolean => catFinds(state) === CAT_KINDS.length;

interface Lot { x0: number; z0: number; x1: number; z1: number }

/** Just outside the side of a building that has the road, where its steps are. */
export function frontOf(world: TerrainWorld, lot: Lot): { x: number; z: number } {
  const x = (lot.x0 + lot.x1 + 1) / 2;
  const z = (lot.z0 + lot.z1 + 1) / 2;
  const road = (cx: number, cz: number) => world.inBounds(cx, cz) && world.roadCells.has(world.cellIndex(cx, cz));
  const mx = Math.floor(x);
  const mz = Math.floor(z);
  if (road(mx, lot.z1 + 1)) return { x, z: lot.z1 + 0.94 };
  if (road(lot.x1 + 1, mz)) return { x: lot.x1 + 0.94, z };
  if (road(mx, lot.z0 - 1)) return { x, z: lot.z0 + 0.06 };
  if (road(lot.x0 - 1, mz)) return { x: lot.x0 + 0.06, z };
  return { x, z: lot.z1 + 0.94 };
}

const pickFrom = <T,>(list: readonly T[], roll: number): T | undefined => list[Math.min(list.length - 1, Math.floor(roll * list.length))];

/** One place of this kind, or null when the city has none. Early on it is the one nearest to the middle of the city. */
export function placeOf(world: TerrainWorld, kind: string, roll: number, easy = false): AnimalSpot | null {
  const middle = cityMiddle(world);
  const choose = <T,>(list: readonly T[], at: (item: T) => { x: number; z: number }): T | undefined => {
    if (!easy) return pickFrom(list, roll);
    let best: T | undefined;
    let near = Infinity;
    for (const item of list) {
      const spot = at(item);
      const away = Math.hypot(spot.x - middle.x, spot.z - middle.z);
      if (away < near) [near, best] = [away, item];
    }
    return best;
  };
  const lotMiddle = (lot: Lot) => ({ x: (lot.x0 + lot.x1 + 1) / 2, z: (lot.z0 + lot.z1 + 1) / 2 });
  const steps = (lot: (Lot & { id: string }) | undefined, on = false): AnimalSpot | null => (lot ? { kind, id: lot.id, ...(on ? lotMiddle(lot) : frontOf(world, lot)) } : null);
  const homes = (type: string) => world.buildings.filter((item) => item.state === 'built' && item.typeId === type);
  const service = (test: (cardId: string, serviceId: string) => boolean) => world.services.filter((item) => item.daysLeft <= 0 && test(item.cardId, item.serviceId));
  switch (kind) {
    case 'tree': {
      const free = world.trees.filter((tree) => world.inBounds(Math.floor(tree.x), Math.floor(tree.z)) && !world.isWater(Math.floor(tree.x), Math.floor(tree.z)) && !world.occupantAt(Math.floor(tree.x), Math.floor(tree.z)) && Math.hypot(tree.x - middle.x, tree.z - middle.z) < CAT.nearCells);
      const tree = choose(free.length > 0 ? free : world.trees, (item) => item);
      return tree ? { kind, x: tree.x + 0.12, z: tree.z + 0.12 } : null;
    }
    case 'river':
      return bankNear(world, middle, roll);
    case 'bench':
      return steps(choose(service((_, id) => id === 'parks'), lotMiddle));
    case 'roof':
      return steps(choose(homes('homes'), lotMiddle), true);
    case 'porch':
      return steps(choose(homes('homes'), lotMiddle));
    case 'shopWindow':
      return steps(choose(homes('shops'), lotMiddle));
    case 'chimney':
      return steps(choose(homes('industry'), lotMiddle), true);
    case 'busShelter': {
      const stop = choose(world.transit?.stops ?? [], (item) => ({ x: item.x / world.cellMeters, z: item.z / world.cellMeters }));
      return stop ? { kind, id: stop.id, x: stop.x / world.cellMeters, z: stop.z / world.cellMeters } : null;
    }
    case 'fireSteps':
      return steps(choose(service((_, id) => id === 'fire'), lotMiddle));
    case 'librarySteps':
      return steps(choose(service((card) => card === 'library'), lotMiddle));
    case 'school':
      return steps(choose(service((card, id) => id === 'education' && card !== 'library'), lotMiddle));
    case 'warmPlant':
      return steps(choose(world.utilities.filter((item) => item.categoryId === 'power' && item.state === 'running'), lotMiddle));
    default:
      return null;
  }
}

/** The middle of what is built, or of the map before anything is. */
export function cityMiddle(world: TerrainWorld): { x: number; z: number } {
  const list = world.buildings;
  if (list.length === 0) return { x: world.start.x, z: world.start.z };
  let x = 0;
  let z = 0;
  for (const item of list) {
    x += item.x0;
    z += item.z0;
  }
  return { x: x / list.length, z: z / list.length };
}

/** Dry ground beside water, a different side of the city each time. */
function bankNear(world: TerrainWorld, from: { x: number; z: number }, roll: number): AnimalSpot | null {
  for (let r = 2; r < world.size; r += 1) {
    const steps = r * 8;
    for (let i = 0; i < steps; i += 1) {
      const angle = ((i / steps + roll) % 1) * Math.PI * 2;
      const x = Math.floor(from.x + Math.cos(angle) * r);
      const z = Math.floor(from.z + Math.sin(angle) * r);
      if (!world.inBounds(x, z) || world.isWater(x, z) || world.occupantAt(x, z)) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (world.inBounds(x + dx, z + dz) && world.isWater(x + dx, z + dz)) return { kind: 'river', x: x + 0.5 + dx * 0.4, z: z + 0.5 + dz * 0.4 };
    }
  }
  return null;
}

const isWet = (world: TerrainWorld): boolean => world.weather?.state === 'rain' || world.weather?.state === 'storm';

/** The cat goes somewhere else: under a porch in rain, and more often than not to a place that is not in the album yet. */
export function moveCat(world: TerrainWorld): void {
  const state = world.animals;
  state.turn += 1;
  state.left = CAT.napSeconds;
  state.hinted = false;
  const old = state.spot?.kind;
  const easy = catFinds(state) < CAT.easyFinds;
  const roll = (n: number) => hash01(state.turn * 7919 + n * 101 + (world.meta.seed % 9973));
  const wanted: string[] = [];
  if (isWet(world)) wanted.push('porch');
  const fresh = CAT_KINDS.filter((kind) => kind !== old && !state.album.includes(kind));
  const order = (list: readonly string[], from: number) => {
    const at = Math.floor(roll(from) * list.length);
    return [...list.slice(at), ...list.slice(0, at)];
  };
  if (easy || roll(1) < CAT.newPlaceChance) wanted.push(...order(fresh, 2));
  wanted.push(...order(CAT_KINDS.filter((kind) => kind !== old), 3), ...CAT_KINDS);
  state.spot = null;
  for (const kind of wanted) {
    const spot = placeOf(world, kind, roll(4), easy);
    if (!spot) continue;
    state.spot = spot;
    return;
  }
  // No place at all yet: look again soon.
  state.left = CAT.hintAfterSeconds;
}

/** Is the place still there? A bulldozed roof wakes the cat. */
export function placeStands(world: TerrainWorld, spot: AnimalSpot): boolean {
  if (spot.id) {
    if (spot.kind === 'busShelter') return (world.transit?.stops ?? []).some((stop) => stop.id === spot.id);
    const home = world.buildingById(spot.id);
    return home ? home.state === 'built' : world.services.some((item) => item.id === spot.id) || world.utilities.some((item) => item.id === spot.id && item.state === 'running');
  }
  const x = Math.floor(spot.x);
  const z = Math.floor(spot.z);
  return world.inBounds(x, z) && !world.occupantAt(x, z) && !world.isWater(x, z) && !world.roadCells.has(world.cellIndex(x, z));
}

export const goatFarm = (world: TerrainWorld) => world.services.find((item) => item.cardId === 'pettingFarm' && item.daysLeft <= 0 && !item.switchedOff);

/** A place for the goat to make trouble: a flower bed, the roof of a bus shelter, or the middle of a road. */
export function troubleSpot(world: TerrainWorld, turn: number): AnimalSpot | null {
  const farm = goatFarm(world);
  if (!farm) return null;
  const near = { x: (farm.x0 + farm.x1 + 1) / 2, z: (farm.z0 + farm.z1 + 1) / 2 };
  const roll = (n: number) => hash01(turn * 6101 + n * 57 + (world.meta.seed % 9973));
  const close = (x: number, z: number) => Math.hypot(x - near.x, z - near.z) < CAT.nearCells;
  const beds = world.services.filter((item) => item.serviceId === 'parks' && item.id !== farm.id && item.daysLeft <= 0 && close(item.x0, item.z0));
  const stops = (world.transit?.stops ?? []).filter((stop) => close(stop.x / world.cellMeters, stop.z / world.cellMeters));
  const kinds = ['flowers', 'shelter', 'queue'];
  const first = Math.floor(roll(1) * kinds.length);
  for (let i = 0; i < kinds.length; i += 1) {
    const kind = kinds[(first + i) % kinds.length];
    if (kind === 'flowers' && beds.length > 0) {
      const bed = pickFrom(beds, roll(2))!;
      return { kind, id: bed.id, ...frontOf(world, bed) };
    }
    if (kind === 'shelter' && stops.length > 0) {
      const stop = pickFrom(stops, roll(3))!;
      return { kind, id: stop.id, x: stop.x / world.cellMeters, z: stop.z / world.cellMeters };
    }
    if (kind === 'queue') {
      const roads: Array<{ x: number; z: number }> = [];
      for (let z = Math.floor(near.z) - 15; z <= near.z + 15; z += 1) for (let x = Math.floor(near.x) - 15; x <= near.x + 15; x += 1) if (straightRoad(world, x, z)) roads.push({ x, z });
      const cell = pickFrom(roads, roll(4));
      if (cell) return { kind, x: cell.x + 0.5, z: cell.z + 0.5 };
    }
  }
  return { kind: 'flowers', ...frontOf(world, farm) };
}

/** A road tile with road on two opposite sides only: 'x' or 'z', the way it runs. */
export function straightRoad(world: TerrainWorld, x: number, z: number): 'x' | 'z' | null {
  const road = (cx: number, cz: number) => world.inBounds(cx, cz) && world.roadCells.has(world.cellIndex(cx, cz));
  if (!road(x, z)) return null;
  const alongX = road(x - 1, z) && road(x + 1, z);
  const alongZ = road(x, z - 1) && road(x, z + 1);
  return alongX === alongZ ? null : alongX ? 'x' : 'z';
}

/** `dt` real seconds go by while the game runs. Fires and disasters stop the clocks too: nobody is out then. */
export function tickAnimals(world: TerrainWorld, dt: number, day: number, calm: boolean): AnimalEvent[] {
  const state = world.animals;
  if (!state.on || !calm) return [];
  const events: AnimalEvent[] = [];
  state.left -= dt;
  const wet = isWet(world) && state.spot !== null && state.spot.kind !== 'porch' && world.buildings.some((item) => item.state === 'built' && item.typeId === 'homes');
  if (state.left <= 0 || wet || (state.spot && !placeStands(world, state.spot))) moveCat(world);
  if (state.spot && !state.hinted && state.left < CAT.napSeconds - CAT.hintAfterSeconds) {
    state.hinted = true;
    const finds = catFinds(state);
    if (finds < CAT.hardFinds || hash01(state.turn * 31 + 5) < CAT.hardHintChance) events.push({ kind: 'hint', spot: state.spot, easy: finds < CAT.easyFinds });
  }
  events.push(...tickGoat(world, dt, day));
  return events;
}

const nextEscape = (state: AnimalsState, day: number): number => day + GOAT.everyDaysFrom + Math.floor(hash01(state.turn * 17 + 3) * (GOAT.everyDaysTo - GOAT.everyDaysFrom + 1));

function tickGoat(world: TerrainWorld, dt: number, day: number): AnimalEvent[] {
  const state = world.animals;
  state.rest = Math.max(0, state.rest - dt);
  if (!goatFarm(world)) {
    state.escapeDay = null;
    state.goat = null;
    return [];
  }
  if (state.goat) {
    const { goat } = state;
    const before = Math.floor(goat.left / GOAT.moveEverySeconds);
    goat.left -= dt;
    if (goat.left <= 0) {
      goatHome(world, day);
      return [{ kind: 'home', spot: goat }];
    }
    // Nobody is after it: it finds itself new trouble now and then.
    if ((goat.clicks === 0 && Math.floor(goat.left / GOAT.moveEverySeconds) !== before) || (goat.id && !placeStands(world, { ...goat, kind: goat.kind === 'shelter' ? 'busShelter' : goat.kind }))) {
      state.turn += 1;
      Object.assign(goat, { id: undefined }, troubleSpot(world, state.turn));
    }
    return [];
  }
  state.escapeDay ??= nextEscape(state, day);
  // A city loaded at an earlier day, or a very long pause, never waits longer than usual.
  if (state.escapeDay > day + GOAT.everyDaysTo) state.escapeDay = day + GOAT.everyDaysTo;
  if (day < state.escapeDay || state.rest > 0) return [];
  return escapeGoat(world) ? [{ kind: 'escaped', spot: state.goat! }] : [];
}

export function escapeGoat(world: TerrainWorld): boolean {
  const state = world.animals;
  state.turn += 1;
  const spot = troubleSpot(world, state.turn);
  if (!spot) return false;
  state.goat = { ...spot, left: GOAT.outSeconds, clicks: 0, cat: hash01(state.turn * 271 + 9) < GOAT.secretChance };
  return true;
}

function goatHome(world: TerrainWorld, day: number): void {
  const state = world.animals;
  state.goat = null;
  state.rest = GOAT.restSeconds;
  state.escapeDay = nextEscape(state, day);
}

/** The player found the cat. True when this kind of place is new for the album. */
export function findCat(world: TerrainWorld): { kind: string; fresh: boolean; bell: boolean } | null {
  const state = world.animals;
  const kind = state.goat?.cat ? SECRET_PHOTO : state.spot?.kind;
  if (!kind) return null;
  const fresh = !state.album.includes(kind);
  const had = hasBell(state);
  if (fresh) state.album.push(kind);
  return { kind, fresh, bell: !had && hasBell(state) };
}

/** One click on the goat. The last one catches it and pays the prize; Sandbox has no money to pay. */
export function clickGoat(world: TerrainWorld, day: number): { caught: boolean; prize: number } {
  const { goat, album } = world.animals;
  if (!goat) return { caught: false, prize: 0 };
  goat.clicks += 1;
  if (goat.clicks < GOAT.clicks) return { caught: false, prize: 0 };
  if (!album.includes(GOAT_PHOTO)) album.push(GOAT_PHOTO);
  goatHome(world, day);
  const prize = world.treasury === null ? 0 : GOAT.prize;
  if (world.treasury !== null) world.treasury += prize;
  return { caught: true, prize };
}

export function nameCat(world: TerrainWorld, name: string): void {
  // eslint-disable-next-line no-control-regex
  const clean = name.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, data.nameLength);
  if (clean) world.animals.name = clean;
}

export function applySavedAnimals(world: TerrainWorld, raw: unknown): void {
  const fresh = newAnimals();
  world.animals = fresh;
  if (!raw || typeof raw !== 'object') return;
  const item = raw as Partial<AnimalsState>;
  const number = (value: unknown, high: number) => (typeof value === 'number' && Number.isFinite(value) ? Math.min(high, Math.max(0, value)) : 0);
  const spot = (value: AnimalSpot | null | undefined): AnimalSpot | null =>
    value && typeof value.kind === 'string' && Number.isFinite(value.x) && Number.isFinite(value.z) && world.inBounds(Math.floor(value.x), Math.floor(value.z)) ? { kind: value.kind, x: value.x, z: value.z, ...(typeof value.id === 'string' ? { id: value.id } : {}) } : null;
  const cat = spot(item.spot);
  const goat = spot(item.goat);
  const known = [...CAT_KINDS, GOAT_PHOTO, SECRET_PHOTO];
  Object.assign(fresh, {
    on: item.on !== false,
    turn: Math.floor(number(item.turn, 1e9)),
    spot: cat && CAT_KINDS.includes(cat.kind) ? cat : null,
    left: number(item.left, CAT.napSeconds),
    hinted: item.hinted === true,
    album: [...new Set(Array.isArray(item.album) ? item.album : [])].filter((kind) => known.includes(kind)),
    escapeDay: typeof item.escapeDay === 'number' && Number.isFinite(item.escapeDay) ? item.escapeDay : null,
    rest: number(item.rest, GOAT.restSeconds),
    goat: goat && item.goat ? { ...goat, left: number(item.goat.left, GOAT.outSeconds), clicks: Math.min(GOAT.clicks - 1, Math.floor(number(item.goat.clicks, GOAT.clicks))), cat: item.goat.cat === true } : null,
  });
  if (typeof item.name === 'string') nameCat(world, item.name);
}
