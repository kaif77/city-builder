import { describe, expect, it } from 'vitest';
import budgetConfig from '../data/budget.json';
import { collectTaxes } from './budget';
import { heritageAt } from './heritage';
import {
  advanceDistrictDays,
  applySavedDistricts,
  brushCells,
  buildingAgeYears,
  createDistrict,
  declareHeritage,
  deleteDistrict,
  districtCellCount,
  districtCommand,
  districtIdAt,
  districtIdOfBuilding,
  districtJobs,
  districtPopulation,
  districtsToSave,
  DISTRICT_RULES,
  effectiveTaxRate,
  heritageApprovalPenalty,
  heritageRefusal,
  mergeDistricts,
  planDistrictStroke,
  rebuildNow,
  rebuildNowCost,
  renameDistrict,
  revokeHeritage,
  setDistrictColor,
  setDistrictStyle,
  setDistrictTax,
  validateDistrictName,
} from './districts';
import { heritageFactorAt } from './heritage';
import { buildingsToSave, applySavedBuildings, type BuildingRecord } from './buildings';
import { flatWorld } from '../test/worlds';
import { applyMigrations } from '../save/migrations';
import { CURRENT_SAVE_VERSION, createSave } from '../save/schema';
import { parseSave, serializeSave } from '../save/save';
import type { TerrainWorld } from './world';

const CTX = { mode: 'classic' as const, residents: 0 };

function withDistrict(world: TerrainWorld, name = 'Old Town') {
  const result = createDistrict(world, { name }, CTX);
  if (!result.district) throw new Error(`district not created: ${result.reasonKey}`);
  return result.district;
}

function paint(world: TerrainWorld, id: number, cells: Array<{ x: number; z: number }>) {
  const plan = planDistrictStroke(world, cells, id);
  const command = districtCommand(world, plan);
  command?.do();
  return { plan, command };
}

/** A finished home with people in it, standing at (4, 4) on a 2 × 2 footprint. */
function homeAt(world: TerrainWorld, x: number, z: number, options: { builtDay?: number; residents?: number } = {}): BuildingRecord {
  const record = {
    id: `b${world.nextBuildingId}`,
    typeId: 'homes',
    densityId: 'low',
    nameKey: 'building.name.house',
    form: 'house',
    zoneValue: 1,
    x0: x,
    z0: z,
    x1: x + 1,
    z1: z + 1,
    cells: [
      { x, z },
      { x: x + 1, z },
      { x, z: z + 1 },
      { x: x + 1, z: z + 1 },
    ],
    floors: 2,
    level: 1,
    state: 'built' as const,
    builtDay: options.builtDay ?? 0,
    daysLeft: 0,
    moveInLeft: 0,
    capacity: options.residents ?? 6,
    residents: options.residents ?? 6,
    jobs: 0,
    placedBy: 'growth' as const,
    cardId: null,
    variant: 0,
    front: null,
    paid: 0,
    placedDay: 0,
    noSewageDays: 0,
  } as BuildingRecord;
  world.nextBuildingId += 1;
  world.buildings.push(record);
  return record;
}

