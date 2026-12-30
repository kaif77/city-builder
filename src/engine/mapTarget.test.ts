import { describe, expect, it } from 'vitest';
import en from '../i18n/locales/en.json';
import { flatWorld } from '../test/worlds';
import { SERVICE_CARDS, type ServiceRecord } from './services';
import { LANDMARK_CARDS } from './landmarks';
import { DECOR_CARDS } from './decor';
import { mapTargetAt } from './mapTarget';
import { zoneValue } from './zones';
import { startBuilding } from './buildings';
import { lotsOf } from './lots';
import type { TerrainWorld } from './world';

const has = (key: string): boolean =>
  typeof key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], en) === 'string';

function zoned(type: string): TerrainWorld {
  const world = flatWorld({ size: 40 });
  for (let x = 4; x <= 30; x += 1) world.addRoadCell(x, 9);
  world.zones[world.cellIndex(10, 10)] = zoneValue(type, 'low');
  world.lotsDirty = true;
  return world;
}

describe('a plain click finds what stands there (play-test finding 132)', () => {
  it.each(SERVICE_CARDS.map((card) => [card.id, card] as const))('%s opens its own card on every one of its tiles', (_id, card) => {
    const world = flatWorld({ size: 40 });
    world.services = [{ id: 's1', cardId: card.id, serviceId: card.serviceId, nameKey: card.nameKey, x0: 5, z0: 5, x1: 4 + card.w, z1: 4 + card.d, daysLeft: 0 } as unknown as ServiceRecord];
    for (let x = 5; x < 5 + card.w; x += 1) {
      for (let z = 5; z < 5 + card.d; z += 1) expect(mapTargetAt(world, { x, z })).toEqual({ type: 'service', id: 's1' });
    }
    expect(mapTargetAt(world, { x: 4, z: 5 })).toBeNull();
  });

  it('gives a landmark, a decoration and a ruin a simple card with words that exist', () => {
    const world = flatWorld({ size: 40 });
    world.landmarks = [{ id: 'l1', cardId: LANDMARK_CARDS[0].id, x0: 5, z0: 5, x1: 6, z1: 6 }] as never;
    world.decor = [{ id: 'd1', cardId: DECOR_CARDS[0].id, x: 10, z: 10 }] as never;
    world.ruins = [{ x0: 15, z0: 15, x1: 15, z1: 15 }] as never;
    for (const [tile, kind] of [[{ x: 6, z: 6 }, 'landmark'], [{ x: 10, z: 10 }, 'decor'], [{ x: 15, z: 15 }, 'ruin']] as const) {
      const target = mapTargetAt(world, tile);
      expect(target).toMatchObject({ type: 'info', kind });
      if (target?.type === 'info') expect([has(target.nameKey), has(target.textKey)], kind).toEqual([true, true]);
    }
  });

  it('opens nothing on bare ground, water or off the map', () => {
    const world = flatWorld({ size: 40 });
    expect(mapTargetAt(world, { x: 20, z: 20 })).toBeNull();
    expect(mapTargetAt(world, { x: -1, z: 90 })).toBeNull();
  });
});

describe('an empty plot says what it waits for (play-test findings 82 and 123)', () => {
  const linesAt = (world: TerrainWorld) => {
    const target = mapTargetAt(world, { x: 10, z: 10 });
    if (target?.type !== 'info' || target.kind !== 'lot') throw new Error('no plot card');
    expect(has(target.nameKey)).toBe(true);
    for (const line of target.lines!) {
      expect(has(line.key), line.key).toBe(true);
      for (const name of Object.values(line.names ?? {})) expect(has(name), name).toBe(true);
    }
    return target.lines!.map((line) => line.key);
  };

  it('homes wait their turn; a plot that lost its road says so', () => {
    const world = zoned('homes');
    expect(linesAt(world)).toEqual(['info.lot.waiting']);
    for (let x = 4; x <= 30; x += 1) world.roadCells.delete(world.cellIndex(x, 9));
    world.lotsDirty = true;
    expect(linesAt(world)).toEqual(['info.lot.noRoad']);
  });

  it('offices with no demand name the school that is missing', () => {
    expect(linesAt(zoned('offices'))).toEqual(['info.lot.noDemand', 'zone.offices.needSchool']);
  });

  it('a plot with a building on it opens the building instead', () => {
    const world = zoned('homes');
    startBuilding(world, lotsOf(world)[0]);
    expect(mapTargetAt(world, { x: 10, z: 10 })?.type).toBe('building');
  });
});
