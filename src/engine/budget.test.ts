import { describe, expect, it } from 'vitest';
import { CURRENT_SAVE_VERSION } from '../save/schema';
import { buildingHappiness } from './approval';
import { demandReasons } from './demandPace';
import { clearLandValue, landValueOf } from './landValue';
import { demandFrom, taxDemandCost } from './population';
import { buildingSupplyInfo } from './supplyInfo';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import {
  applySavedEconomy,
  budgetForecast,
  budgetMonths,
  budgetOverview,
  closeDay,
  collectTaxes,
  defaultEconomy,
  defaultTaxRates,
  economyToSave,
  fundingCosts,
  payUpkeep,
  setTaxRate,
  starterGrant,
  taxAngers,
  taxApproval,
  taxZoneOf,
  expectedEarnings,
  goodAreaFactor,
  smallTownTaxFactor,
  taxOf,
  upkeepOf,
} from './budget';
import { applyMigrations } from '../save/migrations';
import { planLoan, takeLoanCommand } from './loans';
import { BUDGET, biggestLines, closeSound, dayHeadline } from './budget';

type World = ReturnType<typeof flatWorld>;

const round2 = (value: number): number => Math.round(value * 100) / 100;

function addBuilding(
  world: World,
  id: string,
  typeId: string,
  residents: number,
  jobs: number,
  x = 4,
  z = 4,
): BuildingRecord {
  const record: BuildingRecord = {
    id,
    typeId,
    densityId: 'low',
    nameKey: `building.name.${typeId}`,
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
    capacity: residents + jobs,
    residents,
    jobs,
    placedBy: 'growth',
    cardId: null,
    variant: 0,
    front: 'S',
    paid: 0,
    placedDay: 0,
    noSewageDays: 0,
  };
  world.buildings.push(record);
  world.addBuildingCell(x, z, record.nameKey, id);
  if (typeId === 'homes') world.population += residents;
  world.touchBuildings();
  return record;
}


/** Lay a real street edge (the graph keeps `roadCells` in step, so upkeep and lots both see it). */
function street(world: World, x0: number, x1: number, z: number): void {
  const cells: number[] = [];
  for (let x = x0; x <= x1; x += 1) cells.push(z * world.size + x);
  const cell = world.cellMeters;
  world.roads.apply({
    addNodes: [
      { id: 'n1', x: x0 * cell, y: world.cellHeight(x0, z), z: (z + 1) * cell },
      { id: 'n2', x: (x1 + 1) * cell, y: world.cellHeight(x1, z), z: (z + 1) * cell },
    ],
    removeNodes: [],
    removeEdges: [],
    addEdges: [
      {
        id: 'e1',
        from: 'n1',
        to: 'n2',
        typeId: 'street',
        curve: null,
        profile: 'follow',
        levels: [],
        surface: 'asphalt',
        sideL: 'auto',
        sideR: 'auto',
        builtDay: 1,
        cells,
      },
    ],
  });
}

describe('taxes (P-5.1)', () => {
  it('pays per resident times the zone multiplier, the base and the slider points', () => {
    const world = flatWorld({ size: 16 });
    world.meta.difficulty = 'advanced'; // the normal rate, without the small-town help
    addBuilding(world, 'h1', 'homes', 10, 0);
    // 10 residents × 0.21 × 1 × 5 points (the owner's starting rate) = 10.5
    expect(collectTaxes(world).byZone.homes).toBe(10.5);
    world.economy.taxRates.homes = 10;
    expect(collectTaxes(world).byZone.homes).toBe(21);
    world.economy.taxRates.homes = 0;
    expect(collectTaxes(world).total).toBe(0);
  });

  it('taxes jobs by their own zone multiplier and adds the zones up', () => {
    const world = flatWorld({ size: 16 });
    world.meta.difficulty = 'advanced'; // the normal rate, without the small-town help
    addBuilding(world, 's1', 'shops', 0, 4, 4, 4);
    addBuilding(world, 'i1', 'industry', 0, 10, 6, 4);
    const taxes = collectTaxes(world);
    // shops: 4 × 0.21 × 1.2 × 5 = 5.04 · industry: 10 × 0.21 × 1.1 × 5 = 11.55
    expect(taxes.byZone.shops).toBe(5.04);
    expect(taxes.byZone.industry).toBe(11.55);
    expect(taxes.total).toBe(16.59);
  });

  it('skips a building still going up and treats an unusual type as a shop', () => {
    const world = flatWorld({ size: 16 });
    const home = addBuilding(world, 'h1', 'homes', 10, 0);
    home.state = 'constructing';
    addBuilding(world, 'p1', 'park', 0, 3, 6, 4);
    expect(collectTaxes(world).byZone.homes).toBe(0);
    expect(taxZoneOf(world.buildings[1])).toBe('shops');
    expect(collectTaxes(world).byZone.shops).toBeGreaterThan(0);
  });
});

