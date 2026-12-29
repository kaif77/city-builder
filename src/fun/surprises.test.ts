import '../render/buildingMesh';
import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import data from '../data/surprises.json';
import { CommandBus } from '../engine/commands';
import { decorCommand, decorLandValueField, planDecorPlacement, removeDecorCommand } from '../engine/decor';
import { planLandmark } from '../engine/landmarks';
import { mapTargetAt } from '../engine/mapTarget';
import { DUCK, STATUE, advanceSurprises, applySavedSurprises, bigNow, bigReady, coneSize, doorOpen, garyDays, garyRing, houseMove, isUpsideDown, newSurprises, pigeonLoot, statueMood, statueOf, wrongDelivery, type SurpriseNews } from '../engine/surprises';
import { placeCommand, planPlacement } from '../engine/placed';
import { placedCard } from '../engine/placedBuildings';
import type { TerrainWorld } from '../engine/world';
import late from '../i18n/locales/late/surprises.json';
import { buildDecorMesh } from '../render/decorMesh';
import { flatWorld } from '../test/worlds';
import { createFun, type FunView } from './index';

let world: TerrainWorld;
const text = (key: string) => key.split('.').reduce<unknown>((at, part) => (at as Record<string, unknown> | undefined)?.[part], late);
const approval = (value: number, days = 3) => {
  world.economy.history = Array.from({ length: days }, (_, day) => ({ day, approval: value })) as never;
};
const roundabout = (id = 'n1', x = 20, z = 20) => {
  world.roads.nodes.set(id, { id, x: x * world.cellMeters, y: 0, z: z * world.cellMeters });
  world.roads.junctions.set(id, { nodeId: id, kind: 'roundabout', size: 'small', island: 'grass', builtCost: 0 } as never);
};
/** Days go by, one at a time; every line told, with its day. */
const live = (from: number, days: number): Array<SurpriseNews & { day: number }> => {
  const told: Array<SurpriseNews & { day: number }> = [];
  for (let day = from; day < from + days; day += 1) for (const line of advanceSurprises(world, day, true)) {
    line.command?.do();
    told.push({ ...line, day });
  }
  return told;
};

beforeEach(() => {
  world = flatWorld({ size: 64, mode: 'classic' });
  for (let x = 5; x < 45; x += 1) world.roadCells.add(world.cellIndex(x, 20));
  world.buildings.push({ id: 'b1', typeId: 'homes', state: 'built', placedBy: 'growth', x0: 20, z0: 22, x1: 20, z1: 22, cells: [{ x: 20, z: 22 }], floors: 1, level: 1, residents: 4, jobs: 0 } as never);
  world.touchBuildings();
});

describe('the statue', () => {
  it('arrives at 2,000 residents, once, free, beside a road', () => {
    world.population = 1999;
    const money = world.treasury;
    expect(live(1, 1)).toEqual([]);
    world.population = 2000;
    expect(live(2, 1)[0].key).toBe('surprises.statue.new');
    const statue = statueOf(world)!;
    expect([19, 21]).toContain(statue.z);
    expect(world.treasury).toBe(money);
    world.decor = [];
    live(3, 30);
    expect(statueOf(world)).toBeUndefined();
  });
  it('reads the same average and the same lines as the pace of growth', () => {
    world.population = 2500;
    for (const [value, mood] of [[60, 'polished'], [59, 'dusty'], [45, 'dusty'], [44, 'pigeon']] as const) {
      approval(value);
      expect(statueMood(world), String(value)).toBe(mood);
    }
    approval(80);
    (world.economy.history as Array<{ approval: number }>)[2].approval = 20;
    expect(statueMood(world)).toBe('polished');
  });
  it('says once that the pigeon has come, and its card says why', () => {
    world.population = 2500;
    approval(70);
    live(1, 1);
    approval(40);
    expect(live(2, 1).map((line) => line.key)).toContain('surprises.statue.pigeon');
    expect(live(3, 1).map((line) => line.key)).not.toContain('surprises.statue.pigeon');
    const { x, z } = statueOf(world)!;
    expect(mapTargetAt(world, { x, z })).toMatchObject({ kind: 'statue', textKey: 'surprises.statue.pigeonText', textVars: { line: 45 } });
  });
  it('can be moved and taken away, with undo, and adds no land value', () => {
    world.population = 2500;
    live(1, 1);
    const before = { ...statueOf(world)! };
    expect(Math.max(...decorLandValueField(world))).toBe(0);
    const bus = new CommandBus();
    const plan = planDecorPlacement(world, STATUE, { x: 40, z: 40 }, { mode: 'classic', money: 0 })!;
    expect(plan).toMatchObject({ allowed: true, price: 0 });
    bus.execute(decorCommand(world, plan)!);
    expect(world.decor.filter((item) => item.cardId === STATUE)).toHaveLength(1);
    expect(statueOf(world)).toMatchObject({ x: 40, z: 40 });
    bus.undo();
    expect(statueOf(world)).toEqual(before);
    // The red label names what is in the way.
    expect(planDecorPlacement(world, STATUE, { x: 10, z: 20 }, { mode: 'classic', money: 0 })).toMatchObject({ allowed: false, reasonVars: { name: 'map.blocker.road' } });
    world.addBuildingCell(12, 12, 'building.name.house', 'b9');
    expect(planDecorPlacement(world, STATUE, { x: 12, z: 12 }, { mode: 'classic', money: 0 })).toMatchObject({ allowed: false, reasonVars: { name: 'building.name.house' } });
    expect(planLandmark(world, 'monument', { x: 12, z: 12 }, { mode: 'sandbox', money: null, residents: 0 })).toMatchObject({ allowed: false, reasonVars: { name: 'building.name.house' } });
    bus.execute(removeDecorCommand(world, before.id)!);
    expect(statueOf(world)).toBeUndefined();
    bus.undo();
    expect(statueOf(world)).toEqual(before);
    expect(buildDecorMesh(world).positions.length).toBeGreaterThan(0);
  });
});

