import { describe, expect, it } from 'vitest';
import { junctionArms } from '../engine/junctionArms';
import { CommandBus } from '../engine/commands';
import { centrePath } from '../engine/roadCurve';
import { bulldozeRoadCommand, planRoad, planRoadBulldoze, roadCommand, roadType } from '../engine/roads';
import { flatWorld } from '../test/worlds';
import { emptyGlow } from './nightLights';
import { buildRoadMesh, insideBand } from './roadMesh';
import { hexToLinear, roadColor, ROAD_LOOK } from './roadLook';
import type { TerrainWorld } from '../engine/world';

const OPTIONS = { money: 100000, mode: 'classic' as const, residents: 20000, day: 1 };

/** Vertices drawn in one colour (compared in the mesh's own linear space). */
function inColor(mesh: ReturnType<typeof buildRoadMesh>, rgb: readonly [number, number, number]) {
  const out: Array<{ x: number; y: number; z: number }> = [];
  for (let i = 0; i < mesh.positions.length / 3; i += 1) {
    const same =
      Math.abs(mesh.colors[i * 3] - rgb[0]) < 1e-4 &&
      Math.abs(mesh.colors[i * 3 + 1] - rgb[1]) < 1e-4 &&
      Math.abs(mesh.colors[i * 3 + 2] - rgb[2]) < 1e-4;
    if (same) out.push({ x: mesh.positions[i * 3], y: mesh.positions[i * 3 + 1], z: mesh.positions[i * 3 + 2] });
  }
  return out;
}

function build(world: TerrainWorld, from: { x: number; z: number }, to: { x: number; z: number }, shape = {}) {
  const plan = planRoad(world, 'street', from, to, OPTIONS, null, shape);
  expect(plan.allowed).toBe(true);
  const command = roadCommand(world, plan);
  expect(command).toBeTruthy();
  new CommandBus().execute(command!);
  return plan;
}

function vertices(mesh: ReturnType<typeof buildRoadMesh>) {
  return Array.from({ length: mesh.positions.length / 3 }, (_, i) => ({
    x: mesh.positions[i * 3],
    y: mesh.positions[i * 3 + 1],
    z: mesh.positions[i * 3 + 2],
  }));
}

/** Is this point of the map (in cell units) under a triangle of the surface? */
function covered(mesh: ReturnType<typeof buildRoadMesh>, world: TerrainWorld, cx: number, cz: number): boolean {
  const half = (world.size * world.cellMeters) / 2;
  const px = cx * world.cellMeters - half;
  const pz = cz * world.cellMeters - half;
  const at = (i: number) => ({ x: mesh.positions[i * 3], z: mesh.positions[i * 3 + 2] });
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const a = at(mesh.indices[t]);
    const b = at(mesh.indices[t + 1]);
    const c = at(mesh.indices[t + 2]);
    const side = (p: { x: number; z: number }, q: { x: number; z: number }) => (q.x - p.x) * (pz - p.z) - (q.z - p.z) * (px - p.x);
    const s1 = side(a, b);
    const s2 = side(b, c);
    const s3 = side(c, a);
    if ((s1 >= -1e-9 && s2 >= -1e-9 && s3 >= -1e-9) || (s1 <= 1e-9 && s2 <= 1e-9 && s3 <= 1e-9)) return true;
  }
  return false;
}

