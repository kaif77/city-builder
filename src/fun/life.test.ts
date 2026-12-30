import { beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import data from '../data/motion.json';
import { syncBuilders } from '../engine/builders';
import type { BuildingRecord } from '../engine/buildings';
import { flatWorld } from '../test/worlds';
import type { TerrainWorld } from '../engine/world';
import { createFun, type FunView } from './index';
import { craneSites, roadSide, tripsAt } from './life';

const RULES = data.life;
let world: TerrainWorld;
let fun: ReturnType<typeof createFun>;
let time = 0;
const camera = new THREE.PerspectiveCamera(50, 1.6, 1, 4000);
const half = () => (world.size * 8) / 2;
/** Let the picture run for some seconds, in steps of a tenth. */
const run = (seconds: number, more: Partial<FunView> = {}) => {
  for (let i = 0; i < Math.round(seconds * 10); i += 1) {
    time += 0.1;
    fun.update({
      dt: 0.1, time, x: 32, z: 20, zoom: 150, minute: 800, day: 5, running: true, low: false, motion: true, on: true, photo: false, camera, width: 1200, height: 800,
      place: (x, z, out) => void out.set(x * 8 - half(), 0, z * 8 - half()), ...more,
    });
  }
  return fun.look().life;
};
const home = (id: string, x: number, more: Partial<BuildingRecord> = {}): BuildingRecord => {
  const record = { id, typeId: 'homes', densityId: 'low', defId: 'homes-low', x0: x, z0: 21, x1: x + 1, z1: 22, cells: [], floors: 2, level: 1, state: 'built', residents: 8, daysLeft: 0, placedBy: 'growth', nameKey: 'x', paid: 0, ...more } as unknown as BuildingRecord;
  world.buildings = [...world.buildings, record];
  return record;
};
const service = (cardId: string, serviceId: string, x: number, more = {}) => {
  const record = { id: `s${x}`, cardId, serviceId, x0: x, z0: 18, x1: x + 1, z1: 19, daysLeft: 0, builtDay: 0, paid: 1, switchedOff: false, equipLevel: 0, ...more } as never;
  world.services = [...world.services, record];
};

beforeEach(() => {
  world = flatWorld({ size: 64, mode: 'classic' });
  for (let x = 2; x < 62; x += 1) world.addRoadCell(x, 20);
  camera.position.set(0, 200, 200);
  camera.lookAt(0, 0, -96);
  camera.updateMatrixWorld();
  time = 0;
  fun = createFun(world, { t: (key) => key, sound: () => undefined, animal: () => undefined }, new THREE.Scene(), document.createElement('div'), false);
});

describe('cranes', () => {
  it('stand over wide or tall sites with somebody at work, and fold away, also when the site is taken away halfway', () => {
    home('a', 10, { state: 'constructing', daysLeft: 1, floors: 1, x1: 10, z1: 21 });
    home('b', 14, { state: 'constructing', daysLeft: 1, floors: 5, x1: 14, z1: 21 });
    expect(craneSites(world).map((site) => site.id)).toEqual(['b']);
    expect(run(1.5).cranes).toBe(1);
    world.buildings = [];
    expect(run(3).cranes).toBe(0);
  });
  it('are not over a site that waits for a team', () => {
    world.population = 500;
    for (let i = 0; i < 6; i += 1) service('clinic', 'health', 4 + i * 4, { daysLeft: 2 });
    syncBuilders(world);
    expect(craneSites(world)).toHaveLength(5);
  });
  it('are never more than the limit, and half as many on Low graphics', () => {
    for (let i = 0; i < 25; i += 1) home(`h${i}`, 4 + i * 2, { state: 'constructing', daysLeft: 1, floors: 4 });
    expect(run(1.5).cranes).toBe(RULES.crane.most);
    fun = createFun(world, { t: (key) => key, sound: () => undefined, animal: () => undefined }, new THREE.Scene(), document.createElement('div'), false);
    expect(run(1.5, { low: true }).cranes).toBe(RULES.crane.most / 2);
  });
});

describe('a new level', () => {
  it('sparkles for less than a second, and not for a city that has just been loaded', () => {
    const house = home('a', 30, { level: 3 });
    expect(run(2).sparks).toBe(0);
    house.level = 4;
    let seen = 0;
    for (let i = 0; i < 25; i += 1) seen += run(0.1).sparks;
    expect(seen).toBeGreaterThan(0);
    expect(seen).toBeLessThanOrEqual(10);
  });
  it('stays inside the limit when a whole street goes up at once', () => {
    const street = Array.from({ length: 20 }, (_, i) => home(`h${i}`, 4 + i * 2));
    run(2);
    for (const house of street) house.level = 2;
    let most = 0;
    for (let i = 0; i < 20; i += 1) most = Math.max(most, run(0.1).sparks);
    expect(most).toBe(RULES.sparkle.most);
  });
});

describe('the services on the road', () => {
  it('leave at the right time of day', () => {
    expect(tripsAt(480)).toContain('school');
    expect(tripsAt(700)).toContain('funeral');
    expect(tripsAt(100)).toEqual(['ambulance']);
  });
  it('only when the city has a reason', () => {
    run(0.1);
    for (const kind of ['fire', 'ambulance', 'garbage', 'school', 'funeral'] as const) expect(fun.send(kind)).toBe(false);
    home('a', 30);
    service('clinic', 'health', 10);
    run(0.1);
    expect(fun.send('ambulance')).toBe(false);
    world.health = [{ buildingId: 'a', sick: 3, uncovered: 0 }] as never;
    expect(fun.send('ambulance')).toBe(true);
  });
  it('a fire engine drives to the fire, stays until it is out, and goes home; the fire itself knows nothing of it', () => {
    home('a', 40);
    service('fireStation', 'fire', 20);
    world.fires = [{ buildingId: 'a', day: 1, minute: 0, burned: 0, sinceRoll: 0, arrived: null, out: false }] as never;
    expect(run(2).trips).toMatchObject([{ kind: 'fire', phase: 'go' }]);
    expect(run(15).trips[0].phase).toBe('stop');
    expect(run(10).trips[0].phase).toBe('stop');
    expect(world.fires[0].arrived).toBeNull();
    world.fires[0].out = true;
    expect(run(1).trips[0].phase).toBe('back');
    expect(run(15).trips.filter((trip) => trip.kind === 'fire')).toEqual([]);
  });
  it('children walk to school and stay there', () => {
    home('a', 30);
    service('primarySchool', 'education', 36);
    run(0.1);
    expect(fun.send('school')).toBe(true);
    expect(run(40).trips.filter((trip) => trip.kind === 'school')).toEqual([]);
  });
  it('stand still while the game is paused, and there are never too many', () => {
    for (let i = 0; i < 6; i += 1) home(`h${i}`, 20 + i * 3);
    world.health = world.buildings.map((item) => ({ buildingId: item.id, sick: 2 })) as never;
    service('clinic', 'health', 50);
    run(0.1);
    fun.send('ambulance');
    const [before] = run(1).trips;
    expect(run(5, { running: false }).trips[0].at).toBe(before.at);
    let most = 0;
    for (let i = 0; i < 60; i += 1) most = Math.max(most, run(1).trips.length);
    expect(most).toBeLessThanOrEqual(RULES.trips.most);
  });
  it('are not stopped by a house that is gone halfway', () => {
    home('a', 40);
    service('fireStation', 'fire', 20);
    world.fires = [{ buildingId: 'a', out: false }] as never;
    run(8);
    world.buildings = [];
    world.fires = [];
    expect(run(30).trips).toEqual([]);
  });
});

describe('people where there is something to do', () => {
  it('sit in the park and stand at the shops by day, and are gone at night', () => {
    service('park', 'parks', 30);
    service('tree', 'parks', 34);
    home('shop', 26, { typeId: 'shops' });
    expect(run(1.2).people).toBeGreaterThan(3);
    expect(run(1.2, { minute: 1400 }).people).toBe(0);
    expect(roadSide(world, world.buildings[0])).toBe('N');
  });
});

describe('money on the map', () => {
  it('floats up for a moment, at most a few at once', () => {
    for (let i = 0; i < 9; i += 1) fun.float('−800', false, 30 + i, 20);
    expect(run(0.2).floats).toBe(RULES.float.most);
    expect(run(2).floats).toBe(0);
  });
});

describe('Reduced motion', () => {
  it('shows none of it', () => {
    home('b', 30, { state: 'constructing', daysLeft: 1, floors: 5 });
    service('park', 'parks', 34);
    fun.float('−800', false, 30, 20);
    expect(run(3, { motion: false })).toEqual({ cranes: 0, trips: [], people: 0, sparks: 0, floats: 0 });
  });
});
