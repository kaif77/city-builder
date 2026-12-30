import { describe, expect, it } from 'vitest';
import { PEOPLE } from '../engine/crowd';
import { CommandBus } from '../engine/commands';
import { junctionArms } from '../engine/junctionArms';
import { planRoundabout, roundaboutCommand } from '../engine/junctions';
import { laneOffsets } from '../engine/laneNet';
import { bulldozeRoadCommand, planRoad, planRoadBulldoze, ROAD_TYPES, roadCommand, roadType } from '../engine/roads';
import type { TerrainWorld } from '../engine/world';
import { flatWorld } from '../test/worlds';
import type { Plant } from './nature';
import { hexToLinear, markingLines, pavementWidth, ROAD_LOOK, SURFACES, sideWidth, streetTreeSpots } from './roadLook';
import { buildRoadMesh, insideBand, roadRise, type RoadDetail } from './roadMesh';
import { ROAD_FINISH, type RoadFinish } from './roadSurface';
import type { MeshData } from './terrainMesh';

/** Better look, step 4: pavements, surfaces, paint, medians and street trees. */
const WIDEST = 2.5;
const RISE = ROAD_LOOK.kerb.heightMeters;

function build(world: TerrainWorld, typeId: string, a: [number, number], b: [number, number], surface?: string) {
  const plan = planRoad(world, typeId, { x: a[0], z: a[1] }, { x: b[0], z: b[1] }, {
    shape: 'straight', arcMid: null, profile: 'follow', levelOffset: 0, steepOverride: false, side: 'auto', snapAngle: false,
    money: null, mode: 'sandbox', residents: 99999, day: 1, surface: surface ?? 'asphalt',
  } as never);
  expect(plan.allowed, plan.reasonKey ?? '').toBe(true);
  const command = roadCommand(world, plan)!;
  new CommandBus().execute(command);
  return command;
}

const sandbox = (size = 64) => flatWorld({ size, mode: 'sandbox' });

/** Every triangle, in map metres, with what it is made of. */
function triangles(mesh: MeshData, world: TerrainWorld) {
  const half = (world.size * world.cellMeters) / 2;
  const at = (i: number) => ({ x: mesh.positions[i * 3] + half, y: mesh.positions[i * 3 + 1], z: mesh.positions[i * 3 + 2] + half });
  const out = [];
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const [a, b, c] = [mesh.indices[t], mesh.indices[t + 1], mesh.indices[t + 2]];
    out.push({ finish: mesh.road![a * 4], up: mesh.normals[a * 3 + 1] > 0.9, color: mesh.colors[a * 3], p: [at(a), at(b), at(c)] });
  }
  return out;
}

/** What is on top at a spot of the map. */
function topAt(mesh: MeshData, world: TerrainWorld, x: number, z: number) {
  let best: { y: number; finish: number; color: number } | null = null;
  for (const { finish, up, color, p: [a, b, c] } of triangles(mesh, world)) {
    if (!up) continue;
    const area = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
    if (Math.abs(area) < 1e-9) continue;
    const wa = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / area;
    const wb = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / area;
    if (wa < -1e-6 || wb < -1e-6 || wa + wb > 1 + 1e-6) continue;
    const y = wa * a.y + wb * b.y + (1 - wa - wb) * c.y;
    if (!best || y > best.y) best = { y, finish, color };
  }
  return best;
}

const has = (mesh: MeshData, finish: RoadFinish) => {
  for (let i = 0; i < mesh.road!.length; i += 4) if (mesh.road![i] === ROAD_FINISH[finish]) return true;
  return false;
};
const white = hexToLinear(ROAD_LOOK.markings.color)[0];
const paintSpots = (mesh: MeshData, world: TerrainWorld) =>
  triangles(mesh, world).filter((t) => t.finish === ROAD_FINISH.paint && Math.abs(t.color - white) < 1e-4).flatMap((t) => t.p);

