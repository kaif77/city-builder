import data from '../data/surprises.json';
import needs from '../data/cityNeeds.json';
import { hash01 } from '../render/hash01';
import { cityMiddle, frontOf, straightRoad } from './animals';
import { growthPace } from './cityNeeds';
import type { Command } from './commands';
import { decorRefusal, type DecorItem } from './decor';
import { roundaboutSize } from './junctions';
import { placedCard } from './placedBuildings';
import { planMove, stretchCommand } from './placed';
import type { Sentence } from './lotReason';
import { calendarDay, monthDayOf } from './weather';
import type { TerrainWorld } from './world';

/**
 * Surprises and running jokes (surprises.md). They change nothing that matters: at most one joke is told a day,
 * and most days none. The statue and the duck are yard pieces, so moving, undo and saving work as for any other.
 */
export const RULES = data;
export const STATUE = 'mayorStatue';
/** Below this approval the pigeon comes and growth slows. */
export const STATUE_LINE = needs.growth.steps[1].from;
export const DUCK = 'rubberDuck';
export type JokeId = 'gary' | 'pothole' | 'cone' | 'pigeon' | 'house';
const JOKES: readonly JokeId[] = ['gary', 'pothole', 'cone', 'pigeon', 'house'];

export interface SurprisesState {
  on: boolean;
  /** The day the next joke may be told. */
  next: number;
  turn: number;
  /** How often each running joke was told. */
  told: Record<JokeId, number>;
  /** The city gave the statue; it is given once. */
  statue: boolean;
  mood: StatueMood;
  /** Gary drives round this road node since that day; without a node he is parked. */
  gary: { node: string | null; since: number } | null;
  pothole: { x: number; z: number; open: boolean } | null;
  rival: { times: number; day: number };
  door: { x: number; z: number; from: number; opened: number | null; times: number } | null;
  houseDay: number;
  duckDay: number | null;
  /** The day everything met. It happens once in a city. */
  big: number | null;
}
export type StatueMood = 'polished' | 'dusty' | 'pigeon';
export interface SurpriseNews extends Sentence {
  spot?: { x: number; z: number };
  /** The house that moved: an ordinary step that Undo takes back. */
  command?: Command;
}

export const newSurprises = (): SurprisesState => ({ on: true, next: 6, turn: 0, told: { gary: 0, pothole: 0, cone: 0, pigeon: 0, house: 0 }, statue: false, mood: 'polished', gary: null, pothole: null, rival: { times: 0, day: 0 }, door: null, houseDay: 0, duckDay: null, big: null });

export const statueOf = (world: TerrainWorld): DecorItem | undefined => world.decor.find((item) => item.cardId === STATUE);

/** The same steps that make growth faster or slower, so the pigeon also says that growth is slowing. */
export function statueMood(world: TerrainWorld): StatueMood {
  const { approval } = growthPace(world);
  if (approval === null || approval >= needs.growth.steps[0].from) return 'polished';
  return approval >= needs.growth.steps[1].from ? 'dusty' : 'pigeon';
}

export const coneSize = (state: SurprisesState): number => (state.told.cone === 0 ? 0 : 1 + ((state.told.cone - 1) % data.cone.levels));
export const pigeonLoot = (state: SurprisesState): number => (state.told.pigeon === 0 ? 0 : 1 + ((state.told.pigeon - 1) % data.pigeon.loot));
export const bigNow = (world: TerrainWorld, day: number): boolean => world.surprises.on && world.surprises.big !== null && day < world.surprises.big + data.big.days;
export const garyDays = (state: SurprisesState, day: number): number => (state.gary ? day - state.gary.since + 1 : 0);
export const doorOpen = (state: SurprisesState, day: number): boolean => state.door !== null && state.door.opened !== null && day < state.door.opened + data.door.openDays;
/** Once a year the headlines hang upside down, and nobody mentions it. */
export function isUpsideDown(world: TerrainWorld, day: number): boolean {
  const { month, dayOfMonth } = monthDayOf(calendarDay(world, day));
  return world.surprises.on && month === data.upsideDown.month && dayOfMonth === data.upsideDown.dayOfMonth;
}

/** The middle and the ring of Gary's roundabout, in cells. */
export function garyRing(world: TerrainWorld): { x: number; z: number; radius: number } | null {
  const id = world.surprises.gary?.node;
  const node = id ? world.roads.nodes.get(id) : undefined;
  const size = id ? roundaboutSize(world.roads.junctions.get(id)?.size ?? '') : undefined;
  if (!node || !size) return null;
  return { x: node.x / world.cellMeters, z: node.z / world.cellMeters, radius: (size.radiusMeters - size.ringMeters / 2) / world.cellMeters };
}

