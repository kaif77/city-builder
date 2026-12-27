import { describe, expect, it } from 'vitest';
import { flatWorld, scenery } from '../test/worlds';
import {
  CARS,
  DRIVE,
  MSG_NO_ROAD,
  MSG_NO_SPOT,
  WALK,
  buildWalkCollider,
  carCamera,
  carDef,
  carSpot,
  createCar,
  createWalker,
  emptyInput,
  groundY,
  resetCar,
  roadFrameAt,
  speedometerKph,
  stepAmbient,
  stepCar,
  stepWalker,
  toggleCarCamera,
  topSpeedMs,
  walkBlocked,
  walkCamera,
  walkSpot,
  yieldsToPlayer,
  type AmbientWalker,
  type ExploreInput,
} from './explore';
import { makeRandom } from './vehicles';
import { CELL_METERS, type TerrainWorld } from './world';

/**
 * Walk and drive rules (`walk-mode.md` §3–§4 and §17, `drive-mode.md` §3–§4 and §17). The whole
 * file runs on small flat worlds so every case is a plain number: where a person or a car ends up.
 */

const M = CELL_METERS;

/** A straight street of road cells along z = row, from x0 to x1, as one road edge. */
function street(world: TerrainWorld, x0: number, x1: number, row: number, extra: Partial<{ profile: 'follow' | 'level'; levels: number[]; structure: 'bridge' | 'viaduct' | 'tunnel' | null }> = {}): void {
  const cells: number[] = [];
  for (let x = x0; x <= x1; x += 1) cells.push(world.cellIndex(x, row));
  const y = world.cellHeight(x0, row);
  world.roads.apply({
    addNodes: [
      { id: `a${row}-${x0}`, x: x0 * M, y, z: (row + 0.5) * M },
      { id: `b${row}-${x0}`, x: (x1 + 1) * M, y, z: (row + 0.5) * M },
    ],
    removeNodes: [],
    removeEdges: [],
    addEdges: [
      {
        id: `e${row}-${x0}`,
        from: `a${row}-${x0}`,
        to: `b${row}-${x0}`,
        typeId: 'street',
        curve: null,
        profile: extra.profile ?? 'follow',
        levels: extra.levels ?? [],
        structure: extra.structure ?? null,
        surface: 'asphalt',
        sideL: 'auto',
        sideR: 'auto',
        builtDay: 1,
        cells,
      },
    ],
  });
}

function input(partial: Partial<ExploreInput>): ExploreInput {
  return { ...emptyInput(), ...partial };
}

/** Run a walker for `seconds` of frames at 60 Hz with the same input each frame. */
function walkFor(world: TerrainWorld, walker: ReturnType<typeof createWalker>, seconds: number, inp: ExploreInput): void {
  const collider = buildWalkCollider(world);
  for (let i = 0; i < seconds * 60; i += 1) stepWalker(world, collider, walker, { ...inp }, 1 / 60);
}

function driveFor(world: TerrainWorld, car: ReturnType<typeof createCar>, seconds: number, inp: ExploreInput, assist = false): void {
  for (let i = 0; i < seconds * 60; i += 1) stepCar(world, car, { ...inp }, 1 / 60, assist);
}