describe('pavements', () => {
  it('leave room for the widest vehicle in the outer lane of every road type', () => {
    for (const type of ROAD_TYPES) {
      const lanes = laneOffsets(type.id);
      if (lanes.length === 0) continue;
      const outer = Math.max(...lanes.map(Math.abs)) + WIDEST / 2;
      expect(type.widthCells * 4 - pavementWidth(type), type.id).toBeGreaterThanOrEqual(outer - 1e-6);
    }
  });

  it('are wide enough for the people who walk on them, and missing where nobody walks', () => {
    for (const type of ROAD_TYPES) {
      if ((PEOPLE.noPavement as string[]).includes(type.id) || type.lanes <= 0) expect(pavementWidth(type), type.id).toBe(0);
      else expect(pavementWidth(type), type.id).toBeGreaterThanOrEqual(PEOPLE.edgeMeters + 0.2);
    }
    expect(sideWidth(roadType('highway')!)).toBe(ROAD_LOOK.kerb.widthMeters);
  });

  it.each(['high', 'low'] as RoadDetail[])('stand a kerb above the road on both sides (%s)', (detail) => {
    const world = sandbox(32);
    build(world, 'street', [4, 10], [20, 10]);
    const mesh = buildRoadMesh(world, detail);
    const middle = topAt(mesh, world, 100, 84 + 1.9)!;
    expect(middle.finish).toBe(ROAD_FINISH.asphalt);
    for (const z of [80.5, 87.5]) {
      const walk = topAt(mesh, world, 100, z)!;
      expect(walk.finish).toBe(ROAD_FINISH.pavement);
      expect(walk.y - middle.y).toBeCloseTo(RISE, 5);
    }
  });

  it('carry the people who stand on them, and the asphalt those who cross', () => {
    const world = sandbox(32);
    build(world, 'street', [4, 10], [20, 10]);
    const mesh = buildRoadMesh(world);
    for (const z of [80.5, 86, 87.5]) expect(world.surfaceHeightAt(100 / 8, z / 8) + roadRise(world, 100, z)).toBeCloseTo(topAt(mesh, world, 100, z)!.y, 1);
    expect(roadRise(world, 100, 120)).toBe(0);
  });

  it('go round every corner of a crossing without a gap, and leave the crossing open', () => {
    const world = sandbox();
    build(world, 'street', [4, 20], [36, 20]);
    build(world, 'street', [20, 4], [20, 36]);
    const mesh = buildRoadMesh(world);
    const c = 20.5 * 8;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        // Just inside the corner, on the diagonal: bare asphalt before this step.
        const corner = topAt(mesh, world, c + sx * 3.6, c + sz * 3.6)!;
        expect(corner.finish).toBe(ROAD_FINISH.pavement);
        expect(topAt(mesh, world, c + sx * 2.8, c + sz * 2.8)!.finish).toBe(ROAD_FINISH.asphalt);
      }
    }
    for (const [x, z] of [[c + 4, c], [c - 4, c], [c, c + 4], [c, c - 4]]) expect(topAt(mesh, world, x, z)!.finish).not.toBe(ROAD_FINISH.pavement);
  });

  it('are whole again after the side street is bulldozed', () => {
    const world = sandbox();
    build(world, 'street', [4, 20], [36, 20]);
    build(world, 'street', [20, 20], [20, 30]);
    const side = () => topAt(buildRoadMesh(world), world, 20.5 * 8, 20 * 8 + 7.5)!.finish;
    expect(side()).not.toBe(ROAD_FINISH.pavement);
    for (let z = 21; z <= 30; z += 1) {
      const command = bulldozeRoadCommand(world, planRoadBulldoze(world, { x: 20, z }, { day: 1, mode: 'sandbox' }));
      if (command) new CommandBus().execute(command);
    }
    expect(side()).toBe(ROAD_FINISH.pavement);
  });

  it('ring a roundabout, open where its roads come in', () => {
    const world = sandbox();
    build(world, 'street', [4, 20], [36, 20]);
    build(world, 'street', [20, 4], [20, 36]);
    const node = [...world.roads.nodes.values()].find((item) => world.roads.edgesAtNode(item.id).length === 4)!;
    const plan = planRoundabout(world, node.id, 'small', 'grass', { money: null, mode: 'sandbox', day: 1, residents: 99999 } as never);
    expect(plan.allowed, plan.reasonKey ?? '').toBe(true);
    new CommandBus().execute(roundaboutCommand(world, plan)!);
    const mesh = buildRoadMesh(world);
    const radius = ringRadius(mesh, world, node);
    const spot = (degrees: number) => topAt(mesh, world, node.x + Math.cos((degrees * Math.PI) / 180) * radius, node.z + Math.sin((degrees * Math.PI) / 180) * radius)!;
    for (const degrees of [45, 135, 225, 315]) expect(spot(degrees).finish, `${degrees}`).toBe(ROAD_FINISH.pavement);
    for (const degrees of [0, 90, 180, 270]) expect(spot(degrees).finish, `${degrees}`).not.toBe(ROAD_FINISH.pavement);
  });
});