describe('districts — names and creation', () => {
  it('refuses an empty name, a 25-letter name and a duplicate', () => {
    const world = flatWorld();
    expect(validateDistrictName(world, '   ')).toBe('msg.districts.nameEmpty');
    expect(validateDistrictName(world, 'a'.repeat(DISTRICT_RULES.nameMaxChars + 1))).toBe('msg.districts.nameLong');
    withDistrict(world, 'Old Town');
    expect(validateDistrictName(world, 'old town')).toBe('msg.districts.nameTaken');
  });

  it('accepts a 24-letter name (the cap itself is allowed)', () => {
    const world = flatWorld();
    expect(validateDistrictName(world, 'a'.repeat(DISTRICT_RULES.nameMaxChars))).toBeNull();
  });

  it('creates 64 districts and refuses the 65th with msg.districts.tooMany', () => {
    const world = flatWorld();
    for (let index = 0; index < DISTRICT_RULES.maxDistricts; index += 1) {
      expect(createDistrict(world, { name: `D${index}` }, CTX).ok).toBe(true);
    }
    const blocked = createDistrict(world, { name: 'One too many' }, CTX);
    expect(blocked).toMatchObject({ ok: false, reasonKey: 'msg.districts.tooMany' });
  });

  it('gives each new district a different palette colour and the map style by default', () => {
    const world = flatWorld();
    const a = withDistrict(world, 'A');
    const b = withDistrict(world, 'B');
    expect(a.color).not.toBe(b.color);
    expect(a.styleId).toBe(world.meta.styleId);
    expect(world.districtRevision).toBeGreaterThan(0);
  });

  it('renames a district and refuses a name another district already uses', () => {
    const world = flatWorld();
    const a = withDistrict(world, 'A');
    const b = withDistrict(world, 'B');
    expect(renameDistrict(world, b.id, 'Harbour').ok).toBe(true);
    expect(b.name).toBe('Harbour');
    expect(renameDistrict(world, a.id, 'Harbour')).toMatchObject({ ok: false, reasonKey: 'msg.districts.nameTaken' });
  });

  it('changes a colour and a style pen', () => {
    const world = flatWorld();
    const district = withDistrict(world, 'A');
    expect(setDistrictColor(world, district.id, DISTRICT_RULES.palette[3]).ok).toBe(true);
    expect(district.color).toBe(DISTRICT_RULES.palette[3]);
    expect(setDistrictStyle(world, district.id, 'garden-city').ok).toBe(true);
    expect(district.styleId).toBe('garden-city');
  });

  it('accepts every shipped style pen in Classic (all four are free at the start)', () => {
    const world = flatWorld();
    const district = withDistrict(world, 'A');
    const ctx = { mode: 'classic' as const, residents: 0, unlocked: [] as string[] };
    // The lock itself is covered by `styles.test.ts`, which can build a pen with a gate; no shipped
    // style has one today (owner decision 2026-11-19: four looks free at the start).
    expect(setDistrictStyle(world, district.id, 'garden-city', ctx).ok).toBe(true);
  });
});

describe('districts — painting', () => {
  it('paints a square of cells and reads them back', () => {
    const world = flatWorld();
    const district = withDistrict(world, 'A');
    paint(world, district.id, brushCells(5, 5, 3));
    expect(districtIdAt(world, 5, 5)).toBe(district.id);
    expect(districtIdAt(world, 4, 4)).toBe(district.id);
    expect(districtIdAt(world, 3, 3)).toBe(0);
    expect(districtCellCount(world, district.id)).toBe(9);
  });

  it('counts cells that already belong to the district and refuses an empty stroke', () => {
    const world = flatWorld();
    const district = withDistrict(world, 'A');
    paint(world, district.id, brushCells(5, 5, 1));
    const again = planDistrictStroke(world, brushCells(5, 5, 1), district.id);
    expect(again).toMatchObject({ allowed: false, already: 1, reasonKey: 'msg.districts.already' });
  });

  it('takes a stroke back in one undo step', () => {
    const world = flatWorld();
    const district = withDistrict(world, 'A');
    const other = withDistrict(world, 'B');
    paint(world, other.id, [{ x: 6, z: 6 }]);
    const { command } = paint(world, district.id, [{ x: 6, z: 6 }]);
    expect(districtIdAt(world, 6, 6)).toBe(district.id);
    command?.undo();
    expect(districtIdAt(world, 6, 6)).toBe(other.id);
  });

  it('skips cells off the map and refuses an unknown district', () => {
    const world = flatWorld({ size: 16 });
    const district = withDistrict(world, 'A');
    const plan = planDistrictStroke(world, [{ x: -1, z: 0 }, { x: 20, z: 0 }, { x: 2, z: 2 }], district.id);
    expect(plan.cells).toEqual([{ x: 2, z: 2 }]);
    expect(planDistrictStroke(world, [{ x: 2, z: 2 }], 999)).toMatchObject({ allowed: false, reasonKey: 'msg.districts.unknown' });
  });

  it('clears cells back to the City when painting district 0', () => {
    const world = flatWorld();
    const district = withDistrict(world, 'A');
    paint(world, district.id, [{ x: 3, z: 3 }]);
    paint(world, 0, [{ x: 3, z: 3 }]);
    expect(districtIdAt(world, 3, 3)).toBe(0);
  });
});