function findRoundabout(world: TerrainWorld): string | null {
  for (const id of world.roads.junctions.keys()) if (world.roads.nodes.has(id)) return id;
  return null;
}

/** Free tiles beside a road, the nearest to a point first. */
function freeTile(world: TerrainWorld, from: { x: number; z: number }, reach: number, byRoad: boolean): { x: number; z: number } | null {
  const road = (x: number, z: number) => world.inBounds(x, z) && world.roadCells.has(world.cellIndex(x, z));
  let best: { x: number; z: number } | null = null;
  let near = Infinity;
  for (let z = Math.floor(from.z - reach); z <= from.z + reach; z += 1) for (let x = Math.floor(from.x - reach); x <= from.x + reach; x += 1) {
    const away = Math.hypot(x - from.x, z - from.z);
    if (away >= near || decorRefusal(world, x, z)) continue;
    if (byRoad && !road(x + 1, z) && !road(x - 1, z) && !road(x, z + 1) && !road(x, z - 1)) continue;
    [near, best] = [away, { x, z }];
  }
  return best;
}

function putDecor(world: TerrainWorld, cardId: string, at: { x: number; z: number }): void {
  world.decor = [...world.decor, { id: `d${world.nextDecorId}`, cardId, ...at }];
  world.nextDecorId += 1;
  world.markCellsDirty([at]);
  world.touchDecor();
}

const roll = (world: TerrainWorld, n: number): number => hash01(world.surprises.turn * 4871 + n * 37 + (world.meta.seed % 9973));

/** A straight piece of road near the middle, for the pothole. */
function roadSpot(world: TerrainWorld): { x: number; z: number } | null {
  const middle = cityMiddle(world);
  const list: Array<{ x: number; z: number }> = [];
  for (let z = Math.floor(middle.z) - 20; z <= middle.z + 20; z += 1) for (let x = Math.floor(middle.x) - 20; x <= middle.x + 20; x += 1) if (straightRoad(world, x, z)) list.push({ x, z });
  return list[Math.floor(roll(world, 3) * list.length)] ?? null;
}

/** A steep free tile near the city; null on flat land, where there is no door. */
function hillside(world: TerrainWorld): { x: number; z: number } | null {
  const middle = cityMiddle(world);
  let best: { x: number; z: number } | null = null;
  let near = Infinity;
  for (let z = Math.floor(middle.z) - data.nearCells; z <= middle.z + data.nearCells; z += 1) for (let x = Math.floor(middle.x) - data.nearCells; x <= middle.x + data.nearCells; x += 1) {
    const away = Math.hypot(x - middle.x, z - middle.z);
    if (away >= near || !world.inBounds(x, z) || world.isWater(x, z) || world.occupantAt(x, z) || world.roadCells.has(world.cellIndex(x, z)) || world.slopePercent(x, z) < data.door.minSlope) continue;
    [near, best] = [away, { x, z }];
  }
  return best;
}

/** A small house the player placed goes to the other side of its street, if every ordinary rule allows it. */
export function houseMove(world: TerrainWorld): { command: Command; spot: { x: number; z: number } } | null {
  const homes = world.buildings.filter((item) => item.typeId === 'homes' && item.state === 'built' && item.placedBy === 'player' && item.residents > 0 && item.cardId && placedCard(item.cardId) && item.cells.length <= data.house.maxTiles);
  const from = Math.floor(roll(world, 5) * homes.length);
  for (let i = 0; i < Math.min(homes.length, 40); i += 1) {
    const home = homes[(from + i) % homes.length];
    const front = frontOf(world, home);
    const w = home.x1 - home.x0 + 1;
    const d = home.z1 - home.z0 + 1;
    const [dx, dz] = front.z > home.z1 ? [0, 1] : front.x > home.x1 ? [1, 0] : front.z < home.z0 + 0.1 ? [0, -1] : [-1, 0];
    // Over the road, however wide it is.
    for (let step = 2; step <= 6; step += 1) {
      const at = { x: home.x0 + dx * (step - 1 + w), z: home.z0 + dz * (step - 1 + d) };
      const plan = planMove(world, home, at, { mode: 'sandbox', money: null, residents: world.population });
      if (!plan?.allowed) continue;
      // It must stand at the same street, just on the other side.
      const back = { x: at.x + (dx > 0 ? -1 : dx < 0 ? w : Math.floor(w / 2)), z: at.z + (dz > 0 ? -1 : dz < 0 ? d : Math.floor(d / 2)) };
      if (!world.inBounds(back.x, back.z) || !world.roadCells.has(world.cellIndex(back.x, back.z))) continue;
      const command = stretchCommand(world, plan);
      if (!command) continue;
      // The door turns round with it.
      const turn = () => {
        if (home.front) home.front = ({ N: 'S', S: 'N', E: 'W', W: 'E' } as const)[home.front];
      };
      return { spot: at, command: { ...command, labelKey: 'surprises.houseMoved', do: () => { turn(); command.do(); }, undo: () => { turn(); command.undo(); } } };
    }
  }
  return null;
}

