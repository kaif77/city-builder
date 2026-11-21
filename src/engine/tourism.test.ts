import { describe, expect, it } from 'vitest';
import { budgetForecast, budgetOverview, closeDay, collectTaxes } from './budget';
import { buildWorldSync } from './mapBuilder';
import { placedCard, placedCapacity, placedPrice } from './placedBuildings';
import { terrainTypeIndex } from './world';
import {
  TOURISM,
  TOURISM_HOTELS,
  accessOf,
  advanceTourismDays,
  applySavedTourism,
  attractionOf,
  defaultTourism,
  hotelBeds,
  lastTourismIncome,
  noteTourismDisaster,
  setTourismEnabled,
  tourismChronicleKey,
  tourismIncomeOf,
  tourismOf,
  tourismReport,
  tourismToSave,
  visitorsOf,
} from './tourism';
import { solveUtilities } from './utilities';
import { setWeatherState, weatherOf } from './weather';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import type { TerrainWorld } from './world';

/**
 * Tourism (`tourism.md`, approved 2026-11-19; the five open numbers answered "all recommended"
 * 2026-11-20). Every rule, both hotel variants and each lifecycle transition has a case here.
 */

/** A classic city on a built-in map, which starts with its road linked to the map edge. */
function linkedCity(size = 128): TerrainWorld {
  return buildWorldSync({
    mapId: 'green-valley',
    size,
    cityName: 'Tourism test',
    styleId: 'american-hometown',
    mode: 'classic',
    difficulty: 'casual',
    startYear: 1950,
  });
}

/** A hotel as the place tool leaves it: a built placed building whose capacity is its beds. */
function addHotel(world: TerrainWorld, cardId: string, beds: number): BuildingRecord {
  const building: BuildingRecord = {
    id: `b${world.buildings.length + 1}`,
    typeId: 'shops',
    densityId: 'low',
    nameKey: 'building.name.hotel',
    form: 'office',
    zoneValue: 0,
    x0: 2,
    z0: 2,
    x1: 3,
    z1: 3,
    cells: [
      { x: 2, z: 2 },
      { x: 3, z: 2 },
      { x: 2, z: 3 },
      { x: 3, z: 3 },
    ],
    floors: 3,
    level: 1,
    state: 'built',
    builtDay: 1,
    daysLeft: 0,
    moveInLeft: 0,
    capacity: beds,
    residents: 0,
    jobs: beds,
    placedBy: 'player',
    cardId,
    variant: 0,
    front: null,
    paid: 0,
    placedDay: 1,
    noSewageDays: 0,
  };
  world.buildings.push(building);
  return building;
}

function addLandmark(world: TerrainWorld, cardId: string, attraction: number): void {
  void attraction;
  world.landmarks.push({ id: `l${world.landmarks.length + 1}`, cardId, x0: 0, z0: 0, x1: 0, z1: 0, builtDay: 1, paid: 0 });
}

describe('the two hotels follow the approved table (§19)', () => {
  it.each([
    ['guesthouse', 20, 3000, 1000],
    ['hotel', 120, 12000, 4000],
  ])('%s holds %i beds, costs %i and unlocks at %i residents', (cardId, beds, cost, unlock) => {
    const card = placedCard(cardId);
    expect(card).toBeDefined();
    if (!card) return;
    const cells = card.default.w * card.default.d;
    const capacity = placedCapacity(card, cells, card.floors.default);
    expect(capacity).toBe(beds);
    expect(placedPrice(card, cells, card.floors.default)).toBe(cost);
    expect(card.unlockResidents).toBe(unlock);
    const row = TOURISM_HOTELS.find((hotel) => hotel.cardId === cardId);
    expect(row).toMatchObject({ beds, cost, unlockResidents: unlock });
  });

  it('a hotel is fixed in size and floors, so its beds and price cannot be stretched', () => {
    for (const id of ['guesthouse', 'hotel']) {
      const card = placedCard(id);
      expect(card).toBeDefined();
      if (!card) continue;
      expect(card.size.minW).toBe(card.size.maxW);
      expect(card.size.minD).toBe(card.size.maxD);
      expect(card.floors.min).toBe(card.floors.max);
    }
  });
});