describe('walk: entering (walk-mode.md §3)', () => {
  it('a map with no road at all says "Build a street first"', () => {
    const world = flatWorld({ size: 16 });
    expect(walkSpot(world, null)).toEqual({ ok: false, reasonKey: MSG_NO_ROAD });
    expect(walkSpot(world, { x: 4, z: 4 })).toEqual({ ok: false, reasonKey: MSG_NO_ROAD });
    expect(MSG_NO_ROAD).toBe('msg.walk.noRoad');
  });

  it('starts on a street cell and faces along it', () => {
    const world = flatWorld({ size: 16 });
    street(world, 2, 12, 5);
    const spot = walkSpot(world, { x: 6, z: 5 });
    expect(spot).toMatchObject({ ok: true, x: 6.5 * M, z: 5.5 * M });
    if (spot.ok) expect(Math.abs(Math.sin(spot.yaw))).toBeCloseTo(1, 5);
  });

  it('water under the pointer is refused with "Pick a street or path"', () => {
    const world = flatWorld({ size: 16, water: [{ x: 8, z: 8 }] });
    street(world, 2, 12, 5);
    expect(walkSpot(world, { x: 8, z: 8 })).toEqual({ ok: false, reasonKey: MSG_NO_SPOT });
    expect(MSG_NO_SPOT).toBe('msg.walk.noSpot');
  });

  it('a building under the pointer is refused', () => {
    const world = flatWorld({ size: 16 });
    street(world, 2, 12, 5);
    world.addBuildingCell(9, 9);
    expect(walkSpot(world, { x: 9, z: 9 })).toEqual({ ok: false, reasonKey: MSG_NO_SPOT });
  });

  it('open grass that is not a street or a path is refused; a painted path is allowed', () => {
    const world = flatWorld({ size: 16 });
    street(world, 2, 12, 5);
    expect(walkSpot(world, { x: 9, z: 10 })).toMatchObject({ ok: false, reasonKey: MSG_NO_SPOT });
    world.surfaces = new Uint8Array(world.size * world.size);
    world.surfaces[world.cellIndex(9, 10)] = 3;
    expect(walkSpot(world, { x: 9, z: 10 })).toMatchObject({ ok: true });
  });

  it('with no pointer it starts on the street nearest the city start', () => {
    const world = flatWorld({ size: 16 });
    street(world, 2, 12, 5);
    const spot = walkSpot(world, null);
    expect(spot.ok).toBe(true);
    if (spot.ok) expect(Math.floor(spot.z / M)).toBe(5);
  });
});