describe('districts — people, jobs and taxes', () => {
  it('counts the people and jobs whose centre cell lies in the district', () => {
    const world = flatWorld();
    const district = withDistrict(world, 'A');
    homeAt(world, 4, 4, { residents: 8 });
    homeAt(world, 20, 20, { residents: 3 });
    paint(world, district.id, brushCells(4, 4, 5));
    expect(districtPopulation(world, district.id)).toBe(8);
    expect(districtJobs(world, district.id)).toBe(0);
    expect(districtIdOfBuilding(world, world.buildings[0])).toBe(district.id);
  });

  it('moves the tax rate by at most ±5 points and clamps bigger steps', () => {
    const world = flatWorld();
    const district = withDistrict(world, 'A');
    setDistrictTax(world, district.id, 'homes', 99);
    expect(district.taxOverrides.homes).toBe(DISTRICT_RULES.taxRangePoints);
    setDistrictTax(world, district.id, 'homes', -99);
    expect(district.taxOverrides.homes).toBe(-DISTRICT_RULES.taxRangePoints);
    setDistrictTax(world, district.id, 'homes', 2);
    expect(district.taxOverrides.homes).toBe(2);
  });

  it('charges a district its own rate and the City the city rate', () => {
    const world = flatWorld();
    const district = withDistrict(world, 'A');
    setDistrictTax(world, district.id, 'homes', 3);
    homeAt(world, 4, 4);
    paint(world, district.id, brushCells(4, 4, 5));
    homeAt(world, 20, 20);

    const cityRate = world.economy.taxRates.homes;
    expect(effectiveTaxRate(world, 'homes', district.id)).toBe(cityRate + 3);
    expect(effectiveTaxRate(world, 'homes', 0)).toBe(cityRate);
    // One home at the city rate on its own, for the honest comparison.
    const oneHome = flatWorld();
    homeAt(oneHome, 4, 4);
    const base = collectTaxes(oneHome).byZone.homes;
    expect(base).toBeGreaterThan(0);
    const taxes = collectTaxes(world);
    // Six people at the city rate, and six at the city rate plus three points.
    expect(taxes.byZone.homes).toBeCloseTo(base * 2 + (base * 3) / cityRate, 2);
  });

  it('never takes a district rate out of the budget limits', () => {
    const world = flatWorld();
    const district = withDistrict(world, 'A');
    world.economy.taxRates.homes = budgetConfig.taxes.maxRate;
    setDistrictTax(world, district.id, 'homes', 5);
    expect(effectiveTaxRate(world, 'homes', district.id)).toBeLessThanOrEqual(budgetConfig.taxes.maxRate);
  });
});

