import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import balanceData from '../data/balance.json';
import { demandFor, growCity } from './buildings';
import { advanceBuildingLevels, topLevelOf } from './levels';
import { landValueOf, refreshLandValue, landValueReport } from './landValue';
import { advanceProgression, progressionOf } from './progression';
import { advanceChronicle, chronicleOf, chronicleYear } from './chronicle';
import { closeDay } from './budget';
import { buildLots } from './lots';
import { zoneCommand, planZoneStroke, zoneValue, type ZonePlanOptions } from './zones';
import { placeServiceCommand, planServicePlacement } from './services';
import { CommandBus } from './commands';
import type { TerrainWorld } from './world';

/**
 * The 50-game-year balance test (AGENTS.md "Engineering rules"; Phase 5, piece P-5.8).
 *
 * A sample Classic city — a grid of streets with homes, shops, offices and industry between them —
 * is grown for fifty game years one day at a time, closing the books every midnight. The test fails
 * if money, population or demand leaves the sane range the data file gives: a runaway treasury, a
 * city that empties itself, a demand figure that is NaN or above the demand cap, or a population
 * that outgrows the map. The ranges live in `balance.json → simulation`, so tuning them is a data
 * change and never a code change.
 */

const RULES = balanceData.simulation;
const DAYS = balanceData.time.daysPerYear * RULES.years;
const PAINT: ZonePlanOptions = { mode: 'classic', residents: 0 };

/** Paint one block of land through the game's own zone command, so lots are real lots. */
function paint(world: TerrainWorld, x0: number, z0: number, x1: number, z1: number, value: number): void {
  const plan = planZoneStroke(world, 'zone', { x: x0, z: z0 }, { x: x1, z: z1 }, value, PAINT);
  const command = zoneCommand(world, plan);
  if (command) new CommandBus().execute(command);
}

/** Streets every eight rows, with four bands of land between them. */
function sampleCity(): TerrainWorld {
  const world = flatWorld({ size: RULES.mapSize, mode: 'classic' });
  const bands = [
    { x0: 4, x1: 18, value: zoneValue('homes', 'low') },
    { x0: 20, x1: 32, value: zoneValue('shops', 'low') },
    { x0: 34, x1: 46, value: zoneValue('offices', 'low') },
    { x0: 48, x1: 59, value: zoneValue('industry', 'low') },
  ];
  for (let z = 6; z <= RULES.mapSize - 8; z += 5) {
    for (let x = 4; x <= RULES.mapSize - 5; x += 1) world.addRoadCell(x, z);
    for (const band of bands) paint(world, band.x0, z + 1, band.x1, z + 4, band.value);
  }
  buildLots(world);
  addServices(world);
  return world;
}

/**
 * One of each Phase 6 service beside the second street (P-6.10). They are not wired to a plant, so
 * they stay closed — this sample is about the money they cost and the books they must not break;
 * every service's coverage has its own tests.
 */
function addServices(world: TerrainWorld): void {
  const cards = ['policePost', 'clinic', 'kindergarten', 'pocketPark'];
  cards.forEach((cardId, index) => {
    const plan = planServicePlacement(
      world,
      cardId,
      { x: 20 + index * 6, z: 12 },
      { mode: 'classic', money: world.treasury, residents: 100000, day: 1 },
    );
    if (!plan || !plan.allowed) throw new Error(`${cardId} was refused: ${plan?.reasonKey ?? 'no plan'}`);
    placeServiceCommand(world, plan, { day: 1 })!.do();
  });
}

