import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import { buildingWrongZone } from './buildings';
import { advanceCrimeDays, ensureCrimeGrid } from './crime';
import { fireRiskOf } from './fire';
import {
  LEVEL_RULES,
  abandonBuilding,
  advanceBuildingLevels,
  capacityAtLevel,
  buildingCondition,
  maxLevelFor,
  resetBuildingLevels,
} from './levels';
import { clearLandValue, computeLandValue } from './landValue';
import { placedCard } from './placedBuildings';
import type { ModeId, TerrainWorld } from './world';

// Level-up is switched off in the data for the MVP; these tests are about the rule itself, so they turn it on.
const levelsWere = LEVEL_RULES.levels.enabled;
beforeAll(() => {
  LEVEL_RULES.levels.enabled = true;
});
afterAll(() => {
  LEVEL_RULES.levels.enabled = levelsWere;
});

/**
 * Levels, decline and the abandoned state (Phase 7, piece P-7.3):
 * `docs/specs/buildings.md` §19, §20, §21; `land-value.md` §19; `zoning.md` §4.
 *
 * World: a street along row 20 with homes above it, so a home is beside a road and has no reason of
 * its own to fail. `active` is passed in, exactly as the GameScreen passes the utility solve.
 */

function streetWorld(mode: ModeId = 'classic'): TerrainWorld {
  const world = flatWorld({ size: 60, mode });
  for (let x = 2; x < 58; x += 1) world.addRoadCell(x, 20);
  return world;
}

function home(world: TerrainWorld, id: string, x: number, residents = 10): BuildingRecord {
  const record: BuildingRecord = {
    id,
    typeId: 'homes',
    densityId: 'low',
    nameKey: 'zone.type.homes',
    form: 'house',
    zoneValue: 0,
    x0: x,
    z0: 19,
    x1: x,
    z1: 19,
    cells: [{ x, z: 19 }],
    floors: 1,
    level: 1,
    state: 'built',
    builtDay: 1,
    daysLeft: 0,
    moveInLeft: 0,
    capacity: residents,
    residents,
    jobs: 0,
    placedBy: 'growth',
    cardId: null,
    variant: 0,
    front: 'N',
    paid: 0,
    placedDay: 1,
    noSewageDays: 0,
    declining: false,
    levelUpDays: 0,
    levelDownDays: 0,
    needDays: 0,
    wrongZoneDays: 0,
    abandonedDay: 0,
  };
  world.buildings = [...world.buildings, record];
  world.population += residents;
  return record;
}

const always = () => true;
const never = () => false;

describe('levels — the ceiling a band allows (buildings.md §19, land-value.md §19)', () => {
  it('gives homes 2 / 3 / 4 / 5 by band, and never more than 3 to other types', () => {
    const world = streetWorld();
    const house = home(world, 'h1', 10);
    expect(maxLevelFor(house, 0)).toBe(2);
    expect(maxLevelFor(house, 39)).toBe(2);
    expect(maxLevelFor(house, 40)).toBe(3);
    expect(maxLevelFor(house, 70)).toBe(4);
    expect(maxLevelFor(house, 86)).toBe(5);

    const shop = { ...house, typeId: 'shops' };
    expect(maxLevelFor(shop, 86)).toBe(LEVEL_RULES.levels.otherMaxLevel);
    expect(maxLevelFor(shop, 40)).toBe(3);
  });

  it('adds capacity and a floor for each level', () => {
    const world = streetWorld();
    const house = home(world, 'h1', 10, 6);
    const one = capacityAtLevel(house, 1);
    expect(capacityAtLevel(house, 2)).toBe(Math.round(one * (1 + LEVEL_RULES.levels.capacityPerLevel)));
    expect(capacityAtLevel(house, 3)).toBe(Math.round(one * (1 + LEVEL_RULES.levels.capacityPerLevel * 2)));
  });

  it('levels up after three days beside good ground, and not after two', () => {
    const world = streetWorld();
    const house = home(world, 'h1', 10, 6);
    clearLandValue(world);

    const two = advanceBuildingLevels(world, 2, { day: 2, active: always });
    expect(house.level).toBe(1);
    expect(two.upgraded).toHaveLength(0);

    const three = advanceBuildingLevels(world, 1, { day: 3, active: always });
    expect(house.level).toBe(2);
    expect(three.upgraded).toHaveLength(1);
    expect(house.capacity).toBeGreaterThan(6);
    expect(house.floors).toBeGreaterThan(1);
    // The people a level brings arrive through the normal move-in, not in one jump.
    expect(house.moveInLeft).toBeGreaterThan(0);
  });

  it('stops at the ceiling its own land allows', () => {
    const world = streetWorld();
    const house = home(world, 'h1', 10, 6);
    for (let day = 0; day < 30; day += 1) {
      advanceBuildingLevels(world, 1, { day, active: always });
      house.capacity = 6;
    }
    // Ordinary ground is the modest band: level 2 is the most it can carry.
    expect(house.level).toBe(2);
  });

  it('loses a level after fourteen days without its needs, and never drops below 1', () => {
    const world = streetWorld();
    const house = home(world, 'h1', 10, 30);
    house.level = 2;
    advanceBuildingLevels(world, 13, { day: 1, active: never });
    expect(house.level).toBe(2);
    advanceBuildingLevels(world, 1, { day: 14, active: never });
    expect(house.level).toBe(1);
    // A level 1 building has nowhere lower to go.
    advanceBuildingLevels(world, 40, { day: 60, active: never });
    expect(house.level).toBe(1);
  });
});

