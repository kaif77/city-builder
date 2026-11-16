import { describe, expect, it } from 'vitest';
import { flatWorld, scenery } from '../test/worlds';
import { CommandBus } from './commands';
import { previewForTool } from './preview';
import {
  planRoad,
  planRoadShape,
  restoreRoads,
  roadCommand,
  saveRoads,
  type RoadPlan,
  type RoadPlanOptions,
  type RoadShapeOptions,
} from './roads';
import { pierPoints, STRUCTURE_RULES } from './structures';
import type { TerrainWorld } from './world';

const OPTS: RoadPlanOptions = { money: 500000, mode: 'classic', residents: 20000, day: 1 };

const level = (offset: number, profile: 'level' | 'grade' = 'level'): RoadPlanOptions & RoadShapeOptions => ({
  ...OPTS,
  shape: 'straight',
  snapAngle: false,
  profile,
  levelOffset: offset,
});

function build(world: TerrainWorld, plan: RoadPlan) {
  const command = roadCommand(world, plan);
  if (!command) throw new Error(`not allowed: ${plan.reasonKey}`);
  const bus = new CommandBus();
  bus.execute(command);
  return bus;
}

const edges = (world: TerrainWorld) => [...world.roads.edges.values()];

/** A world climbing by `percent` from the west edge to the east edge. */
function slopeWorld(percent: number): TerrainWorld {
  const world = flatWorld({ size: 32 });
  const size = world.size;
  for (let z = 0; z <= size; z += 1) {
    for (let x = 0; x <= size; x += 1) world.heights[z * (size + 1) + x] = 10 + (x * 8 * percent) / 100;
  }
  return world;
}

describe('structure data (C-2.4)', () => {
  it('keeps every spec number in structures.json', () => {
    expect(STRUCTURE_RULES.bridge.clearanceMeters).toBe(6);
    expect(STRUCTURE_RULES.bridge.navigableClearanceMeters).toBe(12);
    expect(STRUCTURE_RULES.viaduct.pierSpacingMeters).toBe(24);
    expect(STRUCTURE_RULES.viaduct.clearanceMeters).toBe(5);
    expect(STRUCTURE_RULES.viaduct.maxHeightMeters).toBe(40);
    expect(STRUCTURE_RULES.tunnel.maxDepthMeters).toBe(40);
    expect(STRUCTURE_RULES.tunnel.maxLengthMeters).toBe(1000);
    expect(STRUCTURE_RULES.tunnel.portalMaxSlopePercent).toBe(35);
    expect(STRUCTURE_RULES.bridge.variants.map((variant) => variant.maxSpanMeters)).toEqual([64, 128, 256]);
  });
});

