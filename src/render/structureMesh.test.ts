import { describe, expect, it } from 'vitest';
import { CommandBus } from '../engine/commands';
import { planRoad, planRoadShape, roadCommand, type RoadPlan, type RoadPlanOptions, type RoadShapeOptions } from '../engine/roads';
import { STRUCTURE_ART } from '../engine/structures';
import { flatWorld } from '../test/worlds';
import type { TerrainWorld } from '../engine/world';
import { buildRoadMesh } from './roadMesh';
import type { MeshData } from './terrainMesh';

const OPTS: RoadPlanOptions = { money: 500000, mode: 'classic', residents: 20000, day: 1 };
const level = (offset: number): RoadPlanOptions & RoadShapeOptions => ({
  ...OPTS,
  shape: 'straight',
  snapAngle: false,
  profile: 'level',
  levelOffset: offset,
});

function build(world: TerrainWorld, plan: RoadPlan) {
  const command = roadCommand(world, plan);
  expect(plan.allowed, plan.reasonKey ?? '').toBe(true);
  expect(command).toBeTruthy();
  new CommandBus().execute(command!);
}

/** Every mesh vertex in map metres, so a test can ask where it is. */
function vertices(mesh: MeshData, world: TerrainWorld) {
  const half = (world.size * world.cellMeters) / 2;
  return Array.from({ length: mesh.positions.length / 3 }, (_, i) => ({
    x: mesh.positions[i * 3] + half,
    y: mesh.positions[i * 3 + 1],
    z: mesh.positions[i * 3 + 2] + half,
  }));
}

describe('bridge art (C-2.4)', () => {
  it('draws the deck at water + clearance and a railing above it', () => {
    const world = flatWorld({ size: 32, water: [{ x: 6, z: 5 }] });
    build(world, planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS));
    const all = vertices(buildRoadMesh(world), world);
    const deck = 15.5;
    // Vertices right over the water cell at deck height.
    const overWater = all.filter((v) => v.x >= 48 && v.x <= 56 && v.z >= 40 && v.z <= 48);
    expect(overWater.some((v) => Math.abs(v.y - (deck + 0.12)) < 0.2)).toBe(true);
    // The railing stands above the deck.
    expect(overWater.some((v) => v.y > deck + STRUCTURE_ART.railingHeightMeters - 0.1)).toBe(true);
  });

  it('has a whole railing on both sides, seen from the road and from outside', () => {
    const world = flatWorld({ size: 32 });
    build(world, planRoadShape(world, 'street', { x: 2, z: 10 }, { x: 20, z: 10 }, level(5.4)));
    const mesh = buildRoadMesh(world);
    const all = vertices(mesh, world);
    const deck = Math.max(...all.filter((v) => Math.abs(v.x - 100) < 4 && Math.abs(v.z - 84) < 1).map((v) => v.y));
    /** Which ways a wall at this spot of a street's edge can be seen from. */
    const facings = (x: number, y: number, z: number) => {
      const seen = new Set<number>();
      for (let t = 0; t < mesh.indices.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => all[mesh.indices[t + k]]);
        if ([a, b, c].some((v) => Math.abs(v.z - z) > 0.01)) continue;
        const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
        if (Math.abs(area) < 1e-9) continue;
        const u = ((x - a.x) * (c.y - a.y) - (y - a.y) * (c.x - a.x)) / area;
        const v = ((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)) / area;
        if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) seen.add(Math.sign(area));
      }
      return seen.size;
    };
    for (const z of [80, 88]) {
      for (let x = 60; x < 120; x += 1.3) {
        for (const part of [0.3, 0.7]) expect(facings(x, deck + STRUCTURE_ART.railingHeightMeters * part, z), `${x} ${z}`).toBe(2);
      }
    }
  });

  it('stands piers under a bridge deck, down at the river bed', () => {
    // A boulevard may span 96 m, so nine water cells (72 m) are a bridge rather than a refusal.
    const world = flatWorld({ size: 48, water: Array.from({ length: 9 }, (_, i) => ({ x: 8 + i, z: 12 })) });
    build(world, planRoad(world, 'boulevard', { x: 2, z: 12 }, { x: 22, z: 12 }, OPTS));
    const all = vertices(buildRoadMesh(world), world);
    // The river bed is dug to 7.5 m, so a pier's foot reaches below the water.
    const piers = all.filter((v) => v.y > 6.5 && v.y < 8.2);
    expect(piers.length).toBeGreaterThanOrEqual(8);
  });

  it('holds a two-cell road deck level over the water', () => {
    // A boulevard's drawn band sits half a cell to the side of its line, so the old water test
    // missed the river and let the deck follow the ground (found by F-2.4).
    const world = flatWorld({ size: 48, water: Array.from({ length: 9 }, (_, i) => ({ x: 8 + i, z: 12 })) });
    build(world, planRoad(world, 'boulevard', { x: 2, z: 12 }, { x: 22, z: 12 }, OPTS));
    const all = vertices(buildRoadMesh(world), world);
    const deck = 15.62;
    const overWater = all.filter((v) => v.x > 76 && v.x < 124);
    expect(overWater.filter((v) => Math.abs(v.y - deck) < 0.25).length).toBeGreaterThan(3);
  });

  it('a bridge crossing dry ground after the lake drains still draws its deck', () => {
    const world = flatWorld({ size: 32, water: [{ x: 6, z: 5 }] });
    build(world, planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS));
    for (const cell of [{ x: 6, z: 5 }]) world.setWaterLevel(cell.x, cell.z, -Infinity);
    const all = vertices(buildRoadMesh(world), world);
    expect(all.some((v) => v.y > 15 && v.x >= 48 && v.x <= 56)).toBe(true);
  });
});

