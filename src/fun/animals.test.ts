import '../render/buildingMesh';
import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import data from '../data/animals.json';
import { CAT, CAT_KINDS, GOAT, GOAT_PHOTO, SECRET_PHOTO, applySavedAnimals, catFinds, clickGoat, escapeGoat, findCat, hasBell, moveCat, nameCat, placeOf, placeStands, straightRoad, tickAnimals, troubleSpot } from '../engine/animals';
import type { ServiceRecord } from '../engine/services';
import type { TerrainWorld } from '../engine/world';
import late from '../i18n/locales/late/animals.json';
import { flatWorld } from '../test/worlds';
import type { AnimalNews } from './animals';
import { createFun, type FunView } from './index';

let world: TerrainWorld;
const service = (id: string, cardId: string, serviceId: string, x: number, z: number, size = 2) => {
  world.services = [...world.services, { id, cardId, serviceId, x0: x, z0: z, x1: x + size - 1, z1: z + size - 1, daysLeft: 0, builtDay: 1, paid: 0, switchedOff: false, equipLevel: 0 } as ServiceRecord];
  for (let i = 0; i < size; i += 1) for (let j = 0; j < size; j += 1) world.addBuildingCell(x + i, z + j, 'x', id);
};
const road = () => {
  for (let x = 5; x < 40; x += 1) world.roadCells.add(world.cellIndex(x, 20));
};
beforeEach(() => {
  world = flatWorld({ size: 64, mode: 'classic' });
  world.trees.push({ x: 30.5, z: 30.5, height: 6, variant: 0 });
});

describe('the city cat', () => {
  it('starts without a name and finds a place in an empty city: a tree is always there', () => {
    expect(world.animals.name).toBeNull();
    tickAnimals(world, 0.25, 1, true);
    expect(world.animals.spot?.kind).toBe('tree');
  });
  it('stays about five real minutes in one place, whatever the day', () => {
    service('s1', 'fireStation', 'fire', 10, 21);
    tickAnimals(world, 0.25, 1, true);
    const first = world.animals.turn;
    for (let i = 0; i < 598; i += 1) tickAnimals(world, 0.5, 1 + i, true);
    expect(world.animals.turn).toBe(first);
    for (let i = 0; i < 6; i += 1) tickAnimals(world, 0.5, 900, true);
    expect(world.animals.turn).toBe(first + 1);
  });
  it('has a place for every kind once the city has it, just outside the door by the road', () => {
    road();
    service('s1', 'library', 'education', 10, 21);
    expect(placeOf(world, 'librarySteps', 0.5)).toMatchObject({ kind: 'librarySteps', id: 's1', x: 11 });
    expect(placeOf(world, 'librarySteps', 0.5)!.z).toBeCloseTo(21.06);
    expect(placeOf(world, 'school', 0.5)).toBeNull();
    for (const kind of CAT_KINDS) {
      expect(() => placeOf(world, kind, 0.99, true)).not.toThrow();
      expect((late.animals.kind as Record<string, string>)[kind], kind).toBeTruthy();
      expect((late.animals.news.hint as Record<string, string>)[kind], kind).toBeTruthy();
    }
    expect(CAT_KINDS).toHaveLength(12);
  });
  it('wakes up and moves when its place is bulldozed', () => {
    service('s1', 'fireStation', 'fire', 10, 21);
    world.animals.spot = { kind: 'fireSteps', id: 's1', x: 11, z: 21 };
    world.animals.left = 200;
    expect(placeStands(world, world.animals.spot)).toBe(true);
    world.services = [];
    tickAnimals(world, 0.25, 1, true);
    expect(world.animals.spot?.kind).toBe('tree');
  });
  it('hides under a porch when it rains', () => {
    world.buildings.push({ id: 'b1', typeId: 'homes', state: 'built', x0: 8, z0: 21, x1: 8, z1: 21, cells: [{ x: 8, z: 21 }], floors: 1, level: 1 } as never);
    world.touchBuildings();
    world.animals.spot = { kind: 'tree', x: 30.5, z: 30.5 };
    world.animals.left = 200;
    world.weather = { season: 'spring', state: 'rain', auto: true, climate: 'temperate', hoursLeft: 3, seed: 1, cosmetic: false };
    tickAnimals(world, 0.25, 1, true);
    expect(world.animals.spot?.kind).toBe('porch');
  });
  it('gives one hint for each nap: easy ones at first, fewer later', () => {
    tickAnimals(world, 0.25, 1, true);
    const first = [];
    for (let i = 0; i < 200; i += 1) first.push(...tickAnimals(world, 0.5, 1, true));
    expect(first).toEqual([expect.objectContaining({ kind: 'hint', easy: true })]);
    world.animals.album = CAT_KINDS.slice(0, CAT.hardFinds);
    let hints = 0;
    for (let nap = 0; nap < 60; nap += 1) {
      moveCat(world);
      for (let i = 0; i < 50; i += 1) hints += tickAnimals(world, 0.5, 1, true).length;
    }
    expect(hints).toBeGreaterThan(10);
    expect(hints).toBeLessThan(50);
  });
  it('puts each kind of place in the album once; all twelve give the bell', () => {
    world.animals.album = CAT_KINDS.slice(1);
    world.animals.spot = { kind: 'tree', x: 30.5, z: 30.5 };
    expect(hasBell(world.animals)).toBe(false);
    expect(findCat(world)).toEqual({ kind: 'tree', fresh: true, bell: true });
    expect(findCat(world)).toEqual({ kind: 'tree', fresh: false, bell: false });
    expect(catFinds(world.animals)).toBe(12);
  });
  it('keeps a name of at most 16 letters', () => {
    nameCat(world, '   ');
    expect(world.animals.name).toBeNull();
    nameCat(world, '  Marmalade the Magnificent ');
    expect(world.animals.name).toBe('Marmalade the Ma');
  });
});

