import { describe, expect, it } from 'vitest';
import { CommandBus } from './commands';
import { flatWorld } from '../test/worlds';
import { advanceUtilities, placeUtilityCommand, planUtilityPlacement } from './utilities';
import {
  DEAL,
  JOINT_PROJECT,
  RELATIONSHIP,
  acceptDeal,
  advanceTowns,
  applySavedTowns,
  applySavedTrade,
  chipInProject,
  contractAmount,
  declineDeal,
  exportSurplus,
  declineProject,
  jointCommutePercent,
  jointGrowthPercent,
  ensureTowns,
  ensureTrade,
  hasEdgeLink,
  moodOf,
  regionReport,
  setContract,
  spareCapacity,
  townById,
  townDemandPercent,
  townsToSave,
  tradeNet,
  tradeReport,
  tradeToSave,
} from './region';
import { demandFrom } from './population';
import { ensureIndustry } from './industry';
import type { BuildingRecord } from './buildings';

/**
 * Trade and the neighbour towns (`industry-trade.md` §2, §3, §8, §9, §17, §19 and §20) — Phase 9.
 * Every rule in the spec's §17 trade list has a case: spare capacity and its 30 % cap, a deal's
 * income, the refusal when there is nothing spare, the deadline's relationship cost, the player's
 * own contracts, the joint project and the save.
 */

const SANDBOX = { mode: 'sandbox' as const, money: null, residents: 99999, day: 1 };

function putUtility(world: ReturnType<typeof flatWorld>, cardId: string, x: number, z: number): void {
  const plan = planUtilityPlacement(world, cardId, { x, z }, SANDBOX);
  if (!plan) throw new Error(`no card ${cardId}`);
  const command = placeUtilityCommand(world, plan, { day: 1 });
  if (command) new CommandBus().execute(command);
}

