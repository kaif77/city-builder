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

  it('stands piers under a bridge deck, down at the river bed', () => {
    // A boulevard may span 96 m, so nine water cells (72 m) are a bridge rather than a refusal.
    const world = flatWorld({ size: 48, water: Array.from({ length: 9 }, (_, i) => ({ x: 8 + i, z: 12 })) });
    build(world, planRoad(world, 'boulevard', { x: 2, z: 12 }, { x: 22, z: 12 }, OPTS));
    const all = vertices(buildRoadMesh(world), world);
    // The river bed is dug to 7.5 m, so a pier's foot reaches below the water.
    const piers = all.filter((v) => v.y > 6.5 && v.y < 8.2);
    expect(piers.length).toBeGreaterThanOrEqual(8);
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