describe('upkeep (P-5.1)', () => {
  it('charges buildings, road tiles and finished plants once a day', () => {
    const world = flatWorld({ size: 16 });
    addBuilding(world, 'h1', 'homes', 10, 0);
    street(world, 2, 6, 2);
    world.utilities.push({
      id: 'u1',
      cardId: 'waterTower',
      categoryId: 'water',
      nameKey: 'utility.name.waterTower',
      x0: 8,
      z0: 8,
      x1: 9,
      z1: 9,
      cells: [
        { x: 8, z: 8 },
        { x: 9, z: 8 },
        { x: 8, z: 9 },
        { x: 9, z: 9 },
      ],
      state: 'running',
      daysLeft: 0,
      builtDay: 1,
      paid: 0,
      stored: 0,
    });

    const upkeep = payUpkeep(world);
    // 10 residents × 0.05 = 0.5 · 5 street tiles × 0.5 = 2.5 · water tower 20 a day
    expect(upkeep.buildings).toBe(0.5);
    expect(upkeep.roads).toBe(2.5);
    expect(upkeep.utilities).toBe(20);
    expect(upkeep.total).toBe(23);
  });

  it('waits for construction and only charges roads that exist', () => {
    const world = flatWorld({ size: 16 });
    expect(payUpkeep(world).total).toBe(0);
    const home = addBuilding(world, 'h1', 'homes', 10, 0);
    home.state = 'constructing';
    expect(payUpkeep(world).buildings).toBe(0);
  });
});

describe('the daily close (P-5.1)', () => {
  it('moves the treasury once by the day net, and says what happened', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    world.meta.difficulty = 'advanced'; // no starter grant: this is the plain sum
    addBuilding(world, 'h1', 'homes', 10, 0);
    const before = world.treasury as number;
    const day = closeDay(world, 3);
    expect(day).not.toBeNull();
    expect(day!.income).toBe(10.5);
    expect(day!.expenses).toBe(0.5);
    expect(day!.net).toBe(10);
    expect(world.treasury).toBe(before + 10);
    closeDay(world, 4);
    expect(world.treasury).toBe(before + 20);
  });

  it('counts days in the red for the warning ladder and clears them on recovery', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    world.treasury = 0;
    // Ten street tiles cost 5 a day, and nobody pays tax.
    street(world, 2, 11, 2);
    closeDay(world, 2);
    closeDay(world, 3);
    expect(world.treasury).toBeLessThan(0);
    expect(world.economy.warningDays).toBe(2);
    world.economy.taxRates.homes = 0;
    world.treasury = 100;
    closeDay(world, 4);
    expect(world.economy.warningDays).toBe(0);
    expect(world.economy.warning).toBe('none');
  });

  it('charges nothing and closes nothing in Sandbox', () => {
    const world = flatWorld({ size: 16, mode: 'sandbox' });
    addBuilding(world, 'h1', 'homes', 10, 0);
    expect(world.treasury).toBeNull();
    expect(closeDay(world, 2)).toBeNull();
    expect(world.treasury).toBeNull();
  });
});