describe('road band sits in with its tiles (owner report, 2026-11-15)', () => {
  it('is exactly as wide as its cells, and reaches the edge of both end tiles', () => {
    const world = flatWorld({ size: 32 });
    build(world, { x: 2, z: 5 }, { x: 6, z: 5 });
    const mesh = buildRoadMesh(world);
    // Only the asphalt itself: the kerbs sit above it and the turning-circle bulbs (F-2.5) reach
    // past both ends, so they are measured by their own tests.
    const band = vertices(mesh).filter((point) => Math.abs(point.y - 10.12) < 1e-6);
    const xs = band.map((point) => point.x);
    const zs = band.map((point) => point.z);
    const half = (world.size * world.cellMeters) / 2;
    // The claimed cells are 2..6 across and the row 5..6: the band covers that whole rectangle.
    expect(Math.min(...xs)).toBeCloseTo(2 * world.cellMeters - half, 4);
    expect(Math.max(...xs)).toBeCloseTo(7 * world.cellMeters - half, 4);
    expect(Math.min(...zs)).toBeCloseTo(5 * world.cellMeters - half, 4);
    expect(Math.max(...zs)).toBeCloseTo(6 * world.cellMeters - half, 4);
  });

  it('covers the middle of every claimed cell of a straight road', () => {
    const world = flatWorld({ size: 32 });
    build(world, { x: 2, z: 5 }, { x: 6, z: 5 });
    const mesh = buildRoadMesh(world);
    const claimed = new Set([...world.roads.edges.values()].flatMap((edge) => edge.cells));
    for (const cell of claimed) {
      const { x, z } = world.cellFromIndex(cell);
      expect(covered(mesh, world, x + 0.5, z + 0.5)).toBe(true);
    }
  });

  it('closes the corner where two roads meet (join patch)', () => {
    const world = flatWorld({ size: 32 });
    build(world, { x: 2, z: 5 }, { x: 5, z: 5 });
    build(world, { x: 5, z: 5 }, { x: 8, z: 7 });
    const mesh = buildRoadMesh(world);
    // Two metres out from the join, on the side neither band covers: only the patch reaches there.
    expect(covered(mesh, world, 5.5 + 0.26, 5.5 - 0.26)).toBe(true);
  });

  it('never dips under the ground on a slope', () => {
    const world = flatWorld({ size: 32, height: 10 });
    for (let x = 0; x <= world.size; x += 1) world.setCornerHeight(x, 6, 16);
    build(world, { x: 2, z: 5 }, { x: 6, z: 5 });
    const mesh = buildRoadMesh(world);
    for (const point of vertices(mesh)) {
      expect(point.y).toBeGreaterThanOrEqual(world.heightAt((point.x + (world.size * world.cellMeters) / 2) / world.cellMeters, (point.z + (world.size * world.cellMeters) / 2) / world.cellMeters) - 1e-6);
    }
  });

  it('fills the empty middle of a 3x3 ring with one tile of road', () => {
    const world = flatWorld({ size: 32 });
    build(world, { x: 2, z: 2 }, { x: 4, z: 2 });
    build(world, { x: 4, z: 2 }, { x: 4, z: 4 });
    build(world, { x: 4, z: 4 }, { x: 2, z: 4 });
    build(world, { x: 2, z: 4 }, { x: 2, z: 2 });
    // The middle tile is empty; one drag from it onto the top road fills it.
    build(world, { x: 3, z: 3 }, { x: 3, z: 2 });
    const mesh = buildRoadMesh(world);
    for (const [x, z] of [
      [3.5, 3.5],
      [3.25, 3.25],
      [3.75, 3.75],
      [3.25, 3.75],
      [3.75, 3.25],
      [3.5, 3.25],
      [3.5, 3.75],
    ]) {
      expect(covered(mesh, world, x, z)).toBe(true);
    }
  });

  it('draws a level road at its own height with a bank down to the ground', () => {
    // A 2.5 m fill is below the 4 m viaduct threshold (C-2.4), so it is an ordinary banked road.
    const world = flatWorld({ size: 32, height: 10 });
    build(world, { x: 2, z: 5 }, { x: 6, z: 5 }, { heights: { from: 12.5, to: 12.5 }, profile: 'level' as const });
    const mesh = buildRoadMesh(world);
    const points = vertices(mesh);
    const tops = points.filter((point) => Math.abs(point.y - 12.62) < 1e-6);
    const bottoms = points.filter((point) => Math.abs(point.y - 10.12) < 1e-6);
    expect(tops.length).toBeGreaterThan(2);
    expect(bottoms.length).toBeGreaterThan(0);
  });
});

