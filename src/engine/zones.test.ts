import { describe, expect, it } from 'vitest';
import { CommandBus } from './commands';
import { flatWorld } from '../test/worlds';
import {
  ZONE_DENSITIES,
  ZONE_RULES,
  ZONE_TYPES,
  applySavedZones,
  frontageDistance,
  hasFrontage,
  openDensity,
  planZoneFill,
  planZoneStroke,
  planZoneTrail,
  zoneAtValue,
  zoneCommand,
  zoneTypeUnlock,
  zoneUnlock,
  zoneValue,
  zonedCellCount,
  zonesToSave,
} from './zones';

const OPTIONS = { mode: 'classic' as const, residents: 0 };
const SANDBOX = { mode: 'sandbox' as const, residents: 0 };
const RULES = OPTIONS;
const HOMES_LOW = zoneValue('homes', 'low');

/** A flat 32-cell world with one street tile at (10, 10) as the frontage. */
function worldWithRoad() {
  const world = flatWorld({ size: 32 });
  world.addRoadCell(10, 10);
  return world;
}

const paint = (world: ReturnType<typeof flatWorld>, from: { x: number; z: number }, to: { x: number; z: number }) =>
  planZoneStroke(world, 'zone', from, to, zoneValue('homes', 'low'), OPTIONS);

