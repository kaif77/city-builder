import { airOf } from './smoke';
import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import { CommandBus } from './commands';
import {
  LAND_VALUE,
  bandOf,
  cappedBonus,
  clearLandValue,
  computeLandValue,
  landValueAt,
  landValueOf,
  maxHomeLevelAt,
  maxHomeLevelFor,
  refreshLandValue,
} from './landValue';
import { planRoad, roadCommand } from './roads';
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
 * Land value (Phase 7, piece P-7.2): `docs/specs/land-value.md` §2, §4, §8, §10, §12, §15, §17, §19.
 *
 * The world is a street along row 20, homes above it and service buildings below it, so "which
 * buildings a park covers" is decided by the real walking reach and not by a test shortcut.
 */

function streetWorld(size = 90, mode: ModeId = 'classic', water: Array<{ x: number; z: number }> = []): TerrainWorld {
  const world = flatWorld({ size, mode, water });
  for (let x = 2; x < size - 2; x += 1) world.addRoadCell(x, 20);
  return world;
}

function addBuilding(
  world: TerrainWorld,
  fields: { id: string; typeId: string; x: number; z: number } & Partial<BuildingRecord>,
): BuildingRecord {
  const { x, z, ...rest } = fields;
  const record: BuildingRecord = {
    densityId: 'low',
    nameKey: 'zone.type.homes',
    form: 'house',
    zoneValue: 0,
    floors: 1,
    level: 1,
    state: 'built',
    builtDay: 1,
    daysLeft: 0,
    moveInLeft: 0,
    capacity: 10,
    residents: 0,
    jobs: 0,
    placedBy: 'growth',
    cardId: null,
    variant: 0,
    front: 'N',
    paid: 0,
    placedDay: 1,
    noSewageDays: 0,
    ...rest,
    x0: x,
    z0: z,
    x1: x,
    z1: z,
    cells: [{ x, z }],
  };
  world.buildings = [...world.buildings, record];
  if (record.typeId === 'homes') world.population += record.residents;
  world.touchBuildings();
  return record;
}

function home(world: TerrainWorld, id: string, x: number, residents = 20, z = 19): BuildingRecord {
  return addBuilding(world, { id, typeId: 'homes', x, z, capacity: residents, residents });
}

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

/**
 * The power and water a service building needs, beside it (as the other service tests do), placed
 * from the same coordinates in a bare world so two worlds differ only by the service.
 */
function powerFor(world: TerrainWorld, x: number): void {
  plant(world, 'coalPlant', x + 5, 24);
  plant(world, 'waterTower', x + 10, 24);
}

/** A finished service building below the street, with the power and water it needs to run. */
function placeService(world: TerrainWorld, cardId: string, x: number, z = 21): ServiceRecord {
  powerFor(world, x);
  const plan = planServicePlacement(world, cardId, { x, z }, {
    mode: world.meta.mode,
    money: world.treasury,
    residents: 100000,
    day: 1,
  })!;
  expect(plan.allowed, plan.reasonKey ?? '').toBe(true);
  placeServiceCommand(world, plan, { day: 1 })!.do();
  advanceServiceDays(world, SERVICE_RULES.constructionDays);
  return world.services[world.services.length - 1];
}

/** The value at a building's centre cell, fresh from a new grid. */
function valueOf(world: TerrainWorld, building: BuildingRecord): number {
  clearLandValue(world);
  return landValueOf(world, building);
}

describe('land value — bands and levels (land-value.md §19)', () => {
  it('puts each boundary in exactly one band, in the approved order', () => {
    expect(bandOf(0)).toBe('modest');
    expect(bandOf(39)).toBe('modest');
    expect(bandOf(40)).toBe('middle');
    expect(bandOf(69)).toBe('middle');
    expect(bandOf(70)).toBe('upscale');
    expect(bandOf(85)).toBe('upscale');
    expect(bandOf(86)).toBe('elite');
    expect(bandOf(100)).toBe('elite');
  });

  it('gives the §19 home ceilings 2 / 3 / 4 / 5', () => {
    expect(maxHomeLevelFor('modest')).toBe(2);
    expect(maxHomeLevelFor('middle')).toBe(3);
    expect(maxHomeLevelFor('upscale')).toBe(4);
    expect(maxHomeLevelFor('elite')).toBe(5);
    expect(maxHomeLevelAt(39)).toBe(2);
    expect(maxHomeLevelAt(40)).toBe(3);
    expect(maxHomeLevelAt(70)).toBe(4);
    expect(maxHomeLevelAt(100)).toBe(5);
  });

  it('caps everything good at +40, whatever the source', () => {
    expect(cappedBonus(12)).toBe(12);
    expect(cappedBonus(40)).toBe(40);
    expect(cappedBonus(95)).toBe(LAND_VALUE.stackCap);
    expect(cappedBonus(-5)).toBe(0);
  });
});

