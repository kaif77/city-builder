import { describe, expect, it } from 'vitest';
import { CommandBus } from '../engine/commands';
import { bulldozeRoadCommand, planRoad, planRoadBulldozeBox, roadCommand, roadType, turningCircles } from '../engine/roads';
import { flatWorld } from '../test/worlds';
import { buildRoadMesh } from './roadMesh';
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

  it('opens a dead end into a kerbed head with a stone apron (owner report 2026-11-16)', () => {
    const world = flatWorld({ size: 32 });
    build(world, { x: 2, z: 5 }, { x: 8, z: 5 });
    const mesh = buildRoadMesh(world);
    const center = half(32);
    const onMap = (point: { x: number; y: number; z: number }) => ({ x: point.x + center, y: point.y, z: point.z + center });
    const circle = turningCircles(world).find((item) => Math.floor(item.x / world.cellMeters) === 8);
    expect(circle).toBeTruthy();
    const here = circle!;

    // The asphalt itself widens past the road's own 4 m half width at the end: the pad is a head,
    // not a plain continuation of the band.
    const asphalt = inColor(mesh, roadColor(roadType('street')!.color, 'asphalt'))
      .map(onMap)
      .filter((point) => point.x - here.x > -1 && Math.abs(point.z - here.z) > 4.05);
    expect(asphalt.length).toBeGreaterThan(0);

    // A stone-paving apron sits between that asphalt and the kerb.
    const base = roadColor(roadType('street')!.color, 'asphalt');
    const stone = hexToLinear(ROAD_LOOK.turningLook.pavingColor);
    const mix = ROAD_LOOK.turningLook.pavingMix;
    const pavingRgb = [
      base[0] + (stone[0] - base[0]) * mix,
      base[1] + (stone[1] - base[1]) * mix,
      base[2] + (stone[2] - base[2]) * mix,
    ] as const;
    expect(inColor(mesh, pavingRgb).length).toBeGreaterThan(8);

    // The kerb wraps round the nose, past the road's last point...
    const kerb = inColor(mesh, hexToLinear(ROAD_LOOK.kerb.color)).map(onMap);
    expect(kerb.filter((point) => point.x - here.x > 4 && Math.abs(point.z - here.z) < 1).length).toBeGreaterThan(0);
    // ...and none of it crosses the road behind the end, which would cut the city off from the end.
    expect(kerb.filter((point) => point.x - here.x < -0.5 && point.x - here.x > -8 && Math.abs(point.z - here.z) < 2)).toHaveLength(0);
  });

  it('draws a turning head past the end of a dead-end road, and takes it away with the road', () => {
    const world = flatWorld({ size: 32 });
    build(world, { x: 2, z: 5 }, { x: 8, z: 5 });
    const circle = turningCircles(world)[0];
    expect(circle).toBeTruthy();
    const before = buildRoadMesh(world);
    const bulbY = ground + 0.01; // the bulb sits a hair above the band (CAP_LIFT)
    const beyond = Array.from({ length: before.positions.length / 3 }, (_, i) => ({
      x: before.positions[i * 3] + half(32),
      y: before.positions[i * 3 + 1],
      z: before.positions[i * 3 + 2] + half(32),
    })).filter(
      (point) => Math.abs(point.y - bulbY) < 1e-6 && Math.hypot(point.x - circle.x, point.z - circle.z) <= circle.radiusMeters + 0.01,
    );
    expect(beyond.length).toBeGreaterThan(2);
    // The band alone stops 4 m past the end; the head reaches further, which is the point of it.
    expect(Math.max(...beyond.map((point) => Math.hypot(point.x - circle.x, point.z - circle.z)))).toBeGreaterThan(4.2);

    // Take the whole road away: the bulb goes with it, and nothing is left to float.
    const plan = planRoadBulldozeBox(world, { minX: 1, maxX: 9, minZ: 4, maxZ: 6 }, { day: 1, mode: 'classic' });
    expect(plan.allowed, plan.reasonKey ?? '').toBe(true);
    new CommandBus().execute(bulldozeRoadCommand(world, plan)!);
    const after = buildRoadMesh(world);
    expect(after.positions.length).toBe(0);
    expect(turningCircles(world)).toEqual([]);
  });

  it('lays the head on a hillside instead of floating it above the ground', () => {
    // A dead end on a steady slope. The bulb used to be one flat disc at the highest ground under
    // it, so its downhill half hung in the air (owner report 2026-11-16: "circles at start and end
    // of the road"). It now follows the ground under each of its own points, like the band.
    const world = flatWorld({ size: 32, bumps: (x, z) => (x + z) * 0.6 });
    build(world, { x: 4, z: 5 }, { x: 8, z: 5 });
    const mesh = buildRoadMesh(world);
    const halfSize = half(world.size);
    const asphaltColor = roadColor(roadType('street')!.color, 'asphalt');
    for (const circle of turningCircles(world)) {
      const asphalt = inColor(mesh, asphaltColor)
        .map((point) => ({ x: point.x + halfSize, y: point.y, z: point.z + halfSize }))
        .filter((point) => Math.hypot(point.x - circle.x, point.z - circle.z) <= circle.radiusMeters);
      expect(asphalt.length).toBeGreaterThan(2);
      for (const point of asphalt) {
        const ground = world.surfaceHeightAt(point.x / world.cellMeters, point.z / world.cellMeters);
        // Never floating: no asphalt point may stand more than the cap lift above the ground below it.
        expect(point.y - ground).toBeLessThanOrEqual(0.131);
      }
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
      const distance = Math.hypot(point.x + half - node!.x, point.z + half - node!.z);
      // Half of the widest arm (8 m for a four-lane) plus the data's inset: never inside the box.
      expect(distance).toBeGreaterThan(11);
    }
  });
});
