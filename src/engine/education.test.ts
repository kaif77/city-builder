import { buildSpeedCity } from '../test/speedCity';
import { cityCoverage, schoolLines } from './services';
import { officeWait } from './officeWait';
import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { approvalReport, resetApprovalCache } from './approval';
import type { BuildingRecord } from './buildings';
import { demandFor } from './buildings';
import { DEMAND_RULES, populationReport } from './population';
import {
  EDUCATION,
  advanceEducationDays,
  applySavedEducation,
  educationApprovalBonus,
  educationCoverage,
  educationReport,
  educationToSave,
  enrolPupils,
  officeDemandBoost,
  termDaysOf,
} from './education';
import { layerView } from './layers';
import {
  SERVICE_RULES,
  advanceServiceDays,
  placeServiceCommand,
  planServicePlacement,
  serviceCard,
} from './services';
import { utilityCard } from './utilities';
import type { ModeId, TerrainWorld } from './world';

/**
 * Education (Phase 6, piece P-6.7): `docs/specs/education.md` §2, §4, §9, §10, §17 and §19-§21,
 * with the Education layer from `map-layers.md` and the office/approval effects from §7.
 */

/** A flat world with a street along row 20; homes sit above it, schools below. */
function streetWorld(mode: ModeId = 'classic', size = 90): TerrainWorld {
  const world = flatWorld({ size, mode });
  for (let x = 2; x < size - 2; x += 1) world.addRoadCell(x, 20);
  return world;
}

/** A finished home above the street, with people in it. */
function home(world: TerrainWorld, id: string, x: number, residents = 200): BuildingRecord {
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
  };
  world.buildings = [...world.buildings, record];
  world.population += residents;
  return record;
}

/** A running plant of a kind, so a service building counts as supplied. */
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

/** A finished school below the street, with the power and water it needs to run. */
function placeSchool(world: TerrainWorld, cardId: string, x: number, residents = 100000) {
  plant(world, 'coalPlant', x + 4, 25);
  plant(world, 'waterTower', x + 10, 25);
  const plan = planServicePlacement(
    world,
    cardId,
    { x, z: 21 },
    { mode: world.meta.mode, money: world.treasury, residents, day: 1 },
  )!;
  expect(plan.allowed).toBe(true);
  placeServiceCommand(world, plan, { day: 1 })!.do();
  advanceServiceDays(world, SERVICE_RULES.constructionDays);
  return world.services[world.services.length - 1];
}