describe('viaduct art (C-2.4)', () => {
  it('draws a pier under the deck every 24 m and a railing on top', () => {
    const world = flatWorld();
    build(world, planRoadShape(world, 'street', { x: 4, z: 10 }, { x: 28, z: 10 }, level(5.4)));
    const mesh = buildRoadMesh(world);
    const all = vertices(mesh, world);
    const deck = 15.4;
    // A pier starts just under the ground (10 m) and reaches up to the deck.
    expect(all.some((v) => v.y < 9.9 && v.y > 8.8)).toBe(true);
    expect(all.some((v) => Math.abs(v.y - (deck + 0.12)) < 0.2)).toBe(true);
    // The railing rises above the deck.
    expect(all.some((v) => v.y > deck + STRUCTURE_ART.railingHeightMeters - 0.1)).toBe(true);
    // The piers are spread along the road, not bunched at one end: count their feet (9.6 m).
    const feet = new Set(all.filter((v) => Math.abs(v.y - 9.6) < 0.15).map((v) => Math.round(v.x / 8)));
    expect(feet.size).toBeGreaterThan(3);
  });
});

describe('tunnel art (C-2.4)', () => {
  it('draws a portal frame at each end, above the ground', () => {
    const world = flatWorld();
    build(world, planRoadShape(world, 'street', { x: 4, z: 10 }, { x: 24, z: 10 }, level(-5.4)));
    const all = vertices(buildRoadMesh(world), world);
    const ground = 10;
    // A portal reaches up to the ground plus the portal height at both ends of the tunnel.
    const tall = all.filter((v) => v.y > ground + STRUCTURE_ART.portalHeightMeters - 0.6);
    expect(tall.length).toBeGreaterThan(6);
    expect(tall.some((v) => v.x < 60)).toBe(true);
    expect(tall.some((v) => v.x > 170)).toBe(true);
  });

  it('brings the deck up to the surface at each mouth', () => {
    const world = flatWorld();
    build(world, planRoadShape(world, 'street', { x: 4, z: 10 }, { x: 24, z: 10 }, level(-5.4)));
    const all = vertices(buildRoadMesh(world), world);
    const ground = 10;
    // The mouth ends sit on the ground, the middle stays down in the tunnel.
    const surface = all.filter((v) => Math.abs(v.y - (ground + 0.02)) < 0.2 && v.x > 30 && v.x < 210);
    expect(surface.length).toBeGreaterThan(2);
    expect(surface.some((v) => v.x < 60)).toBe(true);
    expect(surface.some((v) => v.x > 170)).toBe(true);
    expect(all.filter((v) => v.x > 120 && v.x < 140).every((v) => v.y < ground - 3)).toBe(true);
  });
});