describe('walk: moving and colliding (walk-mode.md §2, §17)', () => {
  it('walks forward at walking pace and faster when running', () => {
    const world = flatWorld({ size: 24 });
    street(world, 1, 22, 10);
    const walk = createWalker(world, { x: 3 * M, z: 10.5 * M, yaw: Math.PI / 2 });
    walk.camYaw = Math.PI / 2;
    walkFor(world, walk, 2, input({ moveY: 1 }));
    expect(walk.x - 3 * M).toBeCloseTo(WALK.walkSpeed * 2, 0);
    const run = createWalker(world, { x: 3 * M, z: 10.5 * M, yaw: Math.PI / 2 });
    run.camYaw = Math.PI / 2;
    walkFor(world, run, 2, input({ moveY: 1, run: true }));
    expect(run.x - 3 * M).toBeCloseTo(WALK.runSpeed * 2, 0);
  });

  it('a right-hand key walks to the right of the way the camera faces', () => {
    const world = flatWorld({ size: 24 });
    street(world, 1, 22, 10);
    const walker = createWalker(world, { x: 6 * M, z: 10.5 * M, yaw: 0 });
    walker.camYaw = 0; // looking along +z, so right is -x
    walkFor(world, walker, 0.5, input({ moveX: 1 }));
    expect(walker.x).toBeLessThan(6 * M);
  });

  it('stops at a building: the player cannot walk through it', () => {
    const world = flatWorld({ size: 24 });
    street(world, 1, 22, 10);
    world.addBuildingCell(12, 10);
    // Walk along the street towards the building cell, which blocks (the street continues below it).
    const walker = createWalker(world, { x: 8 * M, z: 10.5 * M, yaw: Math.PI / 2 });
    walker.camYaw = Math.PI / 2;
    // The building cell sits on the street row here, so the road cell stays walkable: put it beside instead.
    world.removeBuildingCell(12, 10);
    world.addBuildingCell(12, 11);
    const sideways = createWalker(world, { x: 12.5 * M, z: 10.5 * M, yaw: 0 });
    sideways.camYaw = 0; // +z, straight into the building on the next row
    walkFor(world, sideways, 3, input({ moveY: 1 }));
    expect(sideways.z).toBeLessThan(11 * M);
    expect(Math.floor(sideways.z / M)).toBe(10);
    expect(walkBlocked(world, buildWalkCollider(world), 12.5 * M, 11.5 * M)).toBe(true);
  });

  it('slides along a wall instead of stopping dead', () => {
    const world = flatWorld({ size: 24 });
    street(world, 1, 22, 10);
    world.addBuildingCell(12, 11);
    const walker = createWalker(world, { x: 12.5 * M, z: 10.5 * M, yaw: 0 });
    // Aim diagonally: +z into the wall and +x along it.
    walker.camYaw = Math.PI / 4;
    walkFor(world, walker, 1, input({ moveY: 1 }));
    expect(walker.x).toBeGreaterThan(12.5 * M + 1);
    expect(walker.z).toBeLessThan(11 * M);
  });

  it('does not walk into water: the water edge is a wall', () => {
    const world = flatWorld({ size: 24, water: [{ x: 10, z: 11 }] });
    street(world, 1, 22, 10);
    const walker = createWalker(world, { x: 10.5 * M, z: 10.5 * M, yaw: 0 });
    walker.camYaw = 0;
    walkFor(world, walker, 3, input({ moveY: 1 }));
    expect(walker.z).toBeLessThan(11 * M);
  });

  it('is stopped by a tree trunk and by a prop', () => {
    const world = flatWorld({ size: 24, trees: [{ x: 6.5, z: 11.1, height: 1, variant: 0 }] });
    street(world, 1, 22, 10);
    world.decor.push({ id: 'd1', cardId: 'bench', x: 14, z: 11 });
    const collider = buildWalkCollider(world);
    expect(walkBlocked(world, collider, 6.5 * M, 11.1 * M)).toBe(true);
    expect(walkBlocked(world, collider, 14.5 * M, 11.5 * M)).toBe(true);
    expect(walkBlocked(world, collider, 3.5 * M, 10.5 * M)).toBe(false);
  });

  it('the edge of the map is a wall', () => {
    const world = flatWorld({ size: 16 });
    street(world, 0, 15, 8);
    const walker = createWalker(world, { x: 1 * M, z: 8.5 * M, yaw: -Math.PI / 2 });
    walker.camYaw = -Math.PI / 2;
    walkFor(world, walker, 8, input({ moveY: 1 }));
    expect(walker.x).toBeGreaterThan(0);
  });

  it('is not blocked by a street on a bridge over water', () => {
    const world = flatWorld({ size: 24, water: [{ x: 10, z: 10 }, { x: 11, z: 10 }] });
    street(world, 1, 22, 10, { profile: 'level', levels: [12, 12], structure: 'bridge' });
    const walker = createWalker(world, { x: 9 * M, z: 10.5 * M, yaw: Math.PI / 2 });
    walker.camYaw = Math.PI / 2;
    walkFor(world, walker, 10, input({ moveY: 1 }));
    expect(walker.x).toBeGreaterThan(12 * M);
    expect(walker.y).toBeCloseTo(12, 1);
  });

  it('walks a tunnel on its sidewalks only', () => {
    const world = flatWorld({ size: 24 });
    street(world, 1, 22, 10, { structure: 'tunnel' });
    const collider = buildWalkCollider(world);
    const lane = 10.5 * M; // the road's centre line
    expect(walkBlocked(world, collider, 8 * M, lane)).toBe(true);
    expect(walkBlocked(world, collider, 8 * M, lane + WALK.tunnelSidewalkMeters + 1.5)).toBe(false);
  });
});

