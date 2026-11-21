import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { applySavedEconomy, economyToSave, fundingCosts, payUpkeep, setFunding } from './budget';
import {
  FUNDING,
  FUNDING_SERVICES,
  defaultFunding,
  fundingApproval,
  fundingApprovalOf,
  fundingLevel,
  fundingShare,
  grumbling,
  setFundingLevel,
} from './funding';

/**
 * Service funding (P-5.3). The rules are in `budget-taxes.md` §2 and `approval.md` §2: the level
 * scales the charge and the coverage, below the grumble line residents complain, and at 0 % the
 * spec's penalties apply. One case per rule and edge case.
 */

type World = ReturnType<typeof flatWorld>;

function addPlant(world: World, id: string, cardId: string, categoryId: string, x: number, z: number): void {
  world.utilities.push({
    id,
    cardId,
    categoryId: categoryId as World['utilities'][number]['categoryId'],
    nameKey: `utility.name.${cardId}`,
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
    state: 'running',
    daysLeft: 0,
    builtDay: 1,
    paid: 0,
    stored: 0,
  });
}

/** Lay a real street edge, so road upkeep has something to charge. */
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

describe('the funding levels (P-5.3)', () => {
  it('starts every service fully funded, with nothing to complain about', () => {
    const levels = defaultFunding();
    expect(Object.keys(levels).sort()).toEqual(FUNDING_SERVICES.map((service) => service.id).sort());
    for (const service of FUNDING_SERVICES) {
      expect(levels[service.id]).toBe(FUNDING.default);
      expect(fundingShare(levels, service.id)).toBe(1);
      expect(fundingApprovalOf(levels, service.id)).toBe(0);
    }
    expect(fundingApproval(levels)).toBe(0);
    expect(grumbling(levels)).toEqual([]);
  });

  it('keeps a level inside 0–100 and falls back to the default for junk', () => {
    expect(fundingLevel({ utilities: 150 }, 'utilities')).toBe(FUNDING.max);
    expect(fundingLevel({ utilities: -20 }, 'utilities')).toBe(FUNDING.min);
    expect(fundingLevel({ utilities: 'eight' } as unknown as Record<string, number>, 'utilities')).toBe(FUNDING.default);
    expect(fundingLevel(undefined, 'utilities')).toBe(FUNDING.default);
    expect(fundingLevel({ utilities: 55.6 }, 'utilities')).toBe(56);
    expect(fundingShare({ utilities: 25 }, 'utilities')).toBe(0.25);
  });

  it('stores a moved slider, and ignores a service that does not exist', () => {
    const levels = defaultFunding();
    expect(setFundingLevel(levels, 'utilities', 40)).toBe(40);
    expect(levels.utilities).toBe(40);
    expect(setFundingLevel(levels, 'utilities', 300)).toBe(FUNDING.max);
    expect(setFundingLevel(levels, 'teleporters', 10)).toBe(FUNDING.default);
    expect(levels.teleporters).toBeUndefined();
  });

  it('writes the level through the world so a save keeps it', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    expect(world.economy.funding.utilities).toBe(FUNDING.default);
    expect(setFunding(world, 'utilities', 50)).toBe(50);
    expect(economyToSave(world).funding.utilities).toBe(50);

    const loaded = flatWorld({ size: 16, mode: 'classic' });
    applySavedEconomy(loaded, { funding: { utilities: 30, roads: 'x' } });
    expect(loaded.economy.funding.utilities).toBe(30);
    expect(loaded.economy.funding.roads).toBe(FUNDING.default);
  });

  it('loads a save with no funding block at full funding', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    applySavedEconomy(world, { taxRates: { homes: 5 } });
    expect(world.economy.funding).toEqual(defaultFunding());
  });
});

describe('what a funding cut costs (P-5.3)', () => {
  it('halves the plant and road charge at 50 %, and never touches building upkeep', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    addPlant(world, 'u1', 'waterTower', 'water', 8, 8);
    street(world, 2, 6, 2);

    const full = payUpkeep(world);
    // Plants: water tower 30 a day. Roads: five street tiles × 0.5 = 2.5.
    expect(full.utilities).toBe(30);
    expect(full.roads).toBe(2.5);

    setFunding(world, 'utilities', 50);
    setFunding(world, 'roads', 50);
    const cut = payUpkeep(world);
    expect(cut.utilities).toBe(15);
    expect(cut.roads).toBe(1.25);
    expect(cut.buildings).toBe(full.buildings);
  });

  it('charges nothing for a service funded at 0 %', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    addPlant(world, 'u1', 'waterTower', 'water', 8, 8);
    street(world, 2, 6, 2);
    setFunding(world, 'utilities', 0);
    setFunding(world, 'roads', 0);
    const upkeep = payUpkeep(world);
    expect(upkeep.utilities).toBe(0);
    expect(upkeep.roads).toBe(0);
  });

  it('tells the panel the full price and the price today', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    addPlant(world, 'u1', 'waterTower', 'water', 8, 8);
    street(world, 2, 6, 2);
    setFunding(world, 'utilities', 40);

    const costs = fundingCosts(world);
    expect(costs.utilities.base).toBe(30);
    expect(costs.utilities.cost).toBe(12);
    expect(costs.roads.base).toBe(2.5);
    expect(costs.roads.cost).toBe(2.5);
    // A service with no buildings yet costs nothing either way.
    expect(costs.police).toEqual({ base: 0, cost: 0 });
  });
});

describe('what a funding cut does to the mood (P-5.3)', () => {
  it('slides from nothing at the grumble line to the spec penalty at 0 %', () => {
    expect(fundingApprovalOf({ police: 100 }, 'police')).toBe(0);
    expect(fundingApprovalOf({ police: 70 }, 'police')).toBe(0);
    expect(fundingApprovalOf({ police: 35 }, 'police')).toBe(-1);
    expect(fundingApprovalOf({ police: 0 }, 'police')).toBe(-2);
    expect(fundingApprovalOf({ fire: 0 }, 'fire')).toBe(-1);
    expect(fundingApprovalOf({ health: 0 }, 'health')).toBe(-3);
    expect(fundingApprovalOf({ education: 0 }, 'education')).toBe(-3);
    expect(fundingApprovalOf({ parks: 0 }, 'parks')).toBe(-2);
    // Utilities and roads have no penalty in the specs, however far they are cut.
    expect(fundingApprovalOf({ utilities: 0 }, 'utilities')).toBe(0);
  });

  it('adds the cuts up for the city, and never counts a service twice', () => {
    expect(fundingApproval({ police: 0, fire: 0, health: 100 })).toBe(-3);
    expect(fundingApproval({})).toBe(0);
  });

  it('grumbles below 70 % and stops exactly at it', () => {
    expect(grumbling({ utilities: 70 })).toEqual([]);
    expect(grumbling({ utilities: 69 })).toEqual(['utilities']);
    expect(grumbling({ utilities: 50, roads: 20 })).toEqual(['utilities', 'roads']);
    // Every Phase 6 service has its own buildings now, so a cut police budget grumbles like any other.
    expect(grumbling({ police: 0 })).toEqual(['police']);
  });
});