describe('the Casual starter grant (play-test 2026-12-27)', () => {
  const town = (people: number) => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    world.meta.difficulty = 'casual';
    world.population = people;
    return world;
  };

  it('starts with the first resident, fades from 600 people and ends at 1,000', () => {
    expect([0, 1, 600, 800, 999, 1000, 5000].map((people) => starterGrant(town(people)))).toEqual([0, 400, 400, 200, 1, 0, 0]);
  });

  it('is for Casual only, and never for Sandbox', () => {
    const hard = town(100);
    hard.meta.difficulty = 'advanced';
    expect(starterGrant(hard)).toBe(0);
    const sandbox = town(100);
    sandbox.treasury = null;
    expect(starterGrant(sandbox)).toBe(0);
  });

  it('is paid at the close, and the overview promises the same figure', () => {
    const world = town(100);
    const before = world.treasury as number;
    expect(budgetOverview(world).grant).toBe(400);
    expect(closeDay(world, 2)!.net).toBe(400);
    expect(world.treasury).toBe(before + 400);
  });
});

describe('the forecast (P-5.1)', () => {
  it('reads growing, lasts N more days, or empty', () => {
    const world = flatWorld({ size: 32, mode: 'classic' });
    world.meta.difficulty = 'advanced';
    addBuilding(world, 'h1', 'homes', 10, 0);
    expect(budgetForecast(world).status).toBe('growing');
    expect(budgetForecast(world).daysLeft).toBeNull();

    // Thirty street tiles cost 15 a day against 10.5 of tax, so the city is draining.
    street(world, 2, 31, 2);
    const draining = budgetForecast(world);
    expect(draining.net).toBeLessThan(0);
    expect(draining.status).toBe('lasts');
    expect(draining.daysLeft).toBe(Math.floor((world.treasury as number) / -draining.net));

    world.treasury = -5;
    expect(budgetForecast(world).status).toBe('empty');
    expect(budgetForecast(world).daysLeft).toBe(0);
  });
});

describe('the money block in a save (P-5.1)', () => {
  it('starts a new city at the owner rate of 5 % on every slider', () => {
    expect(defaultEconomy().taxRates).toEqual(defaultTaxRates());
    expect(defaultTaxRates()).toEqual({ homes: 5, shops: 5, offices: 5, industry: 5 });
  });

  it('round-trips through the save and clamps junk rates', () => {
    const world = flatWorld({ size: 16 });
    world.economy.taxRates.homes = 12;
    expect(economyToSave(world).taxRates.homes).toBe(12);

    const loaded = flatWorld({ size: 16 });
    applySavedEconomy(loaded, { taxRates: { homes: 90, shops: -4, offices: 'x' }, warning: 'second', warningDays: 3 });
    expect(loaded.economy.taxRates.homes).toBe(BUDGET.taxes.maxRate);
    expect(loaded.economy.taxRates.shops).toBe(BUDGET.taxes.minRate);
    expect(loaded.economy.taxRates.offices).toBe(5);
    expect(loaded.economy.warning).toBe('second');
    expect(loaded.economy.warningDays).toBe(3);
    applySavedEconomy(loaded, null);
    expect(loaded.economy.taxRates.industry).toBe(5);
    expect(loaded.economy.warning).toBe('none');
  });

  it('loads a version 7 save with the 5 % default', () => {
    const migrated = applyMigrations({
      saveVersion: 7,
      meta: { id: 'old', name: 'Old', mode: 'classic', mapId: 'green-valley', mapSize: 128 },
      world: { seed: 1 },
      roads: { nodes: [], edges: [], nextNode: 1, nextEdge: 1 },
      zones: { tiles: [] },
      buildings: [],
      utilities: [],
      powerLines: [],
      budget: { treasury: 1234 },
      loans: [],
      time: {},
      preferences: { language: 'en' },
    });
    expect(migrated.saveVersion).toBe(CURRENT_SAVE_VERSION);
    const budget = migrated.budget as {
      treasury: number;
      economy: {
        taxRates: { homes: number };
        loans: unknown[];
        credit: { rating: string };
        policies: { city: string[]; active: string[] };
      };
    };
    expect(budget.treasury).toBe(1234);
    expect(budget.economy.taxRates.homes).toBe(5);
    // P-5.5 rides in the same version: an older city has no debt and the starting rating.
    expect(budget.economy.loans).toEqual([]);
    expect(budget.economy.credit.rating).toBe('A');
    // P-5.6 rides in the same version: no policy in force and every decree ready.
    expect(budget.economy.policies).toEqual({ city: [], districts: {}, active: [], cooldowns: {} });
  });

});