describe('education — levels and pupils (education.md §2 and §19)', () => {
  it('serves pupils up to capacity for every variant, through the shared solve', () => {
    const cases = [
      { card: 'kindergarten', level: 0, capacity: 600 },
      { card: 'primarySchool', level: 1, capacity: 1700 },
      { card: 'highSchool', level: 2, capacity: 1500 },
      { card: 'university', level: 3, capacity: 2400 },
    ];
    for (const item of cases) {
      const world = streetWorld();
      const building = home(world, 'h1', 10, 400); // 200 pupils: under every capacity
      placeSchool(world, item.card, 10);
      enrolPupils(world, building.id, item.level, 200);
      const report = educationReport(world);
      const level = report.byLevel[item.level];
      expect(level.capacity).toBe(item.capacity);
      expect(level.pupils).toBe(200);
      expect(level.enrolled).toBe(200);
      expect(report.enrolled).toBe(200);
    }
  });

  it('the library covers every level by road and its capacity is the spec\u2019s 30,000', () => {
    const world = streetWorld();
    const building = home(world, 'h1', 12, 400);
    enrolPupils(world, building.id, 1, 200);
    placeSchool(world, 'library', 12);
    const coverage = educationCoverage(world);
    expect(coverage.library.has(building.id)).toBe(true);
    expect(serviceCard('library')!.capacity).toBe(30000);
  });

  it('only pupils at a level are counted there: no primary means high school stays 0 (§4)', () => {
    const world = streetWorld();
    const building = home(world, 'h1', 10, 400);
    placeSchool(world, 'kindergarten', 10);
    placeSchool(world, 'highSchool', 20);
    enrolPupils(world, building.id, 0, 200);
    // A whole school year goes by with no primary school: the children wait at kindergarten.
    advanceEducationDays(world, 30, { day: 31 });
    const after = educationReport(world);
    expect(after.byLevel[2].pupils).toBe(0);
    expect(world.buildings[0].residents).toBe(400);
  });

  it('graduates one level per term, kindergarten then primary, never skipping', () => {
    const world = streetWorld();
    const building = home(world, 'h1', 10, 400);
    placeSchool(world, 'kindergarten', 10);
    placeSchool(world, 'primarySchool', 15);
    enrolPupils(world, building.id, 0, 200);

    const first = advanceEducationDays(world, 30, { day: 31 });
    expect(first.graduated).toEqual([{ buildingId: 'h1', level: 0, count: 200 }]);
    let report = educationReport(world);
    expect(report.byLevel[0].pupils).toBe(0);
    expect(report.byLevel[1].pupils).toBe(200);

    const second = advanceEducationDays(world, 30, { day: 61 });
    expect(second.graduated).toEqual([{ buildingId: 'h1', level: 1, count: 200 }]);
    report = educationReport(world);
    expect(report.byLevel[1].pupils).toBe(0);
    expect(report.byLevel[2].pupils).toBe(200); // no high school: they wait there
    expect(report.graduates).toBe(0);
  });

  it('a covered pupil with no school does not move at all', () => {
    const world = streetWorld();
    const building = home(world, 'h1', 10, 400);
    enrolPupils(world, building.id, 0, 200);
    const events = advanceEducationDays(world, 30, { day: 31 });
    expect(events.graduated).toEqual([]);
    expect(educationReport(world).byLevel[0].pupils).toBe(200);
  });

  it('over capacity leaves the farthest pupils without a place', () => {
    const world = streetWorld();
    // Five homes of 1,000 people = 500 pupils each; one primary school holds 1,700.
    const ids = ['near1', 'near2', 'near3', 'far1', 'far2'];
    ids.forEach((id, index) => home(world, id, 10 + index * 4, 1000));
    placeSchool(world, 'primarySchool', 8);
    for (const id of ids) enrolPupils(world, id, 1, 500);
    const coverage = educationCoverage(world);
    const served = ids.filter((id) => coverage.served[1].has(id));
    expect(served).toEqual(['near1', 'near2', 'near3']);
    expect(coverage.served[1].has('far2')).toBe(false);
  });
});