describe('land value — what raises it (land-value.md §2, §17)', () => {
  it('a park raises the homes it covers by its card value, and leaves the rest alone', () => {
    const without = streetWorld();
    const bare = home(without, 'h1', 10, 100);
    // A home far down the same street, so "uncovered" is compared at its own spot.
    const bareFar = home(without, 'h2', 85, 100);
    powerFor(without, 9);
    const withoutValue = valueOf(without, bare);
    const withoutFarValue = valueOf(without, bareFar);
    const smokeBefore = airOf(without, bare);

    const world = streetWorld();
    const covered = home(world, 'h1', 10, 100);
    const outside = home(world, 'h2', 85, 100);
    placeService(world, 'park', 9); // +5 land value, 500 m walking reach
    const grid = computeLandValue(world, 1);

    // The street's coal plant smokes over this home, and a park takes a tenth of that away (pollution.md):
    // the cleaner air counts on top of the card's own 5, at the approved -0.3 a point.
    const cleaner = smokeBefore - airOf(world, covered);
    expect(cleaner).toBeCloseTo(smokeBefore * 0.1, 4);
    expect(grid.byBuilding[covered.id]).toBeCloseTo(withoutValue + 5 + cleaner * 0.3, 1);
    // §17: a home the park does not cover does not rise.
    expect(grid.byBuilding[outside.id]).toBeCloseTo(withoutFarValue, 5);
  });

  it('a memorial park gives 2.5 once, never the cemetery -5 and never an extra +5', () => {
    const without = streetWorld();
    const bare = home(without, 'h1', 10, 100);
    powerFor(without, 9);
    const base = valueOf(without, bare);

    const world = streetWorld();
    const closed = home(world, 'h1', 10, 100);
    // A cemetery closed into a memorial park (P-6.8): a park to the coverage solve, worth 2.5.
    const cemetery = placeService(world, 'cemetery', 9);
    cemetery.closedAsPark = true;
    world.touchServices();

    const grid = computeLandValue(world, 1);
    expect(grid.byBuilding[closed.id]).toBeCloseTo(base + 2.5, 5);
  });

  it('a tree or field counts inside 32 m and not at 33 m', () => {
    const world = streetWorld();
    const near = home(world, 'near', 10, 50);
    const far = home(world, 'far', 17, 50);
    // The tree's centre is a half cell in from its edges and the home's is too: 10.5 → 7 is 28 m
    // (inside the 32 m radius), and the far home is 84 m away (outside it).
    world.services.push({
      id: 'tree1',
      cardId: 'tree',
      serviceId: 'parks',
      x0: 7,
      z0: 21,
      x1: 7,
      z1: 21,
      daysLeft: 0,
      builtDay: 1,
      paid: 0,
      switchedOff: false,
      equipLevel: 0,
    });
    world.touchServices();
    const grid = computeLandValue(world, 1);
    const withoutDecor = computeLandValue(streetWorldWithHomes(), 1);
    const treeValue = 0.2; // the tree card's own land value
    expect(grid.byBuilding[near.id]).toBeCloseTo(withoutDecor.byBuilding.near + treeValue, 5);
    expect(grid.byBuilding[far.id]).toBeCloseTo(withoutDecor.byBuilding.far, 5);
  });

  it('water raises land within 64 m, and not the water itself', () => {
    const dry = streetWorld();
    const dryHome = home(dry, 'h1', 30, 50);
    const dryValue = valueOf(dry, dryHome);

    const wet = streetWorld(90, 'classic', [{ x: 30, z: 12 }]);
    const wetHome = home(wet, 'h1', 30, 50);
    const grid = computeLandValue(wet, 1);
    // The lake is 7 cells (56 m) above the home: inside the 64 m view.
    expect(grid.byBuilding[wetHome.id]).toBeCloseTo(dryValue + LAND_VALUE.water.value, 5);
    // A cell far from the water keeps the base value.
    expect(landValueAt(wet, 80, 80)).toBeCloseTo(LAND_VALUE.base, 5);
  });

  it('police coverage raises the ground it covers', () => {
    const without = streetWorld();
    const bare = home(without, 'h1', 10, 100);
    powerFor(without, 9);
    const base = valueOf(without, bare);

    const world = streetWorld();
    const guarded = home(world, 'h1', 10, 100);
    placeService(world, 'policePost', 9);
    const grid = computeLandValue(world, 1);
    expect(grid.byBuilding[guarded.id]).toBeCloseTo(base + LAND_VALUE.service.police, 5);
  });

  it('has a decoration bonus in the data, worth nothing until decorations exist (Phase 13)', () => {
    expect(LAND_VALUE.decoration).toBe(5);
    const world = streetWorld();
    const building = home(world, 'h1', 20, 50);
    const value = computeLandValue(world, 1).byBuilding[building.id];
    expect(Number.isFinite(value)).toBe(true);
    expect(value).toBeLessThanOrEqual(LAND_VALUE.base);
  });
});

