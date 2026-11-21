import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { CommandBus } from './commands';
import { previewForTool } from './preview';
import {
  ROAD_PROFILES,
  ROAD_RULES,
  ROAD_SIDES,
  planRoad,
  planRoadShape,
  restoreRoads,
  roadCommand,
  saveRoads,
  type RoadPlan,
  type RoadPlanOptions,
  type RoadShapeOptions,
} from './roads';
import type { TerrainWorld } from './world';

const OPTS: RoadPlanOptions = { money: 100000, mode: 'classic', residents: 20000, day: 1 };

/** A test world that climbs by `rise` metres from the west edge to the east edge. */
function rampWorld(rise: number): TerrainWorld {
  const world = flatWorld();
  const size = world.size;
  for (let z = 0; z <= size; z += 1) {
    for (let x = 0; x <= size; x += 1) world.heights[z * (size + 1) + x] = 10 + (x / size) * rise;
  }
  return world;
}

const drag = (profile: 'follow' | 'grade' | 'level', extra: Partial<RoadShapeOptions> = {}): RoadPlanOptions & RoadShapeOptions => ({
  ...OPTS,
  shape: 'straight',
  snapAngle: false,
  profile,
  ...extra,
});

function build(world: TerrainWorld, plan: RoadPlan) {
  const command = roadCommand(world, plan);
  if (!command) throw new Error(`not allowed: ${plan.reasonKey}`);
  const bus = new CommandBus();
  bus.execute(command);
  return bus;
}

const edges = (world: TerrainWorld) => [...world.roads.edges.values()];

describe('height profile data (C-2.2.4)', () => {
  it('keeps every stepper and override number in the road data file', () => {
    expect(ROAD_PROFILES).toEqual(['follow', 'grade', 'level']);
    expect(ROAD_SIDES).toEqual(['auto', 'slope', 'wall']);
    expect(ROAD_RULES.profile.levelStepMeters).toBe(5.4);
    expect(ROAD_RULES.profile.fineStepMeters).toBe(1);
    expect(ROAD_RULES.profile.superFineStepMeters).toBe(0.5);
    expect(ROAD_RULES.profile.maxLevelSteps).toBe(7);
    expect(ROAD_RULES.profile.steepOverridePercent).toBe(15);
    expect(ROAD_RULES.profile.steepOverrideCostMult).toBe(2);
  });
});

describe('follow ground', () => {
  it('leaves a road exactly as it was: no design heights, no cut or fill', () => {
    const world = flatWorld();
    const plan = planRoadShape(world, 'street', { x: 4, z: 10 }, { x: 20, z: 10 }, drag('follow'));
    expect(plan.allowed).toBe(true);
    expect(plan.profile).toBeUndefined();
    expect(plan.cutMeters).toBe(0);
    expect(plan.fillMeters).toBe(0);
    build(world, plan);
    for (const edge of edges(world)) {
      expect(edge.profile).toBe('follow');
      expect(edge.levels).toEqual([]);
      expect(edge.sideL).toBe('auto');
      expect(edge.sideR).toBe('auto');
    }
  });
});

describe('level profile', () => {
  it('pins the whole road to one height, the start ground plus the stepper', () => {
    const world = flatWorld();
    const plan = planRoadShape(world, 'street', { x: 4, z: 10 }, { x: 20, z: 10 }, drag('level', { levelOffset: 5.4 }));
    expect(plan.allowed).toBe(true);
    expect(plan.profile).toBe('level');
    expect(plan.levelMeters).toBeCloseTo(15.4, 1);
    expect(plan.fillMeters).toBeCloseTo(5.4, 1);
    build(world, plan);
    for (const edge of edges(world)) {
      expect(edge.profile).toBe('level');
      expect(edge.levels).toHaveLength(2);
      expect(edge.levels[0]).toBeCloseTo(15.4, 1);
      expect(edge.levels[1]).toBeCloseTo(15.4, 1);
    }
  });

  it('a small fill costs the same as one that follows flat ground; one step up is a viaduct (C-2.4)', () => {
    const follow = planRoadShape(flatWorld(), 'street', { x: 4, z: 10 }, { x: 24, z: 10 }, drag('follow'));
    const fill = planRoadShape(flatWorld(), 'street', { x: 4, z: 10 }, { x: 24, z: 10 }, drag('level', { levelOffset: 0.5 }));
    expect(follow.allowed && fill.allowed).toBe(true);
    expect(fill.cost).toBe(follow.cost);
    // One 5.4 m step is above the 4 m viaduct threshold: it is a viaduct and pays 4 times a road.
    const step = planRoadShape(flatWorld(), 'street', { x: 4, z: 10 }, { x: 24, z: 10 }, drag('level', { levelOffset: 5.4 }));
    expect(step.allowed).toBe(true);
    expect(step.structure).toBe('viaduct');
    expect(step.cost).toBe(follow.cost * 4);
  });

  it('fills down a hillside, and a level that would run under rising ground becomes a tunnel (C-2.4)', () => {
    const downhill = planRoadShape(rampWorld(8), 'street', { x: 24, z: 10 }, { x: 4, z: 10 }, drag('level'));
    expect(downhill.allowed).toBe(true);
    expect(downhill.fillMeters ?? 0).toBeGreaterThan(4);
    expect(downhill.cutMeters ?? 0).toBeLessThan(0.05);

    const uphill = planRoadShape(rampWorld(8), 'street', { x: 4, z: 10 }, { x: 24, z: 10 }, drag('level'));
    expect(uphill.allowed).toBe(true);
    expect(uphill.structure).toBe('tunnel');
  });

  it('gives the whole pencil one level, and pieces meet at the same height', () => {
    const world = flatWorld({ size: 64 });
    const trail = [0, 8, 16, 24, 32].map((x) => ({ x: x + 8, z: 30 }));
    const plan = planRoadShape(world, 'street', trail[0], trail[trail.length - 1], {
      ...drag('level', { levelOffset: 5.4 }),
      shape: 'curve',
      trail,
    });
    expect(plan.allowed).toBe(true);
    build(world, plan);
    const all = edges(world).filter((edge) => edge.profile === 'level');
    expect(all.length).toBeGreaterThan(0);
    const heights = new Set(all.map((edge) => edge.levels[0].toFixed(2)));
    expect(heights.size).toBe(1);
  });
});

