import { describe, expect, it } from 'vitest';
import { CommandBus } from '../engine/commands';
import { createClock } from '../engine/clock';
import { planRoad, roadCommand } from '../engine/roads';
import { constructionDaysForSize } from '../engine/buildings';
import { placeCommand, planPlacement } from '../engine/placed';
import { placedCard } from '../engine/placedBuildings';
import { flatWorld } from '../test/worlds';
import { buildBuildingMesh } from './buildingMesh';
import { buildDecorMesh } from './decorMesh';
import { buildRoadMesh } from './roadMesh';
import { emptyGlow, glowCone, glowHalo, glowStrength, toGlowMesh, windowThreshold } from './nightLights';

/**
 * The night lights of day-night §2: street lamps on at dusk and building windows lit one by one.
 *
 * The geometry is merged into its own buffer (no materials), so these tests check what the builder
 * writes — a lamp head above every lamp post, a lamp-post head, a pane per lit room — and that the
 * clock's glow strength moves from 0 by day through dusk to 1 at night.
 */

const ROAD_OPTIONS = { money: 100000, mode: 'classic' as const, residents: 20000, day: 1 };
const PLACE_OPTIONS = { mode: 'classic' as const, money: 100_000, residents: 5_000 };

const at = (minute: number) => glowStrength(createClock({ minute }));

function roadWorld() {
  const world = flatWorld();
  const plan = planRoad(world, 'street', { x: 8, z: 9 }, { x: 26, z: 9 }, ROAD_OPTIONS, null, {});
  expect(plan.allowed).toBe(true);
  new CommandBus().execute(roadCommand(world, plan)!);
  return world;
}

/** A finished three-floor cottage: the parametric wall the windows are drawn on. */
function finishedBuilding() {
  const cottage = placedCard('cottage')!;
  const world = flatWorld();
  for (let x = 8; x <= 20; x += 1) world.addRoadCell(x, 9);
  const plan = planPlacement(world, cottage, { x: 10, z: 10 }, { x: 11, z: 11 }, 3, {
    ...PLACE_OPTIONS,
    variant: 0,
    front: 'S',
  });
  new CommandBus().execute(placeCommand(world, plan, { day: 2, mode: 'classic' })!);
  const building = world.buildings[0];
  building.state = 'built';
  building.daysLeft = 0;
  world.touchBuildings();
  return { world, building, cottage };
}

describe('glow strength follows the clock (day-night §2, §20)', () => {
  it('is dark by day and fully on at night', () => {
    expect(at(720)).toBe(0);
    expect(at(1110)).toBe(0); // 18:30, dusk begins
    expect(at(0)).toBe(1);
    expect(at(1230)).toBe(1); // 20:30, night
    expect(at(1440 - 0.001)).toBe(1);
  });

  it('comes on through dusk and goes out after dawn', () => {
    expect(at(1170)).toBeCloseTo(0.5, 5); // 19:30, half way through dusk
    expect(at(1200)).toBeGreaterThan(0);
    expect(at(1200)).toBeLessThan(1);
    expect(at(330)).toBe(1); // 05:30, dawn: still lit
    expect(at(360)).toBeCloseTo(0.5, 5); // 06:00, half out
    expect(at(390)).toBe(0); // 06:30, out
    expect(at(600)).toBe(0);
  });

  it('pins the lights for a fixed preset', () => {
    expect(glowStrength(createClock({ fixedPreset: 'night' }))).toBe(1);
    expect(glowStrength(createClock({ fixedPreset: 'evening' }))).toBe(0.6);
    expect(glowStrength(createClock({ fixedPreset: 'morning' }))).toBe(0);
    expect(glowStrength(createClock({ fixedPreset: 'afternoon' }))).toBe(0);
  });
});

describe('windows light one by one', () => {
  it('gives each window its own switch-on point inside dusk', () => {
    const values = Array.from({ length: 40 }, (_, index) => windowThreshold(index));
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0.06);
    expect(Math.max(...values)).toBeLessThan(0.8);
    expect(new Set(values).size).toBeGreaterThan(30);
    expect(windowThreshold(7)).toBe(windowThreshold(7));
  });
});

describe('street lamps glow at dusk', () => {
  it('writes a light panel at every lamp head, above the mast', () => {
    const world = roadWorld();
    const glow = emptyGlow();
    buildRoadMesh(world, 'high', glow);
    expect(toGlowMesh(glow).thresholds.length).toBeGreaterThan(0);
    // Lamps come on together at the start of dusk, so every panel's threshold is zero.
    expect(glow.thresholds.every((value) => value === 0)).toBe(true);
    const highest = Math.max(...glow.positions.filter((_, index) => index % 3 === 1));
    expect(highest).toBeGreaterThan(world.heightAt(10, 9) + 5);
    // The glow buffer is in the scene's centred space, like the road mesh itself (a panel written in
    // map metres would sit half a map away and never be seen).
    const half = (world.size * world.cellMeters) / 2;
    for (let i = 0; i < glow.positions.length; i += 3) {
      expect(Math.abs(glow.positions[i])).toBeLessThanOrEqual(half);
      expect(Math.abs(glow.positions[i + 2])).toBeLessThanOrEqual(half);
    }
    // Every panel sits over the street the lamps stand along (its own drawn band), not in the fields.
    const xs = glow.positions.filter((_, index) => index % 3 === 0);
    for (const x of xs) expect(x).toBeLessThan(26 * world.cellMeters - half);
  });

  it('leaves the plain lamp posts of low detail unlit', () => {
    const glow = emptyGlow();
    buildRoadMesh(roadWorld(), 'low', glow);
    expect(glow.positions).toEqual([]);
  });
});

