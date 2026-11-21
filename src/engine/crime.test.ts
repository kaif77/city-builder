import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import {
  CRIME,
  advanceCrimeDays,
  applySavedCrime,
  crimeAt,
  crimePenalty,
  crimeReport,
  crimeSources,
  crimeToSave,
} from './crime';
import { approvalReport, resetApprovalCache } from './approval';
import { layerView } from './layers';
import {
  SERVICE_RULES,
  advanceServiceDays,
  placeServiceCommand,
  planServicePlacement,
  type ServiceRecord,
} from './services';
import { utilityCard } from './utilities';
import type { ModeId, TerrainWorld } from './world';

/**
 * Crime and the police (Phase 6, piece P-6.4): `docs/specs/police.md` §2, §4, §9, §12 and §17,
 * with the approval component from `approval.md` §19 and the crime layer from `map-layers.md`.
 */

/** A flat 40×40 world with a street along row 9, from x = 4 to 30. */
function streetWorld(mode: ModeId = 'classic'): TerrainWorld {
  const world = flatWorld({ size: 40, mode });
  for (let x = 4; x <= 30; x += 1) world.addRoadCell(x, 9);
  return world;
}

/** A finished home with people in it, beside the street. */
function home(world: TerrainWorld, id: string, x: number, z: number, residents: number): BuildingRecord {
  const record: BuildingRecord = {
    id,
    typeId: 'homes',
    densityId: 'low',
    nameKey: 'building.name.homes',
    form: 'house',
    zoneValue: 0,
    x0: x,
    z0: z,
    x1: x,
    z1: z,
    cells: [{ x, z }],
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

/** A finished police post beside the street, with power and water, covering the homes. */
function policePost(world: TerrainWorld): ServiceRecord {
  const plan = planServicePlacement(world, 'policePost', { x: 3, z: 7 }, {
    mode: world.meta.mode,
    money: world.treasury,
    residents: 0,
    day: 1,
  })!;
  expect(plan.allowed).toBe(true);
  placeServiceCommand(world, plan, { day: 1 })!.do();
  advanceServiceDays(world, SERVICE_RULES.constructionDays);
  return world.services[0];
}

function neighbourhood(mode: ModeId = 'classic'): TerrainWorld {
  const world = streetWorld(mode);
  for (let index = 0; index < 6; index += 1) home(world, `h${index + 1}`, 5 + index, 10, 40);
  return world;
}

describe('the crime grid (P-6.4, police.md §2 and §12)', () => {
  it('starts quiet and stays quiet in Sandbox, which has no crime at all', () => {
    const world = neighbourhood('sandbox');
    expect(crimeAt(world, 5, 10)).toBe(0);
    expect(advanceCrimeDays(world, 30)).toBe(false);
    expect(crimeReport(world).peak).toBe(0);
    expect(crimeReport(world).average).toBe(0);
  });

  it('grows from unemployment and density, a step a day rather than all at once', () => {
    const world = neighbourhood();
    const sources = crimeSources(world);
    // Homes and no workplaces: everybody who could work is out of work.
    expect(sources.residents).toBe(240);
    expect(sources.jobs).toBe(0);
    expect(sources.unemployment).toBe(1);

    expect(advanceCrimeDays(world, 1)).toBe(true);
    const afterOne = crimeAt(world, 5, 10);
    expect(afterOne).toBeGreaterThan(0);
    // §4's pace: one day can never move more than the data file's own step.
    expect(afterOne).toBeLessThanOrEqual(CRIME.daily.risePerDay);

    advanceCrimeDays(world, 6);
    const afterSeven = crimeAt(world, 5, 10);
    expect(afterSeven).toBeGreaterThan(afterOne);
    expect(afterSeven).toBeLessThanOrEqual(100);
    expect(crimeReport(world).average).toBeGreaterThan(0);
    expect(crimeReport(world).worst.length).toBeGreaterThan(0);
  });

  it('leaves a park-lifted neighbourhood with less crime than a bare one', () => {
    const bare = neighbourhood();
    advanceCrimeDays(bare, 10);

    const leafy = neighbourhood();
    const plan = planServicePlacement(leafy, 'park', { x: 6, z: 7 }, {
      mode: 'classic',
      money: leafy.treasury,
      residents: 0,
      day: 1,
    })!;
    placeServiceCommand(leafy, plan, { day: 1 })!.do();
    advanceServiceDays(leafy, SERVICE_RULES.constructionDays);
    // A wind turbine reaches three tiles, so it stands beside the park it supplies.
    plant(leafy, 'windTurbine', 5, 5);
    plant(leafy, 'waterTower', 9, 3);
    advanceCrimeDays(leafy, 10);

    expect(crimeAt(leafy, 5, 10)).toBeLessThan(crimeAt(bare, 5, 10));
  });

  it('police coverage pushes crime down inside its reach (§17)', () => {
    const unpoliced = neighbourhood();
    advanceCrimeDays(unpoliced, 20);
    const rough = crimeAt(unpoliced, 5, 10);

    const policed = neighbourhood();
    plant(policed, 'windTurbine', 4, 6);
    plant(policed, 'waterTower', 8, 3);
    policePost(policed);
    advanceCrimeDays(policed, 20);

    expect(crimeReport(policed).covered).toBe(1);
    expect(crimeAt(policed, 5, 10)).toBeLessThan(rough);
    expect(crimeReport(policed).average).toBeLessThan(crimeReport(unpoliced).average);
  });
});

describe('the police switch and the modes (P-6.4, police.md §4 and §9)', () => {
  it('rises over seven days, not at once, when the police are switched off (§4)', () => {
    const world = neighbourhood();
    plant(world, 'windTurbine', 4, 6);
    plant(world, 'waterTower', 8, 3);
    const post = policePost(world);
    advanceCrimeDays(world, 20);
    const covered = crimeAt(world, 5, 10);

    post.switchedOff = true;
    world.touchServices();
    advanceCrimeDays(world, 1);
    const afterOne = crimeAt(world, 5, 10);
    expect(afterOne).toBeGreaterThanOrEqual(covered);
    expect(afterOne - covered).toBeLessThanOrEqual(CRIME.daily.risePerDay);

    advanceCrimeDays(world, 6);
    const afterSeven = crimeAt(world, 5, 10);
    // It keeps climbing for the rest of the week: one day is not the whole story (§4).
    expect(afterSeven - afterOne).toBeGreaterThan(CRIME.daily.risePerDay);
    expect(afterSeven).toBeLessThanOrEqual(100);
    // And it ends where a neighbourhood that never had police sits.
    const never = neighbourhood();
    advanceCrimeDays(never, 27);
    expect(afterSeven).toBeCloseTo(crimeAt(never, 5, 10), 0);
  });

  it('Tough grows crime 30 % faster than Classic (§9)', () => {
    const classic = neighbourhood('classic');
    const tough = neighbourhood('tough');
    advanceCrimeDays(classic, 7);
    advanceCrimeDays(tough, 7);
    expect(crimeAt(tough, 5, 10)).toBeGreaterThan(crimeAt(classic, 5, 10));
  });
});

describe('crime in approval (P-6.4, approval.md §19)', () => {
  it('charges up to -10 approval, with its own gripe', () => {
    const world = neighbourhood();
    resetApprovalCache();
    const clean = approvalReport(world);
    expect(clean.reasons.crime).toBe(0);

    // A city at the top of the scale: the grid says 100 everywhere.
    const res = crimeReport(world).res;
    applySavedCrime(world, { res, cells: new Array(res * res).fill(100) });
    resetApprovalCache();
    const rough = approvalReport(world);
    expect(rough.reasons.crime).toBe(CRIME.approval.atFull);
    expect(rough.gripes.some((gripe) => gripe.id === 'crime')).toBe(true);
    expect(rough.approval!).toBeLessThan(clean.approval!);
    expect(crimePenalty(0)).toBe(0);
    expect(crimePenalty(100)).toBe(CRIME.approval.atFull);
    expect(crimePenalty(50)).toBe(CRIME.approval.atFull / 2);
  });
});

describe('the crime grid in a save (save version 10)', () => {
  it('round-trips the grid and starts a junk or older file at zero crime', () => {
    const world = neighbourhood();
    advanceCrimeDays(world, 5);
    const saved = crimeToSave(world);
    expect(saved.res).toBe(crimeReport(world).res);
    expect(saved.cells).toHaveLength(saved.res * saved.res);

    const fresh = neighbourhood();
    applySavedCrime(fresh, saved);
    expect(crimeAt(fresh, 5, 10)).toBeCloseTo(crimeAt(world, 5, 10), 1);
    expect(crimeReport(fresh).average).toBeCloseTo(crimeReport(world).average, 1);

    const empty = neighbourhood();
    applySavedCrime(empty, null);
    expect(crimeReport(empty).peak).toBe(0);
    applySavedCrime(empty, { res: 3, cells: [1, 2, 3] });
    expect(crimeReport(empty).peak).toBe(0);
    applySavedCrime(empty, 'junk');
    expect(crimeReport(empty).peak).toBe(0);
  });
});

describe('the crime layer (P-6.4, map-layers.md)', () => {
  it('has a headline, a legend, a sentence and a tint grid, plus a police shortcut', () => {
    const world = neighbourhood();
    advanceCrimeDays(world, 10);
    const view = layerView(world, 'crime');
    expect(view.def.nameKey).toBe('layer.crime.name');
    expect(view.def.legend).toHaveLength(5);
    expect(view.def.sentenceKey).toBe('layer.crime.sentence');
    expect(view.def.buildCategory).toBe('services');
    expect(view.def.buildTab).toBe('police');
    expect(view.total).toBe(6);
    expect(view.n).toBeLessThanOrEqual(view.total);
    expect(view.extra.average).toBeGreaterThan(0);
    expect(view.grid.some((value) => value > 0)).toBe(true);
    expect(view.pins.length).toBeGreaterThan(0);
  });
});