describe('constant grade', () => {
  it('runs one slope from the drag’s first end to its second', () => {
    const world = rampWorld(20);
    const plan = planRoadShape(world, 'street', { x: 4, z: 10 }, { x: 24, z: 10 }, drag('grade'));
    expect(plan.allowed).toBe(true);
    expect(plan.profile).toBe('grade');
    expect(plan.gradePercent).toBeGreaterThan(5);
    build(world, plan);
    const edge = edges(world)[0];
    expect(edge.profile).toBe('grade');
    expect(edge.levels[1]).toBeGreaterThan(edge.levels[0]);
    // The two ends of the road sit on the design line, so the ground is neither cut nor filled much.
    expect(plan.fillMeters ?? 0).toBeLessThan(1);
    expect(plan.cutMeters ?? 0).toBeLessThan(0.4);
  });

  it('saves and restores the profile, heights and side treatment', () => {
    const world = flatWorld();
    const plan = planRoad(world, 'street', { x: 4, z: 10 }, { x: 20, z: 10 }, OPTS, null, {
      heights: { from: 12, to: 13 },
      profile: 'grade',
      side: 'wall',
    });
    expect(plan.allowed).toBe(true);
    build(world, plan);
    const saved = JSON.parse(JSON.stringify(saveRoads(world)));
    const other = flatWorld();
    restoreRoads(other, saved);
    const restored = edges(other)[0];
    expect(restored.profile).toBe('grade');
    expect(restored.levels[0]).toBeCloseTo(12, 5);
    expect(restored.levels[1]).toBeCloseTo(13, 5);
    expect(restored.sideL).toBe('wall');
    expect(restored.sideR).toBe('wall');
  });
});

describe('steep override (Shift+V)', () => {
  it('refuses a 12 % street, then lets it through with the override', () => {
    const steep = (override: boolean) => {
      const world = rampWorld(32);
      return planRoadShape(world, 'street', { x: 4, z: 10 }, { x: 24, z: 10 }, drag('grade', { steepOverride: override }));
    };
    const refused = steep(false);
    expect(refused.allowed).toBe(false);
    expect(refused.reasonKey).toBe('msg.roads.tooSteep');
    const allowed = steep(true);
    expect(allowed.allowed).toBe(true);
    expect(allowed.gradePercent).toBeGreaterThan(ROAD_RULES.profile.steepOverridePercent - 4);
    expect(allowed.gradePercent).toBeLessThan(ROAD_RULES.profile.steepOverridePercent);
  });

  it('still refuses beyond the override limit', () => {
    const world = rampWorld(48);
    const plan = planRoadShape(world, 'street', { x: 4, z: 10 }, { x: 20, z: 10 }, drag('grade', { steepOverride: true }));
    expect(plan.allowed).toBe(false);
    expect(plan.reasonKey).toBe('msg.roads.tooSteep');
  });

  it('charges the override price only above the type’s own limit', () => {
    const flatWithOverride = planRoadShape(flatWorld(), 'street', { x: 4, z: 10 }, { x: 24, z: 10 }, drag('level', { levelOffset: 5.4, steepOverride: true }));
    const flatPlain = planRoadShape(flatWorld(), 'street', { x: 4, z: 10 }, { x: 24, z: 10 }, drag('level', { levelOffset: 5.4 }));
    expect(flatWithOverride.allowed).toBe(true);
    expect(flatWithOverride.cost).toBe(flatPlain.cost);
  });
});

describe('side treatment', () => {
  it('stores the chosen side on both sides of the road', () => {
    const world = flatWorld();
    const plan = planRoadShape(world, 'street', { x: 4, z: 10 }, { x: 20, z: 10 }, drag('follow', { side: 'slope' }));
    expect(plan.side).toBe('slope');
    build(world, plan);
    expect(edges(world)[0].sideL).toBe('slope');
    expect(edges(world)[0].sideR).toBe('slope');
  });
});

describe('preview', () => {
  it('tells the pill the profile, height, sides and tile count while dragging', () => {
    const world = flatWorld({ size: 64 });
    const preview = previewForTool('road', { x: 24, z: 30 }, world, {
      roadType: 'street',
      money: 100000,
      mode: 'classic',
      residents: 20000,
      dragStart: { x: 8, z: 30 },
      roadShape: 'straight',
      profile: 'level',
      levelOffset: 5.4,
      side: 'wall',
    });
    expect(preview.allowed).toBe(true);
    expect(preview.road?.profile).toBe('level');
    expect(preview.road?.structure).toBe('viaduct');
    expect(preview.road?.levelMeters).toBeCloseTo(15.4, 1);
    expect(preview.road?.side).toBe('wall');
    expect(preview.road?.tileCount ?? 0).toBeGreaterThan(8);
    expect(preview.road?.fillMeters ?? 0).toBeCloseTo(5.4, 1);
  });
});