describe('decor lamp posts glow at dusk', () => {
  it('lights a lamp post and leaves the garden props dark', () => {
    const world = flatWorld();
    world.decor.push({ id: 'd1', cardId: 'lampPost', x: 10, z: 10 });
    world.decor.push({ id: 'd2', cardId: 'flowerBed', x: 12, z: 10 });
    const glow = emptyGlow();
    buildDecorMesh(world, glow);
    expect(glow.indices.length / 3).toBe(12 + 120 + 14 + 2); // a box of six panels, the ground pool, the light cone and the halo
    expect(glow.positions.length / 3).toBe(24 + 73 + 15 + 4);
    expect(glow.thresholds.every((value) => value === 0)).toBe(true);
  });
});

describe('building windows light at night', () => {
  it('writes panes with staggered switch-on points on a finished building', () => {
    const { world } = finishedBuilding();
    const glow = emptyGlow();
    buildBuildingMesh(world, glow);
    expect(toGlowMesh(glow).thresholds.length).toBeGreaterThan(0);
    expect(glow.thresholds.every((value) => value >= 0.06 && value < 0.8)).toBe(true);
    // Panes sit above the ground, on the walls.
    const heights = glow.positions.filter((_, index) => index % 3 === 1);
    expect(Math.min(...heights)).toBeGreaterThan(world.heightAt(10, 10));
  });

  it('keeps every pane inside the footprint its walls rise from', () => {
    // The scene squashes whatever stands inside a new building's footprint, so a pane that strayed
    // past the walls would hang above a half-built building until the rise finished.
    const { world, building } = finishedBuilding();
    const glow = emptyGlow();
    buildBuildingMesh(world, glow);
    const half = (world.size * world.cellMeters) / 2;
    const minX = building.x0 * world.cellMeters - half;
    const maxX = (building.x1 + 1) * world.cellMeters - half;
    const minZ = building.z0 * world.cellMeters - half;
    const maxZ = (building.z1 + 1) * world.cellMeters - half;
    for (let i = 0; i < glow.positions.length; i += 3) {
      expect(glow.positions[i]).toBeGreaterThanOrEqual(minX - 0.1);
      expect(glow.positions[i]).toBeLessThanOrEqual(maxX + 0.1);
      expect(glow.positions[i + 2]).toBeGreaterThanOrEqual(minZ - 0.1);
      expect(glow.positions[i + 2]).toBeLessThanOrEqual(maxZ + 0.1);
    }
  });

  it('lights the windows a placed card model brings with it', () => {
    const cottage = placedCard('cottage')!;
    const world = flatWorld();
    for (let x = 8; x <= 20; x += 1) world.addRoadCell(x, 9);
    // The card's own size and floors: P-3.7 draws its approved model instead of the parametric box.
    const plan = planPlacement(world, cottage, { x: 10, z: 10 }, { x: 11, z: 11 }, cottage.floors.default, {
      ...PLACE_OPTIONS,
      variant: 0,
      front: 'S',
    });
    new CommandBus().execute(placeCommand(world, plan, { day: 2, mode: 'classic' })!);
    const building = world.buildings[0];
    building.state = 'built';
    building.daysLeft = 0;
    world.touchBuildings();
    const glow = emptyGlow();
    buildBuildingMesh(world, glow);
    // The model's own lamps and lit windows (the ones `setNight` switches on in the preview tool)
    // are baked into the glow buffer too, a little after the street lamps.
    expect(glow.thresholds.length).toBeGreaterThan(0);
    // The front comes on together; the back and side windows one by one, and some stay dark (2).
    expect(glow.thresholds.filter((value) => value === 0.12).length).toBeGreaterThan(0);
    expect(glow.thresholds.every((value) => value === 0.12 || value === 2 || (value >= 0.06 && value < 0.8))).toBe(true);
    expect(glow.thresholds.some((value) => value !== 0.12 && value < 0.8)).toBe(true);
    const half = (world.size * world.cellMeters) / 2;
    for (let i = 0; i < glow.positions.length; i += 3) {
      expect(Math.abs(glow.positions[i])).toBeLessThanOrEqual(half);
      expect(Math.abs(glow.positions[i + 2])).toBeLessThanOrEqual(half);
    }
  });

  it('leaves a building site dark until it is finished', () => {
    const { world, building } = finishedBuilding();
    building.state = 'constructing';
    building.daysLeft = constructionDaysForSize(building.cells.length, building.floors);
    world.touchBuildings();
    const glow = emptyGlow();
    buildBuildingMesh(world, glow);
    expect(glow.positions).toEqual([]);
  });
});

describe('lamp halo and cone', () => {
  it('a halo is four corners on one point that carry their corner and size', () => {
    const glow = emptyGlow();
    glowHalo(glow, 1, 2, 3, 1.5, [1, 1, 1]);
    expect(glow.positions).toEqual([1, 2, 3, 1, 2, 3, 1, 2, 3, 1, 2, 3]);
    expect(glow.normals.filter((_, i) => i % 3 === 2).every((z) => z === -1.5)).toBe(true);
    expect(glow.indices.length).toBe(6);
  });

  it('a cone is bright at the head and black on the ground', () => {
    const glow = emptyGlow();
    glowCone(glow, 0, 4, 0, 0, 3, [1, 1, 1]);
    expect(glow.colors[0]).toBeGreaterThan(0);
    expect(glow.colors.slice(3).every((value) => value === 0)).toBe(true);
    expect(glow.positions[1]).toBe(4);
    expect(glow.positions[4]).toBe(0);
  });
});
