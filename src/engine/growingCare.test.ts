import { describe, expect, it } from 'vitest';
import { captureSave } from '../save/worldState';
import { fliesCloser, supplyPins } from '../render/supplyPins';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import { cityWarnings } from './cityWarnings';
import { createClock } from './clock';
import { crimeNotes } from './crime';
import { besideStreets, fireRiskOf, nearFireStreets, startFire, stepFires, tallFarFromFire } from './fire';
import { advanceCare, applySavedCare, CARE, fireNotes } from './growingCare';
import { serviceCard, type ServiceRecord } from './services';
import { smokyHomes } from './smoke';
import { rubbishAhead, solveUtilities, type UtilityRecord } from './utilities';
import type { ModeId, TerrainWorld } from './world';

/** Growing cities need more care (`docs/specs/growing-care.md`, owner's design of 2026-12-28). */

function plant(world: TerrainWorld, cardId: string, categoryId: string, x: number, z = 12): void {
  world.utilities.push({
    id: `u${world.utilities.length}`, cardId, categoryId, nameKey: 'x', x0: x, z0: z, x1: x, z1: z, cells: [{ x, z }], state: 'running', daysLeft: 0, builtDay: 1, paid: 0, stored: 0,
  } as UtilityRecord);
}

/** One long street of 160 tiles (2.5 km at 16 m) with homes of level 1 to 5 at its start. */
function town(mode: ModeId = 'classic', people = 2000, days = 30): TerrainWorld {
  const world = flatWorld({ size: 200, mode });
  for (let x = 2; x < 190; x += 1) world.addRoadCell(x, 11);
  for (const x of [10, 60, 110, 160]) {
    plant(world, 'gasPlant', 'power', x);
    plant(world, 'waterworks', 'water', x + 1);
  }
  world.buildings = [1, 2, 3, 4, 5].map((level) => home(`b${level}`, 10 + level, level));
  world.population = people;
  world.careDays = days;
  world.touchUtilities();
  world.touchBuildings();
  return world;
}
const home = (id: string, x: number, level = 1): BuildingRecord =>
  ({ id, typeId: 'homes', nameKey: 'x', x0: x, z0: 10, x1: x, z1: 10, cells: [{ x, z: 10 }], state: 'built', residents: 100, jobs: 0, capacity: 100, level }) as unknown as BuildingRecord;
function station(world: TerrainWorld, x: number, cardId = 'fireStation'): ServiceRecord {
  const card = serviceCard(cardId)!;
  const record: ServiceRecord = { id: `s${x}`, cardId, serviceId: 'fire', x0: x, z0: 12, x1: x + card.w - 1, z1: 11 + card.d, daysLeft: 0, builtDay: 1, paid: 0, switchedOff: false, equipLevel: 0 };
  world.services = [record];
  world.touchServices();
  return record;
}
const base = 0.0005;
const risks = (world: TerrainWorld) => world.buildings.map((item) => Math.round((fireRiskOf(world, item) / base) * 1000) / 1000);

describe('fire risk by level', () => {
  it('rises 1 / 1.15 / 1.3 / 1.5 / 1.7, and a near station halves it', () => {
    const world = town();
    expect(risks(world)).toEqual([1, 1.15, 1.3, 1.5, 1.7]);
    station(world, 18);
    expect(risks(world)).toEqual([0.5, 0.575, 0.65, 0.75, 0.85]);
    world.services[0].switchedOff = true;
    world.touchServices();
    expect(risks(world)).toEqual([1, 1.15, 1.3, 1.5, 1.7]);
  });

  it('a station that reaches but is not near does not halve it, yet still stops the spread', () => {
    const world = town();
    const far = 13 + Math.ceil(CARE.fire.nearMeters / world.cellMeters) + 5;
    station(world, far);
    expect(besideStreets(world, nearFireStreets(world), world.buildings[0])).toBe(false);
    expect(risks(world)[4]).toBe(1.7);
    startFire(world, 'b3', { day: 1 });
    const { spread } = stepFires(world, 170, { day: 1, random: () => 0 });
    expect(spread).toEqual([]);
    const alone = town();
    startFire(alone, 'b3', { day: 1 });
    expect(stepFires(alone, 170, { day: 1, random: () => 0 }).spread.length).toBeGreaterThan(0);
  });

  it('is nothing new below 1,000 residents, before its day, or in Sandbox', () => {
    expect(risks(town('classic', 999))).toEqual([1, 1, 1, 1, 1]);
    expect(risks(town('classic', 1000))[4]).toBe(1.7);
    expect(risks(town('classic', 1000, CARE.fire.startsOnDay - 1))[4]).toBe(1);
    expect(risks(town('sandbox'))).toEqual([0, 0, 0, 0, 0]);
    const small = town('classic', 999, 0);
    advanceCare(small, 9);
    expect(small.careDays).toBe(0);
  });
});