describe('the tax curve (P-5.2)', () => {
  it('reads the points of the curve and the line between them (play-test 20k: 115)', () => {
    expect([0, 5, 14, 20, 30].map(taxApproval)).toEqual([14, 4, -14, -28, -45]);
    // Two points for every 1 % up to the anger line, so 1 % against 3 % is a choice worth four points.
    for (let rate = 1; rate <= 14; rate += 1) expect(taxApproval(rate - 1) - taxApproval(rate)).toBeCloseTo(2, 5);
    expect(taxApproval(1) - taxApproval(3)).toBe(4);
    // Above it each step costs more than that.
    expect(taxApproval(16) - taxApproval(17)).toBeGreaterThan(2);
  });

  it('never leaves its range, even for a junk rate', () => {
    expect(taxApproval(-10)).toBe(14);
    expect(taxApproval(90)).toBe(-45);
  });

  it('marks the rates residents complain about', () => {
    expect(taxAngers(14)).toBe(false);
    expect(taxAngers(15)).toBe(true);
  });

  it('clamps and stores a slider, and the income follows it', () => {
    const world = flatWorld({ size: 16 });
    world.meta.difficulty = 'advanced'; // the normal rate, without the small-town help
    addBuilding(world, 'h1', 'homes', 10, 0);
    expect(setTaxRate(world, 'homes', 12)).toBe(12);
    expect(world.economy.taxRates.homes).toBe(12);
    expect(collectTaxes(world).byZone.homes).toBe(25.2);
    expect(setTaxRate(world, 'homes', 90)).toBe(30);
    expect(setTaxRate(world, 'homes', -3)).toBe(0);
    expect(collectTaxes(world).total).toBe(0);
  });
});

describe('the day history and the charts (P-5.7)', () => {
  it('records each closed day, with the bank payment inside that day\'s expenses', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    addBuilding(world, 'h1', 'homes', 100, 0);
    const plan = planLoan(world, 'small');
    takeLoanCommand(world, plan, 1).do();
    const day = closeDay(world, 1);
    expect(world.economy.history).toHaveLength(1);
    const record = world.economy.history[0];
    expect(record.day).toBe(1);
    expect(record.income).toBe(day?.income);
    // Upkeep plus the loan's own payment: the chart shows what really left the treasury.
    expect(record.expenses).toBe(round2((day?.expenses ?? 0) + plan.daily));
    expect(record.net).toBe(round2(record.income - record.expenses));
    expect(record.treasury).toBe(world.treasury);
  });

  it('keeps only the newest 365 days', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    for (let day = 1; day <= 366; day += 1) closeDay(world, day);
    expect(world.economy.history).toHaveLength(365);
    expect(world.economy.history[0].day).toBe(2);
    expect(world.economy.history[world.economy.history.length - 1].day).toBe(366);
  });

  it('adds the days into months of thirty', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    addBuilding(world, 'h1', 'homes', 100, 0);
    for (let day = 1; day <= 31; day += 1) closeDay(world, day);
    const months = budgetMonths(world);
    expect(months).toHaveLength(2);
    expect(months[0].month).toBe(1);
    expect(months[0].days).toBe(30);
    expect(months[1].month).toBe(2);
    expect(months[1].days).toBe(1);
    expect(round2(months[0].net + months[1].net)).toBe(
      round2(world.economy.history.reduce((sum, record) => sum + record.net, 0)),
    );
  });

  it('round-trips the history and drops junk records', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    closeDay(world, 1);
    closeDay(world, 2);
    const saved = economyToSave(world);
    expect(saved.history).toHaveLength(2);

    const loaded = flatWorld({ size: 16, mode: 'classic' });
    applySavedEconomy(loaded, saved);
    expect(loaded.economy.history).toEqual(world.economy.history);

    // A file from before this piece has no history at all; a broken record is dropped, not drawn.
    applySavedEconomy(loaded, { taxRates: {} });
    expect(loaded.economy.history).toEqual([]);
    applySavedEconomy(loaded, { history: [{}, { day: 'x' }, { day: 3, income: 5, expenses: 2, net: 3, treasury: 9 }] });
    expect(loaded.economy.history).toEqual([
      {
        day: 3,
        income: 5,
        expenses: 2,
        net: 3,
        treasury: 9,
        // A record written before P-7.5 loads with zeroes, not with missing numbers.
        population: 0,
        demand: { homes: 0, shops: 0, industry: 0, offices: 0 },
      },
    ]);
  });
});