describe('the runaway goat', () => {
  it('needs a petting farm, and escapes every 10 to 15 days', () => {
    tickAnimals(world, 0.25, 50, true);
    expect(world.animals.escapeDay).toBeNull();
    service('farm', 'pettingFarm', 'parks', 10, 21, 4);
    tickAnimals(world, 0.25, 50, true);
    const day = world.animals.escapeDay!;
    expect(day).toBeGreaterThanOrEqual(60);
    expect(day).toBeLessThanOrEqual(65);
    expect(tickAnimals(world, 0.25, day - 1, true).some((event) => event.kind === 'escaped')).toBe(false);
    expect(tickAnimals(world, 0.25, day, true).some((event) => event.kind === 'escaped')).toBe(true);
  });
  it('never escapes twice within a quarter of an hour of real time', () => {
    service('farm', 'pettingFarm', 'parks', 10, 21, 4);
    escapeGoat(world);
    world.animals.goat!.left = 0.1;
    expect(tickAnimals(world, 0.25, 50, true).map((event) => event.kind)).toContain('home');
    const escaped = (day: number, dt: number) => tickAnimals(world, dt, day, true).some((event) => event.kind === 'escaped');
    expect(escaped(500, 1)).toBe(false);
    expect(escaped(500, GOAT.restSeconds)).toBe(true);
  });
  it('gets into trouble where the city has it, or beside its farm', () => {
    service('farm', 'pettingFarm', 'parks', 10, 21, 4);
    expect(troubleSpot(world, 3)!.kind).toBe('flowers');
    road();
    service('p', 'park', 'parks', 20, 21);
    const kinds = new Set(Array.from({ length: 40 }, (_, turn) => troubleSpot(world, turn)!.kind));
    expect(kinds).toEqual(new Set(['flowers', 'queue']));
    expect(straightRoad(world, 12, 20)).toBe('x');
    expect(straightRoad(world, 5, 20)).toBeNull();
  });
  it('is caught with the third click for 200, and Sandbox pays nothing', () => {
    service('farm', 'pettingFarm', 'parks', 10, 21, 4);
    escapeGoat(world);
    const before = world.treasury!;
    expect(clickGoat(world, 20)).toEqual({ caught: false, prize: 0 });
    expect(clickGoat(world, 20)).toEqual({ caught: false, prize: 0 });
    expect(clickGoat(world, 20)).toEqual({ caught: true, prize: 200 });
    expect(world.treasury).toBe(before + 200);
    expect(world.animals.album).toEqual([GOAT_PHOTO]);
    expect(world.animals.goat).toBeNull();
    expect(world.animals.escapeDay).toBeGreaterThanOrEqual(30);
    escapeGoat(world);
    world.treasury = null;
    for (let i = 0; i < 2; i += 1) clickGoat(world, 20);
    expect(clickGoat(world, 20)).toEqual({ caught: true, prize: 0 });
  });
  it('goes home when its farm is gone', () => {
    service('farm', 'pettingFarm', 'parks', 10, 21, 4);
    escapeGoat(world);
    world.services = [];
    tickAnimals(world, 0.25, 9, true);
    expect(world.animals.goat).toBeNull();
  });
  it('very rarely carries the cat, which is a picture of its own', () => {
    service('farm', 'pettingFarm', 'parks', 10, 21, 4);
    let seen = 0;
    for (let i = 0; i < 1000; i += 1) {
      escapeGoat(world);
      seen += Number(world.animals.goat!.cat);
    }
    expect(seen).toBeGreaterThan(5);
    expect(seen).toBeLessThan(80);
    world.animals.goat!.cat = true;
    expect(findCat(world)?.kind).toBe(SECRET_PHOTO);
    expect(world.animals.goat!.clicks).toBe(0);
  });
});

