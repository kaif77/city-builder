import { describe, expect, it } from 'vitest';

const round2 = (value: number): number => Math.round(value * 100) / 100;
import { createI18n } from '../i18n';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import { approvalOf } from './approval';
import { closeDay, collectTaxes, defaultEconomy, payUpkeep } from './budget';
import { solveUtilities } from './utilities';
import {
  activePolicyIds,
  cooldownDaysLeft,
  conflictsAmong,
  defaultPolicies,
  garbageShare,
  loadPolicies,
  policiesDailyCost,
  policiesReport,
  policiesToSave,
  policyApproval,
  policyConflicts,
  policyDef,
  policyTaxShift,
  POLICY_LIST,
  policyEffectVars,
  togglePolicy,
  useDecree,
} from './policies';

/**
 * Policies and decrees (P-5.6). The rules are `docs/specs/policies.md`: a policy costs its money
 * every midnight while it is on, a decree is paid once and lasts one day, and every refusal has its
 * own message. Each case here is one row of the spec's §3, §17, §19, §20 or §21.
 */

type World = ReturnType<typeof flatWorld>;

/** A finished home, so taxes, upkeep, garbage and the mood have somebody to count. */
function home(world: World, residents = 100, capacity = 100): BuildingRecord {
  const record: BuildingRecord = {
    id: 'home-1',
    typeId: 'homes',
    densityId: 'low',
    nameKey: 'building.name.homes',
    form: 'house',
    zoneValue: 0,
    x0: 4,
    z0: 4,
    x1: 4,
    z1: 4,
    cells: [{ x: 4, z: 4 }],
    floors: 1,
    level: 1,
    state: 'built',
    builtDay: 1,
    daysLeft: 0,
    moveInLeft: 0,
    capacity,
    residents,
    jobs: 0,
    placedBy: 'growth',
    cardId: null,
    variant: 0,
    front: 'S',
    paid: 0,
    placedDay: 0,
    noSewageDays: 0,
  };
  world.buildings.push(record);
  world.population = residents;
  world.touchBuildings();
  return record;
}