describe('service buildings on the money close (P-6.2)', () => {
  it('charges a finished service building its upkeep, at its service funding level', () => {
    const world = flatWorld({ size: 32, mode: 'classic' });
    world.services = [
      {
        id: 's1',
        cardId: 'park',
        serviceId: 'parks',
        x0: 4,
        z0: 4,
        x1: 5,
        z1: 5,
        daysLeft: 0,
        builtDay: 1,
        paid: 1200,
        switchedOff: false,
        equipLevel: 0,
      },
    ];
    const full = payUpkeep(world);
    expect(full.services).toBeGreaterThan(0);
    expect(full.total).toBeCloseTo(full.buildings + full.utilities + full.roads + full.services);

    // Half the parks budget is half the charge, and the panel's row reads the same number.
    world.economy.funding.parks = 50;
    expect(payUpkeep(world).services).toBeCloseTo(full.services / 2);
    expect(fundingCosts(world).parks).toEqual({ base: full.services, cost: Math.round(full.services * 0.5 * 100) / 100 });

    // Switched off: no charge at all.
    world.services[0].switchedOff = true;
    expect(payUpkeep(world).services).toBe(0);
  });
});

describe('the day record keeps the people and the bars (P-7.5)', () => {
  it('writes the population and the four bars beside the money, and loads them back', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    world.population = 42;
    closeDay(world, 1);
    const record = world.economy.history[0];
    expect(record.population).toBe(42);
    for (const type of ['homes', 'shops', 'industry', 'offices'] as const) {
      expect(Number.isFinite(record.demand?.[type])).toBe(true);
      expect(record.demand?.[type]).toBeGreaterThanOrEqual(0);
    }

    const loaded = flatWorld({ size: 16, mode: 'classic' });
    applySavedEconomy(loaded, economyToSave(world));
    expect(loaded.economy.history[0].population).toBe(42);
    expect(loaded.economy.history[0].demand).toEqual(record.demand);
  });
});

describe('the mood in the day record (Phase 8)', () => {
  it('stores the closing approval the close is given, and leaves it out when it has none', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    closeDay(world, 1, 64);
    expect(world.economy.history[0].approval).toBe(64);
    closeDay(world, 2);
    expect(world.economy.history[1].approval).toBeUndefined();
    // A fractional mood is rounded, so the graph draws whole points.
    closeDay(world, 3, 60.6);
    expect(world.economy.history[2].approval).toBe(61);
  });
});