describe('the road’s own furniture (F-2.5)', () => {
  const ground = 10.12; // flat test ground plus the road's LIFT
  const half = (size: number) => (size * 8) / 2;

  /** Build one road of any type, in the surface or with the numbers given. */
  function buildAs(
    world: TerrainWorld,
    typeId: string,
    a: { x: number; z: number },
    b: { x: number; z: number },
    options: { surface?: string } = {},
  ) {
    const plan = planRoad(world, typeId, a, b, { ...OPTIONS, ...options });
    const command = roadCommand(world, plan);
    expect(plan.allowed, plan.reasonKey ?? '').toBe(true);
    new CommandBus().execute(command!);
    return plan;
  }

  it('stands a lamp on both sides of a straight road, every 24 m', () => {
    const world = flatWorld({ size: 64 });
    build(world, { x: 4, z: 20 }, { x: 28, z: 20 });
    const mesh = buildRoadMesh(world);
    const posts = inColor(mesh, hexToLinear(ROAD_LOOK.lamp.color));
    expect(posts.length).toBeGreaterThan(0);
    // A post reaches its full height above the road: nothing else on a flat street is that tall.
    const postTops = posts.filter((point) => point.y > ground + ROAD_LOOK.lamp.heightMeters - 0.2);
    expect(postTops.length).toBeGreaterThan(0);
    const zs = [...new Set(posts.map((point) => Math.round(point.z + half(64))))];
    expect(zs.length).toBeGreaterThan(1);
  });

  it('reaches every lamp over the asphalt, on both sides, whichever way the road runs (owner, 2026-12-30)', () => {
    for (const [from, to] of [[[4, 20], [28, 20]], [[28, 20], [4, 20]], [[20, 4], [20, 28]], [[20, 28], [20, 4]]]) {
      const world = flatWorld({ size: 64 });
      build(world, { x: from[0], z: from[1] }, { x: to[0], z: to[1] });
      const glow = emptyGlow();
      const mesh = buildRoadMesh(world, 'high', glow);
      const middle = 20.5 * 8 - half(64);
      /** Metres from the middle of the road, with the side as the sign. */
      const across = (point: { x: number; z: number }) => (from[1] === to[1] ? point.z : point.x) - middle;
      const heads = inColor(mesh, hexToLinear(ROAD_LOOK.lamp.headColor)).map(across);
      expect(heads.some((at) => at > 0) && heads.some((at) => at < 0)).toBe(true);
      for (const at of heads) expect(Math.abs(at)).toBeLessThan(4 - ROAD_LOOK.lamp.offsetMeters);
      // The light up at the lamp sits at the head, not over the grass.
      const lights = Array.from({ length: glow.positions.length / 3 }, (_, i) => ({ x: glow.positions[i * 3], y: glow.positions[i * 3 + 1], z: glow.positions[i * 3 + 2] }));
      const high = lights.filter((point) => point.y > ground + ROAD_LOOK.lamp.heightMeters - 0.6);
      expect(high.length).toBeGreaterThan(0);
      for (const point of high) expect(Math.abs(across(point))).toBeLessThan(4);
    }
  });

  it('keeps every lamp well clear of a junction', () => {
    const world = flatWorld({ size: 64 });
    build(world, { x: 10, z: 20 }, { x: 24, z: 20 });
    build(world, { x: 17, z: 14 }, { x: 17, z: 26 });
    const node = [...world.roads.nodes.values()].find((item) => world.roads.edgesAtNode(item.id).length >= 3);
    expect(node).toBeTruthy();
    const mesh = buildRoadMesh(world);
    for (const point of inColor(mesh, hexToLinear(ROAD_LOOK.lamp.color))) {
      expect(Math.hypot(point.x + half(64) - node!.x, point.z + half(64) - node!.z)).toBeGreaterThan(6);
    }
  });

  it('runs a kerb along both drawn edges', () => {
    const world = flatWorld({ size: 32 });
    build(world, { x: 2, z: 5 }, { x: 8, z: 5 });
    const mesh = buildRoadMesh(world);
    const kerbs = inColor(mesh, hexToLinear(ROAD_LOOK.kerb.color));
    const tops = kerbs.filter((point) => Math.abs(point.y - (ground + ROAD_LOOK.kerb.heightMeters)) < 1e-6);
    expect(tops.length).toBeGreaterThan(2);
    // Both edges of the claimed row, one on each side of the centre line.
    const xs = tops.map((point) => point.x);
    expect(Math.min(...xs)).toBeLessThanOrEqual(2 * 8 - half(32) + 0.01);
    expect(Math.max(...xs)).toBeGreaterThanOrEqual(7 * 8 - half(32) - 0.01);
  });

  it('paints lane lines on a street and none on a walking street', () => {
    const painted = flatWorld({ size: 32 });
    build(painted, { x: 2, z: 5 }, { x: 8, z: 5 });
    expect(inColor(buildRoadMesh(painted), hexToLinear(ROAD_LOOK.markings.color)).length).toBeGreaterThan(0);

    const walking = flatWorld({ size: 32, mode: 'sandbox' });
    buildAs(walking, 'pedestrian', { x: 2, z: 5 }, { x: 8, z: 5 });
    expect(inColor(buildRoadMesh(walking), hexToLinear(ROAD_LOOK.markings.color))).toEqual([]);
  });

  it('draws the dark far-zoom edge line on a plain road', () => {
    const world = flatWorld({ size: 32 });
    build(world, { x: 2, z: 5 }, { x: 8, z: 5 });
    const edge = inColor(buildRoadMesh(world), hexToLinear(ROAD_LOOK.farZoom.edgeLineColor));
    expect(edge.length).toBeGreaterThan(4);
  });

  it('draws a road in the surface the player picked', () => {
    const world = flatWorld({ size: 32 });
    buildAs(world, 'street', { x: 2, z: 5 }, { x: 8, z: 5 }, { surface: 'brick' });
    const mesh = buildRoadMesh(world);
    const brick = roadColor(roadType('street')!.color, 'brick');
    expect(inColor(mesh, brick).length).toBeGreaterThan(4);
  });

  it('closes a free road end with a kerb across the road itself (owner report 2026-11-16)', () => {
    // The flared pad stuck out at the sides of an end and looked odd, so it is gone: an end is the
    // road's OWN width, closed by a kerb strip with a face down to the grass.
    const world = flatWorld({ size: 32 });
    build(world, { x: 2, z: 5 }, { x: 8, z: 5 });
    const mesh = buildRoadMesh(world);
    const center = half(32);
    const onMap = (point: { x: number; y: number; z: number }) => ({ x: point.x + center, y: point.y, z: point.z + center });
    const kerb = inColor(mesh, hexToLinear(ROAD_LOOK.kerb.color)).map(onMap);
    const midZ = 5 * world.cellMeters + world.cellMeters / 2;
    const halfWidth = world.cellMeters / 2;
    // The band runs half a cell past each end point, so the caps stand on those tile edges.
    for (const capX of [2 * world.cellMeters, 9 * world.cellMeters]) {
      const atEnd = kerb.filter((point) => Math.abs(point.x - capX) < 0.3);
      expect(atEnd.length).toBeGreaterThan(2);
      // The cap spans the road from edge to edge...
      expect(Math.max(...atEnd.map((point) => Math.abs(point.z - midZ)))).toBeCloseTo(halfWidth, 1);
    }
    // ...and nothing of an end is wider than the road: no pad at its sides any more.
    const nearEnds = kerb.filter((point) => point.x < 2 * world.cellMeters + 1 || point.x > 9 * world.cellMeters - 1);
    for (const point of nearEnds) expect(Math.abs(point.z - midZ)).toBeLessThanOrEqual(halfWidth + 0.06);
  });

  it('reaches the ground on a slope, so no part of an end hangs in the air', () => {
    // The old disc sat on the highest ground under it, so its downhill half floated (owner report
    // 2026-11-16). The cap's face follows the ground under each of its own points.
    const world = flatWorld({ size: 32, bumps: (x, z) => (x + z) * 0.6 });
    build(world, { x: 4, z: 5 }, { x: 8, z: 5 });
    const mesh = buildRoadMesh(world);
    const center = half(world.size);
    const road = roadColor(roadType('street')!.color, 'asphalt');
    const face = inColor(mesh, [road[0] * 0.6, road[1] * 0.6, road[2] * 0.6]);
    expect(face.length).toBeGreaterThan(2);
    for (const point of face) {
      const x = point.x + center;
      const z = point.z + center;
      const ground = world.surfaceHeightAt(x / world.cellMeters, z / world.cellMeters);
      // A face stops 2 cm above the drawn ground: never a gap, never cutting into the terrain.
      expect(Math.abs(point.y - (ground + 0.02))).toBeLessThan(0.03);
    }
  });

  it('draws less on Low quality than on High', () => {
    const world = flatWorld({ size: 32 });
    build(world, { x: 2, z: 5 }, { x: 8, z: 5 });
    const high = buildRoadMesh(world, 'high');
    const low = buildRoadMesh(world, 'low');
    expect(low.positions.length).toBeLessThan(high.positions.length);
  });
});

