import { describe, expect, it } from 'vitest';
import { growCity } from '../engine/buildings';
import { CommandBus } from '../engine/commands';
import { lotsOf } from '../engine/lots';
import { planZoneStroke, zoneCommand, zoneValue } from '../engine/zones';
import { flatWorld } from '../test/worlds';
import { buildLotMesh } from './lotMesh';

const DEMAND = { homes: 100, shops: 100, offices: 100, industry: 100 };

function zonedStreet() {
  const world = flatWorld({ size: 40 });
  for (let x = 8; x <= 20; x += 1) world.addRoadCell(x, 9);
  const plan = planZoneStroke(world, 'zone', { x: 8, z: 10 }, { x: 20, z: 13 }, zoneValue('homes', 'low'), {
    mode: 'sandbox',
    residents: 0,
  });
  new CommandBus().execute(zoneCommand(world, plan)!);
  return world;
}

describe('waiting plots are staked out (owner request 2026-12-28)', () => {
  const size = (world: ReturnType<typeof zonedStreet>) => buildLotMesh(world).indices.length;

  it('draws pegs and string on a waiting plot, and only the marker once its road is gone', () => {
    const world = zonedStreet();
    const staked = size(world);
    const lots = lotsOf(world).length;
    for (let x = 8; x <= 20; x += 1) world.removeRoadCell(x, 9);
    expect(lotsOf(world)).toHaveLength(lots);
    expect(size(world)).toBe(lots * 24);
    // Four corners, each with a peg of two strips and one string to the next corner.
    expect(staked).toBe(lots * (24 + 4 * 3 * 6));
  });

  it('takes the stakes away plot by plot as building starts', () => {
    const world = zonedStreet();
    const before = size(world);
    const lots = lotsOf(world).length;
    growCity(world, 1 / 144, { day: 2, mode: 'sandbox', demand: DEMAND });
    expect(size(world)).toBe((before / lots) * (lots - 1));
  });

  it('keeps every corner of the string inside its own plot', () => {
    const world = zonedStreet();
    const { positions } = buildLotMesh(world);
    const half = (world.size * world.cellMeters) / 2;
    for (let i = 0; i < positions.length; i += 3) {
      const x = (positions[i] + half) / world.cellMeters;
      const z = (positions[i + 2] + half) / world.cellMeters;
      expect(x).toBeGreaterThan(8);
      expect(x).toBeLessThan(21);
      expect(z).toBeGreaterThan(10);
      expect(z).toBeLessThan(14);
    }
  });
});
