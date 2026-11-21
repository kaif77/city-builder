import { describe, expect, it } from 'vitest';
import { CommandBus } from './commands';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import { planPlacement } from './placed';
import { placedCard } from './placedBuildings';
import { advanceUtilities, placeUtilityCommand, planUtilityPlacement } from './utilities';
import { terrainTypeIndex } from './world';
import { collectTaxes } from './budget';
import {
  CHAINS,
  DEPLETION,
  GOODS,
  GOODS_PRICES,
  RESOURCES,
  advanceIndustryDays,
  applySavedIndustry,
  chainFlow,
  ensureIndustry,
  industryPlacementRefusal,
  industryReport,
  industryToSave,
  shopIncomeShare,
} from './industry';

/**
 * Industry chains and shop shelves (`industry-trade.md` §2, §3, §4, §8, §17 and §19) — Phase 9.
 * One case per rule: each chain's output, a processor with no local raw, the 20-year depletion,
 * the empty shelf's halved income, the resource refusal and the save block.
 */

const SANDBOX = { mode: 'sandbox' as const, money: null, residents: 99999, day: 1 };

function putUtility(world: ReturnType<typeof flatWorld>, cardId: string, x: number, z: number): void {
  const plan = planUtilityPlacement(world, cardId, { x, z }, SANDBOX);
  if (!plan) throw new Error(`no card ${cardId}`);
  expect(plan.allowed, plan.reasonKey ?? '').toBe(true);
  const command = placeUtilityCommand(world, plan, { day: 1 });
  if (command) new CommandBus().execute(command);
}

/** A little power and water so a chain building counts as running (it needs both). */
function poweredWorld(): ReturnType<typeof flatWorld> {
  const world = flatWorld({ size: 32 });
  putUtility(world, 'windTurbine', 2, 2);
  putUtility(world, 'windTurbine', 8, 2);
  putUtility(world, 'waterTower', 14, 2);
  for (const record of world.utilities) {
    for (let dz = -1; dz <= 1; dz += 1) {
      const z = record.z1 + 1 + dz;
      if (world.inBounds(record.x1 + 1, z) && !world.occupantAt(record.x1 + 1, z)) {
        world.addRoadCell(record.x1 + 1, z);
        break;
      }
    }
  }
  advanceUtilities(world, 5);
  return world;
}

function addIndustry(world: ReturnType<typeof flatWorld>, cardId: string, x: number, z: number): BuildingRecord {
  const record: BuildingRecord = {
    id: `b${world.buildings.length + 1}`,
    typeId: 'industry',
    densityId: 'low',
    nameKey: `industry.card.${cardId}`,
    form: 'workshop',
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
    capacity: 4,
    residents: 0,
    jobs: 4,
    placedBy: 'player',
    cardId,
    variant: 0,
    front: 'S',
    paid: 0,
    placedDay: 1,
    noSewageDays: 0,
  };
  world.buildings.push(record);
  world.addBuildingCell(x, z, record.nameKey, record.id);
  world.touchBuildings();
  return record;
}

function addShop(world: ReturnType<typeof flatWorld>, x: number, z: number): BuildingRecord {
  const record: BuildingRecord = {
    id: `s${world.buildings.length + 1}`,
    typeId: 'shops',
    densityId: 'low',
    nameKey: 'zone.type.shops',
    form: 'shop',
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
    capacity: 4,
    residents: 0,
    jobs: 4,
    placedBy: 'player',
    cardId: null,
    variant: 0,
    front: 'S',
    paid: 0,
    placedDay: 1,
    noSewageDays: 0,
  };
  world.buildings.push(record);
  world.addBuildingCell(x, z, record.nameKey, record.id);
  world.touchBuildings();
  return record;
}

describe('industry chains (spec §2, §19)', () => {
  it('makes goods from a raw building and its processor, and keeps them in one warehouse', () => {
    const world = poweredWorld();
    addIndustry(world, 'farmFields', 3, 3);
    addIndustry(world, 'foodPlant', 4, 3);
    const before = industryReport(world);
    const farm = before.chains.find((chain) => chain.id === 'farming')!;
    expect(farm.rawBuildings).toBe(1);
    expect(farm.processors).toBe(1);
    expect(farm.rawPerDay).toBe(40);
    expect(farm.outputPerDay).toBeGreaterThan(0);

    const day = advanceIndustryDays(world, 1, 1);
    expect(day.produced).toBeGreaterThan(0);
    expect(ensureIndustry(world).stock).toBeGreaterThan(0);
    expect(day.importedRaw).toBe(0);
  });

  it('runs a processor at half output when its chain has no raw building', () => {
    const world = poweredWorld();
    addIndustry(world, 'sawmill', 3, 3);
    const saw = industryReport(world).chains.find((chain) => chain.id === 'forestry')!;
    expect(saw.rawBuildings).toBe(0);
    expect(saw.processors).toBe(1);
    expect(saw.importedPerDay).toBe(30);
    // Full output would be 30 goods (20 timber + 10 furniture); imports run it at half.
    expect(saw.outputPerDay).toBeCloseTo(15, 5);
  });

  it('turns ore into metal and oil into fuel and plastics, at half yield on gravel', () => {
    const world = poweredWorld();
    addIndustry(world, 'oreMine', 3, 3);
    addIndustry(world, 'steelWorks', 4, 3);
    addIndustry(world, 'oilWell', 3, 4);
    addIndustry(world, 'refinery', 4, 4);
    const report = industryReport(world);
    const ore = report.chains.find((chain) => chain.id === 'ore')!;
    const oil = report.chains.find((chain) => chain.id === 'oil')!;
    expect(ore.rawPerDay).toBe(20);
    expect(ore.importedPerDay).toBe(0);
    // No oil deposit exists anywhere; the well yields half and the rest is imported.
    expect(oil.rawPerDay).toBe(10);
    expect(oil.importedPerDay).toBe(10);
  });

  it('runs the general factory on imports with no chain at all', () => {
    const world = poweredWorld();
    addIndustry(world, 'generalFactory', 3, 3);
    const flow = industryReport(world).chains.find((chain) => chain.id === 'general')!;
    expect(flow.rawBuildings).toBe(0);
    expect(flow.processors).toBe(1);
    expect(flow.outputPerDay).toBeGreaterThan(0);
  });

  it('stops making raw goods once ore and oil are worked out (twenty years)', () => {
    const world = poweredWorld();
    addIndustry(world, 'oreMine', 3, 3);
    addIndustry(world, 'steelWorks', 4, 3);
    const after = DEPLETION.years * DEPLETION.daysPerYear;
    const flow = chainFlow(world, CHAINS.find((chain) => chain.id === 'ore')!, after);
    expect(flow.depleted).toBe(true);
    expect(flow.rawPerDay).toBe(0);
    expect(flow.importedPerDay).toBe(20);
    expect(flow.outputPerDay).toBeCloseTo(10, 5);
  });
});