describe('bridges (automatic over water)', () => {
  it('builds a beam bridge at water level + 6 m, and charges the bridge price on the water tile', () => {
    const world = flatWorld({ size: 32, water: [{ x: 6, z: 5 }] });
    const plan = planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS);
    expect(plan.allowed).toBe(true);
    expect(plan.structure).toBe('bridge');
    expect(plan.bridgeStyle).toBe('beam');
    expect(plan.deckMeters).toBeCloseTo(15.5, 1);
    expect(plan.cost).toBe(650);
    build(world, plan);
    const edge = edges(world)[0];
    expect(edge.structure).toBe('bridge');
    expect(edge.profile).toBe('level');
    expect(edge.levels[0]).toBeCloseTo(15.5, 1);
    expect(edge.levels[1]).toBeCloseTo(15.5, 1);
  });

  it('picks the arch for a wide span, and the cable for the widest', () => {
    const water = Array.from({ length: 10 }, (_, i) => ({ x: 6 + i, z: 5 }));
    const arch = planRoad(flatWorld({ size: 40, water }), 'boulevard', { x: 2, z: 5 }, { x: 20, z: 5 }, OPTS);
    expect(arch.allowed).toBe(true);
    expect(arch.bridgeStyle).toBe('arch');
    const wide = Array.from({ length: 20 }, (_, i) => ({ x: 6 + i, z: 5 }));
    const cable = planRoad(flatWorld({ size: 48, water: wide }), 'highway', { x: 2, z: 5 }, { x: 30, z: 5 }, OPTS);
    expect(cable.allowed).toBe(true);
    expect(cable.bridgeStyle).toBe('cable');
  });

  it('refuses a span longer than the type allows with msg.roads.spanTooLong', () => {
    const water = Array.from({ length: 15 }, (_, i) => ({ x: 6 + i, z: 5 }));
    const plan = planRoad(flatWorld({ size: 32, water }), 'street', { x: 2, z: 5 }, { x: 26, z: 5 }, OPTS);
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.roads.spanTooLong' });
    expect(plan.badTiles?.length).toBe(15);
  });

  it('shows the bridge price before the first click when the pointer is over water', () => {
    const world = flatWorld({ size: 32, water: [{ x: 8, z: 8 }] });
    const hover = previewForTool('road', { x: 8, z: 8 }, world, {
      roadType: 'street',
      money: 100000,
      mode: 'classic',
      residents: 0,
    });
    expect(hover.allowed).toBe(true);
    expect(hover.road?.structure).toBe('bridge');
    expect(hover.road?.cost).toBe(195);
    expect(hover.road?.deckMeters).toBeCloseTo(15.5, 1);
  });

  it('undoes and redoes the whole bridge in one step, money included', () => {
    const world = flatWorld({ size: 32, water: [{ x: 6, z: 5 }] });
    const before = world.treasury as number;
    const plan = planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS);
    const bus = build(world, plan);
    expect(world.treasury).toBe(before - plan.cost);
    bus.undo();
    expect(world.roads.edges.size).toBe(0);
    expect(world.treasury).toBe(before);
    bus.redo();
    expect(edges(world)[0].structure).toBe('bridge');
  });

  it('saves the structure and restores it', () => {
    const world = flatWorld({ size: 32, water: [{ x: 6, z: 5 }] });
    build(world, planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS));
    const saved = JSON.parse(JSON.stringify(saveRoads(world)));
    expect(saved.edges[0].structure).toBe('bridge');
    const other = flatWorld({ size: 32, water: [{ x: 6, z: 5 }] });
    restoreRoads(other, saved);
    expect(edges(other)[0].structure).toBe('bridge');
    expect(edges(other)[0].levels[0]).toBeCloseTo(15.5, 1);
  });
});

describe('viaducts (above the ground)', () => {
  it('a level road one step up is a viaduct on piers, built at four times the road price', () => {
    const world = flatWorld();
    const follow = planRoadShape(world, 'street', { x: 4, z: 10 }, { x: 24, z: 10 }, level(0, 'level'));
    const plan = planRoadShape(world, 'street', { x: 4, z: 10 }, { x: 24, z: 10 }, level(5.4));
    expect(plan.allowed).toBe(true);
    expect(plan.structure).toBe('viaduct');
    expect(plan.cost).toBe(follow.cost * 4);
    build(world, plan);
    expect(edges(world)[0].structure).toBe('viaduct');
    expect(edges(world)[0].levels[0]).toBeCloseTo(15.4, 1);
  });

  it('stands a pier every 24 m, never at its ends', () => {
    const points = pierPoints({ x: 32, z: 80 }, { x: 224, z: 80 }, null, 24);
    expect(points).toHaveLength(7);
    expect(points[0].x).toBeCloseTo(56, 4);
    expect(points[points.length - 1].x).toBeCloseTo(200, 4);
  });

  it('refuses less than 5 m of clearance over a road below (msg.structures.clearance)', () => {
    const world = flatWorld();
    build(world, planRoad(world, 'street', { x: 2, z: 10 }, { x: 20, z: 10 }, OPTS));
    const plan = planRoadShape(world, 'street', { x: 10, z: 2 }, { x: 10, z: 18 }, level(4));
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.structures.clearance' });
  });

  it('makes no junction where a road passes under a viaduct', () => {
    const world = flatWorld();
    const viaduct = planRoadShape(world, 'street', { x: 2, z: 10 }, { x: 30, z: 10 }, level(5.4));
    expect(viaduct.allowed).toBe(true);
    build(world, viaduct);
    const nodesBefore = world.roads.nodes.size;
    const under = planRoad(world, 'street', { x: 16, z: 2 }, { x: 16, z: 18 }, OPTS);
    expect(under.allowed).toBe(true);
    build(world, under);
    expect(world.roads.nodes.size).toBe(nodesBefore + 2);
    expect(edges(world).filter((edge) => !edge.structure)).toHaveLength(1);
  });

  it('refuses higher than 40 m (msg.structures.tooHigh)', () => {
    const world = flatWorld();
    const plan = planRoadShape(world, 'street', { x: 4, z: 10 }, { x: 24, z: 10 }, level(45));
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.structures.tooHigh' });
  });

  it('refuses a pier on a building (msg.structures.pierBlocked)', () => {
    // A 192 m viaduct: piers at 24, 48, … m, so the first stands 3 cells east of the start.
    const world = flatWorld({ size: 32, scenery: [scenery('stoneBarn', 7, 10)] });
    const plan = planRoadShape(world, 'street', { x: 4, z: 10 }, { x: 28, z: 10 }, level(5.4));
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.structures.pierBlocked', reasonVars: { name: 'scenery.stoneBarn' } });
  });

  it('refuses a ramp that does not fit before a junction (msg.structures.rampTooShort)', () => {
    const world = flatWorld();
    // A T junction at (10, 10): the road along z = 10, and a road coming up to its side.
    build(world, planRoad(world, 'street', { x: 2, z: 10 }, { x: 20, z: 10 }, OPTS));
    build(world, planRoad(world, 'street', { x: 10, z: 2 }, { x: 10, z: 10 }, OPTS));
    // 20 m up needs 200 m of ramp at a street's 10 % grade: far more than this 113 m drag.
    const plan = planRoadShape(world, 'street', { x: 10, z: 10 }, { x: 18, z: 18 }, level(20));
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.structures.rampTooShort' });
  });
});