describe('lane paint stays out of the junction box (F-2.5)', () => {
  it('stops every painted line short of the junction, clear of the crossing', () => {
    const world = flatWorld({ size: 64 });
    const options = { ...OPTIONS };
    const draw = (type: string, a: [number, number], b: [number, number]) => {
      const plan = planRoad(world, type, { x: a[0], z: a[1] }, { x: b[0], z: b[1] }, options);
      expect(plan.allowed, plan.reasonKey ?? '').toBe(true);
      new CommandBus().execute(roadCommand(world, plan)!);
    };
    draw('street', [10, 20], [24, 20]);
    draw('fourLane', [17, 14], [17, 26]);
    const node = [...world.roads.nodes.values()].find((item) => world.roads.edgesAtNode(item.id).length >= 3);
    expect(node).toBeTruthy();
    const half = (64 * 8) / 2;
    const painted = inColor(buildRoadMesh(world), hexToLinear(ROAD_LOOK.markings.color));
    expect(painted.length).toBeGreaterThan(0);
    for (const point of painted) {
      // Every line, the stop line too, keeps off the asphalt of the roads it does not belong to.
      const under = junctionArms(world, node!.id).filter((arm) => insideBand(point.x + half, point.z + half, arm.path, arm.halfWidth));
      expect(under.length).toBeLessThanOrEqual(1);
      expect(Math.hypot(point.x + half - node!.x, point.z + half - node!.z)).toBeGreaterThan(7);
    }
  });
});