describe('shop shelves (spec §8 and §17)', () => {
  it('halves shop income when the shelves are empty, and fills them again when goods arrive', () => {
    const world = poweredWorld();
    addShop(world, 4, 12);
    // No industry yet: the shelf is empty after the first day.
    advanceIndustryDays(world, 1, 1);
    expect(ensureIndustry(world).shelvesEmpty).toBe(true);
    expect(shopIncomeShare(world)).toBe(0.5);
    const hungry = collectTaxes(world).byZone.shops;

    // A food chain fills the shelf; the shops pay full rate again.
    addIndustry(world, 'farmFields', 3, 4);
    addIndustry(world, 'foodPlant', 4, 4);
    advanceIndustryDays(world, 1, 2);
    expect(ensureIndustry(world).shelvesEmpty).toBe(false);
    expect(shopIncomeShare(world)).toBe(1);
    const full = collectTaxes(world).byZone.shops;
    expect(full).toBeCloseTo(hungry * 2, 4);
  });

  it('posts nothing when there are no shops to run dry', () => {
    const world = poweredWorld();
    const day = advanceIndustryDays(world, 3, 3);
    expect(day.shelvesBecameEmpty).toBe(false);
    expect(shopIncomeShare(world)).toBe(1);
  });
});

describe('the resource rule (spec §3)', () => {
  it('refuses a raw card off its resource and allows it on farmland', () => {
    const world = flatWorld({ size: 16 });
    const card = placedCard('farmFields')!;
    const options = { mode: 'classic' as const, money: 100000, residents: 0, day: 1 };
    const off = planPlacement(world, card, { x: 5, z: 5 }, { x: 5, z: 5 }, 1, options);
    expect(off.allowed).toBe(false);
    expect(off.reasonKey).toBe('msg.industry.noResource');

    // Paint the footprint as farmland: the same card is allowed now.
    for (let x = 5; x <= 6; x += 1) {
      for (let z = 5; z <= 6; z += 1) {
        world.types[world.cellIndex(x, z)] = terrainTypeIndex('farmland');
      }
    }
    const on = planPlacement(world, card, { x: 5, z: 5 }, { x: 6, z: 6 }, 1, options);
    expect(on.allowed).toBe(true);
    expect(industryPlacementRefusal(world, 'farmFields', [{ x: 5, z: 5 }])).toBeNull();
  });

  it('never asks a processor for a resource', () => {
    const world = flatWorld({ size: 16 });
    expect(industryPlacementRefusal(world, 'foodPlant', [{ x: 5, z: 5 }])).toBeNull();
    expect(Object.keys(RESOURCES)).toContain('farmland');
  });
});

describe('the industry save block', () => {
  it('round-trips the chains, the warehouse and the empty-shelf flag', () => {
    const world = poweredWorld();
    addIndustry(world, 'farmFields', 3, 3);
    addIndustry(world, 'foodPlant', 4, 3);
    advanceIndustryDays(world, 2, 2);
    ensureIndustry(world).shelvesEmpty = true;
    const saved = industryToSave(world);

    const loaded = poweredWorld();
    applySavedIndustry(loaded, saved);
    expect(industryToSave(loaded)).toEqual(saved);
    expect(industryReport(loaded).stock).toBeCloseTo(industryReport(world).stock, 5);

    applySavedIndustry(loaded, { chains: 'junk', stock: 'junk', lastDay: 'x' });
    expect(ensureIndustry(loaded).stock).toBe(0);
    expect(ensureIndustry(loaded).lastDay).toBe(0);
    // A file cannot give the warehouse more room than its own limit.
    applySavedIndustry(loaded, { stock: GOODS.warehouseLimit * 4 });
    expect(ensureIndustry(loaded).stock).toBe(GOODS.warehouseLimit);
  });

  it('has a price for every good the chains make', () => {
    for (const chain of CHAINS) {
      for (const good of Object.keys(chain.processor.output)) {
        expect(GOODS_PRICES[good], good).toBeGreaterThan(0);
      }
    }
  });
});
