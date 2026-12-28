import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import { demandFor } from './buildings';
import {
  DEMAND_RULES,
  POPULATION_RULES,
  demandHint,
  populationReport,
  requiredEducation,
  resetPopulationCache,
  wealthBandOf,
} from './population';
import { SERVICE_RULES, advanceServiceDays, placeServiceCommand, planServicePlacement } from './services';
import { utilityCard } from './utilities';
import type { ModeId, TerrainWorld } from './world';

/**
 * People, jobs and the four demand bars (Phase 7, piece P-7.1):
 * `docs/specs/population-demand.md` §2, §3, §4, §9, §17, §19 and §20.
 *
 * The world is a street along row 20 in a flat map: homes sit above it (row 19), workplaces below
 * it (row 21), and one road cell is one minute of commute.
 */

function streetWorld(size = 120, mode: ModeId = 'classic'): TerrainWorld {
  const world = flatWorld({ size, mode });
  for (let x = 2; x < size - 2; x += 1) world.addRoadCell(x, 20);
  return world;
}

function addBuilding(
  world: TerrainWorld,
  fields: Pick<BuildingRecord, 'id' | 'typeId'> & { x: number; z: number } & Partial<BuildingRecord>,
): BuildingRecord {
  const { x, z, ...rest } = fields;
  const record: BuildingRecord = {
    densityId: 'low',
    nameKey: 'zone.type.homes',
    form: 'house',
    zoneValue: 0,
    floors: 1,
    level: 1,
    state: 'built',
    builtDay: 1,
    daysLeft: 0,
    moveInLeft: 0,
    capacity: 0,
    residents: 0,
    jobs: 0,
    placedBy: 'growth',
    cardId: null,
    variant: 0,
    front: 'N',
    paid: 0,
    placedDay: 1,
    noSewageDays: 0,
    ...rest,
    x0: x,
    z0: z,
    x1: x,
    z1: z,
    cells: [{ x, z }],
  };
  world.buildings = [...world.buildings, record];
  if (record.typeId === 'homes') world.population += record.residents;
  world.touchBuildings();
  return record;
}

/** A finished home above the street with people in it. */
function home(world: TerrainWorld, id: string, x: number, residents = 10): BuildingRecord {
  return addBuilding(world, {
    id,
    typeId: 'homes',
    x,
    z: 19,
    capacity: residents,
    residents,
  });
}

/** A finished workplace below the street. */
function workplace(
  world: TerrainWorld,
  id: string,
  x: number,
  typeId: 'shops' | 'offices' | 'industry' = 'shops',
  capacity = 100,
  level = 1,
): BuildingRecord {
  return addBuilding(world, { id, typeId, x, z: 21, capacity, jobs: 0, level });
}

/** A running plant of a kind, so a school counts as supplied. */
function plant(world: TerrainWorld, cardId: string, x0: number, z0: number) {
  const card = utilityCard(cardId)!;
  const cells: Array<{ x: number; z: number }> = [];
  for (let z = z0; z < z0 + card.d; z += 1) {
    for (let x = x0; x < x0 + card.w; x += 1) cells.push({ x, z });
  }
  world.utilities.push({
    id: `u${world.nextUtilityId}`,
    cardId: card.id,
    categoryId: card.categoryId,
    nameKey: card.nameKey,
    x0,
    z0,
    x1: x0 + card.w - 1,
    z1: z0 + card.d - 1,
    cells,
    state: 'running',
    daysLeft: 0,
    builtDay: 1,
    paid: 0,
    stored: 0,
  });
  world.nextUtilityId += 1;
  world.touchUtilities();
}

/** A finished high school below the street, with the power and water it needs to run. */
function placeHighSchool(world: TerrainWorld, x: number) {
  plant(world, 'coalPlant', x + 4, 25);
  plant(world, 'waterTower', x + 10, 25);
  const plan = planServicePlacement(
    world,
    'highSchool',
    { x, z: 21 },
    { mode: world.meta.mode, money: world.treasury, residents: 100000, day: 1 },
  )!;
  expect(plan.allowed).toBe(true);
  placeServiceCommand(world, plan, { day: 1 })!.do();
  advanceServiceDays(world, SERVICE_RULES.constructionDays);
  return world.services[world.services.length - 1];
}