describe('the small-town tax help (owner decision 2026-12-28)', () => {
  const town = (people: number) => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    world.meta.difficulty = 'casual';
    addBuilding(world, 'h1', 'homes', people, 0);
    world.population = people;
    return world;
  };

  it('doubles taxes in a small Casual town and is gone at 3,000 people', () => {
    expect(smallTownTaxFactor(town(80))).toBe(2);
    expect(smallTownTaxFactor(town(1_000))).toBe(2);
    expect(smallTownTaxFactor(town(2_000))).toBeCloseTo(1.25);
    expect(smallTownTaxFactor(town(3_000))).toBe(1);
    expect(smallTownTaxFactor(town(14_000))).toBe(1);
  });

  it('never makes a growing town poorer, the grant included, once the help fades', () => {
    let last = 0;
    for (let people = 1_000; people <= 3_500; people += 50) {
      const taxes = collectTaxes(town(people)).total;
      expect(taxes).toBeGreaterThan(last);
      last = taxes;
    }
  });

  it('is for Casual free play only', () => {
    const hard = town(80);
    hard.meta.difficulty = 'advanced';
    expect(smallTownTaxFactor(hard)).toBe(1);
    const story = town(80);
    story.scenario = { id: 'x' } as never;
    expect(smallTownTaxFactor(story)).toBe(1);
  });

  it('shows the same figure on a building as the books take, and an honest promise on its card', () => {
    const world = town(6);
    const building = world.buildings[0];
    expect(taxOf(world, building)).toBeCloseTo(collectTaxes(world).total);
    expect(expectedEarnings(world, 'homes', 6)).toBeCloseTo(taxOf(world, building) - upkeepOf(building));
    building.state = 'constructing';
    expect(taxOf(world, building)).toBe(0);
    expect(upkeepOf(building)).toBe(0);
  });
});

describe('homes on better land pay more tax (play-test 20k: 127)', () => {
  it('is the normal tax up to 40, a straight line, and 20 % more from 86', () => {
    expect([0, 39, 40, 86, 100].map(goodAreaFactor)).toEqual([1, 1, 1, 1.2, 1.2]);
    expect(goodAreaFactor(50)).toBeCloseTo(1.043, 3);
    expect(goodAreaFactor(63)).toBeCloseTo(1.1, 3);
    expect(goodAreaFactor(70)).toBeCloseTo(1.13, 3);
  });

  it('counts homes only, costs no approval, and card, books and Budget agree', () => {
    // A river along x = 6 lifts the ground beside it to 55.
    const water = Array.from({ length: 16 }, (_, z) => ({ x: 6, z }));
    const world = flatWorld({ size: 16, water });
    world.meta.difficulty = 'advanced';
    const home = addBuilding(world, 'h1', 'homes', 100, 0);
    const shop = addBuilding(world, 's1', 'shops', 0, 100);
    for (const building of [home, shop]) {
      building.x0 = building.x1 = 4;
    }
    clearLandValue(world);
    const value = landValueOf(world, home);
    expect(value).toBeGreaterThan(40);
    const factor = goodAreaFactor(value);
    const rate = BUDGET.taxes.defaultRate * BUDGET.taxes.basePerPoint;
    expect(taxOf(world, home)).toBeCloseTo(100 * rate * factor, 4);
    expect(taxOf(world, shop)).toBeCloseTo(100 * rate * BUDGET.taxes.wealthMultiplier.shops, 4);
    const books = collectTaxes(world);
    expect(books.byZone.homes).toBeCloseTo(taxOf(world, home), 1);
    expect(books.goodAreas).toBeCloseTo(100 * rate * (factor - 1), 1);
    expect(budgetOverview(world).income.goodAreas).toBe(books.goodAreas);
    expect(buildingSupplyInfo(world, home).goodArea).toBe(Math.round((factor - 1) * 100));
    expect(buildingSupplyInfo(world, shop).goodArea).toBe(0);
    // The tax line of approval reads the rate alone.
    expect(buildingHappiness(world, home).reasons.taxes).toBe(taxApproval(BUDGET.taxes.defaultRate));
    // A card has no place yet, so it promises the normal tax and never more than the home pays.
    expect(expectedEarnings(world, 'homes', 100)).toBeLessThan(taxOf(world, home) - upkeepOf(home));
  });

  it('shrinks when smoke lowers the land value', () => {
    const water = Array.from({ length: 16 }, (_, z) => ({ x: 6, z }));
    const world = flatWorld({ size: 16, water });
    const home = addBuilding(world, 'h1', 'homes', 100, 0);
    home.x0 = home.x1 = 4;
    clearLandValue(world);
    const clean = taxOf(world, home);
    const plant = addBuilding(world, 'f1', 'industry', 0, 100);
    plant.x0 = plant.x1 = 3;
    world.touchBuildings();
    clearLandValue(world);
    expect(taxOf(world, home)).toBeLessThan(clean);
  });
});