describe('attractiveness (§2)', () => {
  it('starts at zero in an empty city with no parks, heritage or beaches', () => {
    const world = flatWorld();
    const report = attractionOf(world);
    expect(report.rows.find((row) => row.key === 'tourism.row.landmarks')?.points).toBe(0);
    expect(report.rows.find((row) => row.key === 'tourism.row.heritage')?.points).toBe(0);
    expect(report.rows.find((row) => row.key === 'tourism.row.beaches')?.points).toBe(0);
    expect(report.total).toBe(0);
  });

  it('each landmark adds the points its card carries', () => {
    const world = flatWorld();
    addLandmark(world, 'monument', 6);
    addLandmark(world, 'theater', 10);
    const report = attractionOf(world);
    expect(report.rows.find((row) => row.key === 'tourism.row.landmarks')?.points).toBe(16);
    expect(report.total).toBe(16);
  });

  it('a heritage district is worth its points', () => {
    const world = flatWorld();
    world.districts.push({
      id: 1,
      name: 'Old town',
      heritage: true,
      x0: 0,
      z0: 0,
      x1: 2,
      z1: 2,
      color: 0,
      taxRate: null,
      policies: [],
      heritageRevokedDay: -1,
      manager: null,
    } as unknown as TerrainWorld['districts'][number]);
    const report = attractionOf(world);
    expect(report.rows.find((row) => row.key === 'tourism.row.heritage')?.points).toBe(
      TOURISM.attraction.heritagePointsPerDistrict,
    );
  });

  it('beaches come from the sand, one point per forty cells and never over the cap', () => {
    const world = flatWorld();
    const sand = terrainTypeIndex('sand');
    world.types.fill(sand, 0, 40);
    expect(attractionOf(world).rows.find((row) => row.key === 'tourism.row.beaches')?.points).toBe(1);
    world.types.fill(sand);
    expect(attractionOf(world).rows.find((row) => row.key === 'tourism.row.beaches')?.points).toBe(
      TOURISM.attraction.beaches.maxPoints,
    );
  });

  it('a young city without a landfill loses at most half the cleanliness points and still has visitors (owner 2026-11-21)', () => {
    const world = linkedCity();
    addLandmark(world, 'stadium', 10);
    // A hotel is a working building, so the city makes rubbish and has nowhere to put it yet.
    addHotel(world, 'guesthouse', 20);
    expect(solveUtilities(world).garbage.produced).toBeGreaterThan(0);
    const clean = attractionOf(world).rows.find((row) => row.key === 'tourism.row.cleanliness');
    expect(clean?.points).toBeLessThan(0);
    expect(-(clean?.points ?? 0)).toBeLessThanOrEqual(TOURISM.attraction.cleanlinessPenaltyMax);
    expect(TOURISM.attraction.cleanlinessPenaltyMax).toBeLessThan(TOURISM.attraction.cleanlinessPoints);
    expect(visitorsOf(world).visitors).toBeGreaterThan(0);
  });

  it('fog multiplies the score by the weather table, and the cosmetics switch keeps it at 1', () => {
    const world = linkedCity();
    world.types.fill(terrainTypeIndex('sand'), 0, 40);
    const clear = attractionOf(world).total;
    setWeatherState(world, 'fog');
    expect(attractionOf(world).weather).toBe(0.9);
    expect(attractionOf(world).total).toBe(Math.round(clear * 0.9));
    weatherOf(world).cosmetic = true;
    expect(attractionOf(world).weather).toBe(1);
    expect(attractionOf(world).total).toBe(clear);
  });
});

describe('access is the road and highway link only (§2, owner answer #28)', () => {
  it('a city with no link to the map edge has no access at all', () => {
    const world = flatWorld();
    expect(accessOf(world).factor).toBe(0);
    expect(visitorsOf(world).visitors).toBe(0);
  });

  it('a road link is 1 and a highway adds the bonus, up to the cap', () => {
    const world = linkedCity();
    const access = accessOf(world);
    expect(access.road).toBe(1);
    expect(access.factor).toBeGreaterThanOrEqual(1);
    expect(access.factor).toBeLessThanOrEqual(TOURISM.access.max);
  });
});