function pupils(world: TerrainWorld, buildingId: string, at: number[], graduated = 0) {
  world.education = [...world.education.filter((record) => record.buildingId !== buildingId), {
    buildingId,
    at,
    progress: [0, 0, 0, 0],
    graduated,
  }];
  world.touchEducation();
}

describe('population — who lives and works where (population-demand.md §2, §19, §20)', () => {
  it('asks for the education the §19 job table gives, by type and level', () => {
    expect(requiredEducation('industry', 1)).toBe('none');
    expect(requiredEducation('industry', 2)).toBe('primary');
    expect(requiredEducation('shops', 1)).toBe('none');
    expect(requiredEducation('shops', 4)).toBe('primary');
    expect(requiredEducation('offices', 1)).toBe('high');
    expect(requiredEducation('offices', 2)).toBe('high');
    expect(requiredEducation('offices', 3)).toBe('university');
  });

  it('employs a worker 60 minutes down the road and leaves the 61-minute one out of work', () => {
    const world = streetWorld();
    workplace(world, 'w1', 5, 'shops', 100);
    // The workplace touches three road cells (the nearest is 6) and a home's frontage is three
    // cells wide, so x 66 is 59 minutes, x 67 is exactly 60 and x 68 is 61.
    const fiftyNine = home(world, 'h1', 66);
    const sixty = home(world, 'h2', 67);
    const sixtyOne = home(world, 'h3', 68);

    const report = populationReport(world);
    // §17: a home 59 minutes from its job is employed, and so is one at exactly 60.
    expect(report.byHome[fiftyNine.id].employed).toBeGreaterThan(0);
    expect(report.byHome[sixty.id].employed).toBeGreaterThan(0);
    expect(report.byHome[sixty.id].unemploymentReason).toBe('none');
    // §17: the same home 61 minutes away stays unemployed, and the reason is the commute.
    expect(report.byHome[sixtyOne.id].employed).toBe(0);
    expect(report.byHome[sixtyOne.id].unemploymentReason).toBe('commute');
    // The two employed homes average 59 and 60 minutes; the 61-minute home is not in the average.
    expect(report.commuteMinutes).toBeGreaterThanOrEqual(59);
    expect(report.commuteMinutes).toBeLessThanOrEqual(DEMAND_RULES.commuteMinutes);
  });

  it('counts a home with no street to any job as unemployed, not as employed somewhere else', () => {
    const world = streetWorld();
    workplace(world, 'w1', 5, 'shops', 100);
    const noRoad = addBuilding(world, {
      id: 'h1',
      typeId: 'homes',
      x: 10,
      z: 40,
      residents: 20,
      capacity: 20,
    });

    const report = populationReport(world);
    expect(report.byHome[noRoad.id].employed).toBe(0);
    expect(report.byHome[noRoad.id].unemploymentReason).toBe('commute');
    expect(report.unemployed).toBeGreaterThan(0);
  });

  it('says "no job" when the city offers no job of that tier at all', () => {
    const world = streetWorld();
    workplace(world, 'w1', 5, 'shops', 100);
    const graduate = home(world, 'h1', 10, 40);
    // Twenty university adults and a shop that only wants unskilled labour.
    pupils(world, 'h1', [0, 0, 0, 0], 20);

    const report = populationReport(world);
    expect(report.byHome[graduate.id].education.university).toBe(20);
    expect(report.byHome[graduate.id].unemploymentReason).toBe('noJob');
  });

  it('never gives a workplace more people than it has jobs', () => {
    const world = streetWorld();
    workplace(world, 'w1', 5, 'shops', 5);
    home(world, 'h1', 10, 100);
    home(world, 'h2', 12, 100);

    const report = populationReport(world);
    expect(report.byWorkplace.w1.filled).toBe(5);
    expect(report.jobs).toEqual({ total: 5, filled: 5, open: 0 });
    expect(report.employed).toBe(5);
    expect(report.unemployed).toBe(report.workers - 5);
  });

  it('adds up: age groups and schooling always equal a home\'s people', () => {
    const world = streetWorld();
    const building = home(world, 'h1', 10, 100);
    pupils(world, 'h1', [10, 20, 15, 5], 3);

    const people = populationReport(world).byHome[building.id];
    expect(people.children + people.adults + people.seniors).toBe(people.residents);
    const schooling = Object.values(people.education).reduce((sum, value) => sum + value, 0);
    expect(schooling).toBe(people.adults);
    // 100 people: 30 still at kindergarten or primary, 12 % of the rest are seniors.
    expect(people.children).toBe(30);
    expect(people.seniors).toBe(Math.round(100 * POPULATION_RULES.seniorShare));
  });

  it('averages the commute over the people who have a job, in minutes of road travel', () => {
    const world = streetWorld();
    workplace(world, 'w1', 5, 'shops', 100);
    home(world, 'h1', 26, 10); // 20 road cells = 20 minutes
    home(world, 'h2', 36, 10); // 30 road cells = 30 minutes

    const report = populationReport(world);
    expect(report.employed).toBeGreaterThan(0);
    expect(report.commuteMinutes).toBeGreaterThanOrEqual(20);
    expect(report.commuteMinutes).toBeLessThanOrEqual(30);
  });

  it('is derived, not stored: filling a home is enough to move the model', () => {
    const world = streetWorld();
    const building = home(world, 'h1', 10, 0);
    expect(populationReport(world).residents).toBe(0);

    building.residents = 40;
    world.population = 40;
    world.touchBuildings();
    resetPopulationCache();
    expect(populationReport(world).residents).toBe(40);
  });

  it('reads the wealth band from the land-value thresholds (the grid itself is P-7.2)', () => {
    expect(wealthBandOf(0)).toBe('modest');
    expect(wealthBandOf(POPULATION_RULES.wealth.middle - 1)).toBe('modest');
    expect(wealthBandOf(POPULATION_RULES.wealth.middle)).toBe('middle');
    expect(wealthBandOf(POPULATION_RULES.wealth.wellOff)).toBe('wellOff');
    expect(wealthBandOf(100)).toBe('wellOff');
  });
});

