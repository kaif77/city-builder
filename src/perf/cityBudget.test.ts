import { describe, expect, it } from 'vitest';
import { measureCity, profileCityDay, buildTestCity, CITY_BUDGETS } from '../test/perfCity';
import { buildRoadMesh } from '../render/roadMesh';
import perfBudgets from '../data/perf-budgets.json';
import { buildSpeedCity } from '../test/speedCity';
import { appDay } from '../test/appDay';
import { limitFor, withinBudget } from './budget';

/**
 * The performance pass's real city (performance.md §2/§17, P-16.1). Before Phase 16 the only
 * measured "city" was a loop of arithmetic, so this file is the first test that can catch the engine
 * getting slower: a 3,000-building city is built with the game's own rules and one day of every
 * system is timed against `perf-budgets.json → city`.
 */
describe('the 3,000-building test city', () => {
  it('builds the approved number of buildings on a 256 map', () => {
    const sample = measureCity(256, 1);
    expect(sample.buildings).toBeGreaterThanOrEqual(CITY_BUDGETS.buildings);
    const day = withinBudget(sample.dayMs, (CITY_BUDGETS.dayTickMs as Record<string, number>)['256']);
    const tourism = withinBudget(sample.tourismTabMs, CITY_BUDGETS.tourismTabMs);
    const walk = withinBudget(sample.walkFrameMs, CITY_BUDGETS.walkFrameMs);
    const tour = withinBudget(sample.tourRouteMs, CITY_BUDGETS.tourRouteMs);
    console.info(
      `256 map, ${sample.buildings} buildings: day ${sample.dayMs.toFixed(2)} ms (limit ${day.limitMs.toFixed(2)}), ` +
        `tourism ${sample.tourismTabMs.toFixed(2)} ms (limit ${tourism.limitMs.toFixed(2)}), ` +
        `walk frame ${sample.walkFrameMs.toFixed(2)} ms (limit ${walk.limitMs.toFixed(2)}), ` +
        `tour route ${sample.tourRouteMs.toFixed(2)} ms (limit ${tour.limitMs.toFixed(2)})`,
    );
    if (!day.pass) {
      const city = buildTestCity(256).world;
      for (let round = 1; round <= 3; round += 1) {
        console.info(`per system, day ${round} (ms):`, profileCityDay(city, 1_000 + round));
      }
    }
    expect(day.pass).toBe(true);
    expect(tourism.pass).toBe(true);
    expect(walk.pass).toBe(true);
    expect(tour.pass).toBe(true);
  }, 180_000);

  it('holds the same budgets on a 384 map', () => {
    const sample = measureCity(384, 1);
    expect(sample.buildings).toBeGreaterThanOrEqual(CITY_BUDGETS.buildings);
    const day = withinBudget(sample.dayMs, (CITY_BUDGETS.dayTickMs as Record<string, number>)['384']);
    console.info(
      `384 map, ${sample.buildings} buildings: day ${sample.dayMs.toFixed(2)} ms (limit ${day.limitMs.toFixed(2)}), ` +
        `tourism ${sample.tourismTabMs.toFixed(2)} ms (limit ${limitFor(CITY_BUDGETS.tourismTabMs).toFixed(2)})`,
    );
    expect(day.pass).toBe(true);
  }, 240_000);

  it('keeps the approved engine budget table the city reads', () => {
    // Every map size the game offers has a budget, and the 10 % tolerance is the spec's.
    const table = CITY_BUDGETS.dayTickMs as Record<string, number>;
    for (const size of [256, 384]) {
      expect(table[String(size)]).toBeGreaterThan(0);
    }
    expect(CITY_BUDGETS.buildings).toBe(3000);
    expect(limitFor(100)).toBeCloseTo(110, 6);
  });
});

/**
 * Every road placed or removed redraws the whole network, so this time is a freeze the player feels.
 * Before 2026-12-27 a town of 648 roads took 8.5 seconds: each lamp asked each junction, and each
 * junction searched every road. The test runner is about three times slower than the game (0.7 s there
 * for these 2,048 roads), so the budget only catches a return of that growth.
 */
describe('drawing the road network of a big city', () => {
  it('stays inside its budget on a 256 map', () => {
    const world = buildTestCity(256, 1).world;
    const times = Array.from({ length: 3 }, () => {
      const start = performance.now();
      buildRoadMesh(world);
      return performance.now() - start;
    });
    const best = Math.min(...times);
    const result = withinBudget(best, CITY_BUDGETS.roadMeshMs);
    console.info(`${world.roads.edges.size} roads drawn in ${best.toFixed(0)} ms (limit ${result.limitMs.toFixed(0)})`);
    expect(world.roads.edges.size).toBeGreaterThan(1500);
    expect(result.pass).toBe(true);
  }, 60_000);
});

/**
 * "Smooth up to 50,000 residents" (DECISIONS 2026-12-28): every later design adds work to midnight, and this
 * is where it shows. The best of three days counts, so a busy computer does not fail the test by itself.
 */
describe('midnight in a city of 50,000', () => {
  it.each(['highrise', 'mixed'] as const)('%s: all the sums, and the longest piece, stay inside their budgets', (kind) => {
    const { residents, nightMs, pieceMs } = perfBudgets.bigCity;
    const world = buildSpeedCity(residents, kind);
    expect(world.population).toBeGreaterThanOrEqual(residents);
    appDay(world, 31);
    const days = [32, 33, 34].map((day) => appDay(world, day));
    const totals = days.map((day) => Object.values(day).reduce((sum, ms) => sum + ms, 0));
    const pieces = days.map((day) => Math.max(...Object.values(day)));
    const total = Math.min(...totals);
    const piece = Math.min(...pieces);
    console.info(`${kind}, ${world.buildings.length} buildings: ${total.toFixed(0)} ms (limit ${nightMs}), longest piece ${piece.toFixed(0)} ms (limit ${pieceMs})`);
    expect(total).toBeLessThan(nightMs);
    expect(piece).toBeLessThan(pieceMs);
  }, 120_000);
});