describe('walk: falls, stuck and the camera (walk-mode.md §4, §15)', () => {
  it('walking off a cliff respawns at the last safe point', () => {
    // A tall step: every corner from z = 12 on is 20 m lower than the street's plateau.
    const world = flatWorld({ size: 24, height: 30, bumps: (_x, z) => (z >= 12 ? -20 : 0) });
    street(world, 1, 22, 10);
    const walker = createWalker(world, { x: 6.5 * M, z: 10.5 * M, yaw: 0 });
    walker.camYaw = 0;
    // Stand still long enough to bank a safe point, then walk off the edge.
    walkFor(world, walker, 1, input({}));
    walkFor(world, walker, 5, input({ moveY: 1 }));
    expect(walker.eventCount).toBeGreaterThan(0);
    expect(walker.lastEvent).toBe('fell');
    expect(walker.z).toBeLessThan(12 * M);
  });

  it('five seconds against a wall teleports to the nearest street', () => {
    const world = flatWorld({ size: 24 });
    street(world, 1, 22, 10);
    world.addBuildingCell(12, 14);
    world.addBuildingCell(11, 14);
    world.addBuildingCell(13, 14);
    // Start on open grass beside the wall with the street a few cells away, walking into the wall.
    const walker = createWalker(world, { x: 12.5 * M, z: 13.94 * M, yaw: 0 });
    walker.camYaw = 0;
    walkFor(world, walker, WALK.stuckSeconds - 0.5, input({ moveY: 1 }));
    expect(walker.lastEvent).toBeNull();
    walkFor(world, walker, 1, input({ moveY: 1 }));
    expect(walker.lastEvent).toBe('stuck');
    expect(Math.floor(walker.z / M)).toBe(10);
  });

  it('standing still never counts as stuck', () => {
    const world = flatWorld({ size: 24 });
    street(world, 1, 22, 10);
    const walker = createWalker(world, { x: 6.5 * M, z: 10.5 * M, yaw: 0 });
    walkFor(world, walker, 12, input({}));
    expect(walker.lastEvent).toBeNull();
  });

  it('the camera sits behind the character; comfort mode widens the view and drops the bob', () => {
    const world = flatWorld({ size: 24 });
    street(world, 1, 22, 10);
    const walker = createWalker(world, { x: 6.5 * M, z: 10.5 * M, yaw: 0 });
    walker.camYaw = 0;
    walker.speed = 3;
    const normal = walkCamera(walker, false);
    expect(normal.z).toBeLessThan(walker.z);
    expect(normal.fov).toBe(WALK.camera.fov);
    const comfy = walkCamera(walker, true);
    expect(comfy.fov).toBe(WALK.camera.comfortFov);
    expect(comfy.fov).toBeGreaterThan(normal.fov);
    walker.phase = Math.PI / 4;
    const bobbing = walkCamera(walker, false).y;
    const steady = walkCamera(walker, true).y;
    expect(bobbing).not.toBeCloseTo(steady, 3);
    walker.speed = 0;
    expect(walkCamera(walker, false).y).toBeCloseTo(steady, 6);
  });

  it('mouse look turns the camera and clamps the pitch', () => {
    const world = flatWorld({ size: 24 });
    street(world, 1, 22, 10);
    const walker = createWalker(world, { x: 6.5 * M, z: 10.5 * M, yaw: 0 });
    const collider = buildWalkCollider(world);
    stepWalker(world, collider, walker, input({ lookX: 0.5, lookY: 9 }), 1 / 60);
    expect(walker.camYaw).toBeCloseTo(-0.5, 5);
    expect(walker.camPitch).toBe(WALK.camera.pitchMax);
    stepWalker(world, collider, walker, input({ lookY: -9 }), 1 / 60);
    expect(walker.camPitch).toBe(WALK.camera.pitchMin);
  });
});

describe('walk: ambient people (walk-mode.md §2)', () => {
  it('fills up near the player, on street cells, and keeps to them', () => {
    const world = flatWorld({ size: 40 });
    street(world, 1, 38, 20);
    street(world, 1, 38, 24);
    const list: AmbientWalker[] = [];
    const rand = makeRandom(5);
    const player = { x: 20 * M, z: 21 * M };
    for (let i = 0; i < 600; i += 1) stepAmbient(world, list, player, 1 / 30, rand);
    expect(list.length).toBeGreaterThan(0);
    expect(list.length).toBeLessThanOrEqual(WALK.ambient.count);
    for (const walker of list) {
      expect(world.roadCells.has(world.cellIndex(Math.floor(walker.x / M), Math.floor(walker.z / M)))).toBe(true);
    }
  });

  it('is decoration only: it changes nothing in the world', () => {
    const world = flatWorld({ size: 40 });
    street(world, 1, 38, 20);
    const before = { population: world.population, treasury: world.treasury, revision: world.revision };
    const list: AmbientWalker[] = [];
    const rand = makeRandom(2);
    for (let i = 0; i < 100; i += 1) stepAmbient(world, list, { x: 20 * M, z: 20 * M }, 1 / 30, rand);
    expect({ population: world.population, treasury: world.treasury, revision: world.revision }).toEqual(before);
  });

  it('a map with no street has nobody strolling', () => {
    const world = flatWorld({ size: 16 });
    const list: AmbientWalker[] = [];
    stepAmbient(world, list, { x: 40, z: 40 }, 0.05, makeRandom(1));
    expect(list).toHaveLength(0);
  });
});