describe('population — the four demand bars (population-demand.md §2, §4, §9, §17)', () => {
  it('raises homes demand when there are open jobs, and keeps the 10 % floor at start', () => {
    const empty = streetWorld();
    expect(demandFor(empty, 'classic').homes).toBeGreaterThanOrEqual(DEMAND_RULES.homes.min);

    const hiring = streetWorld();
    workplace(hiring, 'w1', 5, 'shops', 100);
    expect(demandFor(hiring, 'classic').homes).toBeGreaterThan(demandFor(empty, 'classic').homes);
  });

  it('asks for fewer homes while people are out of work, even with some jobs open (C7)', () => {
    const world = streetWorld();
    // A shop too far to reach leaves its jobs open and these people without one.
    workplace(world, 'w1', 5, 'shops', 20);
    home(world, 'h1', 90, 200);
    const report = populationReport(world);
    expect(report.jobs.open).toBeGreaterThan(0);
    expect(report.unemployed).toBeGreaterThan(report.jobs.open);
    const { min, base, unemploymentWeight } = DEMAND_RULES.homes;
    expect(demandFor(world, 'classic').homes).toBeCloseTo(min + base - unemploymentWeight * (report.unemployed / report.workers), 0);
  });

  it('never lets homes demand fall under the approved floor, even with everybody out of work', () => {
    const world = streetWorld();
    home(world, 'h1', 10, 400);
    home(world, 'h2', 12, 400);
    const demand = demandFor(world, 'classic');
    expect(populationReport(world).unemployed).toBe(populationReport(world).workers);
    expect(demand.homes).toBeGreaterThanOrEqual(DEMAND_RULES.homes.min);
    expect(demand.homes).toBeLessThan(demandFor(streetWorld(), 'classic').homes);
  });

  it('wants a few offices for schooled newcomers, and many more once a high school covers the city', () => {
    const world = streetWorld();
    const building = home(world, 'h1', 10, 100);
    pupils(world, 'h1', [0, 0, 20, 10], 10);
    // 88 adults, 8 in 100 arrived with a diploma: 7 people, half a point of demand each.
    expect(populationReport(world).schooledNewcomersFree).toBe(7);
    const early = demandFor(world, 'classic').offices;
    expect(early).toBe(7 * DEMAND_RULES.offices.newcomerWeight);
    expect(populationReport(world).highSchoolCovered).toBe(false);

    placeHighSchool(world, 8);
    resetPopulationCache();
    const covered = populationReport(world);
    expect(covered.highSchoolCovered).toBe(true);
    expect(demandFor(world, 'classic').offices).toBeGreaterThan(early * 3);
    expect(covered.byHome[building.id].education.university).toBe(10);
  });

  it('gives schooled newcomers an office job when there is one, and never leaves them out of work without one', () => {
    const world = streetWorld();
    home(world, 'h1', 10, 1000);
    workplace(world, 'w1', 14, 'industry', 2000);
    const before = populationReport(world);
    expect(before.unemployed).toBe(0);
    expect(before.schooling.high).toBe(0);
    const demand = demandFor(world, 'classic').offices;
    expect(demand).toBe(DEMAND_RULES.offices.newcomerMax);

    workplace(world, 'o1', 18, 'offices', 60);
    resetPopulationCache();
    const after = populationReport(world);
    expect(after.schooling.high).toBe(60);
    expect(after.filledByType.offices).toBe(60);
    expect(after.unemployed).toBe(0);
    // Each office they fill takes a little of the demand away, so a small town gets a few and no more.
    expect(after.schooledNewcomersFree).toBe(before.schooledNewcomersFree - 60);
    expect(demandFor(world, 'classic').offices).toBeLessThan(demand);
  });

  it('counts the share across small homes too, where one home alone would round to nobody', () => {
    const world = streetWorld();
    for (let x = 6; x < 46; x += 2) home(world, `h${x}`, x, 5);
    expect(populationReport(world).schooledNewcomersFree).toBe(6);
  });

  it('reads every bar ten points lower in Tough, and everything on in Sandbox', () => {
    const classicWorld = streetWorld(120, 'classic');
    workplace(classicWorld, 'w1', 5, 'shops', 100);
    const toughWorld = streetWorld(120, 'tough');
    workplace(toughWorld, 'w1', 5, 'shops', 100);

    const classic = demandFor(classicWorld, 'classic');
    const tough = demandFor(toughWorld, 'tough');
    for (const type of ['shops', 'industry'] as const) {
      expect(tough[type]).toBeCloseTo(Math.max(0, classic[type] + DEMAND_RULES.modes.tough), 5);
    }
    // The approved homes floor survives the Tough shift: a Tough city can still grow.
    expect(tough.homes).toBeGreaterThanOrEqual(DEMAND_RULES.homes.min);

    expect(demandFor(classicWorld, 'sandbox')).toEqual({
      homes: DEMAND_RULES.max,
      shops: DEMAND_RULES.max,
      offices: DEMAND_RULES.max,
      industry: DEMAND_RULES.max,
    });
  });

  it('keeps every bar between 0 and 100, and never NaN', () => {
    const world = streetWorld();
    home(world, 'h1', 10, 1000);
    for (let x = 6; x < 40; x += 3) workplace(world, 'w' + x, x, 'offices', 500);
    for (const mode of ['classic', 'tough', 'sandbox'] as const) {
      const demand = demandFor(world, mode);
      for (const type of ['homes', 'shops', 'offices', 'industry'] as const) {
        expect(Number.isFinite(demand[type]), `${mode} ${type}`).toBe(true);
        expect(demand[type]).toBeGreaterThanOrEqual(DEMAND_RULES.homes.min === 10 && type === 'homes' ? 10 : 0);
        expect(demand[type]).toBeLessThanOrEqual(DEMAND_RULES.max);
      }
    }
  });

  it('names the bar with the most demand for "what to build"', () => {
    expect(demandHint({ homes: 0, shops: 0, offices: 0, industry: 0 })).toBeNull();
    expect(demandHint({ homes: 60, shops: 20, offices: 0, industry: 30 })).toBe('homes');
    expect(demandHint({ homes: 10, shops: 80, offices: 0, industry: 30 })).toBe('shops');
  });
});