describe('tunnels (below the ground)', () => {
  it('a level road one step down is a tunnel between two portals', () => {
    const world = flatWorld();
    const plan = planRoadShape(world, 'street', { x: 4, z: 10 }, { x: 24, z: 10 }, level(-5.4));
    expect(plan.allowed).toBe(true);
    expect(plan.structure).toBe('tunnel');
    build(world, plan);
    const edge = edges(world)[0];
    expect(edge.structure).toBe('tunnel');
    expect(edge.levels[0]).toBeCloseTo(4.6, 1);
    // The portals are the edge's two ends: derived, never saved.
    expect(world.roads.nodes.get(edge.from)).toBeTruthy();
    expect(world.roads.nodes.get(edge.to)).toBeTruthy();
  });

  it('refuses a tunnel under water (msg.structures.tunnelWater)', () => {
    const world = flatWorld({ size: 32, water: [{ x: 10, z: 10 }] });
    const plan = planRoadShape(world, 'street', { x: 4, z: 10 }, { x: 20, z: 10 }, level(-5.4));
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.structures.tunnelWater' });
    expect(plan.badTiles).toEqual([{ x: 10, z: 10 }]);
  });

  it('refuses longer than 1 km and deeper than 40 m (msg.structures.tunnelLimit)', () => {
    const long = planRoadShape(flatWorld({ size: 200 }), 'street', { x: 4, z: 100 }, { x: 180, z: 100 }, level(-5.4));
    expect(long).toMatchObject({ allowed: false, reasonKey: 'msg.structures.tunnelLimit' });
    const deep = planRoadShape(flatWorld(), 'street', { x: 4, z: 10 }, { x: 24, z: 10 }, level(-45));
    expect(deep).toMatchObject({ allowed: false, reasonKey: 'msg.structures.tunnelLimit' });
  });

  it('refuses a portal on ground steeper than 35 % (msg.structures.portalSteep)', () => {
    const world = slopeWorld(40);
    const plan = planRoadShape(world, 'street', { x: 4, z: 10 }, { x: 6, z: 10 }, level(-10));
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.structures.portalSteep' });
  });
});

describe('two structures at one level', () => {
  it('refuses two structures crossing at the same height (msg.structures.sameLevel)', () => {
    const world = flatWorld({ size: 40 });
    const first = planRoadShape(world, 'street', { x: 2, z: 12 }, { x: 30, z: 12 }, level(5.4));
    expect(first.allowed).toBe(true);
    build(world, first);
    const second = planRoadShape(world, 'street', { x: 16, z: 2 }, { x: 16, z: 24 }, level(5.4));
    expect(second).toMatchObject({ allowed: false, reasonKey: 'msg.structures.sameLevel' });
  });
});

