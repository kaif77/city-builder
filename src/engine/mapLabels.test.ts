import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { startBuilding } from './buildings';
import { lotsOf } from './lots';
import { LABELS, factsNow, goodSpotForHomes, happiestBlock, headAndRest, labelsThatFit, mapFacts, supplyFact } from './mapLabels';
import { zoneValue } from './zones';

const WANTED = { homes: 80, shops: 0, offices: 0, industry: 0 };
/** One street with lived-in homes at its west end; the rest of the street is open land. */
function town() {
  const world = flatWorld({ size: 64, mode: 'classic' });
  for (let x = 2; x < 62; x += 1) world.addRoadCell(x, 20);
  for (let z = 21; z < 24; z += 1) for (let x = 3; x < 20; x += 1) world.setZoneValue(x, z, zoneValue('homes', 'low'));
  for (const lot of [...lotsOf(world)]) Object.assign(startBuilding(world, lot)!, { state: 'built', daysLeft: 0, residents: 5 });
  return world;
}

describe('the good spot for homes', () => {
  it('is open land near a road, close to the people', () => {
    const world = town();
    const spot = goodSpotForHomes(world, WANTED)!;
    expect(spot.vars).toEqual({ n: 80 });
    expect(Math.abs(spot.z - 20)).toBeLessThanOrEqual(LABELS.goodSpotBlockTiles);
    expect(spot.x).toBeLessThan(35);
  });
  it('is not shown when homes are not wanted, nobody lives here, or no land is left', () => {
    const world = town();
    expect(goodSpotForHomes(world, { ...WANTED, homes: LABELS.goodSpotDemand - 1 })).toBeNull();
    const empty = flatWorld({ size: 64 });
    for (let x = 2; x < 62; x += 1) empty.addRoadCell(x, 20);
    expect(goodSpotForHomes(empty, WANTED)).toBeNull();
    for (let z = 0; z < 64; z += 1) for (let x = 0; x < 64; x += 1) world.setZoneValue(x, z, zoneValue('shops', 'low'));
    expect(goodSpotForHomes(world, WANTED)).toBeNull();
  });
});

describe('the other facts', () => {
  it('names the happiest block only when its people really are happy', () => {
    const fact = happiestBlock(town());
    if (fact) expect(fact.vars.n).toBeGreaterThanOrEqual(LABELS.streetLeastMood);
    expect(happiestBlock(flatWorld({ size: 32 }))).toBeNull();
  });
  it('says nothing about supplies in a city without plants', () => {
    expect(supplyFact(flatWorld({ size: 32 }))).toBeNull();
    expect(mapFacts(flatWorld({ size: 32 }), WANTED)).toEqual([]);
  });
});

describe('the numbers on the labels are those of this moment', () => {
  const spot = { id: 'spot', kind: 'spot' as const, title: 'label.goodSpot', line: 'label.goodSpotLine', vars: { n: 100 }, x: 5, z: 5, up: 2 };
  const world = flatWorld({ size: 32 });
  it('shows what is wanted now, and goes when homes are no longer wanted', () => {
    expect(factsNow(world, [spot], { ...WANTED, homes: 41 }, [])).toEqual([{ ...spot, vars: { n: 41 } }]);
    expect(factsNow(world, [spot], { ...WANTED, homes: LABELS.goodSpotDemand - 1 }, [])).toEqual([]);
  });
  it('never calls a supply "used" while buildings go without it', () => {
    world.utilities = [{ categoryId: 'sewage', state: 'running', x0: 1, z0: 1, x1: 2, z1: 2 }] as unknown as typeof world.utilities;
    const meter = { kind: 'sewage' as const, used: 15, made: 20, percent: 75, missing: 0, worst: 20, weather: false, state: 'ok' as const };
    expect(factsNow(world, [], WANTED, [meter])[0]).toMatchObject({ id: 'supply-sewage', vars: { n: 75 } });
    expect(factsNow(world, [], WANTED, [{ ...meter, used: 22, percent: 110, missing: 8, state: 'short' }])).toEqual([]);
  });
});

describe('which labels are shown', () => {
  const area = { left: 0, top: 0, right: 1000, bottom: 800 };
  const at = (id: string, x: number, y: number) => ({ id, x, y, width: 200, height: 100 });
  it('keeps the first of two that would cover each other', () => {
    expect([...labelsThatFit([at('a', 300, 300), at('b', 350, 320), at('c', 700, 300)], area, [])]).toEqual(['a', 'c']);
  });
  it('never covers a panel and never leaves the screen', () => {
    expect(labelsThatFit([at('a', 300, 300)], area, [{ left: 350, top: 0, right: 600, bottom: 250 }]).size).toBe(0);
    expect(labelsThatFit([at('a', 90, 300), at('b', 300, 90), at('c', 300, 801)], area, []).size).toBe(0);
  });
  it('stops at the most it may show', () => {
    expect(labelsThatFit([at('a', 200, 300), at('b', 600, 300)], area, [], 1).size).toBe(1);
  });
});

it('splits a warning into a bold line and the rest', () => {
  expect(headAndRest('Buildings without power: 473. They are switched off until they get it.')).toEqual(['Buildings without power: 473', 'They are switched off until they get it.']);
  expect(headAndRest('A fire! Call for help.')).toEqual(['A fire!', 'Call for help.']);
  expect(headAndRest('One line.')).toEqual(['One line', '']);
});