describe('visitors, beds and day-trippers (§2, §4, §20)', () => {
  it('visitors are attractiveness × access', () => {
    const world = linkedCity();
    addLandmark(world, 'monument', 6);
    addLandmark(world, 'theater', 10);
    const numbers = visitorsOf(world);
    expect(numbers.attractiveness).toBe(16);
    expect(numbers.visitors).toBe(Math.round(16 * numbers.access));
  });

  it('the daily ceiling holds a very attractive city back', () => {
    const world = linkedCity();
    world.types.fill(terrainTypeIndex('sand'));
    // Seventy protected districts are 420 points on their own, past a young city's ceiling of 400.
    for (let id = 1; id <= 70; id += 1) {
      world.districts.push({ id, name: `Old ${id}`, heritage: true, x0: 0, z0: 0, x1: 1, z1: 1 } as unknown as TerrainWorld['districts'][number]);
    }
    const numbers = visitorsOf(world);
    expect(numbers.requested).toBeGreaterThan(numbers.ceiling);
    expect(numbers.visitors).toBe(numbers.ceiling);
  });

  it('no hotel means day-trippers, and a hotel bed turns one into an overnight guest', () => {
    const world = linkedCity();
    addLandmark(world, 'stadium', 10);
    expect(hotelBeds(world)).toBe(0);
    expect(visitorsOf(world).dayTrippers).toBe(visitorsOf(world).visitors);

    addHotel(world, 'guesthouse', 5);
    expect(hotelBeds(world)).toBe(5);
    const withBeds = visitorsOf(world);
    expect(withBeds.overnight).toBe(Math.min(5, withBeds.visitors));
    expect(withBeds.dayTrippers).toBe(withBeds.visitors - withBeds.overnight);
  });

  it('a hotel still being built holds no beds yet', () => {
    const world = linkedCity();
    const hotel = addHotel(world, 'hotel', 120);
    hotel.state = 'constructing';
    expect(hotelBeds(world)).toBe(0);
  });

  it('the disaster window halves the visitors for exactly seven days', () => {
    const world = linkedCity();
    addLandmark(world, 'stadium', 10);
    const normal = visitorsOf(world, 10).visitors;
    noteTourismDisaster(world, 10);
    expect(visitorsOf(world, 10).visitors).toBe(Math.round(normal * TOURISM.disaster.share));
    expect(visitorsOf(world, 17).visitors).toBe(Math.round(normal * TOURISM.disaster.share));
    expect(visitorsOf(world, 18).visitors).toBe(normal);
  });

  it('the module switch stops visitors and the panel says so', () => {
    const world = linkedCity();
    addLandmark(world, 'stadium', 10);
    setTourismEnabled(world, false);
    expect(visitorsOf(world).visitors).toBe(0);
    expect(tourismReport(world).enabled).toBe(false);
    setTourismEnabled(world, true);
    expect(visitorsOf(world).visitors).toBeGreaterThan(0);
  });
});

describe('tourism income (§2, §8)', () => {
  it('an overnight guest spends the full amount and a day-tripper 40 %', () => {
    const world = linkedCity();
    addLandmark(world, 'stadium', 10);
    const numbers = visitorsOf(world);
    const uncapped = tourismIncomeOf(world, 1_000_000);
    const expected =
      numbers.overnight * TOURISM.spendPerVisitor +
      numbers.dayTrippers * TOURISM.spendPerVisitor * TOURISM.dayTripperShare;
    expect(uncapped).toBeCloseTo(expected, 2);
  });

  it('the income never passes 15 % of the city income that day', () => {
    const world = linkedCity();
    // All five landmarks are 38 points; the street's rubbish (no landfill yet) takes half back.
    for (const id of ['monument', 'courthouse', 'depot', 'theater', 'stadium']) addLandmark(world, id, 0);
    addHotel(world, 'hotel', 120);
    const numbers = visitorsOf(world);
    expect(numbers.attractiveness).toBe(33);
    expect(numbers.overnight).toBe(33);
    expect(tourismIncomeOf(world, 10_000)).toBeCloseTo(33 * TOURISM.spendPerVisitor, 2);
    // 33 overnight guests would earn 396; a city income of 100 caps the day at 15 % of it.
    expect(tourismIncomeOf(world, 100)).toBeCloseTo(15, 2);
    expect(tourismIncomeOf(world, 0)).toBe(0);
  });
});

