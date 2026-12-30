import { beforeEach, describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import { approvalReport, resetApprovalCache } from './approval';
import { airBand, airOf, smokePreview, smokeReport } from './smoke';
import { pollutionGrids, utilityCard, type UtilityRecord } from './utilities';
import type { TerrainWorld } from './world';

/** Where the smoke comes from (play-test 20k, group 2: 28, 40, 67, 83, 99, 108, 114). */

function place(world: TerrainWorld, id: string, typeId: string, x: number, z: number, people = 20): BuildingRecord {
  const record = {
    id, typeId, densityId: 'low', nameKey: `zone.type.${typeId}`, form: 'house', zoneValue: 0, x0: x, z0: z, x1: x, z1: z,
    cells: [{ x, z }], floors: 1, level: 1, state: 'built', builtDay: 1, daysLeft: 0, moveInLeft: 0, capacity: people,
    residents: typeId === 'homes' ? people : 0, jobs: typeId === 'homes' ? 0 : people, placedBy: 'growth', cardId: null, variant: 0,
    front: 'N', paid: 0, placedDay: 1, noSewageDays: 0,
  } as unknown as BuildingRecord;
  world.buildings = [...world.buildings, record];
  if (typeId === 'homes') world.population += people;
  world.touchBuildings();
  return record;
}

function plant(world: TerrainWorld, x: number, z: number): UtilityRecord {
  const card = utilityCard('coalPlant')!;
  const record = {
    id: `u${world.utilities.length + 1}`, cardId: card.id, categoryId: 'power', nameKey: card.nameKey, x0: x, z0: z, x1: x + card.w - 1, z1: z + card.d - 1,
    cells: [{ x, z }], state: 'running', daysLeft: 0, builtDay: 1, paid: 0, stored: 0,
  } as UtilityRecord;
  world.utilities.push(record);
  world.touchUtilities();
  return record;
}

let world: TerrainWorld;
beforeEach(() => {
  world = flatWorld({ size: 128 });
  resetApprovalCache();
});

describe('who is to blame for the smoke', () => {
  it('adds up to the approval line, and names the plant that costs the most first', () => {
    for (let i = 0; i < 6; i += 1) place(world, `h${i}`, 'homes', 60 + i * 2, 60);
    plant(world, 40, 60);
    place(world, 'f1', 'industry', 50, 100);
    const report = smokeReport(world);
    expect(report.points).toBeCloseTo(approvalReport(world).reasons.pollution, 0);
    expect(report.points).toBeLessThan(0);
    expect(report.sources.map((source) => source.kind)).toEqual(['plant', 'factories']);
    expect(report.sources[0].homes).toBe(6);
  });

  it('promises exactly what removing the place brings back, at once', () => {
    for (let i = 0; i < 6; i += 1) place(world, `h${i}`, 'homes', 70 + i * 2, 60);
    place(world, 'f1', 'industry', 45, 60);
    const before = approvalReport(world).reasons.pollution;
    const promised = smokeReport(world).sources[0].points;
    expect(promised).toBeGreaterThan(0.2);
    world.buildings = world.buildings.filter((item) => item.id !== 'f1');
    world.touchBuildings();
    resetApprovalCache();
    expect(approvalReport(world).reasons.pollution - before).toBeCloseTo(promised, 0);
    expect(airOf(world, world.buildings[0])).toBe(0);
  });

  it('says when homes get smoke from so many places that closing one changes little (114)', () => {
    place(world, 'h1', 'homes', 70, 60);
    for (let i = 0; i < 8; i += 1) plant(world, 50, 40 + i * 5);
    const report = smokeReport(world);
    expect(report.overloaded).toBe(1);
    expect(report.sources).toHaveLength(8);
    for (const source of report.sources) expect(source.points).toBe(0);
    expect(report.points).toBe(-15);
  });

  it('joins factories close together into one place, and counts road noise apart', () => {
    place(world, 'h1', 'homes', 70, 60);
    for (let i = 0; i < 5; i += 1) place(world, `f${i}`, 'industry', 50 + i, 50);
    expect(smokeReport(world).sources[0]).toMatchObject({ kind: 'factories', count: 5, homes: 1 });

    // Four street cells in one square of the noise grid are loud; a single street is not.
    const loud = flatWorld({ size: 256 });
    place(loud, 'h1', 'homes', 60, 60);
    for (let x = 50; x < 72; x += 1) for (let z = 50; z < 72; z += 1) if (x !== 60 || z !== 60) loud.addRoadCell(x, z);
    const report = smokeReport(loud);
    expect(report.smokePoints).toBeCloseTo(0, 10);
    expect(report.noisePoints).toBeLessThan(0);
    expect(report.sources.map((source) => source.kind)).toEqual(['roads']);
  });

  it('sorts homes into bands that do not depend on the worst spot of the map (28)', () => {
    expect([0, 0.5, 0.7, 3, 6, 12].map(airBand)).toEqual([0, 0, 1, 2, 3, 4]);
    place(world, 'h1', 'homes', 70, 60);
    expect(smokeReport(world).bands).toEqual([1, 0, 0, 0, 0]);
  });
});

describe('the smoke before a plant is placed (18, 99)', () => {
  it('reaches further east than west, and counts the homes it will hit', () => {
    place(world, 'east', 'homes', 90, 60);
    place(world, 'west', 'homes', 20, 60);
    const footprint = [{ x: 60, z: 60 }];
    const preview = smokePreview(world, footprint, 40)!;
    const xs = preview.tiles.map((tile) => tile.x);
    expect(Math.max(...xs) - 60).toBeGreaterThan(60 - Math.min(...xs));
    expect(preview.homes).toBe(1);
    expect(smokePreview(world, footprint, 0)).toBeNull();
    // The same homes are hit once it stands there.
    plant(world, 59, 59);
    pollutionGrids(world);
    expect(smokeReport(world).sources[0].homes).toBe(1);
  });
});