describe('bridge shape by span (F-2.4)', () => {
  it('hangs a fascia under the deck edge of a short beam bridge', () => {
    const world = flatWorld({ size: 32, water: [{ x: 6, z: 5 }] });
    build(world, planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS));
    const all = vertices(buildRoadMesh(world), world);
    const deck = 15.5;
    const fascia = all.filter((v) => Math.abs(v.y - (deck - STRUCTURE_ART.deckFasciaMeters)) < 0.2);
    expect(fascia.length).toBeGreaterThan(4);
    // A beam bridge has no ribs or pylons: nothing but the railing rises above the deck.
    expect(all.every((v) => v.y < deck + STRUCTURE_ART.railingHeightMeters + 0.3)).toBe(true);
  });

  it('hangs arch ribs below a span over 64 m and above the water', () => {
    const world = flatWorld({ size: 48, water: Array.from({ length: 9 }, (_, i) => ({ x: 8 + i, z: 12 })) });
    build(world, planRoad(world, 'boulevard', { x: 2, z: 12 }, { x: 22, z: 12 }, OPTS));
    const all = vertices(buildRoadMesh(world), world);
    const deck = 15.5;
    const water = 7.5;
    const crown = deck - STRUCTURE_ART.archCrownBelowDeckMeters;
    // The middle of the water run has nothing else low: the band there is the deck, and the ramps
    // are 24 m beyond the banks.
    const middle = all.filter((v) => v.x > 84 && v.x < 140 && Math.abs(v.y - crown) < 0.9);
    expect(middle.length).toBeGreaterThan(2);
    expect(middle.every((v) => v.y > water)).toBe(true);
    // The ribs alone reach that low; nothing shoots up like a pylon.
    expect(all.every((v) => v.y < deck + STRUCTURE_ART.railingHeightMeters + 0.3)).toBe(true);
  });

  it('raises two pylons with cables to the deck on a span over 128 m', () => {
    const world = flatWorld({ size: 64, water: Array.from({ length: 20 }, (_, i) => ({ x: 10 + i, z: 20 })) });
    build(world, planRoad(world, 'highway', { x: 2, z: 20 }, { x: 38, z: 20 }, { ...OPTS, mode: 'sandbox' }));
    const all = vertices(buildRoadMesh(world), world);
    const deck = 15.5;
    const high = all.filter((v) => v.y > deck + 10);
    expect(high.length).toBeGreaterThan(8);
    // Two towers, far apart along the bridge.
    const xs = [...new Set(high.map((v) => Math.round(v.x)))].sort((a, b) => a - b);
    const clusters: number[][] = [];
    for (const x of xs) {
      const last = clusters[clusters.length - 1];
      if (last && x - last[last.length - 1] <= 6) last.push(x);
      else clusters.push([x]);
    }
    expect(clusters.length).toBe(2);
    // The cables come down to the deck itself, just above it, spread along the span.
    const ends = all.filter((v) => v.y > deck + 0.1 && v.y < deck + 0.35);
    expect(new Set(ends.map((v) => Math.round(v.x / 8))).size).toBeGreaterThan(3);
  });
});

describe('viaduct pillar details (F-2.4)', () => {
  it('gives every pier a cap and a footing wider than its shaft', () => {
    const world = flatWorld();
    build(world, planRoadShape(world, 'street', { x: 4, z: 10 }, { x: 28, z: 10 }, level(5.4)));
    const all = vertices(buildRoadMesh(world), world);
    const deck = 15.4;
    const caps = all.filter((v) => Math.abs(v.y - (deck - STRUCTURE_ART.pierCapMeters)) < 0.15);
    const feet = all.filter((v) => Math.abs(v.y - (10 - 0.6 + STRUCTURE_ART.pierFootingMeters)) < 0.15);
    expect(caps.length).toBeGreaterThan(3);
    expect(feet.length).toBeGreaterThan(3);
    // A cap reaches wider across the road than the shaft does.
    const shaftHalf = STRUCTURE_ART.pierDepthMeters / 2;
    expect(Math.max(...caps.map((v) => Math.abs(v.z - 84)))).toBeGreaterThan(shaftHalf + 0.3);
    expect(Math.max(...feet.map((v) => Math.abs(v.z - 84)))).toBeGreaterThan(shaftHalf + 0.5);
  });
});

describe('tunnel portal hood (F-2.4)', () => {
  it('draws a dark mouth inside the frame and wing walls either side', () => {
    const world = flatWorld();
    build(world, planRoadShape(world, 'street', { x: 4, z: 10 }, { x: 24, z: 10 }, level(-5.4)));
    const all = vertices(buildRoadMesh(world), world);
    const ground = 10;
    const zCentre = 10 * 8 + 4;
    // The mouth face fills the opening under the lintel at each end of the tunnel.
    const mouth = all.filter((v) => v.y > ground + 2.5 && v.y < ground + STRUCTURE_ART.portalHeightMeters - 0.8);
    expect(mouth.length).toBeGreaterThan(3);
    // Wing walls splay out past the portal frame, down near the ground.
    const wings = all.filter((v) => v.y < ground + 0.4 && Math.abs(v.z - zCentre) > 6.5);
    expect(wings.length).toBeGreaterThan(3);
  });
});