describe('the day tick and the chronicle (§2, §10)', () => {
  it('writes one day into the history and keeps only the last fourteen', () => {
    const world = linkedCity();
    addLandmark(world, 'stadium', 10);
    for (let day = 1; day <= TOURISM.historyDays + 3; day += 1) {
      advanceTourismDays(world, day, 10_000);
    }
    const state = tourismOf(world);
    expect(state.visitorsHistory).toHaveLength(TOURISM.historyDays);
    expect(state.visitorsHistory[state.visitorsHistory.length - 1].day).toBe(TOURISM.historyDays + 3);
    expect(state.attractiveness).toBe(visitorsOf(world).attractiveness);
  });

  it('the midnight close writes the day\'s row once, and the books and the panel carry that money', () => {
    const world = linkedCity();
    addLandmark(world, 'stadium', 10);
    // Growth lands between yesterday's row and today's close; the row and the books still agree.
    addHotel(world, 'guesthouse', 20);
    expect(tourismOf(world).visitorsHistory).toHaveLength(0);
    const closed = closeDay(world, 4);
    const rows = tourismOf(world).visitorsHistory.filter((entry) => entry.day === 4);
    expect(rows).toHaveLength(1);
    expect(rows[0].visitors).toBeGreaterThan(0);
    expect(rows[0].income).toBeGreaterThan(0);
    expect(closed?.tourism).toBe(rows[0].income);
    expect(world.economy.history[world.economy.history.length - 1].tourism).toBe(rows[0].income);
    // The panel asks the same question of the same taxes and gets the same figure.
    expect(tourismReport(world, 4, collectTaxes(world).total).income).toBe(rows[0].income);
  });

  it('a Sandbox city records its visitors and earns nothing, and the panel says the same', () => {
    const world = buildWorldSync({
      mapId: 'green-valley',
      size: 128,
      cityName: 'Tourism sandbox',
      styleId: 'american-hometown',
      mode: 'sandbox',
      difficulty: 'casual',
      startYear: 1950,
    });
    addLandmark(world, 'stadium', 10);
    expect(closeDay(world, 3)).toBeNull();
    const row = tourismOf(world).visitorsHistory.find((entry) => entry.day === 3);
    expect(row?.visitors).toBeGreaterThan(0);
    expect(row?.income).toBe(0);
    expect(tourismReport(world, 3, collectTaxes(world).total).income).toBe(0);
  });

  it('the first visitors get a line, then only a real boom does', () => {
    const world = linkedCity();
    addLandmark(world, 'stadium', 10);
    const first = visitorsOf(world, 1);
    expect(tourismChronicleKey(first)?.key).toBe('chronicle.tourismFirst');
    advanceTourismDays(world, 1, 10_000);
    expect(tourismChronicleKey(visitorsOf(world, 2))).toBeNull();
    addLandmark(world, 'theater', 10);
    addLandmark(world, 'monument', 6);
    expect(tourismChronicleKey(visitorsOf(world, 2))?.key).toBe('chronicle.tourismBoom');
  });

  it('the cheap forecast reads the last recorded day', () => {
    const world = linkedCity();
    addLandmark(world, 'stadium', 10);
    expect(lastTourismIncome(world)).toBe(0);
    advanceTourismDays(world, 5, 10_000);
    expect(lastTourismIncome(world)).toBe(tourismOf(world).visitorsHistory[0].income);
  });

  it('the switch off stops the forecast paying out the last visitor day', () => {
    const world = linkedCity();
    addLandmark(world, 'stadium', 10);
    addHotel(world, 'guesthouse', 20);
    advanceTourismDays(world, 5, 10_000);
    const earned = lastTourismIncome(world);
    expect(earned).toBeGreaterThan(0);
    expect(budgetForecast(world).tourism).toBe(earned);
    const netWhileOn = budgetForecast(world).net;

    setTourismEnabled(world, false);
    // Off: the budget and the HUD stop counting money nothing brings in, while the saved day stays
    // in the history (tourism.md §3).
    expect(lastTourismIncome(world)).toBe(0);
    expect(budgetForecast(world).tourism).toBe(0);
    expect(budgetOverview(world).tourism).toBe(0);
    expect(budgetForecast(world).net).toBeCloseTo(netWhileOn - earned, 2);
    expect(tourismOf(world).visitorsHistory).toHaveLength(1);

    setTourismEnabled(world, true);
    expect(lastTourismIncome(world)).toBe(earned);
  });

  it('the report carries the breakdown, the cap and the history the panel draws', () => {
    const world = linkedCity();
    addLandmark(world, 'stadium', 10);
    advanceTourismDays(world, 3, 10_000);
    const report = tourismReport(world, 3, 10_000);
    expect(report.attraction.rows.length).toBe(6);
    expect(report.cap).toBeCloseTo(1500, 2);
    expect(report.history).toHaveLength(1);
    expect(report.access.factor).toBeGreaterThan(0);
  });
});