/** The middle of the pavement round a roundabout, found by walking outwards on a diagonal. */
function ringRadius(mesh: MeshData, world: TerrainWorld, node: { x: number; z: number }): number {
  for (let r = 4; r < 30; r += 0.1) {
    if (topAt(mesh, world, node.x + r * Math.SQRT1_2, node.z + r * Math.SQRT1_2)?.finish === ROAD_FINISH.pavement) return r + 0.4;
  }
  throw new Error('no pavement round the roundabout');
}

describe('surfaces', () => {
  it.each(SURFACES.map((surface) => surface.id as RoadFinish))('%s is drawn as itself', (surface) => {
    const world = sandbox(32);
    build(world, 'street', [4, 10], [20, 10], surface);
    const mesh = buildRoadMesh(world);
    expect(topAt(mesh, world, 100, 86)!.finish).toBe(ROAD_FINISH[surface]);
    // Nobody paints lines on gravel or earth.
    expect(paintSpots(mesh, world).length > 0).toBe(surface !== 'gravel' && surface !== 'dirt');
  });

  it('a walking street is laid with slabs', () => {
    const world = sandbox(32);
    build(world, 'pedestrian', [4, 10], [20, 10]);
    expect(topAt(buildRoadMesh(world), world, 100, 84)!.finish).toBe(ROAD_FINISH.slabs);
  });

  it('gives every vertex its four numbers', () => {
    const world = sandbox(32);
    build(world, 'avenue', [4, 10], [20, 10]);
    const mesh = buildRoadMesh(world);
    expect(mesh.road!.length / 4).toBe(mesh.positions.length / 3);
    expect([...mesh.road!].every(Number.isFinite)).toBe(true);
  });
});

describe('paint', () => {
  it('puts a solid line between two directions, a dashed one between lanes, white sides on a motorway', () => {
    const kinds = (id: string) => markingLines(roadType(id)!, roadType(id)!.widthCells * 4).filter((line) => line.offsetMeters === 0).map((line) => line.kind);
    expect(kinds('street')).toEqual(['dash']);
    expect(kinds('fourLane')).toEqual(['solid']);
    expect(kinds('avenue')).toEqual(['median']);
    expect(markingLines(roadType('highway')!, 8).filter((line) => line.kind === 'solid')).toHaveLength(3);
  });

  it('draws the stop line only across the lanes that come in, behind the crossing', () => {
    const world = sandbox();
    build(world, 'street', [4, 20], [36, 20]);
    build(world, 'street', [20, 4], [20, 36]);
    const mesh = buildRoadMesh(world);
    const node = [...world.roads.nodes.values()].find((item) => world.roads.edgesAtNode(item.id).length === 4)!;
    for (const arm of junctionArms(world, node.id)) {
      const out = arm.band!.end + ROAD_LOOK.stopLine.gapMeters + ROAD_LOOK.stopLine.widthMeters / 2;
      const spot = (wide: number) => topAt(mesh, world, node.x + arm.dirX * out + arm.normalX * wide, node.z + arm.dirZ * out + arm.normalZ * wide)!.finish;
      expect(spot(-1.5)).toBe(ROAD_FINISH.paint);
      expect(spot(1.5)).toBe(ROAD_FINISH.asphalt);
    }
  });

  it('points the arrows of a one-way street the way it was drawn', () => {
    const widest = (a: [number, number], b: [number, number]) => {
      const world = sandbox();
      build(world, 'oneWay1', a, b);
      const heads = triangles(buildRoadMesh(world), world).filter((t) => t.finish === ROAD_FINISH.paint && Math.abs(t.color - white) < 1e-4)
        .filter((t) => Math.max(...t.p.map((p) => p.z)) - Math.min(...t.p.map((p) => p.z)) > 0.5);
      expect(heads.length).toBeGreaterThan(3);
      // The tip is the one corner on the middle of the road.
      return heads.map((t) => {
        const tip = t.p.find((p) => Math.abs(p.z - 20.5 * 8) < 0.01)!;
        return Math.sign(tip.x - t.p.find((p) => p !== tip)!.x);
      });
    };
    expect(new Set(widest([4, 20], [30, 20]))).toEqual(new Set([1]));
    expect(new Set(widest([30, 20], [4, 20]))).toEqual(new Set([-1]));
  });
});