describe('districts — heritage', () => {
  it('refuses a building younger than 30 years and allows an old one', () => {
    const world = flatWorld();
    const young = homeAt(world, 4, 4, { builtDay: 3 * 365 });
    expect(buildingAgeYears(young, 3 * 365 + 100)).toBe(0);
    expect(heritageRefusal(young, 3 * 365 + 100)).toBe('msg.districts.tooYoung');
    expect(heritageRefusal(young, 34 * 365)).toBeNull();
    expect(heritageRefusal(null, 100)).toBe('msg.districts.heritageNeedBuilding');
  });

  it('declares heritage, protects the cells and refuses a young district', () => {
    const world = flatWorld();
    const district = withDistrict(world, 'A');
    paint(world, district.id, brushCells(4, 4, 5));
    const young = homeAt(world, 4, 4, { builtDay: 100 });
    expect(declareHeritage(world, district.id, { building: young, day: 200 })).toMatchObject({
      ok: false,
      reasonKey: 'msg.districts.tooYoung',
    });
    expect(declareHeritage(world, district.id, { building: young, day: 40 * 365 }).ok).toBe(true);
    expect(district.heritage).toBe(true);
    expect(heritageAt(world, 4, 4)).toBe(true);
    expect(heritageAt(world, 30, 30)).toBe(false);
  });

  it('is worth +5 % land value inside and nothing outside', () => {
    const world = flatWorld();
    const district = withDistrict(world, 'A');
    paint(world, district.id, brushCells(4, 4, 5));
    expect(heritageFactorAt(world, 4, 4)).toBe(1);
    declareHeritage(world, district.id, { day: 10 });
    expect(heritageFactorAt(world, 4, 4)).toBeCloseTo(1.05, 5);
    expect(heritageFactorAt(world, 30, 30)).toBe(1);
  });

  it('costs 3 approval for the whole of the next day when revoked, then lapses', () => {
    const world = flatWorld();
    const district = withDistrict(world, 'A');
    declareHeritage(world, district.id, { day: 10 });
    revokeHeritage(world, district.id, 10);
    expect(heritageApprovalPenalty(world)).toBe(-3);
    expect(district.heritage).toBe(false);
    // Revoked late on day 10: all of day 11 still hurts, even the pass when day 11 begins.
    advanceDistrictDays(world, 11);
    expect(heritageApprovalPenalty(world)).toBe(-3);
    advanceDistrictDays(world, 12);
    expect(heritageApprovalPenalty(world)).toBe(0);
  });
});

describe('districts — rebuild now', () => {
  it('charges 10 % of the district value and re-skins over 7 days', () => {
    const world = flatWorld();
    const district = withDistrict(world, 'A');
    paint(world, district.id, brushCells(4, 4, 5));
    const home = homeAt(world, 4, 4);
    home.paid = 1000;
    world.treasury = 5000;
    setDistrictStyle(world, district.id, 'garden-city');
    const cost = rebuildNowCost(world, district.id);
    expect(cost).toBe(100);
    expect(rebuildNow(world, district.id, { money: world.treasury }).ok).toBe(true);
    expect(world.treasury).toBe(4900);
    expect(home.restyleTo).toBe('garden-city');
    expect(home.styleId).toBeUndefined();
    for (let day = 1; day < DISTRICT_RULES.rebuild.days; day += 1) advanceDistrictDays(world, day);
    expect(home.styleId).toBeUndefined();
    advanceDistrictDays(world, DISTRICT_RULES.rebuild.days);
    expect(home.styleId).toBe('garden-city');
    expect(home.restyleTo).toBeNull();
  });

  it('refuses without the money', () => {
    const world = flatWorld();
    const district = withDistrict(world, 'A');
    paint(world, district.id, brushCells(4, 4, 5));
    const home = homeAt(world, 4, 4);
    home.paid = 100;
    world.treasury = 5;
    expect(rebuildNow(world, district.id, { money: world.treasury })).toMatchObject({
      ok: false,
      reasonKey: 'msg.money.notEnough',
    });
    expect(world.treasury).toBe(5);
  });

  it('is free in Sandbox (no treasury)', () => {
    const world = flatWorld({ mode: 'sandbox' });
    const district = withDistrict(world, 'A');
    paint(world, district.id, brushCells(4, 4, 5));
    homeAt(world, 4, 4);
    expect(rebuildNow(world, district.id, { money: null }).ok).toBe(true);
    expect(world.treasury).toBeNull();
  });
});