describe('education — terms, the library and the modes (education.md §2, §9, §21)', () => {
  it('a term is 30 game days, two terms for university, and Tough stretches them 1.5\u00d7', () => {
    expect(termDaysOf(0, 'classic')).toBe(30);
    expect(termDaysOf(3, 'classic')).toBe(60);
    expect(termDaysOf(1, 'tough')).toBe(Math.round(30 * 1.5));
    expect(termDaysOf(3, 'tough')).toBe(Math.round(60 * 1.5));
  });

  it('a library covering the home makes the term 10 % faster', () => {
    const slow = streetWorld();
    const slowHome = home(slow, 'h1', 10, 400);
    placeSchool(slow, 'kindergarten', 10);
    enrolPupils(slow, slowHome.id, 0, 200);
    // 28 days is 93 % of a term: not enough without a library.
    expect(advanceEducationDays(slow, 28, { day: 29 }).graduated).toEqual([]);

    const fast = streetWorld();
    const fastHome = home(fast, 'h1', 10, 400);
    placeSchool(fast, 'kindergarten', 10);
    placeSchool(fast, 'library', 14);
    enrolPupils(fast, fastHome.id, 0, 200);
    expect(educationCoverage(fast).library.has(fastHome.id)).toBe(true);
    // 28 × 1.1 = 30.8 days of school: a whole term.
    expect(advanceEducationDays(fast, 28, { day: 29 }).graduated).toHaveLength(1);
  });

  it('Tough needs half a term more before a pupil moves up', () => {
    const world = streetWorld('tough');
    const building = home(world, 'h1', 10, 400);
    placeSchool(world, 'kindergarten', 10);
    enrolPupils(world, building.id, 0, 200);
    expect(advanceEducationDays(world, 30, { day: 31 }).graduated).toEqual([]);
    expect(advanceEducationDays(world, 15, { day: 46 }).graduated).toHaveLength(1);
  });

  it('Sandbox enrolls pupils and runs terms too', () => {
    const world = streetWorld('sandbox');
    const building = home(world, 'h1', 10, 400);
    placeSchool(world, 'kindergarten', 10);
    enrolPupils(world, building.id, 0, 200);
    expect(advanceEducationDays(world, 30, { day: 31 }).graduated).toHaveLength(1);
  });

  it('the university is locked below 6,000 residents and free in Sandbox (§3)', () => {
    const world = streetWorld();
    const locked = planServicePlacement(
      world,
      'university',
      { x: 10, z: 21 },
      { mode: 'classic', money: world.treasury, residents: 5999, day: 1 },
    )!;
    expect(locked.allowed).toBe(false);
    expect(locked.reasonKey).toBe('msg.lock.population');
    expect(locked.reasonVars).toEqual({ n: 6000 });

    const open = planServicePlacement(
      world,
      'university',
      { x: 10, z: 21 },
      { mode: 'classic', money: world.treasury, residents: 6000, day: 1 },
    )!;
    expect(open.allowed).toBe(true);

    const sandbox = planServicePlacement(
      world,
      'university',
      { x: 30, z: 21 },
      { mode: 'sandbox', money: null, residents: 0, day: 1 },
    )!;
    expect(sandbox.allowed).toBe(true);
    expect(sandbox.price).toBe(0);
  });
});

describe('education — what it changes (education.md §2 and §7)', () => {
  it('graduates add office demand and a small approval lift, and both are derived', () => {
    const world = streetWorld();
    home(world, 'h1', 10, 400);
    expect(officeDemandBoost(world)).toBe(0);
    expect(educationApprovalBonus(world)).toBe(0);

    world.education = [
      { buildingId: 'h1', at: [0, 0, 0, 0], progress: [0, 0, 0, 0], graduated: 100 },
    ];
    world.touchEducation();
    expect(officeDemandBoost(world)).toBeGreaterThan(0);
    // Graduates alone cannot lift office demand in a town with no high school: all there is, is the
    // small demand of the newcomers who already had a diploma (play-test 20k, question 5).
    const early = Math.min(DEMAND_RULES.offices.newcomerMax, populationReport(world).schooledNewcomersFree * DEMAND_RULES.offices.newcomerWeight);
    expect(early).toBeGreaterThan(0);
    expect(demandFor(world, 'classic').offices).toBe(early);
    expect(educationApprovalBonus(world)).toBeGreaterThan(0);
    expect(educationApprovalBonus(world)).toBeLessThanOrEqual(EDUCATION.approval.atFull);

    // Approval is derived: the lift is part of the mood, never a stored number.
    resetApprovalCache();
    expect(approvalReport(world).approval).not.toBeNull();
  });

  it('finishing university is what makes a graduate', () => {
    const world = streetWorld();
    const building = home(world, 'h1', 10, 400);
    placeSchool(world, 'university', 10);
    // education.md §19: 2,400 pupils, and 60 game days a course (owner, 2026-11-18).
    enrolPupils(world, building.id, 3, 200);
    expect(advanceEducationDays(world, 59, { day: 60 }).finished).toEqual([]);
    const events = advanceEducationDays(world, 1, { day: 61 });
    expect(events.finished).toEqual([{ buildingId: 'h1', count: 200 }]);
    expect(educationReport(world).graduates).toBe(200);
  });
});