/** May this joke be told today? */
function ready(world: TerrainWorld, joke: JokeId, day: number, canMove: boolean): boolean {
  const state = world.surprises;
  if (joke === 'gary') return state.gary ? state.gary.node !== null : findRoundabout(world) !== null;
  if (joke === 'pothole') return world.population >= data.pothole.residents;
  if (joke === 'house') return canMove && world.population >= data.house.residents && day >= state.houseDay;
  return statueOf(world) !== undefined;
}

function tell(world: TerrainWorld, joke: JokeId, day: number): SurpriseNews | null {
  const state = world.surprises;
  if (joke === 'gary') {
    const first = !state.gary;
    state.gary ??= { node: findRoundabout(world), since: day };
    const ring = garyRing(world);
    const n = 1 + (state.told.gary - 1 + data.gary.news) % data.gary.news;
    return { key: first ? 'surprises.gary.first' : `surprises.gary.${state.big === null ? 'day' : 'after'}.${n}`, vars: { day: garyDays(state, day) }, ...(ring ? { spot: ring } : {}) };
  }
  if (joke === 'pothole') {
    const hole = state.pothole;
    const there = hole && straightRoad(world, hole.x, hole.z);
    if (!hole || !there) {
      const spot = roadSpot(world);
      if (!spot) return null;
      state.pothole = { ...spot, open: true };
      return { key: 'surprises.pothole.new', spot };
    }
    hole.open = !hole.open;
    return { key: `surprises.pothole.${hole.open ? 'back' : 'fixed'}.${1 + (state.told.pothole % 3)}`, spot: { x: hole.x, z: hole.z } };
  }
  if (joke === 'house') {
    const move = houseMove(world);
    if (!move) return null;
    state.houseDay = day + data.house.everyDays;
    return { key: 'surprises.house', spot: move.spot, command: move.command };
  }
  const statue = statueOf(world)!;
  const step = 1 + (state.told[joke] % (joke === 'cone' ? data.cone.levels : data.pigeon.loot));
  return { key: `surprises.${joke}.${step}`, spot: { x: statue.x, z: statue.z } };
}

/** One new day. `canMove` is false while a Redo is waiting, because a moved house would throw it away. */
export function advanceSurprises(world: TerrainWorld, day: number, calm: boolean, canMove = true): SurpriseNews[] {
  const state = world.surprises;
  const news: SurpriseNews[] = [];
  const mood = statueMood(world);
  if (mood !== state.mood) {
    state.mood = mood;
    if (statueOf(world)) world.touchDecor();
    if (mood === 'pigeon' && state.on && statueOf(world)) news.push({ key: 'surprises.statue.pigeon', vars: { line: STATUE_LINE }, spot: statueOf(world) });
  }
  if (!state.on || !calm) return news;
  if (!state.statue && world.population >= data.statue.residents) {
    const spot = freeTile(world, cityMiddle(world), data.nearCells, true);
    if (spot) {
      state.statue = true;
      putDecor(world, STATUE, spot);
      return [...news, { key: 'surprises.statue.new', vars: { n: data.statue.residents.toLocaleString('en-US') }, spot }];
    }
  }
  // Gary looks after himself: his roundabout may be gone.
  if (state.gary && !garyRing(world)) {
    const had = state.gary.node !== null;
    state.gary.node = findRoundabout(world);
    if (state.gary.node) news.push({ key: `surprises.gary.${had ? 'moved' : 'back'}`, spot: garyRing(world)! });
    else if (had) news.push({ key: 'surprises.gary.parked' });
  }
  if (state.door && (world.occupantAt(state.door.x, state.door.z) || world.roadCells.has(world.cellIndex(state.door.x, state.door.z)))) state.door = null;
  if (!state.door && world.population >= data.door.residents) {
    const spot = hillside(world);
    // Nobody says a word about it until it opens.
    if (spot) state.door = { ...spot, from: day + data.door.firstAfterDays, opened: null, times: 0 };
  }
  if (news.length > 0 || bigNow(world, day)) return news;
  if (state.door && day >= state.door.from) {
    const { door } = state;
    door.opened = day;
    door.from = day + data.door.everyDays;
    door.times += 1;
    return [{ key: `surprises.door.${1 + ((door.times - 1) % data.door.visitors)}`, spot: { x: door.x, z: door.z } }];
  }
  if (day < state.next) return news;
  state.turn += 1;
  state.next = day + data.gapFrom + Math.floor(roll(world, 1) * (data.gapTo - data.gapFrom + 1));
  if (state.big === null && bigReady(world)) {
    state.big = day;
    const ring = garyRing(world)!;
    // He has found the way out, and then the way back in.
    state.gary = { node: state.gary!.node, since: day + data.big.days };
    return [1, 2, 3].map((n) => ({ key: `surprises.big.${n}`, spot: ring }));
  }
  if (world.population >= data.rival.residents && (state.rival.times === 0 ? state.told.pothole > 0 : day >= state.rival.day + data.rival.everyDays)) {
    state.rival = { times: state.rival.times + 1, day };
    return [{ key: `surprises.rival.${1 + ((state.rival.times - 1) % data.rival.lines)}`, vars: { votes: 3 + state.rival.times } }];
  }
  // The joke told least comes first, so none is forgotten.
  for (const joke of JOKES.filter((id) => ready(world, id, day, canMove)).sort((a, b) => state.told[a] - state.told[b] || JOKES.indexOf(a) - JOKES.indexOf(b))) {
    const line = tell(world, joke, day);
    if (!line) continue;
    state.told[joke] += 1;
    return [line];
  }
  return news;
}