/** A road from the map edge (x = 0) into the city: the edge connection trade needs. */
function linkRoad(world: ReturnType<typeof flatWorld>): void {
  const cell = world.cellMeters;
  const z = 10;
  const cells: number[] = [];
  for (let x = 0; x <= 6; x += 1) cells.push(world.cellIndex(x, z));
  world.roads.apply({
    addNodes: [
      { id: 'n1', x: 0, y: world.cellHeight(0, z), z: (z + 1) * cell },
      { id: 'n2', x: 7 * cell, y: world.cellHeight(6, z), z: (z + 1) * cell },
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

/** Power and water to spare; with a road to the edge unless asked not to. */
function spareWorld(linked = true): ReturnType<typeof flatWorld> {
  const world = flatWorld({ size: 32 });
  putUtility(world, 'windTurbine', 2, 2);
  putUtility(world, 'windTurbine', 8, 2);
  putUtility(world, 'waterTower', 14, 2);
  for (const record of world.utilities) {
    if (world.inBounds(record.x1 + 1, record.z1 + 1) && !world.occupantAt(record.x1 + 1, record.z1 + 1)) {
      world.addRoadCell(record.x1 + 1, record.z1 + 1);
    }
  }
  advanceUtilities(world, 5);
  if (linked) linkRoad(world);
  ensureTowns(world);
  ensureTrade(world);
  return world;
}

function linkedWorld(): ReturnType<typeof flatWorld> {
  return spareWorld(true);
}

function addHome(world: ReturnType<typeof flatWorld>, id: string, x: number, z: number): BuildingRecord {
  const record: BuildingRecord = {
    id,
    typeId: 'homes',
    densityId: 'low',
    nameKey: 'building.name.homes',
    form: 'house',
    zoneValue: 0,
    x0: x,
    z0: z,
    x1: x + 1,
    z1: z + 1,
    cells: [{ x, z }],
    floors: 1,
    level: 1,
    state: 'built',
    builtDay: 1,
    daysLeft: 0,
    moveInLeft: 0,
    capacity: 40,
    residents: 40,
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
  world.addBuildingCell(x, z, record.nameKey, record.id);
  world.population += 40;
  world.touchBuildings();
  return record;
}

function addFactory(world: ReturnType<typeof flatWorld>): void {
  world.buildings.push({
    id: 'factory1',
    typeId: 'industry',
    densityId: 'low',
    nameKey: 'industry.card.generalFactory',
    form: 'block',
    zoneValue: 0,
    x0: 3,
    z0: 4,
    x1: 4,
    z1: 5,
    cells: [{ x: 3, z: 4 }],
    floors: 1,
    level: 1,
    state: 'built',
    builtDay: 1,
    daysLeft: 0,
    moveInLeft: 0,
    capacity: 10,
    residents: 0,
    jobs: 10,
    placedBy: 'growth',
    cardId: 'generalFactory',
    variant: 0,
    front: 'S',
    paid: 0,
    placedDay: 0,
    noSewageDays: 0,
  });
  world.addBuildingCell(3, 4, 'industry.card.generalFactory', 'factory1');
  world.touchBuildings();
}

/** A city short of power and water: it has homes but has not built a plant yet. */
function shortWorld(): ReturnType<typeof flatWorld> {
  const world = flatWorld({ size: 32 });
  for (let index = 0; index < 3; index += 1) addHome(world, `home${index + 1}`, 20 + index * 3, 20);
  ensureTowns(world);
  ensureTrade(world);
  return world;
}

function offer(world: ReturnType<typeof flatWorld>, resource: 'power' | 'water' | 'sewage' | 'garbage', amount: number) {
  const state = ensureTowns(world);
  const deal = {
    id: `d${state.deals.length + 1}`,
    townId: state.towns[0].id,
    resource,
    amount,
    price: 0,
    days: 10,
    daysLeft: 3,
    state: 'offered' as const,
    offeredDay: 1,
  };
  state.deals.push(deal);
  return deal;
}

describe('the neighbour towns (spec §2, §19)', () => {
  it('seeds two to four towns from the map seed', () => {
    const world = flatWorld({ size: 16 });
    const state = ensureTowns(world);
    expect(state.towns.length).toBeGreaterThanOrEqual(2);
    expect(state.towns.length).toBeLessThanOrEqual(4);
    const again = flatWorld({ size: 16 });
    ensureTowns(again);
    expect(again.towns!.towns.map((town) => [town.id, town.target])).toEqual(
      state.towns.map((town) => [town.id, town.target]),
    );
  });

  it('reads a score as hostile, neutral or friendly at the approved lines', () => {
    expect(moodOf(RELATIONSHIP.unfriendlyBelow - 1)).toBe('unfriendly');
    expect(moodOf(RELATIONSHIP.unfriendlyBelow)).toBe('neutral');
    expect(moodOf(RELATIONSHIP.friendlyAt - 1)).toBe('neutral');
    expect(moodOf(RELATIONSHIP.friendlyAt)).toBe('friendly');
  });

  it('counts the cross-border commute and the competition in the report', () => {
    const world = linkedWorld();
    const report = regionReport(world);
    const town = report.towns[0];
    expect(town.commutersIn + town.commutersOut).toBeGreaterThan(0);
    // Neutral towns leave our homes demand exactly as it was.
    expect(townDemandPercent(world)).toBe(100);
    townById(world, town.id)!.score = RELATIONSHIP.friendlyAt;
    expect(townDemandPercent(world)).toBeGreaterThan(100);
  });
});

describe('deals (spec §2, §8, §17, §20)', () => {
  it('accepts a deal with spare capacity: reserves it, pays daily and raises the score', () => {
    const world = linkedWorld();
    expect(hasEdgeLink(world)).toBe(true);
    const deal = offer(world, 'power', 2);
    const result = acceptDeal(world, deal.id, 2);
    expect(result.refusal).toBeNull();
    expect(deal.state).toBe('running');
    expect(townById(world, deal.townId)!.score).toBe(RELATIONSHIP.help);
    expect(deal.price).toBe(DEAL.basePrice.power * DEAL.priceMultiplier);
    expect(tradeNet(world)).toBeCloseTo(deal.amount * deal.price, 5);
    // The reservation shows in what is still available.
    const row = spareCapacity(world).find((item) => item.resource === 'power')!;
    expect(row.reserved).toBeGreaterThanOrEqual(2);
  });

  it('refuses a deal with nothing spare', () => {
    const world = linkedWorld();
    const deal = offer(world, 'power', 999);
    const result = acceptDeal(world, deal.id, 2);
    expect(result.refusal).toBe('msg.deals.noSpare');
    expect(deal.state).toBe('offered');
  });

  it('accepts a deal with a neighbour even without an edge connection', () => {
    // A town is next door, not overseas: only the goods trade needs a road out of the map.
    const world = shortWorld();
    const deal = offer(world, 'power', 1);
    expect(hasEdgeLink(world)).toBe(false);
    // The city is short of power, so there is nothing to sell it.
    expect(acceptDeal(world, deal.id, 2).refusal).toBe('msg.deals.noSpare');

    const unlinked = spareWorld(false);
    const spare = offer(unlinked, 'power', 1);
    expect(hasEdgeLink(unlinked)).toBe(false);
    expect(acceptDeal(unlinked, spare.id, 2).refusal).toBeNull();
  });

  it('caps the reserved capacity at thirty per cent of supply, and never above the spare', () => {
    const world = linkedWorld();
    const row = spareCapacity(world).find((item) => item.resource === 'power')!;
    expect(row.available).toBeLessThanOrEqual(Math.round(row.supply * 0.3 * 10) / 10 + 0.01);
    expect(row.available).toBeLessThanOrEqual(row.spare + 0.01);
  });

  it('costs a small slight to decline and the full one to leave a request unanswered', () => {
    const world = linkedWorld();
    const first = offer(world, 'power', 1);
    declineDeal(world, first.id, 2);
    expect(townById(world, first.townId)!.score).toBe(RELATIONSHIP.decline);
    expect(first.state).toBe('declined');

    const second = offer(world, 'power', 1);
    second.offeredDay = 1;
    advanceTowns(world, 10, 1);
    expect(second.state).toBe('expired');
    expect(townById(world, second.townId)!.score).toBe(RELATIONSHIP.decline + RELATIONSHIP.ignore);
  });

  it('finishes a running deal when its days run out', () => {
    const world = linkedWorld();
    const deal = offer(world, 'power', 1);
    acceptDeal(world, deal.id, 2);
    deal.daysLeft = 1;
    advanceTowns(world, 3, 1);
    expect(deal.state).toBe('completed');
  });

  it('ends a running contract when the town turns unfriendly', () => {
    const world = linkedWorld();
    const deal = offer(world, 'power', 1);
    acceptDeal(world, deal.id, 2);
    const town = townById(world, deal.townId)!;
    town.score = RELATIONSHIP.unfriendlyBelow - 1;
    advanceTowns(world, 3, 1);
    expect(deal.state).toBe('completed');
  });

  it('posts a deal request every fifteen days when there is spare capacity', () => {
    const world = linkedWorld();
    const state = ensureTowns(world);
    for (const town of state.towns) town.lastOfferDay = 0;
    const day = advanceTowns(world, DEAL.offerEveryDays, 1);
    expect(day.newOffers.length).toBeGreaterThan(0);
    expect(state.deals.some((deal) => deal.state === 'offered')).toBe(true);
  });
});

describe('the player’s own trade (spec §17)', () => {
  it('sells only the goods the edge takes, and takes them out of the warehouse', () => {
    const world = linkedWorld();
    addFactory(world);
    const state = ensureIndustry(world);
    state.stock = 3000;
    const quote = tradeNet(world);
    expect(quote).toBeGreaterThan(0);
    exportSurplus(world);
    expect(state.stock).toBeLessThan(3000);
    // One day's make at most leaves, and tomorrow's quote pays for tomorrow's load only.
    expect(3000 - state.stock).toBeLessThanOrEqual(15);
    expect(tradeNet(world)).toBeCloseTo(quote, 2);
  });

  it('sells a spare resource for a daily income, inside the cap', () => {
    const world = linkedWorld();
    const amount = setContract(world, 'power', 2);
    expect(amount).toBe(2);
    expect(contractAmount(world, 'power')).toBe(2);
    expect(tradeNet(world)).toBeCloseTo(2 * DEAL.basePrice.power * DEAL.priceMultiplier, 5);
    expect(tradeReport(world).contractIncome).toBeCloseTo(2 * DEAL.basePrice.power * DEAL.priceMultiplier, 5);
  });

  it('hands over a shortage even in a young city with nothing to spare, and Tough charges more', () => {
    const world = shortWorld();
    const row = spareCapacity(world).find((item) => item.resource === 'water')!;
    expect(row.spare).toBe(0);
    expect(row.shortage).toBeGreaterThanOrEqual(1);
    expect(setContract(world, 'water', -1)).toBe(-1);
    const classic = tradeNet(world);
    expect(classic).toBeLessThan(0);
    world.meta.mode = 'tough';
    expect(tradeNet(world)).toBeLessThan(classic);
    // A hand-over cannot promise more than the shortage it covers.
    expect(setContract(world, 'water', -999)).toBe(-Math.floor(row.shortage));
  });

  it('never signs more than the city can spare, and counts a sale against the next one', () => {
    const world = linkedWorld();
    const row = spareCapacity(world).find((item) => item.resource === 'power')!;
    const capped = setContract(world, 'power', 999);
    expect(capped).toBeLessThanOrEqual(row.available);
    expect(tradeNet(world)).toBeLessThanOrEqual(row.available * DEAL.basePrice.power * DEAL.priceMultiplier + 0.01);
    const after = spareCapacity(world).find((item) => item.resource === 'power')!;
    // Whole units cannot use the last fraction of a unit, so less than one is all that is left.
    expect(after.available).toBeLessThan(1);
    expect(setContract(world, 'power', capped + 1)).toBe(capped);
  });
});

describe('joint projects (spec §2, §17)', () => {
  it('charges our share, raises the score and both towns’ growth target', () => {
    const world = linkedWorld();
    world.treasury = 20000;
    const town = ensureTowns(world).towns[0];
    town.score = JOINT_PROJECT.minScore;
    town.project = { state: 'offered', cost: JOINT_PROJECT.cost, daysLeft: 0 };
    const before = town.target;
    const demandBefore = demandFrom(world, 'classic').homes;
    const result = chipInProject(world, town.id, 5);
    expect(result.ok).toBe(true);
    expect(world.treasury).toBe(20000 - JOINT_PROJECT.cost);
    expect(town.score).toBe(JOINT_PROJECT.minScore + JOINT_PROJECT.score);
    expect(town.project!.state).toBe('running');
    expect(town.target).toBeGreaterThan(before);
    // ...and our own growth target rises with it, for real: the homes demand bar moves.
    expect(jointGrowthPercent(world)).toBe(JOINT_PROJECT.growthPercent);
    expect(demandFrom(world, 'classic').homes).toBeGreaterThan(demandBefore);
    // The cross-border commute falls by the approved five per cent.
    expect(jointCommutePercent(world)).toBe(JOINT_PROJECT.commutePercent);
  });

  it('lets a declined project come back after the usual wait', () => {
    const world = linkedWorld();
    const town = ensureTowns(world).towns[0];
    town.project = { state: 'offered', cost: JOINT_PROJECT.cost, daysLeft: 0 };
    declineProject(world, town.id, 5);
    expect(town.project).toBeNull();
    expect(town.score).toBe(RELATIONSHIP.decline);
  });

  it('refuses when the treasury cannot pay the share', () => {
    const world = linkedWorld();
    world.treasury = 10;
    const town = ensureTowns(world).towns[0];
    town.project = { state: 'offered', cost: JOINT_PROJECT.cost, daysLeft: 0 };
    expect(chipInProject(world, town.id, 5).ok).toBe(false);
    expect(world.treasury).toBe(10);
  });
});

describe('the region save blocks (version 17)', () => {
  it('round-trips the trade ledger and the contracts', () => {
    const world = linkedWorld();
    setContract(world, 'power', 2);
    const saved = tradeToSave(world);
    const loaded = flatWorld({ size: 32 });
    applySavedTrade(loaded, saved);
    expect(ensureTrade(loaded).contracts).toEqual([{ resource: 'power', amount: 2 }]);
    applySavedTrade(loaded, null);
    expect(ensureTrade(loaded).contracts).toEqual([{ resource: 'power', amount: 2 }]);
    applySavedTrade(loaded, { contracts: 'junk' });
    expect(ensureTrade(loaded).contracts).toEqual([]);
    // Junk amounts and duplicate rows collapse into one clean, whole-number contract each.
    applySavedTrade(loaded, {
      contracts: [
        { resource: 'power', amount: 2 },
        { resource: 'power', amount: 5 },
        { resource: 'water', amount: 'junk' },
        { resource: 'gold', amount: 4 },
      ],
    });
    expect(ensureTrade(loaded).contracts).toEqual([{ resource: 'power', amount: 5 }]);
    // A version 17 block (balance/lastDay) loads directly too: the extra fields are simply ignored.
    applySavedTrade(loaded, { balance: 210, contracts: [{ resource: 'power', amount: 2 }], lastDay: 7 });
    expect(ensureTrade(loaded)).toEqual({ contracts: [{ resource: 'power', amount: 2 }], outfallNoticed: false });
  });

  it('round-trips the towns, their scores and the deals, and turns junk into an empty ledgers', () => {
    const world = linkedWorld();
    const deal = offer(world, 'power', 1);
    acceptDeal(world, deal.id, 2);
    const saved = townsToSave(world);
    const loaded = flatWorld({ size: 32 });
    applySavedTowns(loaded, saved);
    expect(ensureTowns(loaded).towns.map((town) => town.score)).toEqual(
      ensureTowns(world).towns.map((town) => town.score),
    );
    expect(ensureTowns(loaded).deals[0].state).toBe('running');

    applySavedTowns(loaded, { deals: [{ id: 'x', resource: 'nonsense' }] });
    expect(ensureTowns(loaded).deals).toEqual([]);

    // A junk project never leaves a card stuck on "Built" or lying about its cost.
    applySavedTowns(loaded, {
      towns: [{ ...saved.towns[0], project: { state: 'nonsense', cost: -5, daysLeft: 'x' } }],
    });
    expect(ensureTowns(loaded).towns[0].project).toBeNull();
  });
});