describe('medians', () => {
  it('are grass a kerb high, and stop before the crossing', () => {
    const world = sandbox();
    build(world, 'avenue', [4, 20], [40, 20]);
    build(world, 'street', [22, 4], [22, 36]);
    const mesh = buildRoadMesh(world);
    expect(has(mesh, 'grass')).toBe(true);
    const node = [...world.roads.nodes.values()].find((item) => world.roads.edgesAtNode(item.id).length === 4)!;
    const bands = junctionArms(world, node.id).filter((arm) => arm.edge.typeId === 'avenue');
    for (const t of triangles(mesh, world).filter((item) => item.finish === ROAD_FINISH.grass)) {
      for (const p of t.p) for (const arm of bands) {
        const out = (p.x - node.x) * arm.dirX + (p.z - node.z) * arm.dirZ;
        if (out > 0) expect(out).toBeGreaterThan(arm.band!.end + ROAD_LOOK.stopLine.gapMeters);
      }
    }
  });

  it('never run across each other in a bend, and leave no scrap between two close crossings', () => {
    const bend = sandbox();
    build(bend, 'avenue', [4, 20], [20, 20]);
    build(bend, 'avenue', [20, 20], [20, 36]);
    const paths = [...bend.roads.edges.values()];
    expect(paths.length).toBeGreaterThan(1);
    const node = [...bend.roads.nodes.values()].find((item) => bend.roads.edgesAtNode(item.id).length === 2)!;
    for (const t of triangles(buildRoadMesh(bend), bend).filter((item) => item.finish === ROAD_FINISH.grass)) {
      for (const p of t.p) expect(Math.hypot(p.x - node.x, p.z - node.z)).toBeGreaterThan(7.9);
    }
    const close = sandbox();
    build(close, 'avenue', [14, 20], [22, 20]);
    build(close, 'street', [16, 10], [16, 30]);
    build(close, 'street', [20, 10], [20, 30]);
    const between = triangles(buildRoadMesh(close), close).filter((item) => item.finish === ROAD_FINISH.grass && item.p[0].x > 17 * 8 && item.p[0].x < 20 * 8);
    expect(between).toEqual([]);
  });
});

describe('street trees', () => {
  const grow = (typeId: string, detail: RoadDetail = 'high') => {
    const world = sandbox();
    build(world, typeId, [4, 20], [40, 20]);
    build(world, 'street', [22, 4], [22, 36]);
    const trees: Plant[] = [];
    buildRoadMesh(world, detail, undefined, trees);
    const half = (world.size * world.cellMeters) / 2;
    return { world, trees: trees.map((tree) => ({ ...tree, x: tree.x + half, z: tree.z + half })) };
  };

  it('line a tree-lined street on both sides and a boulevard in its middle, and no other road', () => {
    const lined = grow('curbTrees').trees;
    expect(lined.length).toBeGreaterThan(20);
    expect(new Set(lined.map((tree) => Math.sign(tree.z - 20.5 * 8)))).toEqual(new Set([-1, 1]));
    for (const tree of lined) expect(Math.abs(tree.z - 20.5 * 8)).toBeCloseTo(3.6, 5);
    expect(grow('boulevard').trees.length).toBeGreaterThan(5);
    for (const type of ROAD_TYPES) if (type.id !== 'curbTrees' && type.id !== 'boulevard') expect(grow(type.id).trees, type.id).toEqual([]);
  });

  it('keep off the crossing, off other roads and off the lamps', () => {
    const { world, trees } = grow('curbTrees');
    const node = [...world.roads.nodes.values()].find((item) => world.roads.edgesAtNode(item.id).length === 4)!;
    for (const tree of trees) expect(Math.hypot(tree.x - node.x, tree.z - node.z)).toBeGreaterThan(ROAD_LOOK.lamp.junctionClearMeters);
    const type = roadType('curbTrees')!;
    const line = [{ x: 0, z: 0 }, { x: 200, z: 0 }];
    const lamps = [{ x: 18, z: 3.6 }];
    const all = streetTreeSpots(type, line, []);
    const kept = streetTreeSpots(type, line, lamps);
    expect(kept.length).toBeLessThan(all.length);
    for (const spot of kept) expect(Math.hypot(spot.x - 18, spot.z - 3.6)).toBeGreaterThanOrEqual(ROAD_LOOK.streetTrees.lampClearMeters);
  });

  it('stand on the same spots every time, so they never jump', () => {
    expect(grow('curbTrees').trees).toEqual(grow('curbTrees', 'low').trees);
  });

  it('on a boulevard they stand on the grass', () => {
    const { world, trees } = grow('boulevard');
    const mesh = buildRoadMesh(world);
    for (const tree of trees) expect(topAt(mesh, world, tree.x, tree.z)?.finish).toBe(ROAD_FINISH.grass);
    expect(insideBand(trees[0].x, trees[0].z, [{ x: 0, z: 168 }, { x: 500, z: 168 }], 8)).toBe(true);
  });
});