/** All the jokes have been seen, and there is a roundabout and a statue for them to meet at. */
export function bigReady(world: TerrainWorld): boolean {
  const { told, rival } = world.surprises;
  return garyRing(world) !== null && statueOf(world) !== undefined && rival.times > 0 && told.gary >= data.big.seen && told.cone >= data.big.seen && told.pigeon >= data.big.seen;
}

/** The player ordered a bench. It came, and now and then so did a giant rubber duck. */
export function wrongDelivery(world: TerrainWorld, bench: { x: number; z: number }, day: number): SurpriseNews | null {
  const state = world.surprises;
  if (!state.on || world.decor.some((item) => item.cardId === DUCK) || (state.duckDay !== null && day < state.duckDay + data.duck.everyDays)) return null;
  if (world.decor.filter((item) => item.cardId === 'bench').length < data.duck.fromBenches || hash01(world.nextDecorId * 53 + (world.meta.seed % 997)) >= data.duck.chance) return null;
  const spot = freeTile(world, bench, 3, false);
  if (!spot) return null;
  state.duckDay = day;
  putDecor(world, DUCK, spot);
  return { key: 'surprises.duck', spot };
}

export function applySavedSurprises(world: TerrainWorld, raw: unknown): void {
  const fresh = newSurprises();
  world.surprises = fresh;
  if (!raw || typeof raw !== 'object') return;
  const item = raw as Partial<SurprisesState>;
  const count = (value: unknown, fallback = 0) => (typeof value === 'number' && Number.isFinite(value) ? Math.min(1e7, Math.max(0, Math.floor(value))) : fallback);
  const at = <T extends { x: number; z: number }>(value: T | null | undefined): T | null => (value && world.inBounds(Math.floor(Number(value.x)), Math.floor(Number(value.z))) ? value : null);
  const hole = at(item.pothole);
  const door = at(item.door);
  Object.assign(fresh, {
    on: item.on !== false,
    next: count(item.next, fresh.next),
    turn: count(item.turn),
    told: Object.fromEntries(JOKES.map((id) => [id, count(item.told?.[id])])),
    statue: item.statue === true,
    mood: item.mood === 'dusty' || item.mood === 'pigeon' ? item.mood : 'polished',
    gary: item.gary && typeof item.gary === 'object' ? { node: typeof item.gary.node === 'string' ? item.gary.node : null, since: count(item.gary.since) } : null,
    pothole: hole ? { x: count(hole.x), z: count(hole.z), open: hole.open === true } : null,
    rival: { times: count(item.rival?.times), day: count(item.rival?.day) },
    door: door ? { x: count(door.x), z: count(door.z), from: count(door.from), opened: typeof door.opened === 'number' ? count(door.opened) : null, times: count(door.times) } : null,
    houseDay: count(item.houseDay),
    duckDay: typeof item.duckDay === 'number' ? count(item.duckDay) : null,
    big: typeof item.big === 'number' ? count(item.big) : null,
  });
}