describe('a city policy (P-5.6)', () => {
  it('starts off, and on costs its money every close and changes its own numbers', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    home(world, 100);
    world.population = 2500;
    expect(activePolicyIds(world)).toEqual([]);
    expect(policiesDailyCost(world)).toBe(0);

    expect(togglePolicy(world, 'recycling')).toEqual({ ok: true, on: true });
    expect(activePolicyIds(world)).toEqual(['recycling']);
    expect(policiesDailyCost(world)).toBe(200);
    // The spec's two effects: rubbish down 25 %, a point of goodwill.
    expect(garbageShare(world)).toBe(0.75);
    expect(policyApproval(world)).toBe(1);

    // The close pays the policy on top of the upkeep it already charged.
    const upkeep = payUpkeep(world).total;
    const before = world.treasury ?? 0;
    const day = closeDay(world, 1);
    expect(round2((day?.expenses ?? 0) - upkeep)).toBe(200);
    expect(world.treasury).toBe(round2(before + (day?.income ?? 0) - (day?.expenses ?? 0)));
  });

  it('off stops the charge and takes the effect away from the next day', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    home(world, 100);
    world.population = 2500;
    togglePolicy(world, 'recycling');
    togglePolicy(world, 'recycling');
    expect(activePolicyIds(world)).toEqual([]);
    expect(policiesDailyCost(world)).toBe(0);
    expect(garbageShare(world)).toBe(1);
    expect(policyApproval(world)).toBe(0);
    // The close charges the upkeep and nothing for a policy that is off.
    expect(closeDay(world, 1)?.expenses).toBe(payUpkeep(world).total);
  });

  it('feeds the same 25 % into the rubbish the landfill has to take', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    home(world, 100, 100);
    const plain = solveUtilities(world).garbage.produced;
    world.population = 2500;
    togglePolicy(world, 'recycling');
    const recycled = solveUtilities(world).garbage.produced;
    expect(plain).toBeGreaterThan(0);
    expect(recycled).toBeCloseTo(plain * 0.75, 5);
  });

  it('moves the real approval number the HUD shows (P-5.4 stays derived)', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    home(world, 100, 100);
    const before = approvalOf(world);
    world.population = 2500;
    togglePolicy(world, 'recycling');
    // No cache reset: the policy change has to invalidate the memo on its own.
    expect(approvalOf(world)).toBe((before ?? 0) + 1);
  });

  it('refuses a policy the city is too small for, with the population message', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    expect(togglePolicy(world, 'recycling')).toEqual({
      ok: false,
      reasonKey: 'msg.lock.population',
      reasonVars: { n: 2000 },
    });
    expect(activePolicyIds(world)).toEqual([]);
  });

  it('has every policy built, and each says its effect in numbers (play-test 47, 48, 85)', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    world.population = 5000;
    expect(POLICY_LIST.filter((def) => !def.built)).toEqual([]);
    for (const def of POLICY_LIST) {
      const text = createI18n().t(`policy.${def.id}.effect`, policyEffectVars(def));
      expect(text).not.toMatch(/[{}]|policy\./);
      for (const value of Object.values(def.effects)) expect(text).toContain(String(Math.abs(value)));
    }
    expect(togglePolicy(world, 'smokeDetectors')).toEqual({ ok: true, on: true });
    // A district row is switched from its own district, never from the city list (Phase 13B made
    // the three district rows live, so the answer is the scope refusal, not the later note).
    expect(togglePolicy(world, 'highRiseBan').reasonKey).toBe('msg.policies.district');
  });

  it('drops a policy the data does not have', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    expect(togglePolicy(world, 'nonsense')).toEqual({ ok: false, reasonKey: 'msg.policies.unknown' });
  });

  it('charges nothing and refuses everything in Sandbox', () => {
    const world = flatWorld({ size: 16, mode: 'sandbox' });
    world.population = 5000;
    expect(world.treasury).toBeNull();
    expect(policiesDailyCost(world)).toBe(0);
    expect(togglePolicy(world, 'recycling')).toEqual({ ok: false, reasonKey: 'msg.policies.sandbox' });
    expect(useDecree(world, 'cleanupDay', 1)).toEqual({ ok: false, reasonKey: 'msg.policies.sandbox' });
    expect(closeDay(world, 1)).toBeNull();
  });
});

describe('a decree (P-5.6)', () => {
  it('is paid once, is in force for the day, and stops at that day\'s close', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    home(world, 1500);
    const before = world.treasury ?? 0;
    expect(useDecree(world, 'foundersDay', 1)).toEqual({ ok: true, amount: 3000 });
    expect(world.treasury).toBe(before - 3000);
    expect(policyApproval(world)).toBe(9);
    expect(world.economy.policies.active).toEqual(['foundersDay']);

    // Active ─▶ Cooldown: the close ends its one day.
    closeDay(world, 1);
    expect(world.economy.policies.active).toEqual([]);
    expect(policyApproval(world)).toBe(0);
  });

  it('waits 30 days: still blocked at day 30, ready at day 31', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    home(world, 1500);
    useDecree(world, 'foundersDay', 1);
    const def = policyDef('foundersDay');
    if (!def) throw new Error('missing foundersDay');

    expect(cooldownDaysLeft(world, def, 30)).toBe(1);
    expect(useDecree(world, 'foundersDay', 30)).toEqual({
      ok: false,
      reasonKey: 'msg.policies.cooldown',
      reasonVars: { days: 1 },
    });
    expect(cooldownDaysLeft(world, def, 31)).toBe(0);
    expect(useDecree(world, 'foundersDay', 31).ok).toBe(true);
  });

  it('takes tax points off the day it is used, and gives them back after', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    home(world, 1500, 100);
    const plain = collectTaxes(world).total;
    useDecree(world, 'taxHoliday', 1);
    expect(policyTaxShift(world)).toBe(-4);
    expect(collectTaxes(world).total).toBeLessThan(plain);
    closeDay(world, 1);
    expect(policyTaxShift(world)).toBe(0);
    expect(collectTaxes(world).total).toBe(plain);
  });

  it('refuses a decree the treasury cannot pay for, and charges nothing', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    home(world, 1500);
    world.treasury = 500;
    expect(useDecree(world, 'cleanupDay', 1)).toEqual({
      ok: false,
      reasonKey: 'msg.money.notEnough',
      reasonVars: { cost: 500 },
    });
    expect(world.treasury).toBe(500);
    expect(world.economy.policies.active).toEqual([]);
  });

  it('refuses a decree before the population it needs', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    expect(useDecree(world, 'foundersDay', 1)).toEqual({
      ok: false,
      reasonKey: 'msg.lock.population',
      reasonVars: { n: 1000 },
    });
  });

  it('drops a decree id the data does not have', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    expect(useDecree(world, 'parade', 1)).toEqual({ ok: false, reasonKey: 'msg.policies.unknown' });
  });
});

