import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { approvalReport, resetApprovalCache } from './approval';
import { closeDay, defaultEconomy, setTaxRate } from './budget';
import { bulldozeBuildingCommand } from './buildings';
import { CommandBus } from './commands';
import { FAILURE, buildRefusal, failureReport, inTheRed } from './ladder';
import { planLoan, takeLoanCommand } from './loans';
import { planPlacement } from './placed';
import { placedCard } from './placedBuildings';
import { MODES } from './wizard';
import type { BuildingRecord } from './buildings';
import type { TerrainWorld } from './world';

/**
 * The failure ladder (P-5.8) and the owner's 2026-11-17 decision: two warnings, a block on new
 * buildings, and never a money game-over — the mode's own takeover stays the only ending.
 */

const cottage = placedCard('cottage')!;

/** A Classic city with a street and no buildings, so a close changes nothing but the ladder. */
function city(money = 1_000): TerrainWorld {
  const world = flatWorld({ size: 40, mode: 'classic' });
  for (let x = 8; x <= 20; x += 1) world.addRoadCell(x, 9);
  world.treasury = money;
  return world;
}

function addHouse(world: TerrainWorld, residents = 20): BuildingRecord {
  const record: BuildingRecord = {
    id: 'h1',
    typeId: 'homes',
    densityId: 'low',
    nameKey: 'building.name.homes',
    form: 'house',
    zoneValue: 0,
    x0: 11,
    z0: 10,
    x1: 11,
    z1: 10,
    cells: [{ x: 11, z: 10 }],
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
  world.population = residents;
  resetApprovalCache();
  return record;
}

describe('the failure ladder: warning 1 (P-5.8)', () => {
  it('posts once on the first close that ends below zero, and not again', () => {
    const world = city(-10);
    const first = closeDay(world, 1)!;
    expect(first.warning).toEqual({ stage: 'first', moved: 'first' });
    expect(inTheRed(world)).toBe(true);
    expect(world.economy.warningDays).toBe(1);

    const second = closeDay(world, 2)!;
    expect(second.warning).toEqual({ stage: 'first', moved: null });
    expect(world.economy.warningDays).toBe(2);
  });

  it('refuses a new building with its own line and charges nothing for the refusal', () => {
    const world = city(-10);
    closeDay(world, 1);
    const before = world.treasury;
    const plan = planPlacement(
      world,
      cottage,
      { x: 11, z: 11 },
      { x: 11, z: 11 },
      2,
      { mode: 'classic', money: world.treasury, residents: 0 },
    );
    expect(plan.allowed).toBe(false);
    expect(plan.reasonKey).toBe('msg.money.inTheRed');
    expect(world.treasury).toBe(before);
  });

  it('leaves bulldozing, undo and the sliders free to work', () => {
    const world = city(-10);
    const house = addHouse(world);
    closeDay(world, 1);
    // A free action is never refused, whatever the treasury says.
    expect(buildRefusal(world, world.treasury, 0)).toBeNull();
    // A bulldoze refunds exactly as it always did.
    const bus = new CommandBus();
    bus.execute(bulldozeBuildingCommand(world, house));
    expect(world.buildings).toHaveLength(0);
    expect(world.treasury).toBeGreaterThan(-10);
    bus.undo();
    expect(world.buildings).toHaveLength(1);
    // A slider is a setting, not a build.
    expect(setTaxRate(world, 'homes', 9)).toBe(9);
  });
});

describe('the failure ladder: warning 2 (P-5.8)', () => {
  it('waits the data file\'s days, then lands once with the approval and credit hits', () => {
    const world = city(-50);
    world.meta.difficulty = 'advanced'; // the Casual grant would lift it out of the red
    addHouse(world);
    // No taxes, so the house's upkeep really does keep the city in the red every close.
    for (const zone of ['homes', 'shops', 'offices', 'industry'] as const) setTaxRate(world, zone, 0);
    const approvalBefore = approvalReport(world).approval;
    const ratingBefore = world.economy.credit.rating;
    expect(FAILURE.secondWarningDays).toBe(10);

    for (let day = 1; day < FAILURE.secondWarningDays; day += 1) {
      const closed = closeDay(world, day)!;
      expect(closed.warning, `day ${day}`).toEqual({ stage: 'first', moved: day === 1 ? 'first' : null });
    }
    expect(world.economy.warning).toBe('first');
    expect(world.economy.credit.rating).toBe(ratingBefore);

    const landing = closeDay(world, FAILURE.secondWarningDays)!;
    expect(landing.warning).toEqual({ stage: 'second', moved: 'second' });
    const ratingAfterSecond = world.economy.credit.rating;
    expect(ratingAfterSecond).not.toBe(ratingBefore);
    resetApprovalCache();
    expect(approvalReport(world).approval).toBe((approvalBefore ?? 0) + FAILURE.secondWarningApproval);

    // It never lands twice, and the approval hit stays put while the city is still red.
    const after = closeDay(world, FAILURE.secondWarningDays + 1)!;
    expect(after.warning).toEqual({ stage: 'second', moved: null });
    expect(world.economy.credit.rating).toBe(ratingAfterSecond);
    resetApprovalCache();
    expect(approvalReport(world).approval).toBe((approvalBefore ?? 0) + FAILURE.secondWarningApproval);
  });

  it('takes one credit step, never two, on a day the bank also marks a missed payment', () => {
    const world = city(5_000);
    const plan = planLoan(world, 'small');
    expect(plan.allowed).toBe(true);
    new CommandBus().execute(takeLoanCommand(world, plan, 1));
    const house = addHouse(world, 4);
    expect(house.residents).toBe(4);
    // Nine red closes behind us, so this close is the one where warning 2 lands.
    world.economy.warning = 'first';
    world.economy.warningDays = FAILURE.secondWarningDays - 1;
    world.treasury = -10;
    const ratingBefore = world.economy.credit.rating;

    const closed = closeDay(world, 20)!;
    expect(closed.warning).toEqual({ stage: 'second', moved: 'second' });
    // The bank stepped the rating down for the miss; city hall does not step it again.
    expect(closed.loans?.missed).toBe(1);
    const ladder = ['AAA', 'AA', 'A', 'B', 'C', 'D'];
    expect(ladder.indexOf(world.economy.credit.rating) - ladder.indexOf(ratingBefore)).toBe(1);
  });
});

describe('the failure ladder: recovery and Sandbox (P-5.8)', () => {
  it('clears both warnings on the first close back at zero, and building works again', () => {
    const world = city(-10);
    closeDay(world, 1);
    world.economy.warning = 'second';
    world.economy.warningDays = 20;
    world.treasury = 5_000;
    const back = closeDay(world, 2)!;
    expect(back.warning).toEqual({ stage: 'none', moved: 'none' });
    expect(world.economy.warningDays).toBe(0);
    expect(inTheRed(world)).toBe(false);
    const plan = planPlacement(
      world,
      cottage,
      { x: 11, z: 11 },
      { x: 11, z: 11 },
      2,
      { mode: 'classic', money: world.treasury, residents: 0 },
    );
    expect(plan.allowed).toBe(true);
  });

  it('a close exactly at zero counts as recovered (the spec allows zero)', () => {
    const world = city(-10);
    closeDay(world, 1);
    world.treasury = 0;
    expect(closeDay(world, 2)!.warning).toEqual({ stage: 'none', moved: 'none' });
    expect(inTheRed(world)).toBe(false);
  });

  it('Sandbox has no close, no warning and no block', () => {
    const world = flatWorld({ size: 32, mode: 'sandbox' });
    expect(world.treasury).toBeNull();
    expect(closeDay(world, 1)).toBeNull();
    expect(world.economy.warning).toBe('none');
    expect(inTheRed(world)).toBe(false);
    expect(buildRefusal(world, null, 5_000)).toBeNull();
    expect(failureReport(world)).toMatchObject({ stage: 'none', days: 0 });
  });
});

describe('money never ends a game (P-5.8)', () => {
  it('stays on the second warning for as long as the city is red — there is no third step', () => {
    const world = city(-1_000_000);
    addHouse(world);
    let lastStage = 'none';
    for (let day = 1; day <= 400; day += 1) {
      const closed = closeDay(world, day)!;
      lastStage = closed.warning.stage;
    }
    expect(lastStage).toBe('second');
    expect(world.economy.warning).toBe('second');
    expect(failureReport(world).stage).toBe('second');
  });

  it('takes the ending from the mode\'s own data, which no money path can reach', () => {
    // The takeover after months of low approval is the only ending (game-modes.md); it is owned by
    // the modes' data and arrives with Phase 12/14. The ladder only ever reports a warning.
    expect(MODES.classic.failureMonths).toBe(12);
    expect(MODES.tough.failureMonths).toBe(6);
    expect(MODES.sandbox.failureMonths).toBeNull();
    const world = city(-10);
    const closed = closeDay(world, 1)!;
    // Trade (Phase 9) and tourism (Phase 15B) joined the close's own figures.
    expect(Object.keys(closed).sort()).toEqual([
      'day',
      'expenses',
      'income',
      'lines',
      'loans',
      'net',
      'tourism',
      'trade',
      'treasury',
      'warning',
    ]);
    expect(closed.warning.stage).toBe('first');
  });

  it('a fresh city starts on no step at all', () => {
    const world = city(100_000);
    expect(world.economy).toMatchObject({ warning: 'none', warningDays: 0 });
    expect(world.economy).toEqual({ ...defaultEconomy(), warning: 'none', warningDays: 0 });
  });
});