describe('the running jokes', () => {
  it('tells at most one a day, with days between them', () => {
    world.population = 3000;
    roundabout();
    const told = live(1, 200).filter((line) => !line.key.startsWith('surprises.statue') && !line.key.startsWith('surprises.big'));
    expect(told.length).toBeGreaterThan(20);
    for (let i = 1; i < told.length; i += 1) expect(told[i].day - told[i - 1].day).toBeGreaterThanOrEqual(data.gapFrom);
    for (const line of told) expect(text(line.key), line.key).toBeTruthy();
    const kinds = new Set(told.map((line) => line.key.split('.')[1]));
    for (const kind of ['gary', 'pothole', 'cone', 'pigeon', 'rival']) expect(kinds, kind).toContain(kind);
  });
  it('counts Gary\'s days, and he looks for another roundabout or parks', () => {
    world.population = 500;
    roundabout();
    live(1, 12);
    const { since } = world.surprises.gary!;
    expect(garyDays(world.surprises, since + 40)).toBe(41);
    expect(garyRing(world)).toMatchObject({ x: 20, z: 20 });
    roundabout('n2', 30, 30);
    world.roads.junctions.delete('n1');
    expect(live(20, 1)[0].key).toBe('surprises.gary.moved');
    expect(garyRing(world)).toMatchObject({ x: 30 });
    world.roads.junctions.delete('n2');
    expect(live(21, 1)[0].key).toBe('surprises.gary.parked');
    expect(garyRing(world)).toBeNull();
    expect(live(22, 60).some((line) => line.key.includes('gary'))).toBe(false);
    roundabout('n3', 25, 25);
    expect(live(90, 1)[0].key).toBe('surprises.gary.back');
    expect(world.surprises.gary!.since).toBe(since);
  });
  it('fixes the pothole and brings it back, on another street if that one is gone', () => {
    world.population = 400;
    const keys = live(1, 40).filter((line) => line.key.includes('pothole')).map((line) => line.key.split('.')[2]);
    expect(keys.slice(0, 5)).toEqual(['new', 'fixed', 'back', 'fixed', 'back']);
    const hole = world.surprises.pothole!;
    world.roadCells.delete(world.cellIndex(hole.x, hole.z));
    expect(live(60, 10).find((line) => line.key.includes('pothole'))!.key).toBe('surprises.pothole.new');
  });
  it('grows the cone and the pigeon\'s loot step by step, and starts again', () => {
    const state = newSurprises();
    expect([coneSize(state), pigeonLoot(state)]).toEqual([0, 0]);
    const steps = [1, 2, 3, 4, 5, 6].map((n) => [coneSize({ ...state, told: { ...state.told, cone: n } }), pigeonLoot({ ...state, told: { ...state.told, pigeon: n } })]);
    expect(steps).toEqual([[1, 1], [2, 2], [3, 3], [4, 1], [5, 2], [1, 3]]);
  });
  it('keeps the statue jokes waiting while there is no statue', () => {
    world.population = 1500;
    expect(live(1, 80).some((line) => /cone|pigeon/.test(line.key))).toBe(false);
  });
  it('lets the rival run once a year and never win anything', () => {
    world.population = 1200;
    const runs = live(1, 800).filter((line) => line.key.includes('rival'));
    expect(runs.length).toBeGreaterThanOrEqual(2);
    expect(runs[1].day - runs[0].day).toBeGreaterThanOrEqual(365);
    expect(world.ending).toBeNull();
  });
  it('opens the door in the hill for one day a year, and flat land has none', () => {
    world.population = 600;
    live(1, 30);
    expect(world.surprises.door).toBeNull();
    world = flatWorld({ size: 64, mode: 'classic' });
    world.population = 600;
    world.slopePercent = (x: number, z: number) => (x === 30 && z === 30 ? 40 : 0);
    const told = live(1, 30).filter((line) => line.key.includes('door'));
    expect(told).toHaveLength(1);
    expect(doorOpen(world.surprises, told[0].day)).toBe(true);
    expect(doorOpen(world.surprises, told[0].day + 1)).toBe(false);
    expect(live(31, 400).filter((line) => line.key.includes('door'))).toHaveLength(1);
  });
  it('hangs the headlines upside down on one day of the year', () => {
    world.meta.calendarOffset = 0;
    expect(Array.from({ length: 365 }, (_, day) => day + 1).filter((day) => isUpsideDown(world, day))).toEqual([91]);
    world.surprises.on = false;
    expect(isUpsideDown(world, 91)).toBe(false);
  });
});

