import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { SERVICE_RULES, type ServiceRecord } from '../engine/services';
import { UTILITY_RULES, type UtilityRecord } from '../engine/utilities';
import { buildServiceMesh } from './serviceMesh';
import { buildUtilityMesh, utilitySiteSignature } from './utilityMesh';

/** Services and utilities show a building site while they are under construction. */

function service(daysLeft: number): ServiceRecord {
  return {
    id: 's1', cardId: 'clinic', serviceId: 'health', x0: 10, z0: 10, x1: 11, z1: 11,
    daysLeft, builtDay: 1, paid: 0, switchedOff: false, equipLevel: 0,
  } as ServiceRecord;
}

function plant(daysLeft: number, state: 'constructing' | 'running'): UtilityRecord {
  return {
    id: 'u1', cardId: 'waterPump', categoryId: 'water', nameKey: 'x', x0: 10, z0: 10, x1: 11, z1: 11,
    cells: [], state, daysLeft, builtDay: 1, paid: 0, stored: 0,
  } as unknown as UtilityRecord;
}

const topOf = (positions: ArrayLike<number>) => {
  let max = -Infinity;
  for (let i = 1; i < positions.length; i += 3) max = Math.max(max, positions[i]);
  return max;
};

describe('service building site', () => {
  it('differs from the finished building and fills in as days pass', () => {
    const total = SERVICE_RULES.constructionDays;
    const world = flatWorld();
    world.services = [service(total)];
    const start = buildServiceMesh(world);
    world.services = [service(total * 0.1)];
    const late = buildServiceMesh(world);
    world.services = [service(0)];
    const done = buildServiceMesh(world);
    expect(start.positions.length).toBeGreaterThan(0);
    expect(late.positions.length).toBeGreaterThan(start.positions.length);
    expect(Array.from(done.positions)).not.toEqual(Array.from(late.positions));
  });
});

describe('utility building site', () => {
  it('shows a site while constructing and the plant once running', () => {
    const world = flatWorld();
    world.utilities = [plant(UTILITY_RULES.constructionDays, 'constructing')];
    const site = buildUtilityMesh(world);
    world.utilities = [plant(0, 'running')];
    const done = buildUtilityMesh(world);
    expect(site.positions.length).toBeGreaterThan(0);
    expect(Array.from(site.positions)).not.toEqual(Array.from(done.positions));
    world.utilities = [plant(UTILITY_RULES.constructionDays * 0.1, 'constructing')];
    expect(buildUtilityMesh(world).positions.length).toBeGreaterThan(site.positions.length);
    expect(topOf(site.positions)).toBeGreaterThan(0);
  });

  it('changes the redraw signature only at a step boundary', () => {
    const total = UTILITY_RULES.constructionDays;
    const a = utilitySiteSignature([plant(total, 'constructing')]);
    expect(utilitySiteSignature([plant(total * 0.99, 'constructing')])).toBe(a);
    expect(utilitySiteSignature([plant(total * 0.5, 'constructing')])).not.toBe(a);
    expect(utilitySiteSignature([plant(0, 'running')])).toBe(0);
  });
});