describe('drive: the six cars (drive-mode.md §19)', () => {
  it('has the approved six cars with the approved top speeds', () => {
    expect(CARS.map((car) => [car.id, car.topKph])).toEqual([
      ['hatchback', 150],
      ['sedan', 170],
      ['suv', 160],
      ['sports', 240],
      ['van', 130],
      ['pickup', 150],
    ]);
  });

  it('every car reuses a drawn vehicle mesh kind', () => {
    for (const car of CARS) {
      expect(['hatchback', 'sedan', 'suv', 'sports', 'van', 'truck']).toContain(car.kind);
    }
  });

  it('an unknown car id falls back to the sedan', () => {
    expect(carDef('nonsense').id).toBe('sedan');
    expect(carDef(null).id).toBe('sedan');
  });

  it('the sports car is fastest and the van slowest', () => {
    const speeds = CARS.map((car) => topSpeedMs(car));
    expect(topSpeedMs(carDef('sports'))).toBe(Math.max(...speeds));
    expect(topSpeedMs(carDef('van'))).toBe(Math.min(...speeds));
  });
});

describe('drive: entering (drive-mode.md §3)', () => {
  it('no road at all is "Build a street first"', () => {
    const world = flatWorld({ size: 16 });
    expect(carSpot(world)).toEqual({ ok: false, reasonKey: MSG_NO_ROAD });
  });

  it('a map with only people-only paving has no drivable road', () => {
    const world = flatWorld({ size: 16 });
    street(world, 2, 12, 5);
    for (const edge of world.roads.edges.values()) edge.typeId = 'pedestrian';
    expect(carSpot(world).ok).toBe(false);
  });

  it('spawns on a road and faces along it', () => {
    const world = flatWorld({ size: 16 });
    street(world, 2, 12, 5);
    const spot = carSpot(world);
    expect(spot.ok).toBe(true);
    if (spot.ok) {
      expect(Math.floor(spot.z / M)).toBe(5);
      expect(Math.abs(Math.sin(spot.yaw))).toBeCloseTo(1, 5);
    }
  });

  it('a spawn on a bridge edge is moved to the nearest plain road', () => {
    const world = flatWorld({ size: 24 });
    street(world, 8, 14, 10, { profile: 'level', levels: [14, 14], structure: 'bridge' });
    street(world, 1, 7, 10);
    const spot = carSpot(world, { x: 11, z: 10 });
    expect(spot.ok).toBe(true);
    if (spot.ok) expect(spot.x / M).toBeLessThan(8);
  });

  it('a car put at the end of a street faces along the road, not into the wall', () => {
    const world = flatWorld({ size: 24 });
    street(world, 2, 12, 5);
    // The cell nearest the city start is the street's east end: its edge points east, off the road.
    world.start.x = 12;
    world.start.z = 5;
    const spot = carSpot(world);
    expect(spot.ok).toBe(true);
    if (spot.ok) expect(Math.sin(spot.yaw)).toBeLessThan(0);
  });

  it('a bridge alone still gives a spawn (the only road there is)', () => {
    const world = flatWorld({ size: 24 });
    street(world, 8, 14, 10, { profile: 'level', levels: [14, 14], structure: 'bridge' });
    expect(carSpot(world, { x: 11, z: 10 }).ok).toBe(true);
  });
});