describe('switch, fires and saves', () => {
  it('stands still during a fire and when switched off', () => {
    tickAnimals(world, 0.25, 1, true);
    const { left } = world.animals;
    tickAnimals(world, 5, 1, false);
    expect(world.animals.left).toBe(left);
    world.animals.on = false;
    tickAnimals(world, 5, 1, true);
    expect(world.animals.left).toBe(left);
  });
  it('comes back from a save as it was, and an old or broken save starts fresh', () => {
    service('farm', 'pettingFarm', 'parks', 10, 21, 4);
    tickAnimals(world, 0.25, 1, true);
    escapeGoat(world);
    findCat(world);
    nameCat(world, 'Toast');
    const saved = JSON.parse(JSON.stringify(world.animals));
    applySavedAnimals(world, saved);
    expect(JSON.parse(JSON.stringify(world.animals))).toEqual(saved);
    applySavedAnimals(world, undefined);
    expect(world.animals).toMatchObject({ on: true, name: null, album: [], goat: null });
    applySavedAnimals(world, { name: 4, album: ['tree', 'tree', 'nonsense'], left: 'x', spot: { kind: 'moon', x: 1, z: 1 }, goat: { kind: 'flowers', x: -5, z: 2 } });
    expect(world.animals).toMatchObject({ name: null, album: ['tree'], left: 0, spot: null, goat: null });
  });
});

describe('what is drawn', () => {
  const camera = new THREE.PerspectiveCamera(50, 1.6, 1, 4000);
  const half = () => (world.size * 8) / 2;
  const make = () => {
    const news: AnimalNews[] = [];
    let time = 0;
    const fun = createFun(world, { t: (key) => key, sound: () => undefined, animal: (item) => news.push(item) }, new THREE.Scene(), document.createElement('div'), false);
    /** Runs the clock and says how often the picture had to be drawn again. */
    const run = (seconds: number, more: Partial<FunView> = {}, rate = 10): number => {
      let draws = 0;
      for (let i = 0; i < Math.round(seconds * rate); i += 1) {
        time += 1 / rate;
        draws += +fun.update({ dt: 1 / rate, time, x: 30, z: 30, zoom: 80, minute: 800, day: 5, running: true, low: false, motion: true, on: true, photo: false, camera, width: 1200, height: 800, place: (x, z, out) => void out.set(x * 8 - half(), 0, z * 8 - half()), ...more });
      }
      return draws;
    };
    camera.position.set(30 * 8 - half() + 40, 50, 30 * 8 - half() + 40);
    camera.lookAt(30 * 8 - half(), 0, 30 * 8 - half());
    camera.updateMatrixWorld();
    return { fun, run, news };
  };
  it('fades in, hides while paused, and comes back with the same time left', () => {
    const { fun, run } = make();
    run(2);
    expect(fun.look().animals.cat).toBe(1);
    expect(fun.look().spots.length).toBeGreaterThan(0);
    const { left } = world.animals;
    run(2, { running: false });
    expect(fun.look().animals.cat).toBe(0);
    expect(fun.look().spots).toEqual([]);
    expect(world.animals.left).toBe(left);
    run(2, { running: false, photo: true });
    expect(fun.look().animals.cat).toBe(1);
    expect(fun.look().spots, 'a photo is no moment to click').toEqual([]);
    expect(world.animals.left).toBe(left);
  });
  it('never keeps a quiet city drawing: a resting cat asks for a few pictures a second, a still one for none', () => {
    const { fun, run } = make();
    run(2);
    expect(fun.look().animals.cat).toBe(1);
    const resting = run(4, {}, 60);
    expect(resting).toBeGreaterThan(0);
    expect(resting).toBeLessThanOrEqual(4 * 8 + 1);
    run(1, { motion: false }, 60);
    expect(run(4, { motion: false }, 60)).toBe(0);
    // Going away is one last picture, and then rest.
    run(2, { running: false }, 60);
    expect(run(4, { running: false }, 60)).toBe(0);
  });
  it('answers a click with a photo', () => {
    const { fun, run, news } = make();
    run(2);
    const spot = fun.look().spots[0];
    expect(fun.click(spot.x, spot.y, camera, 1200, 800)).toBe(true);
    expect(news).toContainEqual({ kind: 'cat', place: 'tree', fresh: true, bell: false });
  });
  it('lets the goat hop away twice, to a place inside the picture, and then be caught', () => {
    for (const motion of [true, false]) {
      service('farm', 'pettingFarm', 'parks', 26, 34, 2);
      world.animals.spot = null;
      world.animals.left = 999;
      const { fun, run, news } = make();
      world.animals.goat = { kind: 'flowers', x: 30, z: 30, left: 170, clicks: 0, cat: false };
      for (let i = 0; i < GOAT.clicks; i += 1) {
        run(3, { motion });
        const { spots } = fun.look();
        expect(spots).toHaveLength(1);
        expect(spots[0].x).toBeGreaterThan(100);
        expect(spots[0].x).toBeLessThan(1100);
        expect(spots[0].y).toBeGreaterThan(200);
        expect(spots[0].y).toBeLessThan(700);
        fun.click(spots[0].x, spots[0].y, camera, 1200, 800);
      }
      expect(news.at(-1)).toEqual({ kind: 'caught', prize: GOAT.prize });
      world.services = [];
    }
  });
  it('keeps every number in the data file', () => {
    expect(data.cat.napSeconds).toBe(300);
    expect(data.goat.outSeconds).toBe(180);
  });
});