describe('zone rules (P-3.1)', () => {
  it('stores a type and a density in one byte and reads it back', () => {
    for (const type of ZONE_TYPES) {
      for (const density of ZONE_DENSITIES) {
        const value = zoneValue(type.id, density.id);
        expect(value).toBeGreaterThan(0);
        expect(zoneAtValue(value)).toEqual({ typeId: type.id, densityId: density.id });
      }
    }
    expect(zoneAtValue(0)).toBeNull();
    expect(zoneValue('nothing', 'low')).toBe(0);
  });

  it('measures the frontage as a square: 4 cells back from a road, and no further', () => {
    const world = worldWithRoad();
    expect(frontageDistance(world, 10, 10)).toBe(0);
    expect(hasFrontage(world, 10, 14)).toBe(true);
    expect(hasFrontage(world, 14, 14)).toBe(true);
    expect(hasFrontage(world, 10, 15)).toBe(false);
    expect(hasFrontage(world, 15, 10)).toBe(false);
    expect(ZONE_RULES.maxDepthCells).toBe(4);
  });

  it('paints a rectangle beside a road as one stroke, and one undo takes it all back', () => {
    const world = worldWithRoad();
    const plan = paint(world, { x: 11, z: 10 }, { x: 12, z: 11 });
    expect(plan.allowed).toBe(true);
    expect(plan.cells).toHaveLength(4);
    expect(plan.cost).toBe(0);
    const bus = new CommandBus();
    const command = zoneCommand(world, plan);
    expect(command).toBeTruthy();
    bus.execute(command!);
    expect(world.zoneValueAt(11, 10)).toBe(zoneValue('homes', 'low'));
    expect(world.zoneValueAt(12, 11)).toBe(zoneValue('homes', 'low'));
    expect(bus.undoCount).toBe(1);
    bus.undo();
    expect(world.zoneValueAt(11, 10)).toBe(0);
    expect(world.zoneValueAt(12, 11)).toBe(0);
  });

  it('refuses a stroke with no road in reach, and paints nothing', () => {
    const world = flatWorld({ size: 32 });
    const plan = paint(world, { x: 20, z: 20 }, { x: 21, z: 21 });
    expect(plan.allowed).toBe(false);
    expect(plan.reasonKey).toBe('msg.zoning.noRoad');
    expect(plan.cells).toHaveLength(0);
    expect(zoneCommand(world, plan)).toBeNull();
  });

  it('refuses water and a slope over 35 %', () => {
    const wet = flatWorld({ size: 32, water: [{ x: 12, z: 10 }] });
    wet.addRoadCell(10, 10);
    const overWater = paint(wet, { x: 12, z: 10 }, { x: 12, z: 10 });
    expect(overWater.reasonKey).toBe('msg.zoning.water');

    // A 6 m step between two columns is a 75 % slope on the cell that straddles it.
    const steep = flatWorld({ size: 32, bumps: (x) => (x >= 12 ? 6 : 0) });
    steep.addRoadCell(10, 10);
    expect(steep.slopePercent(11, 10)).toBeGreaterThan(35);
    const onSlope = paint(steep, { x: 11, z: 10 }, { x: 11, z: 10 });
    expect(onSlope.reasonKey).toBe('msg.zoning.tooSteep');
  });

  it('leaves the cells under a road out of the stroke and says how many it skipped', () => {
    const world = worldWithRoad();
    const plan = paint(world, { x: 10, z: 10 }, { x: 11, z: 10 });
    expect(plan.allowed).toBe(true);
    expect(plan.cells).toEqual([{ x: 11, z: 10 }]);
    expect(plan.skipped).toBe(1);
  });

  it('keeps a locked density out in Classic and open in Sandbox', () => {
    const world = worldWithRoad();
    const locked = planZoneStroke(world, 'zone', { x: 11, z: 10 }, { x: 11, z: 10 }, zoneValue('offices', 'high'), OPTIONS);
    expect(locked.allowed).toBe(false);
    expect(locked.reasonKey).toBe('msg.lock.population');
    expect(locked.reasonVars?.n).toBe(zoneUnlock('offices', 'high'));
    const sandbox = planZoneStroke(world, 'zone', { x: 11, z: 10 }, { x: 11, z: 10 }, zoneValue('offices', 'high'), SANDBOX);
    expect(sandbox.allowed).toBe(true);
  });

  it('fill zones the whole closed block in one click, and refuses an open field', () => {
    const world = flatWorld({ size: 24 });
    // A 5 × 5 ring of roads closes off the 3 × 3 of land inside it.
    for (let x = 8; x <= 12; x += 1) {
      world.addRoadCell(x, 8);
      world.addRoadCell(x, 12);
    }
    for (let z = 9; z <= 11; z += 1) {
      world.addRoadCell(8, z);
      world.addRoadCell(12, z);
    }
    const fill = planZoneFill(world, 'zone', { x: 10, z: 10 }, HOMES_LOW, RULES);
    expect(fill.allowed).toBe(true);
    expect(fill.tiles).toHaveLength(9);
    expect(fill.cells).toHaveLength(9);
    // One undo takes the whole block back.
    const bus = new CommandBus();
    bus.execute(zoneCommand(world, fill)!);
    expect(zonedCellCount(world)).toBe(9);
    bus.undo();
    expect(zonedCellCount(world)).toBe(0);
    // A field that reaches the map edge is not a block yet.
    const open = planZoneFill(world, 'zone', { x: 2, z: 2 }, HOMES_LOW, RULES);
    expect(open.allowed).toBe(false);
    expect(open.reasonKey).toBe('msg.zoning.fillOpen');
    // Fill starts on open ground, never on a road or water.
    expect(planZoneFill(world, 'zone', { x: 8, z: 10 }, HOMES_LOW, RULES).reasonKey).toBe('msg.zoning.fillBlocked');
    const wet = planZoneFill(world, 'zone', { x: 3, z: 20 }, HOMES_LOW, RULES);
    expect(['msg.zoning.water', 'msg.zoning.fillOpen']).toContain(wet.reasonKey);
  });

  it("paints a building's cells with every brush, which is how \"wrong zone\" is made (P-3.4)", () => {
    const world = flatWorld({ size: 32 });
    // A road ring around a 3 x 3 block, so Fill has a closed block, and a house in the middle.
    for (let x = 8; x <= 12; x += 1) {
      world.addRoadCell(x, 8);
      world.addRoadCell(x, 12);
    }
    for (let z = 8; z <= 12; z += 1) {
      world.addRoadCell(8, z);
      world.addRoadCell(12, z);
    }
    world.addBuildingCell(10, 10, 'building.name.house', 'b1');

    // A rectangle paints the building's own cell (nothing is skipped).
    const stroke = planZoneStroke(world, 'zone', { x: 10, z: 10 }, { x: 10, z: 10 }, HOMES_LOW, OPTIONS);
    expect(stroke.allowed).toBe(true);
    expect(stroke.cells).toEqual([{ x: 10, z: 10 }]);
    expect(stroke.skipped).toBe(0);

    // Fill zones the whole block: a built lot is part of the block, not a wall in it.
    const fill = planZoneFill(world, 'zone', { x: 9, z: 9 }, HOMES_LOW, OPTIONS);
    expect(fill.allowed).toBe(true);
    expect(fill.cells).toHaveLength(9);
    expect(fill.cells).toContainEqual({ x: 10, z: 10 });

    // A road is still never painted.
    const across = planZoneStroke(world, 'zone', { x: 8, z: 10 }, { x: 8, z: 10 }, HOMES_LOW, OPTIONS);
    expect(across.cells).toHaveLength(0);
    expect(across.skipped).toBe(1);
  });

  it('paint follows the pointer cell by cell, writes each cell once, and undoes as one step', () => {
    const world = worldWithRoad();
    // A zig-zag trail beside the street, with one cell the pointer passed twice.
    const trail = [
      { x: 11, z: 10 },
      { x: 11, z: 11 },
      { x: 12, z: 11 },
      { x: 11, z: 11 },
      { x: 12, z: 12 },
    ];
    const plan = planZoneTrail(world, 'zone', trail, HOMES_LOW, RULES);
    expect(plan.allowed).toBe(true);
    expect(plan.tiles).toHaveLength(4);
    expect(plan.cells).toHaveLength(4);
    const bus = new CommandBus();
    bus.execute(zoneCommand(world, plan)!);
    expect(zonedCellCount(world)).toBe(4);
    bus.undo();
    expect(zonedCellCount(world)).toBe(0);
    // The far cell has no frontage, so the stroke keeps the line's near cells (rule per cell). Until 2026-12-28
    // the whole stroke was refused when the last cell was too far (play-test finding 24).
    const mixed = planZoneTrail(world, 'zone', [{ x: 11, z: 10 }, { x: 22, z: 22 }], HOMES_LOW, RULES);
    expect(mixed.cells).toEqual([{ x: 11, z: 10 }]);
    expect(mixed.leftOut).toBe(1);
    expect(mixed.allowed).toBe(true);
    const farOnly = planZoneTrail(world, 'zone', [{ x: 22, z: 22 }], HOMES_LOW, RULES);
    expect(farOnly.allowed).toBe(false);
    expect(farOnly.reasonKey).toBe('msg.zoning.noRoad');
  });

  it('treats painting the same zone over itself as a green no-op, not a refusal', () => {
    const world = worldWithRoad();
    new CommandBus().execute(zoneCommand(world, paint(world, { x: 11, z: 10 }, { x: 11, z: 10 }))!);
    const again = paint(world, { x: 11, z: 10 }, { x: 11, z: 10 });
    expect(again.allowed).toBe(true);
    expect(again.cells).toHaveLength(0);
    expect(again.already).toBe(1);
    expect(again.reasonKey).toBeNull();
    expect(zoneCommand(world, again)).toBeNull();
  });

  it('clears only painted cells, and says so when there is nothing to clear', () => {
    const world = worldWithRoad();
    const bus = new CommandBus();
    bus.execute(zoneCommand(world, paint(world, { x: 11, z: 10 }, { x: 11, z: 11 }))!);
    const clear = planZoneStroke(world, 'dezone', { x: 11, z: 10 }, { x: 11, z: 11 }, 0, OPTIONS);
    expect(clear.allowed).toBe(true);
    expect(clear.cells).toHaveLength(2);
    bus.execute(zoneCommand(world, clear)!);
    expect(world.zoneValueAt(11, 10)).toBe(0);

    const empty = planZoneStroke(world, 'dezone', { x: 11, z: 10 }, { x: 11, z: 11 }, 0, OPTIONS);
    expect(empty.allowed).toBe(false);
    expect(empty.reasonKey).toBe('msg.zoning.nothing');
  });

  it('has its own revision: only zoning rebuilds the overlay, not terrain or roads', () => {
    const world = worldWithRoad();
    const start = world.zoneRevision;
    // A dig, a road and a scenery change move the world revision, never the zone one.
    world.touch();
    world.setCornerHeight(3, 3, 20);
    world.addRoadCell(20, 20);
    expect(world.zoneRevision).toBe(start);
    expect(world.revision).toBeGreaterThan(0);

    const bus = new CommandBus();
    bus.execute(zoneCommand(world, paint(world, { x: 11, z: 10 }, { x: 11, z: 10 }))!);
    expect(world.zoneRevision).toBe(start + 1);
    bus.undo();
    expect(world.zoneRevision).toBe(start + 2);
    // Writing the value a cell already has is not a change.
    world.setZoneValue(11, 10, 0);
    expect(world.zoneRevision).toBe(start + 2);
  });

  it('saves zones as index/value pairs and loads them into a fresh city', () => {
    const world = worldWithRoad();
    new CommandBus().execute(zoneCommand(world, paint(world, { x: 11, z: 10 }, { x: 12, z: 11 }))!);
    const saved = zonesToSave(world);
    expect(saved.tiles).toHaveLength(8);

    const fresh = flatWorld({ size: 32 });
    applySavedZones(fresh, saved);
    for (const [x, z] of [
      [11, 10],
      [12, 11],
    ]) {
      expect(fresh.zoneValueAt(x, z)).toBe(zoneValue('homes', 'low'));
    }
    // Bad entries are ignored, never crash a load.
    applySavedZones(fresh, { tiles: [-1, 5, 999999, 5, 3, 999, 4] });
    expect(fresh.zoneValueAt(11, 10)).toBe(0);
  });
});

describe('a density in hand never locks an open type (play-test 20k, fair play)', () => {
  it('a type opens with its easiest density', () => {
    expect(zoneTypeUnlock('offices')).toBe(zoneUnlock('offices', 'low'));
    expect(zoneTypeUnlock('homes')).toBe(0);
  });

  it('keeps the density in hand when it is open, else takes the densest open one', () => {
    const medium = zoneUnlock('offices', 'medium');
    expect(openDensity('offices', 'high', zoneUnlock('offices', 'high'))).toBe('high');
    expect(openDensity('offices', 'high', medium)).toBe('medium');
    expect(openDensity('offices', 'high', medium - 1)).toBe('low');
    expect(openDensity('offices', 'low', medium)).toBe('low');
  });

  it('nothing open: the density in hand stays, and the type itself is locked', () => {
    expect(openDensity('offices', 'high', 0)).toBe('high');
  });
});