describe('the house that moved', () => {
  const street = () => {
    world = flatWorld({ size: 40 });
    for (let x = 4; x <= 24; x += 1) world.addRoadCell(x, 9);
    const bus = new CommandBus();
    const options = { mode: 'classic' as const, money: 100_000, residents: 5_000 };
    bus.execute(placeCommand(world, planPlacement(world, placedCard('cottage')!, { x: 10, z: 10 }, { x: 11, z: 11 }, 2, options), { day: 2, mode: 'classic' })!);
    const home = world.buildings[0];
    Object.assign(home, { state: 'built', daysLeft: 0, residents: 4 });
    return { bus, home };
  };
  it('stands across the street with its people, free, facing the road; Undo puts it back', () => {
    const { bus, home } = street();
    const money = world.treasury;
    const before = { x0: home.x0, z0: home.z0, front: home.front };
    const move = houseMove(world)!;
    expect(move.spot).toEqual({ x: 10, z: 7 });
    bus.execute(move.command);
    expect(home).toMatchObject({ x0: 10, z0: 7, z1: 8, residents: 4 });
    expect(home.front).toBe('S');
    expect(before.front).toBe('N');
    expect(world.occupantAt(10, 10)).toBeUndefined();
    expect(world.treasury).toBe(money);
    expect(bus.undo().ok).toBe(true);
    expect(home).toMatchObject(before);
    expect(world.occupantAt(10, 10)?.id).toBe(home.id);
  });
  it('never moves the first houses of a new city, nor a home nobody lives in', () => {
    const { home } = street();
    expect(live(1, 60).filter((line) => line.key === 'surprises.house')).toEqual([]);
    world.population = 499;
    expect(live(61, 60).filter((line) => line.key === 'surprises.house')).toEqual([]);
    world.population = 500;
    home.residents = 0;
    expect(live(121, 60).filter((line) => line.key === 'surprises.house')).toEqual([]);
    expect(home).toMatchObject({ x0: 10, z0: 10 });
    home.residents = 4;
    expect(live(181, 30).filter((line) => line.key === 'surprises.house')).toHaveLength(1);
  });
  it('stays where it is when the other side is taken, and while a Redo is waiting', () => {
    street();
    world.addBuildingCell(11, 8, 'x', 'other');
    expect(houseMove(world)).toBeNull();
    street();
    world.population = 500;
    // The pothole was told before, so the house is next in line.
    world.surprises.told.pothole = 1;
    world.surprises.next = 1;
    expect(advanceSurprises(world, 3, true, false).filter((line) => line.key === 'surprises.house')).toEqual([]);
    world.surprises.next = 1;
    expect(advanceSurprises(world, 4, true, true)[0].key).toBe('surprises.house');
  });
});

describe('the wrong delivery', () => {
  const bench = (x: number) => {
    const plan = planDecorPlacement(world, 'bench', { x, z: 30 }, { mode: 'classic', money: 100000 })!;
    decorCommand(world, plan)!.do();
    return wrongDelivery(world, { x, z: 30 }, 5);
  };
  it('brings the bench and, now and then, a duck; not twice within 120 days', () => {
    expect(bench(10)).toBeNull();
    let extra: SurpriseNews | null = null;
    let x = 11;
    for (; x < 40 && !extra; x += 1) extra = bench(x);
    expect(extra).toMatchObject({ key: 'surprises.duck' });
    expect(world.decor.filter((item) => item.cardId === 'bench')).toHaveLength(x - 10);
    const duck = world.decor.find((item) => item.cardId === DUCK)!;
    expect(mapTargetAt(world, duck)).toMatchObject({ kind: 'duck' });
    const back = removeDecorCommand(world, duck.id)!;
    back.do();
    for (; x < 60; x += 1) expect(bench(x)).toBeNull();
    back.undo();
    expect(world.decor.filter((item) => item.cardId === DUCK)).toHaveLength(1);
  });
  it('does not happen with the jokes switched off', () => {
    world.surprises.on = false;
    for (let x = 10; x < 50; x += 1) expect(bench(x)).toBeNull();
  });
});