describe('two decks may not cut through each other (owner report 2026-11-16)', () => {
  /** A small lake from x 10..16, z 10..16: a street (64 m span) can bridge it both ways. */
  function lakeWorld() {
    const water: Array<{ x: number; z: number }> = [];
    for (let x = 10; x <= 16; x += 1) for (let z = 10; z <= 16; z += 1) water.push({ x, z });
    return flatWorld({ size: 32, water });
  }

  it('refuses a bridge drawn a little above another bridge (msg.structures.bridgeClearance)', () => {
    const world = lakeWorld();
    const first = planRoad(world, 'street', { x: 4, z: 13 }, { x: 22, z: 13 }, OPTS);
    expect(first).toMatchObject({ allowed: true, structure: 'bridge' });
    build(world, first);
    // 17 m over a 15.5 m deck: 1.5 m apart, so the upper deck would slice through the railings.
    const second = planRoadShape(world, 'street', { x: 13, z: 4 }, { x: 13, z: 22 }, level(7));
    expect(second.reasonKey ?? 'allowed').toBe('msg.structures.bridgeClearance');
    expect(second.badTiles?.length).toBe(1);
  });

  it('allows a deck that really clears the one below', () => {
    const world = lakeWorld();
    build(world, planRoad(world, 'street', { x: 4, z: 13 }, { x: 22, z: 13 }, OPTS));
    // 24 m over the 15.5 m deck: 8.5 m of space, well over the 6 m clearance.
    const second = planRoadShape(world, 'street', { x: 13, z: 4 }, { x: 13, z: 22 }, level(14));
    expect(second.reasonKey ?? 'allowed').toBe('allowed');
    expect(second.structure).toBe('bridge');
    expect(second.deckMeters).toBeCloseTo(24, 1);
  });

  it('refuses an L corner that lands on another bridge', () => {
    // The hole the old check had: the corner sat exactly on the other bridge's line, so the two
    // straight centre lines never crossed and nothing was refused.
    const water: Array<{ x: number; z: number }> = [];
    for (let x = 8; x <= 24; x += 1) for (let z = 6; z <= 26; z += 1) water.push({ x, z });
    const world = flatWorld({ size: 40, water });
    build(world, planRoad(world, 'highway', { x: 2, z: 16 }, { x: 30, z: 16 }, OPTS));
    const l = planRoadShape(world, 'highway', { x: 12, z: 4 }, { x: 20, z: 24 }, {
      ...OPTS,
      shape: 'straight',
      snapAngle: false,
    });
    expect(l.allowed).toBe(false);
  });

  it('still lets a bridge grow from another bridge\'s end', () => {
    const world = lakeWorld();
    build(world, planRoad(world, 'street', { x: 4, z: 13 }, { x: 13, z: 13 }, OPTS));
    const more = planRoad(world, 'street', { x: 13, z: 13 }, { x: 22, z: 13 }, OPTS);
    expect(more.reasonKey ?? 'allowed').toBe('allowed');
    build(world, more);
    expect(edges(world)).toHaveLength(2);
  });

  it('refuses raising a bridge into the bridge above it', () => {
    const world = lakeWorld();
    build(world, planRoad(world, 'street', { x: 4, z: 13 }, { x: 22, z: 13 }, OPTS));
    const above = planRoadShape(world, 'street', { x: 13, z: 4 }, { x: 13, z: 22 }, level(14));
    expect(above.reasonKey ?? 'allowed').toBe('allowed');
    build(world, above);
    // Dragging along the lower bridge to lift it 4 m under the upper one is refused.
    const raise = planRoadShape(world, 'street', { x: 4, z: 13 }, { x: 22, z: 13 }, level(18));
    expect(raise.reasonKey ?? 'allowed').toBe('msg.structures.bridgeClearance');
  });
});

describe('replacing a bridge by dragging along it', () => {
  it('keeps the road type, raises the deck and undoes in one step', () => {
    const world = flatWorld({ size: 32, water: [{ x: 6, z: 5 }] });
    build(world, planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS));
    expect(edges(world)[0].levels[0]).toBeCloseTo(15.5, 1);
    const replace = planRoadShape(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, level(20));
    expect(replace.allowed).toBe(true);
    expect(replace.structure).toBe('bridge');
    // Nothing about the span or the type changed, so there is nothing more to pay.
    expect(replace.cost).toBe(0);
    const bus = build(world, replace);
    expect(edges(world)).toHaveLength(1);
    expect(edges(world)[0].typeId).toBe('street');
    // Level is measured from the ground under the drag's start: 10 m + 20 m.
    expect(edges(world)[0].levels[0]).toBeCloseTo(30, 1);
    bus.undo();
    expect(edges(world)[0].levels[0]).toBeCloseTo(15.5, 1);
  });
});