describe('a sample city for fifty game years (P-5.8)', () => {
  it(
    'keeps money, population and demand inside the data file\'s sane ranges',
    () => {
      const world = sampleCity();
      expect(world.treasury).not.toBeNull();
      const startMoney = world.treasury ?? 0;

      let lowestMoney = startMoney;
      let highestMoney = startMoney;
      let lowestPopulation = world.population;
      let highestPopulation = world.population;
      let firstYearPopulation = 0;

      for (let day = 1; day <= DAYS; day += 1) {
        growCity(world, 1, { day, mode: 'classic' });
        const closed = closeDay(world, day);
        if (!closed) throw new Error(`the books must close on day ${day}`);

        // P-7.5: the three Phase 7 passes run beside the growth and the books — the daily land
        // value grid, levels and decline, and the stage/unlock list with the chronicle it writes.
        refreshLandValue(world, day);
        advanceBuildingLevels(world, 1, { day, active: () => true });
        advanceProgression(world);
        advanceChronicle(world, day, chronicleYear(world, day), world.population, demandFor(world, 'classic'));

        const { treasury, net } = closed;
        expect(Number.isFinite(treasury), `treasury on day ${day}`).toBe(true);
        expect(Number.isFinite(net), `net on day ${day}`).toBe(true);
        lowestMoney = Math.min(lowestMoney, treasury);
        highestMoney = Math.max(highestMoney, treasury);
        lowestPopulation = Math.min(lowestPopulation, world.population);
        highestPopulation = Math.max(highestPopulation, world.population);
        if (day === balanceData.time.daysPerYear) firstYearPopulation = world.population;

        // Every figure the rest of the game reads has to stay a real number inside the data cap.
        const demand = demandFor(world, 'classic');
        for (const type of ['homes', 'shops', 'offices', 'industry'] as const) {
          const value = demand[type];
          expect(Number.isFinite(value), `demand ${type} on day ${day}`).toBe(true);
          expect(value, `demand ${type} on day ${day}`).toBeGreaterThanOrEqual(0);
          expect(value, `demand ${type} on day ${day}`).toBeLessThanOrEqual(RULES.demand.max);
        }
        expect(world.population, `population on day ${day}`).toBeGreaterThanOrEqual(0);

        // A day must never leave the city in a state the next close cannot read.
        if (!Number.isFinite(treasury) || treasury < RULES.money.min || treasury > RULES.money.max) break;
      }

      // The city really did grow: a simulation that quietly stopped is not a pass.
      expect(firstYearPopulation).toBeGreaterThan(RULES.population.afterFirstYear);
      expect(highestPopulation).toBeGreaterThan(RULES.population.afterFirstYear);
      expect(lowestPopulation).toBeGreaterThanOrEqual(RULES.population.min);
      expect(highestPopulation).toBeLessThanOrEqual(RULES.population.max);
      expect(lowestMoney).toBeGreaterThanOrEqual(RULES.money.min);
      expect(highestMoney).toBeLessThanOrEqual(RULES.money.max);
      expect(world.population).toBeGreaterThan(0);
      // Money never ends a game: fifty years on, the books still close and the city is still
      // being played — the ladder's warning is the only thing money can ever raise.
      expect(closeDay(world, DAYS + 1)).not.toBeNull();
      expect(['none', 'first', 'second']).toContain(world.economy.warning);
      // Every service is still standing, so fifty years of their upkeep went through the books.
      expect(world.services).toHaveLength(4);

      // P-7.5: fifty years of the Phase 7 passes left the city readable, never broken.
      const land = landValueReport(world);
      expect(Number.isFinite(land.average)).toBe(true);
      expect(land.average).toBeGreaterThanOrEqual(0);
      expect(land.average).toBeLessThanOrEqual(balanceData.landValue.max);
      // Upgrades are on (owner request 2026-12-28): the city did climb, and never past a type's own limit.
      expect(world.buildings.some((building) => building.level > 1)).toBe(true);
      expect(world.buildings.every((building) => building.level <= topLevelOf(building.typeId))).toBe(true);
      const progression = progressionOf(world);
      expect(progression.unlocked.length).toBeGreaterThan(0);
      expect(progression.stage).not.toBe('hamlet');
      expect(chronicleOf(world).entries.length).toBeGreaterThan(0);
      expect(chronicleOf(world).snapshot?.population).toBe(world.population);
      // The history keeps the people and the bars with the money (P-7.5).
      const lastDay = world.economy.history[world.economy.history.length - 1];
      expect(Number.isFinite(lastDay.population)).toBe(true);
      expect(Number.isFinite(lastDay.demand?.homes)).toBe(true);
    },
    120_000,
  );
});

describe('the same city with every building at its top level (owner request 2026-12-28)', () => {
  it(
    'climbs to the top on the best ground, then stands still, with money and people inside the same ranges',
    () => {
      const ground = balanceData.landValue as { base: number };
      const base = ground.base;
      // Twice the most, so that a factory's smoke next door cannot pull a home below the top band.
      ground.base = balanceData.landValue.max * 2;
      try {
        const world = sampleCity();
        let atHundred = 0;
        let net = 0;
        for (let day = 1; day <= 200; day += 1) {
          growCity(world, 1, { day, mode: 'classic' });
          net = closeDay(world, day)?.net ?? Number.NaN;
          refreshLandValue(world, day);
          advanceBuildingLevels(world, 1, { day, active: () => true });
          if (day === 100) atHundred = world.population;
        }
        const short = world.buildings.filter((b) => b.level !== (b.typeId === 'industry' ? balanceData.buildings.levels.industryLevelWithoutHighway : topLevelOf(b.typeId)));
        expect(short.map((b) => `${b.typeId} level ${b.level} ${b.state} at ${b.x0},${b.z0} land ${landValueOf(world, b)}`)).toEqual([]);
        expect(world.population).toBe(atHundred);
        // Three times the people at the most: capacityPerLevel is half a building for each of four levels.
        const homes = world.buildings.filter((building) => building.typeId === 'homes');
        expect(world.population).toBe(homes.length * 15);
        expect(net).toBeGreaterThan(0);
        expect((world.treasury ?? 0) + net * DAYS).toBeLessThan(RULES.money.max);
        console.info(`top levels: ${world.population} people, ${Math.round(net)} a day`);
      } finally {
        ground.base = base;
      }
    },
    120_000,
  );
});
