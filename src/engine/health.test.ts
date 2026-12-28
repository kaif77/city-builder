import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { approvalReport, resetApprovalCache } from './approval';
import type { BuildingRecord } from './buildings';
import {
  advanceHealthDays,
  applySavedHealth,
  healthContext,
  healthPenalty,
  healthDetail,
  healthReport,
  healthToSave,
  sickInBuilding,
  sickShareOf,
} from './health';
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
 * Health and illness (Phase 6, piece P-6.6): `docs/specs/health.md` §2, §4, §9, §10, §17 and §19-§20,
 * with the approval component from `approval.md` §19 and the Health layer from `map-layers.md`.
 */

/** A flat world with a street along row 9. */
function streetWorld(mode: ModeId = 'classic', size = 40): TerrainWorld {
  const world = flatWorld({ size, mode });
  for (let x = 4; x < size - 2; x += 1) world.addRoadCell(x, 9);
  return world;
}

/** A finished home with people in it, beside the street. */
function home(world: TerrainWorld, id: string, x: number, z: number, residents = 40): BuildingRecord {
  const record: BuildingRecord = {
    id,
    typeId: 'homes',
    densityId: 'low',
    nameKey: 'zone.type.homes',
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

/** A finished clinic beside the street, with power and water. */
function clinic(world: TerrainWorld): ServiceRecord {
  plant(world, 'windTurbine', 5, 5);
  plant(world, 'waterTower', 2, 3);
  const plan = planServicePlacement(world, 'clinic', { x: 3, z: 7 }, {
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

/** A fake pollution state whose water is `dirty` everywhere (the epidemic input). */
function fakePollution(res: number, dirty: boolean, air = 0) {
  const n = res * res;
  return {
    res,
    cellMeters: 8,
    air: new Float32Array(n).fill(air),
    ground: new Float32Array(n),
    noise: new Float32Array(n),
    water: new Float32Array(n).fill(dirty ? 1 : 0),
    homesInSmog: 0,
    smogHomes: [],
    dirtyWaterMetres: dirty ? n * 8 : 0,
    worstAir: null,
    rain: false,
  };
}

describe('health', () => {
  it('keeps Sandbox clean and Tough 30 % sicker', () => {
    const sandbox = streetWorld('sandbox');
    const sandboxHome = home(sandbox, 's1', 5, 10);
    expect(sickShareOf(sandbox, sandboxHome, healthContext(sandbox, 1))).toBe(0);
    advanceHealthDays(sandbox, 30, { day: 30 });
    expect(sandbox.health).toHaveLength(0);

    const classic = streetWorld();
    const classicHome = home(classic, 'h1', 5, 10);
    const tough = streetWorld('tough');
    const toughHome = home(tough, 't1', 5, 10);
    const base = sickShareOf(classic, classicHome, healthContext(classic, 1));
    expect(base).toBeGreaterThan(0);
    expect(sickShareOf(tough, toughHome, healthContext(tough, 1))).toBeCloseTo(base * 1.3, 10);
  });

  it('grows the sick slowly, towards a target set by smog, age and garbage', () => {
    const world = streetWorld();
    home(world, 'h1', 5, 10, 40);
    // One day cannot fill the street: sickness moves a share of the people at a time.
    advanceHealthDays(world, 1, { day: 2 });
    const afterOne = sickInBuilding(world, 'h1');
    expect(afterOne).toBeGreaterThan(0);
    expect(afterOne).toBeLessThan(10);
    advanceHealthDays(world, 10, { day: 12 });
    expect(sickInBuilding(world, 'h1')).toBeGreaterThan(afterOne);

    // An uncollected building is sicker than one the trucks reach.
    const context = healthContext(world, 400);
    const record = world.buildings.find((item) => item.id === 'h1')!;
    const clean = sickShareOf(world, record, { ...context, uncollected: new Set() });
    const garbage = sickShareOf(world, record, { ...context, uncollected: new Set(['h1']) });
    expect(garbage).toBeGreaterThan(clean);
  });

  it('makes dirty water an epidemic — three times the sickness', () => {
    const world = streetWorld();
    const record = home(world, 'h1', 5, 10, 40);
    const cleanContext = { air: fakePollution(8, false), uncollected: new Set<string>(), covered: new Set<string>(), day: 2 };
    const dirtyContext = { air: fakePollution(8, true), uncollected: new Set<string>(), covered: new Set<string>(), day: 2 };
    const clean = sickShareOf(world, record, cleanContext);
    const dirty = sickShareOf(world, record, dirtyContext);
    expect(dirty).toBeGreaterThan(clean * 2.5);
    // Three times the base plus the dirty-water share, up to the city's cap on sickness.
    expect(dirty).toBeCloseTo(Math.min(0.25, (clean + 0.08) * 3), 5);
  });

  it('lets a tenth of the people go after seven days with nobody treating them', () => {
    const world = streetWorld();
    const record = home(world, 'h1', 5, 10, 40);
    world.health = [{ buildingId: 'h1', sick: 12, uncoveredDays: 0 }];

    const before = record.residents;
    const events = advanceHealthDays(world, 7, { day: 8 });
    expect(events.left).toHaveLength(1);
    expect(record.residents).toBe(before - Math.round(before * 0.1));
    expect(world.population).toBe(record.residents);
  });

  describe('a clinic lowers illness (owner, 2026-12-28, play-test 124)', () => {
    const treated = (extra: Partial<ReturnType<typeof healthContext>>, day = 2) => {
      const world = streetWorld();
      const record = home(world, 'h1', 5, 10, 40);
      const context = { air: fakePollution(8, false), uncollected: new Set<string>(), day, ...extra };
      return [new Set<string>(), new Set(['h1'])].map((covered) => sickShareOf(world, record, { ...context, covered }));
    };

    it.each([
      ['nothing but the base', {}, 2],
      ['smoke', { air: fakePollution(8, false, 12) }, 2],
      ['rubbish', { uncollected: new Set(['h1']) }, 2],
      ['age', {}, 365 * 20],
    ])('halves it: %s', (_name, extra, day) => {
      const [without, withClinic] = treated(extra, day);
      expect(withClinic).toBeCloseTo(without / 2, 10);
    });

    it('halves before the 25 % limit, so dirty water still fills the clinic', () => {
      const [without, withClinic] = treated({ air: fakePollution(8, true, 60), uncollected: new Set(['h1']) });
      expect(without).toBe(0.25);
      // (1 + 12 + 8 + 6) % x 3, halved, is still past the limit.
      expect(withClinic).toBe(0.25);
    });

    it('makes covered people well twice as fast, and lets them fall ill as slowly as before', () => {
      const sickAfter = (cover: boolean, sick: number) => {
        const world = streetWorld();
        home(world, 'h1', 5, 10, 40);
        if (cover) clinic(world);
        world.health = [{ buildingId: 'h1', sick, uncoveredDays: 0 }];
        advanceHealthDays(world, 1, { day: 2 });
        return sickInBuilding(world, 'h1');
      };
      expect(20 - sickAfter(false, 20)).toBeCloseTo(2, 5);
      expect(20 - sickAfter(true, 20)).toBeCloseTo(4, 5);
    });

    it('treats nobody without power or when it is switched off, and says how many it does treat', () => {
      const world = streetWorld();
      home(world, 'h1', 5, 10, 40);
      const record = clinic(world);
      world.health = [{ buildingId: 'h1', sick: 6, uncoveredDays: 0 }];
      expect(healthDetail(world, 2)).toMatchObject({ sick: 6, treated: 6, cause: 'garbage' });
      record.switchedOff = true;
      world.touchServices();
      expect(healthDetail(world, 2).treated).toBe(0);
      record.switchedOff = false;
      world.utilities = world.utilities.filter((item) => item.categoryId !== 'power');
      world.touchUtilities();
      world.touchServices();
      expect(healthDetail(world, 2).treated).toBe(0);
    });

    it('adds up small homes instead of rounding each one away', () => {
      const world = streetWorld('classic', 60);
      for (let index = 0; index < 40; index += 1) home(world, `h${index}`, 5 + index, 10, 5);
      for (let day = 2; day < 30; day += 1) advanceHealthDays(world, 1, { day });
      // Seven in a hundred (nobody collects the rubbish) of 200 people. Rounding each home of 5 gave none.
      expect(healthReport(world).sick).toBe(14);
      // A third of a person ill is no reason to move away.
      expect(world.population).toBe(200);
    });
  });

  it('keeps the people when a clinic covers the street', () => {
    const world = streetWorld();
    const record = home(world, 'h1', 5, 10, 40);
    clinic(world);
    world.health = [{ buildingId: 'h1', sick: 12, uncoveredDays: 0 }];

    const events = advanceHealthDays(world, 7, { day: 8 });
    expect(events.left).toHaveLength(0);
    expect(record.residents).toBe(40);
  });

  it('locks the hospital below 4,000 residents and lets it in at 4,000', () => {
    const world = streetWorld('classic', 60);
    for (let index = 0; index < 3; index += 1) home(world, `h${index}`, 6 + index, 10, 40);
    const options = { mode: world.meta.mode, money: world.treasury, day: 1 };
    const locked = planServicePlacement(world, 'hospital', { x: 3, z: 6 }, { ...options, residents: 3_999 })!;
    expect(locked.allowed).toBe(false);
    expect(locked.reasonKey).toBe('msg.lock.population');
    const open = planServicePlacement(world, 'hospital', { x: 3, z: 6 }, { ...options, residents: 4_000 })!;
    expect(open.allowed).toBe(true);
  });

  it('charges approval up to −8 for a sick city, with its own gripe', () => {
    expect(healthPenalty(0)).toBe(0);
    expect(healthPenalty(0.125)).toBeCloseTo(-4, 5);
    expect(healthPenalty(0.25)).toBe(-8);
    expect(healthPenalty(0.9)).toBe(-8);

    const world = streetWorld();
    const record = home(world, 'h1', 5, 10, 40);
    world.health = [{ buildingId: 'h1', sick: 10, uncoveredDays: 0 }];
    resetApprovalCache();
    const report = approvalReport(world);
    expect(report.reasons.health).toBeLessThan(0);
    expect(report.gripes.some((gripe) => gripe.id === 'health')).toBe(true);
    expect(sickInBuilding(world, 'h1')).toBe(10);
    expect(record.residents).toBe(40);
  });

  it('counts the sick, their share and the worst buildings', () => {
    const world = streetWorld();
    home(world, 'h1', 5, 10, 40);
    home(world, 'h2', 6, 10, 40);
    world.health = [
      { buildingId: 'h1', sick: 4, uncoveredDays: 1 },
      { buildingId: 'h2', sick: 9, uncoveredDays: 1 },
    ];
    const report = healthReport(world);
    expect(report.sick).toBe(13);
    expect(report.people).toBe(80);
    expect(report.share).toBeCloseTo(13 / 80, 10);
    expect(report.worst[0].id).toBe('h2');
  });

  it('tells the city when a clinic is at its limit', () => {
    const world = streetWorld('classic', 60);
    for (let index = 0; index < 16; index += 1) home(world, `h${index}`, 5 + index, 10, 40);
    clinic(world);
    world.health = [{ buildingId: 'h1', sick: 20, uncoveredDays: 0 }];
    const events = advanceHealthDays(world, 1, { day: 2 });
    expect(events.queued).toContain(world.services[0].id);
  });

  it('saves and loads the sick, and skips junk', () => {
    const world = streetWorld();
    home(world, 'h1', 5, 10);
    world.health = [{ buildingId: 'h1', sick: 6, uncoveredDays: 2 }];
    const saved = healthToSave(world);

    const fresh = streetWorld();
    applySavedHealth(fresh, saved);
    expect(fresh.health).toEqual([{ buildingId: 'h1', sick: 6, uncoveredDays: 2 }]);

    applySavedHealth(fresh, null);
    expect(fresh.health).toHaveLength(0);
    applySavedHealth(fresh, 'junk');
    applySavedHealth(fresh, { buildings: [null, 'x', { sick: 3 }, { buildingId: 'h9', sick: -4 }] });
    expect(fresh.health).toEqual([{ buildingId: 'h9', sick: 0, uncoveredDays: 0 }]);
  });

  it('gives the Health layer a headline, a legend, a sentence and its build shortcut', () => {
    const world = streetWorld();
    home(world, 'h1', 5, 10, 40);
    world.health = [{ buildingId: 'h1', sick: 8, uncoveredDays: 0 }];

    const view = layerView(world, 'health');
    expect(view.id).toBe('health');
    expect(view.n).toBe(8);
    expect(view.total).toBe(40);
    expect(view.extra.share).toBe(20);
    expect(view.def.sentenceKey).toBe('layer.health.sentence');
    expect(view.def.buildTab).toBe('health');
    expect(view.def.buildLabelKey).toBe('layer.health.build');
    expect(view.def.legend.length).toBeGreaterThanOrEqual(4);
    expect(view.pins).toEqual([{ x: 5, z: 10 }]);
    const res = view.res;
    const gx = Math.floor((5 / world.size) * res);
    const gz = Math.floor((10 / world.size) * res);
    expect(view.grid[gz * res + gx]).toBeGreaterThan(0);
  });
});