describe('decline — from unhappy to abandoned (buildings.md §20)', () => {
  it('marks a building Declining after seven unmet days, and recovers when the need returns', () => {
    const world = streetWorld();
    const house = home(world, 'h1', 10, 20);
    advanceBuildingLevels(world, 6, { day: 1, active: never });
    expect(house.declining).toBe(false);
    const seven = advanceBuildingLevels(world, 1, { day: 7, active: never });
    expect(house.declining).toBe(true);
    expect(seven.declining).toHaveLength(1);

    const back = advanceBuildingLevels(world, LEVEL_RULES.decline.decliningDays, { day: 14, active: always });
    expect(house.declining).toBe(false);
    expect(back.recovered).toHaveLength(1);
    expect(house.state).toBe('built');
  });

  it('abandons after 7 + 14 unmet days and everybody leaves', () => {
    const world = streetWorld();
    const house = home(world, 'h1', 10, 20);
    const population = world.population;

    advanceBuildingLevels(world, 20, { day: 1, active: never });
    expect(house.state).toBe('built');
    expect(house.declining).toBe(true);

    const last = advanceBuildingLevels(world, 1, { day: 21, active: never });
    expect(house.state).toBe('abandoned');
    expect(last.abandoned).toHaveLength(1);
    expect(house.residents).toBe(0);
    expect(world.population).toBe(population - 20);
    expect(house.declining).toBe(false);
    expect(house.abandonedDay).toBe(21);
  });

  it('abandons a building on a zone that is no longer its own after seven days', () => {
    const world = streetWorld();
    const house = home(world, 'h1', 10, 20);
    house.zoneValue = 1;
    world.setZoneValue(10, 19, 2); // painted over with shops
    expect(buildingWrongZone(world, house)).toBe(true);

    advanceBuildingLevels(world, 6, { day: 1, active: always });
    expect(house.state).toBe('built');
    advanceBuildingLevels(world, 1, { day: 7, active: always });
    expect(house.state).toBe('abandoned');
  });

  it('forgets the wrong-zone days once its own zone is painted back', () => {
    const world = streetWorld();
    const house = home(world, 'h1', 10, 20);
    house.zoneValue = 1;
    world.setZoneValue(10, 19, 2);
    advanceBuildingLevels(world, 4, { day: 1, active: always });
    expect(house.wrongZoneDays).toBe(4);
    world.setZoneValue(10, 19, 1);
    advanceBuildingLevels(world, 1, { day: 5, active: always });
    expect(house.wrongZoneDays).toBe(0);
    expect(house.state).toBe('built');
  });

  it('never abandons a building under construction', () => {
    const world = streetWorld();
    const site = home(world, 'h1', 10, 0);
    site.state = 'constructing';
    advanceBuildingLevels(world, 40, { day: 40, active: never });
    expect(site.state).toBe('constructing');
  });
});

describe('the abandoned state reaches the rest of the city (P-7.3 rule hookup)', () => {
  it('counts every state for the HUD', () => {
    const world = streetWorld();
    home(world, 'h1', 10, 10);
    const dying = home(world, 'h2', 12, 10);
    abandonBuilding(world, dying, 5);
    expect(buildingCondition(world)).toEqual({ built: 1, declining: 0, abandoned: 1 });
  });

  it('makes an abandoned building three times as likely to catch fire', () => {
    const world = streetWorld('classic');
    const house = home(world, 'h1', 10, 10);
    const lived = fireRiskOf(world, house);
    house.state = 'abandoned';
    expect(fireRiskOf(world, house)).toBeCloseTo(lived * 3, 5);
  });

  it('puts the abandoned weight into the crime grid', () => {
    const world = streetWorld('classic');
    const house = home(world, 'h1', 10, 10);
    abandonBuilding(world, house, 1);
    const grid = ensureCrimeGrid(world);
    grid.fill(0);
    advanceCrimeDays(world, 1);
    // The cell the building stands on now has crime of its own, even with nobody living there.
    const res = Math.min(128, world.size);
    const index = Math.floor((19 * res) / world.size) * res + Math.floor((10 * res) / world.size);
    expect(grid[index]).toBeGreaterThan(0);
  });

  it('costs the ground its value', () => {
    const world = streetWorld();
    const house = home(world, 'h1', 10, 10);
    const before = computeLandValue(world, 1).byBuilding[house.id];
    house.state = 'abandoned';
    const after = computeLandValue(world, 1).byBuilding[house.id];
    expect(before - after).toBeGreaterThanOrEqual(8);
  });
});

describe('level-up is off for the MVP', () => {
  it('keeps every building at level 1 and at its own floors while the flag is off', () => {
    LEVEL_RULES.levels.enabled = false;
    try {
      const world = streetWorld();
      const record = home(world, 'h1', 10);
      const floors = record.floors;
      for (let day = 1; day <= 40; day += 1) advanceBuildingLevels(world, 1, { day, active: () => true });
      expect(record.level).toBe(1);
      expect(record.floors).toBe(floors);
    } finally {
      LEVEL_RULES.levels.enabled = true;
    }
  });

  it('puts a levelled-up card building back on its card floors so it draws its model again', () => {
    const world = streetWorld();
    const record = home(world, 'h2', 12, 4);
    record.cardId = 'cottage';
    record.level = 3;
    record.floors = 5;
    record.capacity = 40;
    record.residents = 40;
    world.population += 36;
    const before = world.population;
    expect(resetBuildingLevels(world)).toBe(1);
    expect(record.level).toBe(1);
    expect(record.floors).toBe(placedCard('cottage')!.floors.default);
    expect(record.residents).toBeLessThanOrEqual(record.capacity);
    expect(world.population).toBeLessThanOrEqual(before);
    // Nothing left to reset.
    expect(resetBuildingLevels(world)).toBe(0);
  });
});
