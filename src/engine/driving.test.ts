import { beforeEach, describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import { CommandBus } from './commands';
import { junctionArms } from './junctionArms';
import { connector, exitsOf, headingAt, laneNet, laneOffsets, lightFor, linkPoint, loopThroughCells, type Link } from './laneNet';
import { planRoadShape, roadCommand } from './roads';
import { TRAFFIC_RULES } from './roadWalk';
import { resetTrafficCache } from './traffic';
import { controlCommand, setControl, type ControlType } from './trafficControl';
import { createVehicleSim, stepVehicles, vehiclePoses, type Vehicle, type VehicleSim } from './vehicles';
import type { TerrainWorld } from './world';
import { signalPosts } from '../render/signalMesh';

/** The visible cars' manners (owner request 2026-12-28): lanes, gaps, stop lines, right of way and lights. */

const DT = 1 / 30;
const seenAll = { zoom: 1, visible: () => true };

function road(world: TerrainWorld, typeId: string, from: [number, number], to: [number, number]): void {
  const plan = planRoadShape(world, typeId, { x: from[0], z: from[1] }, { x: to[0], z: to[1] }, {
    money: 1e7, mode: 'classic', residents: 50000, day: 1, shape: 'straight', snapAngle: false,
  });
  expect(plan.allowed, plan.reasonKey ?? '').toBe(true);
  new CommandBus().execute(roadCommand(world, plan)!);
}

/** Homes at one end of the road on row `z`, work at the other, so the traffic model sends people along it. */
function people(world: TerrainWorld, z = 30, count = 4000): void {
  const base = { nameKey: 'building.name.homes', form: 'house', zoneValue: 0, floors: 1, level: 1, state: 'built', builtDay: 1, daysLeft: 0, moveInLeft: 0, placedBy: 'growth', cardId: null, variant: 0, front: 'N', paid: 0, placedDay: 1, noSewageDays: 0, densityId: 'low' };
  const at = (id: string, x: number, typeId: string, residents: number, jobs: number) =>
    ({ ...base, id, typeId, x0: x, z0: z - 1, x1: x, z1: z - 1, cells: [{ x, z: z - 1 }], capacity: count, residents, jobs }) as unknown as BuildingRecord;
  world.buildings = [at('h', 7, 'homes', count, 0), at('w', 52, 'shops', 0, count)];
  world.population = count;
  resetTrafficCache();
}

/** Two roads crossing in the middle of a flat map. */
function crossing(a = 'street', b = 'street'): { world: TerrainWorld; node: string } {
  const world = flatWorld({ size: 64 });
  road(world, a, [6, 30], [54, 30]);
  road(world, b, [30, 6], [30, 54]);
  people(world);
  const node = [...world.roads.nodes.keys()].find((id) => world.roads.edgesAtNode(id).length === 4)!;
  expect(node).toBeDefined();
  return { world, node };
}

function control(world: TerrainWorld, node: string, type: ControlType, only?: (edgeId: string) => boolean): void {
  for (const edge of world.roads.edgesAtNode(node)) if (!only || only(edge.id)) setControl(world, node, edge.id, type);
}

function run(sim: VehicleSim, world: TerrainWorld, seconds: number, each?: () => void): void {
  for (let t = 0; t < seconds; t += DT) {
    stepVehicles(sim, world, DT, seenAll);
    each?.();
  }
}

/** Do two car bodies overlap on the ground? (Separating axis on two turned boxes.) */
function overlap(a: Vehicle, b: Vehicle, shrink = 0.2): boolean {
  if (Math.hypot(a.x - b.x, a.z - b.z) > (a.length + b.length) / 2 + 2) return false;
  const axes = [[a.dx, a.dz], [-a.dz, a.dx], [b.dx, b.dz], [-b.dz, b.dx]];
  const reach = (v: Vehicle, [x, z]: number[]) =>
    Math.abs(v.dx * x + v.dz * z) * (v.length / 2 - shrink) + Math.abs(-v.dz * x + v.dx * z) * (v.width / 2 - shrink);
  return axes.every((axis) => Math.abs((a.x - b.x) * axis[0] + (a.z - b.z) * axis[1]) < reach(a, axis) + reach(b, axis));
}

function overlaps(sim: VehicleSim): number {
  const cars = sim.vehicles.filter((v) => v.leaving === null && !v.arrived);
  let count = 0;
  for (let i = 0; i < cars.length; i += 1) for (let k = i + 1; k < cars.length; k += 1) if (overlap(cars[i], cars[k])) count += 1;
  return count;
}

beforeEach(() => resetTrafficCache());

describe('lanes', () => {
  it('a street has one lane each way, a wide road two, a one-way road all of its own', () => {
    expect(laneOffsets('street')).toHaveLength(1);
    for (const type of ['fourLane', 'boulevard', 'avenue', 'highway']) expect(laneOffsets(type)).toHaveLength(2);
    expect(laneOffsets('oneWay1')).toEqual([0]);
    expect(laneOffsets('oneWay2')).toEqual([2, -2]);
    expect(laneOffsets('pedestrian')).toEqual([]);
  });

  it('every lane is right of the middle and inside the road', () => {
    for (const type of ['street', 'curbParking', 'curbTrees', 'mainStreet', 'fourLane', 'boulevard', 'avenue', 'highway']) {
      for (const offset of laneOffsets(type)) {
        expect(offset).toBeGreaterThan(1);
        expect(offset).toBeLessThan(type.match(/our|oul|ave|high/) ? 7 : 3);
      }
    }
  });

  it('cars use both lanes of a wide road and always the right-hand side', () => {
    const world = flatWorld({ size: 64 });
    road(world, 'fourLane', [6, 30], [54, 30]);
    people(world);
    const sim = createVehicleSim(4);
    const used = new Set<number>();
    const middle = laneNet(world).links.values().next().value!.points[0].z;
    run(sim, world, 60, () => {
      for (const car of sim.vehicles) {
        if (car.crossing || car.leaving !== null) continue;
        used.add(car.lane);
        // z grows down the map: a car going right (dx > 0) keeps below the middle, one going left above it.
        expect(Math.sign(car.z - middle)).toBe(Math.sign(car.dx));
      }
    });
    expect([...used].sort()).toEqual([0, 1]);
  });

  it('nobody drives the wrong way down a one-way street', () => {
    const world = flatWorld({ size: 64 });
    road(world, 'street', [6, 20], [54, 20]);
    road(world, 'street', [6, 40], [54, 40]);
    road(world, 'oneWay2', [20, 20], [20, 40]);
    people(world, 20);
    const sim = createVehicleSim(4);
    let there = 0;
    run(sim, world, 90, () => {
      for (const car of sim.vehicles) {
        expect(car.link.wrongWay).toBe(false);
        if (car.link.typeId === 'oneWay2') there += 1;
      }
    });
    expect(there).toBeGreaterThan(50);
  });
});

describe('stop lines', () => {
  it('cars stop short of the painted crosswalk on every arm', () => {
    for (const [a, b] of [['street', 'street'], ['avenue', 'street'], ['fourLane', 'boulevard']]) {
      const { world, node } = crossing(a, b);
      const arms = junctionArms(world, node);
      for (const link of laneNet(world).nodes.get(node)!.inward) {
        const arm = arms.find((item) => item.edge.id === link.edgeId)!;
        expect(arm.band).not.toBeNull();
        expect(link.length - link.end).toBeGreaterThan(arm.band!.end);
        expect(link.length - link.end).toBeLessThan(arm.band!.end + 1);
      }
    }
  });
});

describe('traffic lights', () => {
  it('crossing arms are never open together, each gets its turn, and the cycle is 30 seconds', () => {
    const { world, node } = crossing();
    control(world, node, 'signal');
    const arms = laneNet(world).nodes.get(node)!.inward;
    const across = arms.filter((link) => link.phase === 0);
    const along = arms.filter((link) => link.phase === 1);
    expect([across.length, along.length]).toEqual([2, 2]);
    const seen = new Set<string>();
    for (let t = 0; t < 60; t += 0.1) {
      const one = lightFor(across[0], t);
      const two = lightFor(along[0], t);
      seen.add(`${one}/${two}`);
      expect(one === 'red' || two === 'red').toBe(true);
      expect(lightFor(across[1], t)).toBe(one);
      expect(lightFor(across[0], t + TRAFFIC_RULES.controls.signalCycleSeconds)).toBe(one);
    }
    expect([...seen].sort()).toEqual(['amber/red', 'green/red', 'red/amber', 'red/green', 'red/red']);
  });

  it('one light stands at the right-hand kerb of each signalled arm, facing its cars', () => {
    const { world, node } = crossing('avenue', 'street');
    expect(signalPosts(laneNet(world))).toHaveLength(0);
    control(world, node, 'signal');
    const posts = signalPosts(laneNet(world));
    expect(posts).toHaveLength(4);
    for (const post of posts) {
      const car = linkPoint(post.link, post.link.end, post.link.lanes[0]);
      const facing = { x: Math.sin(post.yaw), z: Math.cos(post.yaw) };
      expect(facing.x * car.dx + facing.z * car.dz).toBeCloseTo(-1, 3);
      expect((post.x - car.x) * -car.dz + (post.z - car.z) * car.dx).toBeGreaterThan(1);
    }
  });

  it('an arm without a signal shows no light', () => {
    const { world, node } = crossing();
    for (const link of laneNet(world).nodes.get(node)!.inward) expect(lightFor(link, 3)).toBeNull();
  });

  it('nobody drives onto the junction on red, and cars do queue and then go', () => {
    const { world, node } = crossing('avenue', 'street');
    control(world, node, 'signal');
    const sim = createVehicleSim(8);
    const inside = new Set<number>();
    let queued = 0;
    let crossed = 0;
    run(sim, world, 150, () => {
      const lines = new Map<string, number>();
      for (const car of sim.vehicles) {
        if (car.crossing?.node.id === node) {
          if (!inside.has(car.id)) {
            crossed += 1;
            // The nose crosses the line first, so the light may have just changed: it was not red a car's length ago.
            const light = lightFor(car.crossing.from, sim.time - 2);
            expect(light === 'red' && lightFor(car.crossing.from, sim.time) === 'red').toBe(false);
          }
          inside.add(car.id);
        } else {
          inside.delete(car.id);
          if (car.link.to.id === node && car.speed < 0.2) lines.set(car.link.id + car.lane, (lines.get(car.link.id + car.lane) ?? 0) + 1);
        }
      }
      queued = Math.max(queued, ...lines.values());
    });
    expect(crossed).toBeGreaterThan(20);
    expect(queued).toBeGreaterThanOrEqual(3);
  });

  it('the lights go when a junction is left with two arms', () => {
    const { world, node } = crossing();
    control(world, node, 'signal');
    const [a, b] = world.roads.edgesAtNode(node);
    world.roads.apply({ addNodes: [], removeNodes: [], addEdges: [], removeEdges: [a, b] });
    for (const link of laneNet(world).nodes.get(node)!.inward) expect(lightFor(link, 3)).toBeNull();
    expect(signalPosts(laneNet(world))).toHaveLength(0);
  });

  it('taking the signal away and undoing it both change what the cars see', () => {
    const { world, node } = crossing();
    world.treasury = 5000;
    const edge = world.roads.edgesAtNode(node)[0];
    const lit = () => laneNet(world).nodes.get(node)!.inward.some((link) => link.control === 'signal');
    const bus = new CommandBus();
    expect(lit()).toBe(false);
    bus.execute(controlCommand(world, node, edge.id, 'signal'));
    expect(lit()).toBe(true);
    bus.undo();
    expect(lit()).toBe(false);
    expect(world.treasury).toBe(5000);
    bus.redo();
    expect(lit()).toBe(true);
  });
});

describe('gaps and junctions', () => {
  const layouts: Array<[string, () => { world: TerrainWorld; node: string }]> = [
    ['a plain crossing', () => crossing()],
    ['a wide road over a street', () => crossing('avenue', 'street')],
    ['two wide roads', () => crossing('fourLane', 'boulevard')],
    ['a crossing with lights', () => { const it = crossing('avenue', 'fourLane'); control(it.world, it.node, 'signal'); return it; }],
    ['a crossing with stop signs', () => { const it = crossing(); control(it.world, it.node, 'stop'); return it; }],
  ];
  it.each(layouts)('cars never drive through each other: %s', (_name, make) => {
    const { world, node } = make();
    const sim = createVehicleSim(12);
    let bad = 0;
    let frames = 0;
    let crossed = 0;
    const inside = new Set<number>();
    run(sim, world, 120, () => {
      frames += 1;
      bad += overlaps(sim);
      for (const car of sim.vehicles) {
        if (car.crossing?.node.id !== node) inside.delete(car.id);
        else if (!inside.has(car.id)) { inside.add(car.id); crossed += 1; }
      }
    });
    expect(sim.vehicles.length).toBeGreaterThan(20);
    expect(crossed).toBeGreaterThan(20);
    expect(bad / frames).toBeLessThan(0.02);
  });

  it('a busy grid keeps moving: no lasting gridlock', () => {
    const world = flatWorld({ size: 64 });
    for (const at of [10, 22, 34, 46]) road(world, 'street', [6, at], [54, at]);
    for (const at of [10, 22, 34, 46]) road(world, 'street', [at, 6], [at, 54]);
    people(world, 34, 8000);
    const sim = createVehicleSim(3);
    run(sim, world, 240);
    const before = new Map(sim.vehicles.map((car) => [car.id, car.driven]));
    run(sim, world, 40);
    const moved = sim.vehicles.filter((car) => before.has(car.id) && car.driven - before.get(car.id)! > 15).length;
    expect(before.size).toBeGreaterThan(80);
    expect(moved / before.size).toBeGreaterThan(0.7);
  });

  it('a car on the lower road waits for the higher one', () => {
    const { world, node } = crossing('avenue', 'street');
    const arms = laneNet(world).nodes.get(node)!.inward;
    expect(arms.filter((link) => link.minor).map((link) => link.typeId)).toEqual(['street', 'street']);
    const sim = createVehicleSim(8);
    const waits: Record<string, number[]> = { street: [], avenue: [] };
    const waited = new Map<number, { type: string; seconds: number }>();
    run(sim, world, 120, () => {
      for (const car of sim.vehicles) {
        const crossing = car.crossing?.node.id === node;
        if (!crossing && car.link.to.id === node) waited.set(car.id, { type: car.link.typeId, seconds: car.waited });
        const was = waited.get(car.id);
        if (crossing && was) {
          waits[was.type].push(was.seconds);
          waited.delete(car.id);
        }
      }
    });
    const mean = (list: number[]) => list.reduce((sum, value) => sum + value, 0) / list.length;
    expect(waits.street.length).toBeGreaterThan(5);
    expect(waits.avenue.length).toBeGreaterThan(waits.street.length);
    expect(mean(waits.street)).toBeGreaterThan(mean(waits.avenue) * 1.5);
    // But nobody is left standing for ever.
    expect(Math.max(...waits.street)).toBeLessThan(45);
  });

  it('every car comes to a stop at a stop sign first', () => {
    const { world, node } = crossing();
    control(world, node, 'stop');
    const sim = createVehicleSim(5);
    const slowest = new Map<number, number>();
    let checked = 0;
    run(sim, world, 90, () => {
      for (const car of sim.vehicles) {
        if (car.crossing?.node.id === node) {
          if (slowest.has(car.id)) { expect(slowest.get(car.id)).toBeLessThan(0.3); checked += 1; }
          slowest.delete(car.id);
        } else if (car.link.to.id === node && car.link.end - car.at < 12) {
          slowest.set(car.id, Math.min(slowest.get(car.id) ?? 99, car.speed));
        }
      }
    });
    expect(checked).toBeGreaterThan(8);
  });

  it('a no-left-turn sign takes the left turn away', () => {
    const { world, node } = crossing();
    const arm = () => laneNet(world).nodes.get(node)!.inward[0];
    expect(exitsOf(arm())).toHaveLength(3);
    setControl(world, node, arm().edgeId, 'noLeftTurn');
    expect(exitsOf(arm())).toHaveLength(2);
  });
});

describe('roundabouts', () => {
  function roundabout(): { world: TerrainWorld; node: string } {
    const made = crossing();
    made.world.roads.junctions.set(made.node, { nodeId: made.node, kind: 'roundabout', size: 'small', island: 'grass', builtCost: 0, builtDay: 1, controls: {} });
    made.world.roads.markChanged();
    resetTrafficCache();
    return made;
  }

  it('the way across goes round the island, against the clock', () => {
    const { world, node } = roundabout();
    const net = laneNet(world);
    const at = net.nodes.get(node)!;
    for (const from of at.inward) {
      for (const to of at.outward) {
        const path = connector(net, from, 0, to, 0);
        let turned = 0;
        path.points.forEach((point, i) => {
          expect(Math.hypot(point.x - at.x, point.z - at.z)).toBeGreaterThan(9);
          if (i === 0) return;
          const a = path.points[i - 1];
          turned += Math.atan2((a.x - at.x) * (point.z - at.z) - (a.z - at.z) * (point.x - at.x), (a.x - at.x) * (point.x - at.x) + (a.z - at.z) * (point.z - at.z));
        });
        expect(turned).toBeLessThan(0);
      }
    }
  });

  it('cars go round without driving through each other', () => {
    const { world, node } = roundabout();
    const sim = createVehicleSim(6);
    let bad = 0;
    let frames = 0;
    let most = 0;
    run(sim, world, 150, () => {
      frames += 1;
      bad += overlaps(sim);
      most = Math.max(most, sim.vehicles.filter((car) => car.crossing?.node.id === node).length);
    });
    expect(most).toBeGreaterThanOrEqual(3);
    expect(bad / frames).toBeLessThan(0.02);
  });
});

describe('when the roads change', () => {
  it('cars carry on when a new street cuts theirs in two', () => {
    const world = flatWorld({ size: 64 });
    road(world, 'street', [6, 30], [54, 30]);
    people(world);
    const sim = createVehicleSim(4);
    run(sim, world, 20);
    const before = new Map(sim.vehicles.map((car) => [car.id, { x: car.x, z: car.z }]));
    road(world, 'street', [30, 30], [30, 50]);
    resetTrafficCache();
    stepVehicles(sim, world, DT, seenAll);
    let kept = 0;
    for (const car of sim.vehicles) {
      const was = before.get(car.id);
      if (!was || car.leaving !== null) continue;
      kept += 1;
      expect(Math.hypot(car.x - was.x, car.z - was.z)).toBeLessThan(4);
      expect(laneNet(world).links.get(car.link.id)).toBe(car.link);
    }
    expect(kept).toBeGreaterThan(before.size * 0.7);
  });

  it('cars on a road that is bulldozed shrink away', () => {
    const { world } = crossing();
    const sim = createVehicleSim(4);
    run(sim, world, 10);
    world.roads.clear();
    world.roadCells.clear();
    resetTrafficCache();
    run(sim, world, 1);
    expect(sim.vehicles).toHaveLength(0);
  });
});

describe('buses', () => {
  it('a circle of tiles becomes a circle of lanes that joins up', () => {
    const { world } = crossing();
    const cells = [];
    for (let x = 12; x <= 30; x += 1) cells.push(world.cellIndex(x, 30));
    for (let z = 31; z <= 48; z += 1) cells.push(world.cellIndex(30, z));
    const loop = loopThroughCells(world, laneNet(world), [...cells, ...[...cells].reverse().slice(1)])!;
    expect(loop.length).toBeGreaterThanOrEqual(4);
    loop.forEach((link: Link, i) => expect(loop[(i + 1) % loop.length].from).toBe(link.to));
  });
});

describe('drawing', () => {
  it('a braking or standing car shows its brake lights, a car on its way does not', () => {
    const { world, node } = crossing();
    control(world, node, 'signal');
    const sim = createVehicleSim(2);
    let lit = 0;
    let dark = 0;
    run(sim, world, 40, () => {
      const cars = new Map(sim.vehicles.map((car) => [car.id, car]));
      for (const pose of vehiclePoses(world, sim, (x, z) => ({ x, z }), () => 0)) {
        if (cars.get(pose.id)!.speed === 0 && cars.get(pose.id)!.leaving === null) expect(pose.braking).toBe(true);
        if (pose.braking) lit += 1;
        else dark += 1;
      }
    });
    expect(lit).toBeGreaterThan(50);
    expect(dark).toBeGreaterThan(50);
  });

  it('a point on a lane faces the way the lane runs', () => {
    const { world } = crossing();
    for (const link of laneNet(world).links.values()) {
      const point = linkPoint(link, link.length / 2, link.lanes[0]);
      const heading = headingAt(link, true);
      expect(point.dx * heading.x + point.dz * heading.z).toBeGreaterThan(0.99);
    }
  });
});

describe('speed', () => {
  it('a thousand cars cost a small part of a frame', () => {
    const world = flatWorld({ size: 128 });
    for (let at = 8; at <= 120; at += 8) {
      road(world, 'street', [4, at], [124, at]);
      road(world, 'street', [at, 4], [at, 124]);
    }
    people(world, 64, 60000);
    const sim = createVehicleSim(3);
    for (let i = 0; i < 600; i += 1) stepVehicles(sim, world, 1 / 20, seenAll);
    expect(sim.vehicles.length).toBeGreaterThan(900);
    const times: number[] = [];
    for (let i = 0; i < 120; i += 1) {
      const start = performance.now();
      stepVehicles(sim, world, 1 / 60, seenAll);
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    // The middle frame, so a pause of the test machine does not count.
    console.info(`1,000 cars: ${times[60].toFixed(2)} ms a frame, slowest ${times[119].toFixed(2)}`);
    expect(times[60]).toBeLessThan(5);
  }, 60000);
});

describe('tight junctions (owner, 2026-12-30)', () => {
  // Two streets leave one side of a wide road close together: 27 and 45 degrees apart.
  it.each([['fourLane', 37], ['avenue', 37], ['fourLane', 42], ['street', 37]])('cars keep apart and get through: %s, slant to %d', (wide, x) => {
    const world = flatWorld({ size: 64 });
    road(world, wide, [6, 30], [54, 30]);
    road(world, 'street', [30, 30], [30, 54]);
    const slant = planRoadShape(world, 'street', { x: 30, z: 30 }, { x, z: x === 37 ? 44 : 42 }, { money: 1e7, mode: 'classic', residents: 50000, day: 1, shape: 'free', snapAngle: false });
    expect(slant.allowed, slant.reasonKey ?? '').toBe(true);
    new CommandBus().execute(roadCommand(world, slant)!);
    people(world);
    const node = [...world.roads.nodes.keys()].find((id) => world.roads.edgesAtNode(id).length === 4)!;
    expect(node).toBeDefined();
    for (const arm of junctionArms(world, node)) {
      const link = laneNet(world).nodes.get(node)!.inward.find((item) => item.edgeId === arm.edge.id)!;
      if (arm.band) expect(link.length - link.end).toBeGreaterThan(arm.band.end);
    }
    const sim = createVehicleSim(12);
    let bad = 0;
    let frames = 0;
    const crossed = new Set<number>();
    run(sim, world, 120, () => {
      frames += 1;
      bad += overlaps(sim);
      for (const car of sim.vehicles) if (car.crossing?.node.id === node) crossed.add(car.id);
    });
    expect(crossed.size).toBeGreaterThan(15);
    expect(bad / frames).toBeLessThan(0.02);
  });
});

describe('where a wide road narrows into a small one (owner, 2026-12-30)', () => {
  for (const wide of ['fourLane', 'avenue', 'boulevard']) {
    for (const small of ['street', 'oneWay1']) {
      it(`${wide} and ${small}: both lanes merge on the asphalt, nobody touches, everybody gets through`, () => {
        const world = flatWorld({ size: 64 });
        road(world, wide, [6, 30], [30, 30]);
        road(world, small, [30, 30], [54, 30]);
        people(world);
        const net = laneNet(world);
        const out = [...net.links.values()].find((link) => link.typeId === wide && link.to.arms === 2)!;
        const node = out.to;
        expect(out.length - out.end).toBeCloseTo(25);
        const sim = createVehicleSim(7);
        const merged = new Set<string>();
        let touching = 0;
        run(sim, world, 180, () => {
          touching += overlaps(sim);
          for (const car of sim.vehicles) {
            if (car.leaving !== null) continue;
            if (car.crossing && car.crossing.node === node && car.crossing.from === out) merged.add(`${car.id}/${car.crossing.fromLane}`);
            // The road narrows from the side away from the small road: its edge there, less half a car.
            const before = (node.x - car.x) / 24;
            const share = before >= 1 ? 0 : before <= 0 ? 1 : (1 - before) ** 2 * (1 + 2 * before);
            const from = 240 - 0.1;
            const to = 256 - 8 * share + 0.1;
            expect(car.z - car.width / 2, `${car.x},${car.z}`).toBeGreaterThan(from);
            expect(car.z + car.width / 2, `${car.x},${car.z}`).toBeLessThan(to);
          }
        });
        expect(touching).toBe(0);
        const lanes = [...merged].map((key) => key.split('/')[1]);
        expect(merged.size).toBeGreaterThan(8);
        expect(new Set(lanes)).toEqual(new Set(['0', '1']));
      });
    }
  }
});