describe('drive: the kinematic follower (drive-mode.md §2, §17)', () => {
  function straight(): { world: TerrainWorld; car: ReturnType<typeof createCar> } {
    const world = flatWorld({ size: 40 });
    street(world, 1, 38, 20);
    const car = createCar(world, { x: 4 * M, z: 20.5 * M, yaw: Math.PI / 2 }, 'sedan', 0xff0000);
    return { world, car };
  }

  it('accelerates towards the top speed and never beyond it', () => {
    const { world, car } = straight();
    driveFor(world, car, 6, input({ moveY: 1 }));
    expect(car.speed).toBeGreaterThan(5);
    expect(car.speed).toBeLessThanOrEqual(topSpeedMs(carDef('sedan')) + 1e-6);
    expect(speedometerKph(topSpeedMs(carDef('sedan')))).toBe(170);
  });

  it('Space brakes to a stop; letting go coasts down', () => {
    const { world, car } = straight();
    driveFor(world, car, 2, input({ moveY: 1 }));
    const fast = car.speed;
    driveFor(world, car, 0.5, input({ brake: true }));
    expect(car.speed).toBeLessThan(fast);
    driveFor(world, car, 3, input({ brake: true }));
    expect(car.speed).toBe(0);
    driveFor(world, car, 2, input({ moveY: 1 }));
    const going = car.speed;
    driveFor(world, car, 1, input({}));
    expect(car.speed).toBeLessThan(going);
  });

  it('reverses slowly', () => {
    const { world, car } = straight();
    driveFor(world, car, 2, input({ moveY: -1 }));
    expect(car.speed).toBeLessThan(0);
    expect(Math.abs(car.speed)).toBeLessThanOrEqual((DRIVE.reverseKph * DRIVE.speedScale) / 3.6 + 1e-6);
  });

  it('steering turns the car, and not when it stands still', () => {
    const { world, car } = straight();
    const yaw = car.yaw;
    driveFor(world, car, 1, input({ moveX: 1 }));
    expect(car.yaw).toBeCloseTo(yaw, 5);
    driveFor(world, car, 2, input({ moveY: 1 }));
    const before = car.yaw;
    stepCar(world, car, input({ moveX: 1, moveY: 1 }), 0.1);
    expect(car.yaw).toBeLessThan(before);
  });

  it('is held on the road: driving at the verge slides, then stops, and never leaves the cells', () => {
    const { world, car } = straight();
    car.yaw = 0; // +z, off the one-cell-wide street
    driveFor(world, car, 6, input({ moveY: 1 }));
    expect(Math.floor(car.z / M)).toBe(20);
    expect(car.falling).toBeNull();
  });

  it('turns back at the edge of the map', () => {
    const world = flatWorld({ size: 16 });
    street(world, 0, 15, 8);
    const car = createCar(world, { x: 10 * M, z: 8.5 * M, yaw: Math.PI / 2 }, 'sports', 0xff0000);
    driveFor(world, car, 12, input({ moveY: 1 }));
    expect(car.eventCount).toBeGreaterThan(0);
    expect(car.x).toBeLessThan(16 * M);
    expect(car.x).toBeGreaterThan(0);
  });

  it('after the edge turn it faces back into the map', () => {
    const world = flatWorld({ size: 16 });
    street(world, 0, 15, 8);
    const car = createCar(world, { x: 14 * M, z: 8.5 * M, yaw: Math.PI / 2 }, 'sedan', 0xff0000);
    let turned = false;
    for (let i = 0; i < 60 * 10 && !turned; i += 1) {
      stepCar(world, car, input({ moveY: 1 }), 1 / 60);
      turned = car.lastEvent === 'edge';
    }
    expect(turned).toBe(true);
    expect(Math.sin(car.yaw)).toBeLessThan(0);
  });

  it('follows a bridge deck: its height is the deck, not the water below', () => {
    const world = flatWorld({ size: 40, water: [{ x: 18, z: 20 }, { x: 19, z: 20 }, { x: 20, z: 20 }] });
    street(world, 1, 38, 20, { profile: 'level', levels: [16, 16], structure: 'bridge' });
    expect(groundY(world, 19.5 * M, 20.5 * M)).toBeCloseTo(16, 3);
    const car = createCar(world, { x: 14 * M, z: 20.5 * M, yaw: Math.PI / 2 }, 'suv', 0xff0000);
    driveFor(world, car, 8, input({ moveY: 1 }));
    expect(car.x).toBeGreaterThan(21 * M);
    expect(car.falling).toBeNull();
    expect(car.y).toBeCloseTo(16.15, 0);
  });

  it('follows a viaduct slope: the pitch is up on a climb', () => {
    const world = flatWorld({ size: 40 });
    street(world, 1, 38, 20, { profile: 'level', levels: [10, 40], structure: 'viaduct' });
    const car = createCar(world, { x: 8 * M, z: 20.5 * M, yaw: Math.PI / 2 }, 'sedan', 0xff0000);
    driveFor(world, car, 2, input({ moveY: 1 }));
    expect(car.pitch).toBeGreaterThan(0);
    expect(car.y).toBeGreaterThan(10);
    expect(car.falling).toBeNull();
  });

  it('drives through a tunnel along its own level without falling', () => {
    const world = flatWorld({ size: 40, height: 30 });
    street(world, 1, 38, 20, { profile: 'level', levels: [18, 18], structure: 'tunnel' });
    const car = createCar(world, { x: 6 * M, z: 20.5 * M, yaw: Math.PI / 2 }, 'van', 0xff0000);
    driveFor(world, car, 10, input({ moveY: 1 }));
    expect(car.x).toBeGreaterThan(20 * M);
    expect(car.falling).toBeNull();
    expect(car.y).toBeLessThan(25);
  });

  it('drives over a slope along the ground', () => {
    const world = flatWorld({ size: 40, bumps: (x) => x * 0.8 });
    street(world, 1, 38, 20);
    const car = createCar(world, { x: 4 * M, z: 20.5 * M, yaw: Math.PI / 2 }, 'hatchback', 0xff0000);
    driveFor(world, car, 5, input({ moveY: 1 }));
    expect(car.x).toBeGreaterThan(10 * M);
    expect(car.y).toBeGreaterThan(world.heightAt(4, 20.5));
  });

  it('every one of the six cars drives a plain street without sticking', () => {
    for (const def of CARS) {
      const world = flatWorld({ size: 40 });
      street(world, 1, 38, 20);
      const car = createCar(world, { x: 4 * M, z: 20.5 * M, yaw: Math.PI / 2 }, def.id, 0xff0000);
      driveFor(world, car, 5, input({ moveY: 1 }));
      expect(car.x, def.id).toBeGreaterThan(6 * M);
    }
  });

  it('assisted steering pulls a drifting car back along the road', () => {
    const world = flatWorld({ size: 40 });
    street(world, 1, 38, 20);
    const a = createCar(world, { x: 4 * M, z: 20.5 * M, yaw: Math.PI / 2 + 0.3 }, 'sedan', 0xff0000);
    const b = createCar(world, { x: 4 * M, z: 20.5 * M, yaw: Math.PI / 2 + 0.3 }, 'sedan', 0xff0000);
    driveFor(world, a, 1.5, input({ moveY: 1 }), true);
    driveFor(world, b, 1.5, input({ moveY: 1 }), false);
    expect(Math.abs(a.yaw - Math.PI / 2)).toBeLessThan(Math.abs(b.yaw - Math.PI / 2));
  });
});