describe('one new trouble at a time, each announced first', () => {
  const ids = (world: TerrainWorld) => cityWarnings(world, 1).map((item) => item.id);

  it('warns of tall buildings without a station near, then the risk begins, then a station ends it', () => {
    const world = town('classic', 2000, 0);
    world.buildings = [3, 3, 4, 5, 3].map((level, i) => home(`b${i}`, 10 + i, level));
    world.touchBuildings();
    expect(ids(world)).not.toContain('tallFire');
    advanceCare(world);
    expect(cityWarnings(world, 1).find((item) => item.id === 'tallFire')).toMatchObject({ level: 'soon', key: 'warn.tallFire.soon', vars: { n: 5, days: 5 }, fix: { tab: 'fire' } });
    expect(risks(world)[3]).toBe(1);
    advanceCare(world, 5);
    expect(cityWarnings(world, 1).find((item) => item.id === 'tallFire')?.key).toBe('warn.tallFire.now');
    expect(risks(world)[3]).toBe(1.7);
    station(world, 18);
    expect(tallFarFromFire(world)).toEqual([]);
    expect(ids(world)).not.toContain('tallFire');
  });

  it('rubbish comes ten days later: 5 % more for each level, and only when the trucks run short', () => {
    const world = town('classic', 2000, 0);
    plant(world, 'landfill', 'garbage', 30);
    world.touchUtilities();
    const plain = solveUtilities(world).garbage.produced;
    advanceCare(world, CARE.rubbish.startsOnDay - 1);
    expect(solveUtilities(world).garbage.produced).toBeCloseTo(plain, 6);
    expect(rubbishAhead(world).made).toBeCloseTo(plain * 1.1, 6);
    advanceCare(world);
    expect(solveUtilities(world).garbage.produced).toBeCloseTo(plain * 1.1, 6);
    expect(rubbishAhead(world).made).toBeCloseTo(plain * 1.1, 6);
    expect(ids(world)).not.toContain('rubbishFull');
    world.buildings[0].capacity = 8000;
    world.touchBuildings();
    expect(ids(world)).toContain('rubbishFull');
    world.careDays = CARE.rubbish.warnOnDay - 1;
    world.touchUtilities();
    expect(ids(world)).not.toContain('rubbishFull');
  });

  it('is saved, and an older save starts counting today', () => {
    const world = town('classic', 2000, 7);
    expect(captureSave(world, createClock()).careDays).toBe(7);
    applySavedCare(world, undefined);
    expect(world.careDays).toBe(0);
    applySavedCare(world, 'x');
    expect(world.careDays).toBe(0);
    applySavedCare(world, 9999);
    expect(world.careDays).toBe(CARE.rubbish.startsOnDay);
  });
});

describe('the game says why', () => {
  it('a building names its own fire risk and what would halve it', () => {
    const world = town();
    expect(fireNotes(world, world.buildings[4], false)).toEqual([{ key: 'care.fire.level', vars: { level: 5, percent: 70 } }, { key: 'care.fire.far', vars: { km: 1 } }]);
    expect(fireNotes(world, world.buildings[0], true)).toEqual([{ key: 'care.fire.near', vars: { km: 1 } }]);
    expect(fireNotes(town('classic', 500), world.buildings[4], false)).toEqual([]);
  });

  it('homes in thick smoke get a sign on the map, never below 1,000 residents', () => {
    const world = town();
    for (let i = 0; i < 3; i += 1) plant(world, 'coalPlant', 'power', 11 + i, 13);
    world.touchUtilities();
    expect(smokyHomes(world).size).toBeGreaterThan(0);
    // With every utility in place: a missing one keeps its own sign, which comes first.
    expect(supplyPins(world, { ...solveUtilities(world), attention: [] }, 1).some((pin) => pin.kind === 'smoke')).toBe(true);
    world.population = 999;
    expect(smokyHomes(world).size).toBe(0);
  });

  it('smoky homes of one neighbourhood share one sign with their number, so the town stays in view', () => {
    const world = town();
    for (let i = 0; i < 3; i += 1) plant(world, 'coalPlant', 'power', 11 + i, 13);
    world.touchUtilities();
    const signs = (cell: number) => supplyPins(world, { ...solveUtilities(world), attention: [] }, cell).filter((pin) => pin.kind === 'smoke');
    const smoky = smokyHomes(world);
    expect(smoky.size).toBeGreaterThan(1);
    for (const cell of [1, 8, 64]) {
      expect(signs(cell)).toHaveLength(1);
      expect(signs(cell)[0].count).toBe(smoky.size);
      // A click opens the smoky home nearest the sign (it cannot fly closer: the sign never comes apart).
      expect(fliesCloser(signs(cell)[0])).toBe(false);
      const { x, z, buildingId } = signs(cell)[0];
      const gaps = world.buildings.filter((item) => smoky.has(item.id)).map((item) => ({ id: item.id, away: Math.hypot(item.x0 + 0.5 - x, item.z0 + 0.5 - z) }));
      expect(gaps.find((item) => item.id === buildingId)!.away).toBe(Math.min(...gaps.map((item) => item.away)));
    }
    // A home far down the street is another neighbourhood, with a sign of its own.
    world.buildings.push(home('far', 100));
    for (let i = 0; i < 3; i += 1) plant(world, 'coalPlant', 'power', 99 + i, 13);
    world.touchBuildings();
    world.touchUtilities();
    expect(signs(1).map((pin) => pin.count).sort()).toEqual([1, smoky.size]);
  });

  it('the Police panel says what unemployment adds, without adding it twice', () => {
    const world = town();
    expect(crimeNotes(world)).toEqual([{ key: 'care.crime', vars: { percent: 100, points: 35 } }]);
    world.buildings.push({ ...home('w', 20), typeId: 'industry', residents: 0, jobs: 5000 } as BuildingRecord);
    world.touchBuildings();
    expect(crimeNotes(world)).toEqual([]);
  });
});