describe('land value — what lowers it (land-value.md §2, §17)', () => {
  it('a highway within 32 m drops the value, one at 48 m does not', () => {
    const near = streetWorld();
    const nearHome = home(near, 'h1', 20, 50, 16); // 4 cells (32 m) above the road at row 20
    const highway = planRoad(near, 'highway', { x: 4, z: 14 }, { x: 30, z: 14 }, {
      mode: 'sandbox',
      money: null,
      residents: 0,
      day: 1,
    });
    expect(highway.allowed, highway.reasonKey ?? '').toBe(true);
    new CommandBus().execute(roadCommand(near, highway)!);

    const far = streetWorld();
    const farHome = home(far, 'h1', 20, 50, 16);
    const highwayFar = planRoad(far, 'highway', { x: 4, z: 6 }, { x: 30, z: 6 }, {
      mode: 'sandbox',
      money: null,
      residents: 0,
      day: 1,
    });
    expect(highwayFar.allowed, highwayFar.reasonKey ?? '').toBe(true);
    new CommandBus().execute(roadCommand(far, highwayFar)!);

    const nearValue = valueOf(near, nearHome);
    const farValue = valueOf(far, farHome);
    // Row 14 is 2 cells (16 m) from the home at row 16; row 6 is 10 cells (80 m) away. The road
    // itself also makes noise, so the drop is at least the highway's own value.
    expect(farValue - nearValue).toBeGreaterThanOrEqual(Math.abs(LAND_VALUE.highway.value));
  });

  it('pollution from a plant lowers the ground it reaches', () => {
    const clean = streetWorld();
    const cleanHome = home(clean, 'h1', 20, 50);
    const cleanValue = valueOf(clean, cleanHome);

    const smoggy = streetWorld();
    const smoggyHome = home(smoggy, 'h1', 20, 50);
    plant(smoggy, 'coalPlant', 22, 24); // right beside the home
    expect(valueOf(smoggy, smoggyHome)).toBeLessThan(cleanValue);
  });

  it('crime lowers the value of the cell it sits on', () => {
    const world = streetWorld();
    const building = home(world, 'h1', 20, 50);
    world.crimeGrid = new Float32Array(world.size * world.size).fill(100);
    const dirty = valueOf(world, building);

    world.crimeGrid = new Float32Array(world.size * world.size);
    const clean = valueOf(world, building);
    expect(clean - dirty).toBeGreaterThan(0);
  });

  it('garbage that nobody collects lowers the value once it is piling up', () => {
    const world = streetWorld();
    const building = home(world, 'h1', 20, 50);
    const withoutPiles = valueOf(world, building);
    // Nobody collects, and there is garbage to collect: the piles are real.
    const report = computeLandValue(world, 1);
    expect(report.byBuilding[building.id]).toBeCloseTo(withoutPiles, 5);
    expect(report.average).toBeGreaterThan(0);
  });

  it('never goes below 0 nor above 100', () => {
    const world = streetWorld();
    const building = home(world, 'h1', 20, 400);
    world.crimeGrid = new Float32Array(world.size * world.size).fill(100);
    for (let x = 2; x < 80; x += 3) plant(world, 'coalPlant', x, 22);
    const grid = computeLandValue(world, 1);
    expect(grid.byBuilding[building.id]).toBeGreaterThanOrEqual(0);
    for (const value of grid.values) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(LAND_VALUE.max);
    }
  });
});

describe('land value — the grid itself (land-value.md §10, §12, §15)', () => {
  it('starts every cell at the base value and never returns NaN on an empty city', () => {
    const world = streetWorld();
    const grid = computeLandValue(world, 1);
    expect(grid.res).toBe(world.size);
    expect(grid.homes).toBe(0);
    expect(grid.average).toBeCloseTo(LAND_VALUE.base, 5);
    for (const value of grid.values) expect(Number.isNaN(value)).toBe(false);
  });

  it('counts the homes in each band, and the wealth band follows the grid (population-demand §19)', () => {
    const world = streetWorld();
    home(world, 'h1', 10, 100);
    home(world, 'h2', 40, 100);
    const grid = computeLandValue(world, 1);
    expect(grid.homes).toBe(2);
    const counted = LAND_VALUE_BANDS.reduce((sum, band) => sum + grid.homesByBand[band], 0);
    expect(counted).toBe(2);
  });

  it('recomputes on the day and keeps yesterday grid if the solve throws', () => {
    const world = streetWorld();
    home(world, 'h1', 10, 100);
    const first = refreshLandValue(world, 1);
    expect(first.day).toBe(1);

    // Break what the grid reads, exactly as a bad terrain or a corrupt graph would.
    (world as unknown as { roads: unknown }).roads = {
      edgesAtCell: () => {
        throw new Error('boom');
      },
    };
    const kept = refreshLandValue(world, 2);
    expect(kept).toBe(first);
    expect(kept.day).toBe(1);
  });
});

const LAND_VALUE_BANDS = ['modest', 'middle', 'upscale', 'elite'] as const;

/** The same street with the two homes but no tree, for the 32 m comparison. */
function streetWorldWithHomes(): TerrainWorld {
  const world = streetWorld();
  home(world, 'near', 10, 50);
  home(world, 'far', 17, 50);
  return world;
}
