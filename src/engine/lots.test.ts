import { describe, expect, it } from 'vitest';
import { CommandBus } from './commands';
import { flatWorld } from '../test/worlds';
import {
  LOT_RULES,
  ageLots,
  buildLots,
  frontageOf,
  lotDecayCommand,
  lotsOf,
  lotsSummary,
  type LotAges,
} from './lots';
import { planZoneStroke, zoneAtValue, zoneCommand, zoneValue } from './zones';

const OPTIONS = { mode: 'sandbox' as const, residents: 0 };

/** A flat world with a street along row 9 from x = 8 to 20, so a wide block has frontage. */
function streetWorld(seed = 12345) {
  const world = flatWorld({ size: 40 });
  world.meta.seed = seed;
  for (let x = 8; x <= 20; x += 1) world.addRoadCell(x, 9);
  return world;
}

function paintRect(world: ReturnType<typeof streetWorld>, x0: number, z0: number, x1: number, z1: number, value: number) {
  const plan = planZoneStroke(world, 'zone', { x: x0, z: z0 }, { x: x1, z: z1 }, value, OPTIONS);
  const command = zoneCommand(world, plan);
  if (command) new CommandBus().execute(command);
  return plan;
}

describe('lots (P-3.3)', () => {
  it('groups painted cells into rectangles of 1×1 to 4×4 that cover every cell once', () => {
    const world = streetWorld();
    paintRect(world, 10, 10, 16, 13, zoneValue('homes', 'low'));
    const lots = lotsOf(world);
    expect(lots.length).toBeGreaterThan(0);

    const seen = new Set<string>();
    for (const lot of lots) {
      const width = lot.x1 - lot.x0 + 1;
      const height = lot.z1 - lot.z0 + 1;
      expect(width).toBeLessThanOrEqual(LOT_RULES.maxSizeCells);
      expect(height).toBeLessThanOrEqual(LOT_RULES.maxSizeCells);
      expect(width * height).toBe(lot.cells.length);
      expect(lot.value).toBe(zoneValue('homes', 'low'));
      expect(zoneAtValue(lot.value)?.typeId).toBe('homes');
      for (const cell of lot.cells) {
        const key = `${cell.x},${cell.z}`;
        expect(seen.has(key)).toBe(false);
        seen.add(key);
        expect(world.zoneValueAt(cell.x, cell.z)).toBe(lot.value);
      }
    }
    // 7 columns × 4 rows of painted land, all covered.
    expect(seen.size).toBe(28);
  });

  it('gives the same city the same lots, and a different seed a different grouping', () => {
    const a = streetWorld(12345);
    const b = streetWorld(12345);
    const c = streetWorld(777);
    for (const world of [a, b, c]) paintRect(world, 10, 10, 16, 13, zoneValue('homes', 'low'));
    expect(buildLots(a).map((lot) => lot.id)).toEqual(buildLots(b).map((lot) => lot.id));
    expect(buildLots(a).map((lot) => lot.id)).not.toEqual(buildLots(c).map((lot) => lot.id));
  });

  it('remembers the road cell each lot faces, and warns when that road is gone', () => {
    const world = streetWorld();
    paintRect(world, 11, 10, 14, 12, zoneValue('homes', 'low'));
    const lots = lotsOf(world);
    expect(lotsSummary(world)).toEqual({ total: lots.length, waiting: lots.length, noAccess: 0, built: 0 });
    for (const lot of lots) {
      expect(lot.frontage).not.toBeNull();
      const front = lot.frontage!;
      expect(world.roadCells.has(world.cellIndex(front.x, front.z))).toBe(true);
      expect(front.edge).toBe('N');
    }

    // Bulldoze the street: every lot keeps its zone but loses its access.
    for (let x = 8; x <= 20; x += 1) world.roadCells.delete(world.cellIndex(x, 9));
    world.invalidateLots();
    expect(lotsOf(world).every((lot) => lot.state === 'noAccess' && lot.frontage === null)).toBe(true);
    expect(lotsSummary(world).noAccess).toBe(lots.length);

    // A street back in reach gives it back.
    world.addRoadCell(12, 9);
    expect(lotsOf(world).every((lot) => lot.state === 'waiting')).toBe(true);
  });

  it('never lets one lot span two zones, and undo puts the previous grouping back', () => {
    const world = streetWorld();
    paintRect(world, 10, 10, 15, 12, zoneValue('homes', 'low'));
    const before = lotsOf(world).map((lot) => lot.id);

    const bus = new CommandBus();
    const repaint = planZoneStroke(
      world,
      'zone',
      { x: 12, z: 11 },
      { x: 12, z: 11 },
      zoneValue('homes', 'high'),
      OPTIONS,
    );
    bus.execute(zoneCommand(world, repaint)!);
    const after = lotsOf(world);
    for (const lot of after) {
      const values = new Set(lot.cells.map((cell) => world.zoneValueAt(cell.x, cell.z)));
      expect(values.size).toBe(1);
    }
    expect(after.map((lot) => lot.id)).not.toEqual(before);

    bus.undo();
    expect(lotsOf(world).map((lot) => lot.id)).toEqual(before);
  });

  it('sends a waiting lot back to unzoned after 60 idle days, as one undo step', () => {
    const world = streetWorld();
    paintRect(world, 11, 10, 14, 11, zoneValue('homes', 'low'));
    const lots = lotsOf(world);
    const ages: LotAges = {};

    // 59 days: nothing decays yet.
    expect(ageLots(world, ages, LOT_RULES.decayDays - 1)).toHaveLength(0);
    expect(world.zones.some((value) => value !== 0)).toBe(true);

    // One more day: every waiting lot goes back to unzoned, and its cells come back as one step.
    const bus = new CommandBus();
    let decayed: { x: number; z: number }[] = [];
    for (let day = 0; day < 3; day += 1) {
      const cells = ageLots(world, ages, 1);
      if (cells.length === 0) continue;
      decayed = cells;
      bus.execute(lotDecayCommand(world, cells)!);
      break;
    }
    expect(decayed.length).toBe(8);
    expect(world.zones.every((value) => value === 0)).toBe(true);
    expect(lotsOf(world)).toHaveLength(0);
    expect(bus.undoCount).toBe(1);

    bus.undo();
    expect(lotsOf(world).map((lot) => lot.id)).toEqual(lots.map((lot) => lot.id));
  });

  it('does not decay a lot that is only blocked, so the player can still see the warning', () => {
    const world = streetWorld();
    paintRect(world, 11, 10, 13, 11, zoneValue('homes', 'low'));
    for (let x = 8; x <= 20; x += 1) world.roadCells.delete(world.cellIndex(x, 9));
    world.invalidateLots();
    const ages: LotAges = {};
    expect(ageLots(world, ages, LOT_RULES.decayDays + 10)).toHaveLength(0);
    expect(world.zones.some((value) => value !== 0)).toBe(true);
  });
});

describe('the side a plot faces (2026-12-28)', () => {
  it('is its own street, not a road tile at its corner', () => {
    const world = flatWorld({ size: 40 });
    for (let z = 8; z <= 24; z += 1) world.addRoadCell(20, z);
    expect(frontageOf(world, 21, 12, 22, 13)?.edge).toBe('W');
    expect(frontageOf(world, 18, 12, 19, 13)?.edge).toBe('E');
    for (let x = 2; x < 20; x += 1) world.addRoadCell(x, 8);
    expect(frontageOf(world, 4, 9, 5, 10)?.edge).toBe('N');
    expect(frontageOf(world, 4, 6, 5, 7)?.edge).toBe('S');
  });

  it('still gives access past a corner when no street runs along the plot', () => {
    const world = flatWorld({ size: 40 });
    world.addRoadCell(10, 10);
    expect(frontageOf(world, 11, 11, 12, 12)).not.toBeNull();
    expect(frontageOf(world, 14, 14, 15, 15)).not.toBeNull();
    expect(frontageOf(world, 15, 15, 16, 16)).toBeNull();
  });
});