describe('the big one', () => {
  const ready = () => {
    world.population = 3000;
    roundabout();
    live(1, 1);
    Object.assign(world.surprises, { told: { gary: 3, pothole: 3, cone: 3, pigeon: 3, house: 0 }, rival: { times: 1, day: 1 }, gary: { node: 'n1', since: 1 }, next: 50 });
  };
  it('needs every other joke, a roundabout and a statue', () => {
    ready();
    expect(bigReady(world)).toBe(true);
    for (const joke of ['gary', 'cone', 'pigeon'] as const) {
      world.surprises.told[joke] = 2;
      expect(bigReady(world), joke).toBe(false);
      world.surprises.told[joke] = 3;
    }
    world.roads.junctions.clear();
    expect(bigReady(world)).toBe(false);
  });
  it('happens once, in three lines, and Gary goes back the other way', () => {
    ready();
    expect(live(50, 1).map((line) => line.key)).toEqual(['surprises.big.1', 'surprises.big.2', 'surprises.big.3']);
    expect(bigNow(world, 50)).toBe(true);
    expect(bigNow(world, 52)).toBe(false);
    expect(garyDays(world.surprises, 52)).toBe(1);
    const later = live(51, 400);
    expect(later.some((line) => line.key.includes('.big.'))).toBe(false);
    expect(later.some((line) => line.key.startsWith('surprises.gary.after'))).toBe(true);
  });
  it('comes by itself in an ordinary city with a roundabout', () => {
    world.population = 3000;
    roundabout();
    const day = live(1, 400).find((line) => line.key === 'surprises.big.1')?.day;
    expect(day).toBeGreaterThan(50);
  });
});

describe('switch, fires and saves', () => {
  it('tells nothing while switched off or during a fire', () => {
    world.population = 3000;
    roundabout();
    for (let day = 1; day < 40; day += 1) expect(advanceSurprises(world, day, false)).toEqual([]);
    world.surprises.on = false;
    expect(live(40, 60)).toEqual([]);
    expect(world.decor).toEqual([]);
  });
  it('comes back from a save, and an old or broken one starts fresh', () => {
    world.population = 3000;
    roundabout();
    live(1, 60);
    const saved = JSON.parse(JSON.stringify(world.surprises));
    applySavedSurprises(world, saved);
    expect(JSON.parse(JSON.stringify(world.surprises))).toEqual(saved);
    applySavedSurprises(world, undefined);
    expect(world.surprises).toEqual(newSurprises());
    applySavedSurprises(world, { next: 'x', told: 3, gary: 7, pothole: { x: -4, z: 1 }, door: { x: 5, z: 5 }, rival: null, big: 'soon' });
    expect(world.surprises).toMatchObject({ next: 6, gary: null, pothole: null, rival: { times: 0 }, big: null });
  });
});

describe('what is drawn', () => {
  const camera = new THREE.PerspectiveCamera(50, 1.6, 1, 4000);
  const half = () => (world.size * 8) / 2;
  const look = (more: Partial<FunView> = {}) => {
    const fun = createFun(world, { t: (key) => key, sound: () => undefined, animal: () => undefined }, new THREE.Scene(), document.createElement('div'), false);
    camera.position.set(20 * 8 - half() + 40, 60, 20 * 8 - half() + 40);
    camera.lookAt(20 * 8 - half(), 0, 20 * 8 - half());
    camera.updateMatrixWorld();
    world.animals.on = false;
    fun.update({ dt: 0.1, time: 3, x: 20, z: 20, zoom: 80, minute: 800, day: 5, running: true, low: false, motion: true, on: true, photo: false, camera, width: 1200, height: 800, place: (x, z, out) => void out.set(x * 8 - half(), 0, z * 8 - half()), ...more });
    return fun.look();
  };
  it('shows Gary, the pothole and the tiny city, and none of them when switched off', () => {
    world.population = 900;
    roundabout();
    world.surprises.gary = { node: 'n1', since: 1 };
    world.surprises.pothole = { x: 25, z: 20, open: true };
    expect(look().surprises.sort()).toEqual(['gary', 'pothole', 'tiny']);
    expect(look({ zoom: 200 }).surprises).not.toContain('tiny');
    world.surprises.on = false;
    expect(look().surprises).toEqual([]);
  });
  it('shows the big day for two days, without Gary on his roundabout', () => {
    roundabout();
    world.surprises.gary = { node: 'n1', since: 7 };
    world.surprises.big = 5;
    expect(look().surprises).toEqual(['big']);
    expect(look({ day: 7 }).surprises).toEqual(['gary']);
  });
});