describe('the kerb faces up on both sides of a road (owner report 2026-11-16)', () => {
  it('winds every kerb top face upward, so one edge is not lit as a downward face', () => {
    // The road material draws both sides and the shader turns a back-facing triangle's normal over,
    // so a kerb strip built with one fixed winding is cream on one edge and nearly black on the
    // other (the owner's picture). Every kerb top triangle must face up in the mesh's own winding.
    const world = flatWorld({ size: 32 });
    build(world, { x: 2, z: 5 }, { x: 8, z: 5 });
    const mesh = buildRoadMesh(world);
    const kerb = hexToLinear(ROAD_LOOK.kerb.color);
    const topY = 10 + 0.12 + ROAD_LOOK.kerb.heightMeters; // ground + LIFT + the kerb's rise
    const half = (world.size * world.cellMeters) / 2;
    const roadMidZ = (5 * world.cellMeters + world.cellMeters / 2) - half;
    const isKerb = (i: number) =>
      Math.abs(mesh.colors[i * 3] - kerb[0]) < 1e-4 &&
      Math.abs(mesh.colors[i * 3 + 1] - kerb[1]) < 1e-4 &&
      Math.abs(mesh.colors[i * 3 + 2] - kerb[2]) < 1e-4;
    const isTop = (i: number) => Math.abs(mesh.positions[i * 3 + 1] - topY) < 1e-6;
    let below = 0;
    let above = 0;
    for (let t = 0; t < mesh.indices.length; t += 3) {
      const a = mesh.indices[t];
      const b = mesh.indices[t + 1];
      const c = mesh.indices[t + 2];
      if (!isKerb(a) || !isKerb(b) || !isKerb(c) || !isTop(a) || !isTop(b) || !isTop(c)) continue;
      const ax = mesh.positions[a * 3];
      const az = mesh.positions[a * 3 + 2];
      const bx = mesh.positions[b * 3];
      const bz = mesh.positions[b * 3 + 2];
      const cx = mesh.positions[c * 3];
      const cz = mesh.positions[c * 3 + 2];
      // The same "does this face up" test the mesh uses for every flat patch.
      expect((bz - az) * (cx - ax) - (bx - ax) * (cz - az)).toBeGreaterThan(0);
      const z = (az + bz + cz) / 3;
      if (z > roadMidZ) above += 1;
      else below += 1;
    }
    // Both kerbs are drawn, and both of them are made of up-facing faces.
    expect(below).toBeGreaterThan(0);
    expect(above).toBeGreaterThan(0);
  });
});