describe('conflicts and the panel report (P-5.6)', () => {
  it('warns when two rules that work against each other are both on, but allows both', () => {
    expect(conflictsAmong(['highRiseBan', 'highDensityZoning'])).toEqual([
      { a: 'highRiseBan', b: 'highDensityZoning' },
    ]);
    expect(conflictsAmong(['highRiseBan'])).toEqual([]);
    expect(conflictsAmong(['recycling'])).toEqual([]);
    // Nothing in force today conflicts: the spec's own pair needs districts.
    const world = flatWorld({ size: 16, mode: 'classic' });
    expect(policyConflicts(world)).toEqual([]);
  });

  it('lists the four city policies and the three decrees, with their money and their notes', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    const report = policiesReport(world, 1);
    expect(report.policies.map((row) => row.id)).toEqual([
      'freeTransit',
      'recycling',
      'smokeDetectors',
      'petFriendlyParks',
    ]);
    expect(report.decrees.map((row) => row.id)).toEqual(['cleanupDay', 'foundersDay', 'taxHoliday']);
    expect(report.policies.find((row) => row.id === 'recycling')?.costPerDay).toBe(200);
    expect(report.policies.find((row) => row.id === 'smokeDetectors')?.built).toBe(true);
    expect(report.policies.find((row) => row.id === 'smokeDetectors')?.effect.vars.fireRisk).toBe(30);
    expect(report.decrees.find((row) => row.id === 'cleanupDay')?.costOnce).toBe(1000);
    expect(report.decrees.find((row) => row.id === 'cleanupDay')?.cooldownLeft).toBe(0);
    expect(report.dailyCost).toBe(0);
    expect(report.districtHidden).toBe(true);
    expect(report.sandbox).toBe(false);
  });
});

describe('policies in a save (P-5.6)', () => {
  it('round-trips what is on, what is running and the cooldowns', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    home(world, 2500);
    togglePolicy(world, 'recycling');
    useDecree(world, 'cleanupDay', 4);
    const saved = policiesToSave(world);
    expect(saved.city).toEqual(['recycling']);
    expect(saved.active).toEqual(['cleanupDay']);
    expect(saved.cooldowns).toEqual({ cleanupDay: 4 });
    expect(loadPolicies(saved)).toEqual(saved);
  });

  it('drops unknown ids and doubles', () => {
    const loaded = loadPolicies({
      city: ['recycling', 'nonsense', 'smokeDetectors', 'recycling'],
      districts: { north: ['petFriendlyParks', 'gone'] },
      active: ['cleanupDay', 'recycling', 'ghost'],
      cooldowns: { cleanupDay: 12, ghost: 3, recycling: 5 },
    });
    // Smoke detectors work since the play-test of 2026-12-28, so a save keeps them.
    expect(loaded.city).toEqual(['recycling', 'smokeDetectors']);
    expect(loaded.districts).toEqual({ north: ['petFriendlyParks'] });
    expect(loaded.active).toEqual(['cleanupDay']);
    expect(loaded.cooldowns).toEqual({ cleanupDay: 12 });
  });

  it('loads a save with no policy block as a city with no policies', () => {
    expect(loadPolicies(undefined)).toEqual(defaultPolicies());
    expect(loadPolicies('junk')).toEqual(defaultPolicies());
  });
});

describe('the economy block carries the policies (P-5.6)', () => {
  it('starts a new city with every decree ready', () => {
    expect(defaultEconomy().policies).toEqual(defaultPolicies());
  });
});
