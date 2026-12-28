import { describe, expect, it } from 'vitest';
import { captureSave, worldFromSave } from '../save/worldState';
import { flatWorld } from '../test/worlds';
import { comingUp, dateOf, forecastRows } from './calendar';
import { cityWarnings } from './cityWarnings';
import { createClock } from './clock';
import { generateWorldData } from './mapGen';
import {
  FORECAST,
  NEW_CITY_OFFSET,
  advanceWeatherDays,
  possibleWeather,
  seasonOfDay,
  setWeatherAuto,
  setWeatherCosmetic,
  snowPlanned,
  snowSpells,
  startNewWeather,
  weatherForecast,
  weatherOf,
  weatherToSave,
} from './weather';
import { placeUtilityCommand, planUtilityPlacement, solveUtilities, advanceUtilities } from './utilities';
import { CommandBus } from './commands';
import type { BuildingRecord } from './buildings';
import { TerrainWorld } from './world';

/** Seasons you can plan for (`seasons-weather.md` §22, owner's design of 2026-12-28). */

const newCity = (seed = 5) => {
  const world = flatWorld({ size: 40, mode: 'classic' });
  world.meta.calendarOffset = NEW_CITY_OFFSET;
  startNewWeather(world, seed);
  return world;
};
/** The city's day on which a calendar day of its first winter falls: 1 December is day 276 of a new city. */
const DECEMBER = 335 - NEW_CITY_OFFSET;

const text = (world: TerrainWorld, day: number) => {
  const { dayOfMonth, month, year, season } = dateOf(world, day);
  return `${dayOfMonth}.${month}.${year} ${season}`;
};

describe('the date', () => {
  it('a new city begins on 1 March and an older one keeps its 1 January', () => {
    const made = generateWorldData({ mapId: 'green-valley', size: 128, cityName: 'A', styleId: 'american-hometown', mode: 'classic', difficulty: 'casual', startYear: 1950 });
    expect(made.meta.calendarOffset).toBe(59);
    expect(text(newCity(), 1)).toBe('1.3.1950 spring');
    expect(text(flatWorld(), 1)).toBe('1.1.1950 winter');
    // The first snow of the play-test city fell on its Day 49.
    expect(text(flatWorld(), 49)).toBe('18.2.1950 winter');
  });

  it('is right on the first and last day of every month and over a new year', () => {
    const world = flatWorld();
    const lengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    let day = 1;
    lengths.forEach((length, index) => {
      expect(dateOf(world, day)).toMatchObject({ dayOfMonth: 1, month: index + 1, year: 1950 });
      expect(dateOf(world, day + length - 1)).toMatchObject({ dayOfMonth: length, month: index + 1, year: 1950 });
      day += length;
    });
    expect(text(world, 366)).toBe('1.1.1951 winter');
    expect(text(newCity(), 306)).toBe('31.12.1950 winter');
    expect(text(newCity(), 307)).toBe('1.1.1951 winter');
  });

  it('is saved, and a save without it counts from 1 January', () => {
    const world = generateCity();
    const save = captureSave(world, createClock({ day: 40 }));
    expect(text(worldFromSave(save).world, 40)).toBe(text(world, 40));
    const old = { ...save, meta: { ...save.meta, calendarOffset: undefined } };
    expect(text(worldFromSave(old).world, 49)).toBe('18.2.1950 winter');
  });
});

function generateCity(): TerrainWorld {
  const world = new TerrainWorld(
    generateWorldData({ mapId: 'green-valley', size: 128, cityName: 'A', styleId: 'american-hometown', mode: 'classic', difficulty: 'casual', startYear: 1950 }),
  );
  startNewWeather(world, 5);
  return world;
}