describe('roads meet cleanly (owner picture 2026-12-27)', () => {
  const kerbTops = (world: TerrainWorld) => {
    const half = (world.size * world.cellMeters) / 2;
    return inColor(buildRoadMesh(world), hexToLinear(ROAD_LOOK.kerb.color)).map((point) => ({ x: point.x + half, z: point.z + half }));
  };
  /** Kerb points standing well inside the asphalt of any road (a kerb is 0.4 m wide at most). */
  const strays = (world: TerrainWorld) => {
    const paths = [...world.roads.edges.values()].map((edge) =>
      centrePath(world.roads.nodes.get(edge.from)!, world.roads.nodes.get(edge.to)!, edge.curve ? { x: edge.curve.cx, z: edge.curve.cz } : null),
    );
    return kerbTops(world).filter((point) => paths.some((path) => insideBand(point.x, point.z, path, 2.8)));
  };

  it('fills the outside of a right-angle bend as a round corner with a kerb', () => {
    const world = flatWorld({ size: 32 });
    build(world, { x: 2, z: 5 }, { x: 8, z: 5 });
    build(world, { x: 8, z: 5 }, { x: 8, z: 12 });
    const mesh = buildRoadMesh(world);
    // 3.8 m out from the bend, on the diagonal: green grass before the fix.
    const out = (3.8 / 8) * Math.SQRT1_2;
    expect(covered(mesh, world, 8.5 + out, 5.5 - out)).toBe(true);
    const bend = { x: 8.5 * 8, z: 5.5 * 8 };
    const round = kerbTops(world).filter((p) => p.x > bend.x + 1 && p.z < bend.z - 1);
    expect(round.length).toBeGreaterThan(4);
    for (const p of round) expect(Math.hypot(p.x - bend.x, p.z - bend.z)).toBeLessThan(4.01);
  });

  it('lets no kerb run across another road at a bend, a T or a crossing', () => {
    const bend = flatWorld({ size: 32 });
    build(bend, { x: 2, z: 5 }, { x: 8, z: 5 });
    build(bend, { x: 8, z: 5 }, { x: 13, z: 12 });
    const tee = flatWorld({ size: 32 });
    build(tee, { x: 2, z: 5 }, { x: 16, z: 5 });
    build(tee, { x: 8, z: 5 }, { x: 8, z: 12 });
    const cross = flatWorld({ size: 32 });
    build(cross, { x: 2, z: 8 }, { x: 16, z: 8 });
    build(cross, { x: 8, z: 2 }, { x: 8, z: 14 });
    for (const world of [bend, tee, cross]) expect(strays(world)).toEqual([]);
  });

  it('keeps the kerb whole where two pieces run straight on', () => {
    const world = flatWorld({ size: 32 });
    build(world, { x: 2, z: 5 }, { x: 8, z: 5 });
    build(world, { x: 8, z: 5 }, { x: 14, z: 5 });
    const xs = kerbTops(world).map((p) => p.x).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i += 1) expect(xs[i] - xs[i - 1]).toBeLessThan(3.1);
  });
});

describe('a broken road (owner report 2026-12-28)', () => {
  const cut = (world: TerrainWorld, x: number, z: number) => {
    const command = bulldozeRoadCommand(world, planRoadBulldoze(world, { x, z }, { day: 1, mode: 'classic' }));
    expect(command).toBeTruthy();
    new CommandBus().execute(command!);
  };

  it('shows the whole missing tile, and still reaches the end of its own tiles', () => {
    for (const [from, to, hole, along] of [
      [{ x: 4, z: 10 }, { x: 20, z: 10 }, { x: 12, z: 10 }, 'x'],
      [{ x: 10, z: 4 }, { x: 10, z: 20 }, { x: 10, z: 12 }, 'z'],
    ] as const) {
      const world = flatWorld({ size: 32 });
      build(world, from, to);
      const at = (d: number): [number, number] => (along === 'x' ? [d, 10.5] : [10.5, d]);
      cut(world, hole.x, hole.z);
      expect(world.roadCells.has(world.cellIndex(hole.x, hole.z))).toBe(false);
      const mesh = buildRoadMesh(world);
      for (const d of [12.02, 12.25, 12.5, 12.75, 12.98]) expect(covered(mesh, world, ...at(d)), `${along} ${d}`).toBe(false);
      for (const d of [4.05, 11.95, 13.05, 20.95]) expect(covered(mesh, world, ...at(d)), `${along} ${d}`).toBe(true);
      // Joined again, the road is whole.
      build(world, along === 'x' ? { x: 11, z: 10 } : { x: 10, z: 11 }, along === 'x' ? { x: 13, z: 10 } : { x: 10, z: 13 });
      expect(covered(buildRoadMesh(world), world, ...at(12.5))).toBe(true);
    }
  });
});