describe('districts — delete, merge and the save', () => {
  it('deletes a district and returns its cells to the City', () => {
    const world = flatWorld();
    const district = withDistrict(world, 'A');
    paint(world, district.id, brushCells(4, 4, 3));
    expect(deleteDistrict(world, district.id).ok).toBe(true);
    expect(world.districts).toHaveLength(0);
    expect(districtIdAt(world, 4, 4)).toBe(0);
  });

  it('merges one district into another', () => {
    const world = flatWorld();
    const a = withDistrict(world, 'A');
    const b = withDistrict(world, 'B');
    paint(world, a.id, [{ x: 2, z: 2 }]);
    paint(world, b.id, [{ x: 6, z: 6 }]);
    expect(mergeDistricts(world, a.id, b.id).ok).toBe(true);
    expect(world.districts).toHaveLength(1);
    expect(districtIdAt(world, 2, 2)).toBe(b.id);
    expect(districtIdAt(world, 6, 6)).toBe(b.id);
    expect(mergeDistricts(world, b.id, b.id)).toMatchObject({ ok: false, reasonKey: 'msg.districts.mergeSame' });
  });

  it('round-trips through a save, and junk loads as a city with no districts', () => {
    const world = flatWorld();
    const district = withDistrict(world, 'Old Town');
    paint(world, district.id, brushCells(4, 4, 3));
    setDistrictTax(world, district.id, 'shops', 4);
    declareHeritage(world, district.id, { day: 5 });
    const saved = districtsToSave(world);

    const fresh = flatWorld();
    applySavedDistricts(fresh, JSON.parse(JSON.stringify(saved)));
    expect(fresh.districts).toHaveLength(1);
    expect(fresh.districts[0]).toMatchObject({ name: 'Old Town', heritage: true, taxOverrides: { shops: 4 } });
    expect(districtIdAt(fresh, 4, 4)).toBe(district.id);
    expect(fresh.nextDistrictId).toBe(world.nextDistrictId);

    applySavedDistricts(fresh, null);
    expect(fresh.districts).toHaveLength(0);
    expect(districtIdAt(fresh, 4, 4)).toBe(0);

    applySavedDistricts(fresh, { districts: [{ id: 3, name: 'Kept' } as never], nextId: 4, cells: [999999, 3, 16, 3] });
    expect(fresh.districts).toHaveLength(1);
    expect(fresh.districts[0].styleId).toBe(fresh.meta.styleId);
    // Only the in-bounds cell survived.
    expect(districtIdAt(fresh, 16, 0)).toBe(3);
  });

  it('keeps a building’s style pen through a save', () => {
    const world = flatWorld();
    homeAt(world, 4, 4).styleId = 'garden-city';
    const saved = buildingsToSave(world);
    const fresh = flatWorld();
    applySavedBuildings(fresh, saved);
    expect(fresh.buildings[0].styleId).toBe('garden-city');
  });
});

describe('districts — save version 22', () => {
  it('a version 21 city loads with no districts, and a 22 save round-trips them', () => {
    const save = createSave({ mode: 'classic' }) as unknown as Record<string, unknown>;
    const old = JSON.parse(JSON.stringify(save)) as Record<string, unknown>;
    old.saveVersion = 21;
    delete old.districts;
    const migrated = applyMigrations(old);
    expect(migrated.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(migrated.districts).toBeNull();

    const fresh = createSave();
    expect(fresh.districts).toBeNull();
    expect(fresh.saveVersion).toBe(CURRENT_SAVE_VERSION);

    const world = flatWorld();
    const district = withDistrict(world, 'Old Town');
    paint(world, district.id, brushCells(4, 4, 3));
    const block = districtsToSave(world);
    const text = serializeSave({ ...fresh, districts: block });
    const loaded = parseSave(text);
    const back = flatWorld();
    applySavedDistricts(back, loaded.districts);
    expect(back.districts[0].name).toBe('Old Town');
  });
});