describe('snow comes in spells', () => {
  it('of two to four days, a few each winter, with a day between them, and never in the tropics', () => {
    for (let seed = 1; seed < 300; seed += 1) {
      const spells = snowSpells(seed, 'temperate', seed % 5);
      expect(spells.length).toBeGreaterThanOrEqual(3);
      expect(spells.length).toBeLessThanOrEqual(4);
      expect(snowSpells(seed, 'cold', 0).length).toBeGreaterThanOrEqual(5);
      expect(snowSpells(seed, 'tropical', 0)).toEqual([]);
      let free = 0;
      for (const spell of spells) {
        expect(spell.days).toBeGreaterThanOrEqual(2);
        expect(spell.days).toBeLessThanOrEqual(4);
        expect(spell.from).toBeGreaterThanOrEqual(free);
        free = spell.from + spell.days + 1;
      }
      expect(free).toBeLessThanOrEqual(91);
    }
  });

  it('only between December and February, over several years', () => {
    let snowy = 0;
    for (let day = 1; day <= 365 * 4; day += 1) {
      if (!snowPlanned(77, 'cold', day)) continue;
      snowy += 1;
      expect(seasonOfDay(day)).toBe('winter');
    }
    expect(snowy).toBeGreaterThan(30);
  });

  it('falls in the city day by day, and it is dry before and after', () => {
    const world = newCity(9);
    const runs: number[] = [];
    let run = 0;
    for (let day = 2; day <= 500; day += 1) {
      advanceWeatherDays(world, 1, day);
      if (weatherOf(world).state === 'snow') run += 1;
      else if (run > 0) {
        runs.push(run);
        run = 0;
      }
    }
    expect(runs.length).toBeGreaterThanOrEqual(3);
    for (const length of runs) expect(length >= 2 && length <= 4).toBe(true);
  });
});

describe('the forecast', () => {
  it('shows five days, the last two only likely', () => {
    expect(weatherForecast(newCity(), 1).map((item) => item.certain)).toEqual([true, true, true, false, false]);
  });

  it('comes true on its certain days, one by one and when days are skipped; likely days are sometimes wrong', () => {
    let wrong = 0;
    let asked = 0;
    for (let seed = 1; seed <= 40; seed += 1) {
      const start = DECEMBER + seed;
      const world = newCity(seed * 31);
      advanceWeatherDays(world, start - 1, start);
      const said = weatherForecast(world, start);
      const jump = newCity(seed * 31);
      advanceWeatherDays(jump, start - 1, start);
      advanceWeatherDays(jump, 3, start + 3);
      for (const item of said) {
        advanceWeatherDays(world, 1, item.day);
        if (item.certain) expect(weatherOf(world).state).toBe(item.state);
        else {
          asked += 1;
          if (weatherOf(world).state !== item.state) wrong += 1;
        }
        if (item.ahead === 3) expect(weatherOf(jump).state).toBe(item.state);
      }
    }
    expect(wrong).toBeGreaterThan(0);
    expect(wrong / asked).toBeLessThan(0.4);
  });

  it('gives two new cities different weather, and the same city the same after a reload', () => {
    const year = (world: TerrainWorld) => Array.from({ length: 60 }, (_, index) => (advanceWeatherDays(world, 1, index + 2), weatherOf(world).state)).join();
    expect(year(newCity(1))).not.toBe(year(newCity(2)));
    const world = generateCity();
    const copy = worldFromSave(captureSave(world, createClock())).world;
    expect(weatherToSave(copy)).toEqual(weatherToSave(world));
    expect(year(copy)).toBe(year(world));
    const a = flatWorld();
    const b = flatWorld();
    expect(startNewWeather(a).seed).not.toBe(startNewWeather(b).seed);
  });

  it('an old city without a plan for its snow gets one that its forecast already knows', () => {
    const world = flatWorld();
    const state = weatherOf(world, 340);
    expect(state.spellSeed).toBeUndefined();
    const said = weatherForecast(world, 340).filter((item) => item.certain);
    for (const item of said) {
      advanceWeatherDays(world, 1, item.day);
      expect(weatherOf(world).state).toBe(item.state);
    }
    expect(weatherOf(world).spellSeed).toBeDefined();
  });

  it('stands still when the player holds the weather', () => {
    const world = newCity();
    setWeatherAuto(world, false);
    expect(weatherForecast(world, DECEMBER + 10).every((item) => item.state === 'clear' && item.certain)).toBe(true);
  });
});