describe('drive: falls, resets and the cameras (drive-mode.md §4, §17)', () => {
  it('a car whose road is removed drops and is put back after three seconds', () => {
    const world = flatWorld({ size: 40 });
    street(world, 1, 20, 20);
    street(world, 21, 38, 20);
    const car = createCar(world, { x: 6 * M, z: 20.5 * M, yaw: Math.PI / 2 }, 'sedan', 0xff0000);
    driveFor(world, car, 1, input({ moveY: 1 }));
    // The cell under the car is demolished.
    for (const id of [...world.roads.edges.keys()]) {
      const edge = world.roads.edges.get(id);
      if (edge) {
        const from = world.roads.nodes.get(edge.from);
        const to = world.roads.nodes.get(edge.to);
        if (from && to) world.roads.apply({ addNodes: [], removeNodes: [], removeEdges: [edge], addEdges: [] });
      }
    }
    for (const idx of [...world.roadCells]) world.roadCells.delete(idx);
    street(world, 30, 38, 20);
    driveFor(world, car, 0.2, input({}));
    expect(car.falling).not.toBeNull();
    driveFor(world, car, DRIVE.resetSeconds - 0.5, input({}));
    expect(car.falling).not.toBeNull();
    driveFor(world, car, 1, input({}));
    expect(car.falling).toBeNull();
    expect(car.lastEvent).toBe('fell');
    expect(world.roadCells.has(world.cellIndex(Math.floor(car.x / M), Math.floor(car.z / M)))).toBe(true);
    expect(car.speed).toBe(0);
  });

  it('R puts the car back on the last safe road, stopped', () => {
    const world = flatWorld({ size: 40 });
    street(world, 1, 38, 20);
    const car = createCar(world, { x: 4 * M, z: 20.5 * M, yaw: Math.PI / 2 }, 'sedan', 0xff0000);
    driveFor(world, car, 3, input({ moveY: 1 }));
    const away = car.x;
    resetCar(world, car);
    expect(car.speed).toBe(0);
    expect(car.x).toBeLessThan(away);
    expect(car.lastEvent).toBe('reset');
  });

  it('a car wedged with the throttle held is reset in three seconds', () => {
    const world = flatWorld({ size: 40 });
    street(world, 1, 38, 20);
    const car = createCar(world, { x: 4 * M, z: 20.5 * M, yaw: 0 }, 'sedan', 0xff0000);
    // Facing +z at the verge of a one-cell street, throttle held: it cannot move.
    car.z = 20.99 * M;
    driveFor(world, car, DRIVE.stuckSeconds - 0.5, input({ moveY: 1 }));
    expect(car.lastEvent).not.toBe('reset');
    for (let i = 0; i < 90 && car.lastEvent !== 'reset'; i += 1) stepCar(world, car, input({ moveY: 1 }), 1 / 60);
    expect(car.lastEvent).toBe('reset');
  });

  it('C switches between the chase and the bumper camera', () => {
    const world = flatWorld({ size: 40 });
    street(world, 1, 38, 20);
    const car = createCar(world, { x: 10 * M, z: 20.5 * M, yaw: Math.PI / 2 }, 'sedan', 0xff0000);
    expect(car.camera).toBe('chase');
    const chase = carCamera(car);
    expect(chase.x).toBeLessThan(car.x);
    expect(chase.fov).toBe(DRIVE.chase.fov);
    toggleCarCamera(car);
    expect(car.camera).toBe('bumper');
    const bumper = carCamera(car);
    expect(bumper.x).toBeGreaterThan(car.x);
    expect(bumper.fov).toBe(DRIVE.bumper.fov);
    toggleCarCamera(car);
    expect(car.camera).toBe('chase');
  });

  it('traffic gives way only near the player, and the player is optional', () => {
    expect(yieldsToPlayer(null, 0, 0)).toBe(false);
    expect(yieldsToPlayer({ x: 100, z: 100 }, 105, 100)).toBe(true);
    expect(yieldsToPlayer({ x: 100, z: 100 }, 100 + DRIVE.slowRadiusMeters + 5, 100)).toBe(false);
  });

  it('does not change the city: no money, no people, no revision', () => {
    const world = flatWorld({ size: 40 });
    street(world, 1, 38, 20);
    const before = { treasury: world.treasury, population: world.population, revision: world.revision };
    const car = createCar(world, { x: 4 * M, z: 20.5 * M, yaw: Math.PI / 2 }, 'sedan', 0xff0000);
    driveFor(world, car, 5, input({ moveY: 1, moveX: 0.2 }));
    const walker = createWalker(world, { x: 6 * M, z: 20.5 * M, yaw: 0 });
    walkFor(world, walker, 2, input({ moveY: 1 }));
    expect({ treasury: world.treasury, population: world.population, revision: world.revision }).toEqual(before);
  });
});

describe('road frames', () => {
  it('finds the edge under a point and its direction; nothing off a road', () => {
    const world = flatWorld({ size: 24 });
    street(world, 2, 12, 5);
    const frame = roadFrameAt(world, 6.5 * M, 5.5 * M);
    expect(frame).not.toBeNull();
    expect(frame?.dirX).toBeCloseTo(1, 5);
    expect(roadFrameAt(world, 6.5 * M, 9.5 * M)).toBeNull();
  });

  it('scenery blocks walking like a building does', () => {
    const world = flatWorld({ size: 24, scenery: [scenery('rock', 12, 11)] });
    street(world, 1, 22, 10);
    expect(walkBlocked(world, buildWalkCollider(world), 12.5 * M, 11.5 * M)).toBe(true);
  });
});