describe('shops, offices and industry pay for a high tax with demand (play-test 20k: 115)', () => {
  it('costs nothing up to the default rate and three points a step above it, on its own bar only', () => {
    for (const zone of ['shops', 'offices', 'industry'] as const) {
      expect(taxDemandCost(zone, 5)).toBe(0);
      expect(taxDemandCost(zone, 8)).toBe(9);
    }
    const world = flatWorld({ size: 16 });
    addBuilding(world, 'h1', 'homes', 100, 0);
    const before = demandFrom(world, 'classic');
    setTaxRate(world, 'industry', 10);
    const after = demandFrom(world, 'classic');
    expect(after.industry).toBeCloseTo(before.industry - 15, 1);
    expect(after.shops).toBe(before.shops);
    expect(after.homes).toBe(before.homes);
    setTaxRate(world, 'shops', 10);
    expect(demandFrom(world, 'classic').shops).toBeCloseTo(before.shops - 15, 1);
    setTaxRate(world, 'industry', 30);
    expect(demandFrom(world, 'classic').industry).toBe(0);
    expect(demandReasons(world, 'industry')).toContainEqual({ up: false, key: 'demand.why.tax', vars: { rate: 30, points: 75 } });
  });
});

describe('why a day gained or lost money (budget-taxes.md §6)', () => {
  it('names the biggest lines first and leaves out what is worth nothing', () => {
    expect(biggestLines({ roads: 240, utilities: 400, services: 0, loans: 0.3, policies: 90 }, 2)).toEqual([{ id: 'utilities', amount: 400 }, { id: 'roads', amount: 240 }]);
    expect(biggestLines({ roads: 24, loans: 0 }, 2)).toEqual([{ id: 'roads', amount: 24 }]);
    expect(biggestLines({ roads: 0 }, 2)).toEqual([]);
  });
  it('gives lines that add up to the day in the books', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    street(world, 2, 9, 5);
    addBuilding(world, 'h', 'homes', 40, 0);
    const day = closeDay(world, 1)!;
    const sum = (lines: Record<string, number>) => Object.values(lines).reduce((total, amount) => total + amount, 0);
    expect(day.lines.expense.roads).toBeGreaterThan(0);
    expect(day.lines.income.homes).toBeGreaterThan(0);
    expect(sum(day.lines.income) - sum(day.lines.expense)).toBeCloseTo(day.net - (day.loans?.paid ?? 0), 1);
  });
  it('sounds happy after a gain, low after a loss, and leaves a city without people in peace', () => {
    expect(closeSound(1, 10)).toBe('coins');
    expect(closeSound(1, 0)).toBe('coins');
    expect(closeSound(-1, 10)).toBe('loss');
    expect(closeSound(-24, 0)).toBeNull();
    expect(closeSound(0, 10)).toBeNull();
  });
});

describe('the headline about yesterday\'s money (fair play-test)', () => {
  const bank = (paid: number) => ({ paid }) as NonNullable<Parameters<typeof dayHeadline>[0]['loans']>;
  it('counts the loan payments, so it matches the treasury', () => {
    expect(dayHeadline({ net: 3868, loans: null })).toEqual({ variant: 'profit', amount: 3868, paid: 0 });
    expect(dayHeadline({ net: 5000, loans: bank(4013) })).toEqual({ variant: 'profit', amount: 987, paid: 4013 });
  });
  it('names the loans only when they made the loss', () => {
    expect(dayHeadline({ net: 3868, loans: bank(4013) })).toEqual({ variant: 'loanLoss', amount: 145, paid: 4013 });
    expect(dayHeadline({ net: -200, loans: bank(100) })).toEqual({ variant: 'loss', amount: 300, paid: 100 });
  });
});