describe('saving (save version 27, §10)', () => {
  it('a captured city carries the tourism block into the save file and back', async () => {
    const { captureSave, worldFromSave } = await import('../save/worldState');
    const { createClock } = await import('./clock');
    const world = linkedCity();
    addLandmark(world, 'stadium', 10);
    advanceTourismDays(world, 2, 10_000);
    setTourismEnabled(world, false);
    const saved = captureSave(world, createClock({ day: 2 }));
    expect(saved.saveVersion).toBe(27);
    expect(saved.tourism?.visitorsHistory).toHaveLength(1);
    const loaded = worldFromSave(saved);
    expect(tourismOf(loaded.world).enabled).toBe(false);
    expect(tourismOf(loaded.world).visitorsHistory).toHaveLength(1);
    expect(tourismOf(loaded.world).attractiveness).toBeGreaterThan(0);
  });

  it('a version 26 save migrates to 27 with no tourism block invented', async () => {
    const { applyMigrations } = await import('../save/migrations');
    const migrated = applyMigrations({ saveVersion: 26, meta: {}, world: {}, roads: {}, budget: {}, time: {} });
    expect(migrated.saveVersion).toBe(27);
    expect(migrated.tourism).toBeUndefined();
  });

  it('round-trips the score, the history and the switch', () => {
    const world = linkedCity();
    addLandmark(world, 'stadium', 10);
    advanceTourismDays(world, 4, 10_000);
    setTourismEnabled(world, false);
    tourismOf(world).attractiveness = 31;
    const saved = tourismToSave(world);

    const loaded = flatWorld();
    applySavedTourism(loaded, saved);
    expect(tourismOf(loaded).attractiveness).toBe(31);
    expect(tourismOf(loaded).enabled).toBe(false);
    expect(tourismOf(loaded).visitorsHistory).toHaveLength(1);
  });

  it('repairs junk instead of throwing: bad numbers clamp, bad rows drop', () => {
    const world = flatWorld();
    applySavedTourism(world, {
      attractiveness: -4,
      enabled: 'yes',
      disasterUntilDay: 'x',
      visitorsHistory: [{ day: 2, visitors: 3 }, null, { day: 'x' }],
    });
    const state = tourismOf(world);
    expect(state.attractiveness).toBe(0);
    expect(state.enabled).toBe(true);
    expect(state.disasterUntilDay).toBe(0);
    expect(state.visitorsHistory).toHaveLength(1);
    expect(state.visitorsHistory[0]).toMatchObject({ day: 2, visitors: 3, overnight: 0, income: 0 });
    expect(defaultTourism()).toMatchObject({ attractiveness: 0, visitorsHistory: [], enabled: true });
  });
});