/** A coal plant on a street, and a home whose people use this share of what it makes. */
function poweredCity(share: number) {
  const world = newCity(3);
  for (let x = 4; x < 30; x += 1) world.addRoadCell(x, 11);
  const plan = planUtilityPlacement(world, 'coalPlant', { x: 12, z: 14 }, { mode: 'sandbox', money: null, residents: 0, day: 1 });
  expect(plan?.allowed).toBe(true);
  new CommandBus().execute(placeUtilityCommand(world, plan!, { day: 1 })!);
  const record = world.utilities[0];
  for (let z = 12; z <= record.z0; z += 1) world.addRoadCell(record.x0 - 1, z);
  advanceUtilities(world, 30);
  const made = solveUtilities(world).power.supply;
  const people = Math.floor((made * share) / 0.02);
  const home = {
    id: 'b1', typeId: 'homes', densityId: 'low', nameKey: 'zone.type.homes', x0: 6, z0: 10, x1: 6, z1: 10, cells: [{ x: 6, z: 10 }], state: 'built', level: 1,
    residents: people, jobs: 0, capacity: people, daysLeft: 0, builtDay: 1, startedDay: 1, floors: 2, placedBy: 'player', noSewageDays: 0, styleId: 'american-hometown',
  } as unknown as BuildingRecord;
  world.buildings = [home];
  world.addBuildingCell(6, 10, 'zone.type.homes', 'b1');
  world.population = people;
  world.touchBuildings();
  // The day before the first spell is two days away.
  let day = DECEMBER;
  while (!snowPlanned(3, weatherOf(world).climate, day + 2 + NEW_CITY_OFFSET)) day += 1;
  advanceWeatherDays(world, day - 1, day);
  return { world, day };
}

describe('what the weather means for the city', () => {
  it('warns two days before snow that the plants cannot serve, with the numbers', () => {
    const { world, day } = poweredCity(0.95);
    expect(weatherForecast(world, day)[1].state).toBe('snow');
    const warning = cityWarnings(world, day).find((item) => item.id === 'coldTomorrow');
    expect(warning).toMatchObject({ key: 'warn.powerAhead.cold', vars: { days: 2 }, fix: { panel: 'utilities', tab: 'power' } });
    const row = forecastRows(world, day)[1];
    expect(row).toMatchObject({ short: true, means: { key: 'calendar.means.short' } });
  });

  it('says how much more and how much is spare when there is enough, without a warning', () => {
    const { world, day } = poweredCity(0.5);
    expect(cityWarnings(world, day).some((item) => item.id === 'coldTomorrow')).toBe(false);
    const row = forecastRows(world, day)[1];
    expect(row.short).toBe(false);
    expect(row.means).toMatchObject({ key: 'calendar.means.cold' });
    expect(row.means.vars!.more).toBe(Math.ceil(solveUtilities(world).power.demand * 0.1));
  });

  it('is only a look when the effects are off', () => {
    const { world, day } = poweredCity(0.95);
    setWeatherCosmetic(world, true);
    expect(cityWarnings(world, day).some((item) => item.id === 'coldTomorrow')).toBe(false);
    expect(forecastRows(world, day).every((row) => row.means.key === 'calendar.means.lookOnly' && !row.short)).toBe(true);
  });

  it('a careful plan covers the darkest day of the year', () => {
    const worst = Math.min(...possibleWeather(weatherOf(newCity())).map((sky) => sky.solar));
    expect(worst).toBeCloseTo(0.085, 5);
    expect(FORECAST.certain).toBe(3);
  });
});

describe('what is coming', () => {
  it('names the next season, a loan, and the day the cemeteries fill, soonest first', () => {
    const world = newCity();
    expect(comingUp(world, 1).map((row) => row.id)).toEqual(['season']);
    expect(comingUp(world, 1)[0]).toMatchObject({ day: 93, date: { dayOfMonth: 1, month: 6 }, line: { key: 'calendar.coming.season.summer' } });
    world.economy.loans = [{ id: 'l1', sizeId: 'small', principal: 1000, interestPct: 5, termDays: 20, daysLeft: 12, remaining: 630, interestPaid: 0, takenDay: 1 } as never];
    world.population = 20_000;
    world.services = [{ id: 's1', cardId: 'cemetery', x0: 1, z0: 1, x1: 2, z1: 2, daysLeft: 0, plotsUsed: 2980 } as never];
    const rows = comingUp(world, 1);
    expect(rows.map((row) => row.id)).toContain('loan-l1');
    expect(rows.find((row) => row.id === 'loan-l1')!.day).toBe(13);
    const yard = rows.find((row) => row.id === 'cemetery');
    expect(yard?.about).toBe(true);
    expect([...rows].sort((a, b) => a.day - b.day)).toEqual(rows);
    // A crematorium takes an unknown share, so the game does not guess a date.
    world.services = [...world.services, { id: 's2', cardId: 'crematorium', x0: 5, z0: 5, x1: 6, z1: 6, daysLeft: 0 } as never];
    expect(comingUp(world, 1).some((row) => row.id === 'cemetery')).toBe(false);
  });
});