describe('education — the Education layer (map-layers.md) and the save (§10)', () => {
  it('the layer has a headline, a legend, a sentence, pins and a build shortcut', () => {
    const world = streetWorld();
    home(world, 'h1', 10, 400);
    const building = home(world, 'h2', 16, 400);
    enrolPupils(world, building.id, 0, 200);
    const view = layerView(world, 'education');
    expect(view.def.buildTab).toBe('education');
    expect(view.def.buildLabelKey).toBe('layer.education.build');
    expect(view.def.legend).toHaveLength(4);
    expect(view.n).toBe(0);
    expect(view.total).toBe(400); // both homes' pupils: 200 + 200
    expect(view.pins.length).toBeGreaterThan(0);
  });

  it('a save round-trips every home\u2019s pupils, and junk never throws', () => {
    const world = streetWorld();
    const building = home(world, 'h1', 10, 400);
    placeSchool(world, 'kindergarten', 10);
    enrolPupils(world, building.id, 0, 200);
    advanceEducationDays(world, 10, { day: 11 });

    const saved = educationToSave(world);
    const fresh = streetWorld();
    home(fresh, 'h1', 10, 400);
    applySavedEducation(fresh, JSON.parse(JSON.stringify(saved)));
    const record = fresh.education[0];
    expect(record.buildingId).toBe('h1');
    expect(record.at[0]).toBe(200);
    expect(record.progress[0]).toBe(10);

    applySavedEducation(fresh, null);
    expect(fresh.education).toEqual([]);
    applySavedEducation(fresh, 'junk');
    expect(fresh.education).toEqual([]);
    applySavedEducation(fresh, {
      buildings: [null, 'x', { at: [1] }, { buildingId: 'h9', at: [-4, 'x', 2], progress: [3], graduated: -1 }],
    });
    expect(fresh.education).toHaveLength(1);
    expect(fresh.education[0].at[0]).toBe(0);
    expect(fresh.education[0].at[1]).toBe(0);
    expect(fresh.education[0].at[2]).toBe(2);
    expect(fresh.education[0].graduated).toBe(0);
  });
});

/** Day by day, as the game's midnight does. */
function advanceDays(world: TerrainWorld, days: number): void {
  for (let day = 0; day < days; day += 1) advanceEducationDays(world, Math.min(1, days - day), { day: day + 1 });
}

describe('what the big office demand waits for (play-test 51, 82, 123)', () => {
  it('names the first missing school, then counts the days, then stops waiting', () => {
    const world = streetWorld();
    home(world, 'h1', 5, 200);
    expect(officeWait(world)).toEqual({ kind: 'needSchool', schoolKey: 'service.building.kindergarten' });
    placeSchool(world, 'kindergarten', 8);
    expect(officeWait(world)).toEqual({ kind: 'needSchool', schoolKey: 'service.building.primarySchool' });
    placeSchool(world, 'primarySchool', 30);
    expect(officeWait(world)).toEqual({ kind: 'needSchool', schoolKey: 'service.building.highSchool' });
    placeSchool(world, 'highSchool', 52);
    advanceDays(world, 0.001);
    const first = officeWait(world);
    expect(first.kind).toBe('days');
    if (first.kind !== 'days') return;
    advanceDays(world, 10);
    expect(officeWait(world)).toEqual({ kind: 'days', days: first.days - 10 });
    advanceDays(world, first.days - 10);
    expect(officeWait(world)).toEqual({ kind: 'ready' });
  });

  it('says which school is out of reach when it exists but nobody gets a place', () => {
    const world = streetWorld();
    home(world, 'h1', 5, 200);
    const school = placeSchool(world, 'kindergarten', 8);
    placeSchool(world, 'primarySchool', 30);
    placeSchool(world, 'highSchool', 52);
    advanceDays(world, 0.001);
    school.switchedOff = true;
    expect(officeWait(world)).toEqual({ kind: 'outOfReach', schoolKey: 'service.building.kindergarten' });
  });
});

it('gives the Education tab and the headline the same count of pupils with a place (play-test 51, 64)', () => {
  const world = buildSpeedCity(10000, 'mixed');
  const levels = educationReport(world).byLevel;
  const lines = schoolLines(world, cityCoverage(world));
  expect(lines.slice(0, 4).map((line) => [line.need, line.served])).toEqual(levels.map((level) => [level.pupils, level.enrolled]));
  expect(levels[0].enrolled).toBeGreaterThan(0);
});
