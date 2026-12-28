import balance from '../data/balance.json';
import { deathcareReport, deathsFor } from './deathcare';
import { loansReport } from './loans';
import type { Sentence } from './lotReason';
import { scenarioReport } from './scenarios';
import { powerUnderWeather } from './utilities';
import { calendarDay, monthDayOf, seasonOfDay, weatherForecast, weatherOf, type ForecastDay, type Season } from './weather';
import type { TerrainWorld } from './world';

/**
 * The calendar (`seasons-weather.md` §22): the real date of a city's day, what the coming weather means for
 * this city, and what is on its way. Nothing here is saved; it is read from what the city already knows.
 */

export interface CityDate {
  dayOfMonth: number;
  month: number;
  year: number;
  season: Season;
}

export function dateOf(world: TerrainWorld, day: number): CityDate {
  const at = calendarDay(world, day);
  return {
    ...monthDayOf(at),
    year: world.meta.startYear + Math.floor((Math.max(1, at) - 1) / balance.time.daysPerYear),
    season: seasonOfDay(at),
  };
}

export interface ForecastRow extends ForecastDay {
  date: CityDate;
  /** What this weather asks of the city or gives it. */
  means: Sentence;
  /** The plants would not make enough on that day. */
  short: boolean;
}

/** The coming days with what each one means here: numbers when they are about power, plain words otherwise. */
export function forecastRows(world: TerrainWorld, day: number): ForecastRow[] {
  const now = weatherOf(world, day);
  return weatherForecast(world, day).map((item) => {
    const power = powerUnderWeather(world, { ...now, state: item.state, season: item.season });
    const spare = Math.floor(power.made - power.needNow);
    const short = power.needNow > 0 && power.need > power.made + 1e-9;
    let means: Sentence = { key: `calendar.means.${item.state}` };
    if (now.cosmetic) means = { key: 'calendar.means.lookOnly' };
    else if (short) means = { key: 'calendar.means.short', vars: { need: Math.ceil(power.need), made: Math.floor(power.made) } };
    else if (power.colder && power.needNow > 0) {
      means = { key: 'calendar.means.cold', vars: { more: Math.max(1, Math.ceil(power.need - power.needNow)), spare: Math.max(0, spare) } };
    }
    return { ...item, date: dateOf(world, item.day), means, short };
  });
}

export interface ComingRow {
  id: string;
  /** The city's day it falls on. */
  day: number;
  date: CityDate;
  line: Sentence;
  /** An estimate, not a fixed date. */
  about: boolean;
}

/** What is on its way in the next year, soonest first. */
export function comingUp(world: TerrainWorld, day: number): ComingRow[] {
  const rows: ComingRow[] = [];
  const add = (id: string, at: number, line: Sentence, about = false) => rows.push({ id, day: at, date: dateOf(world, at), line, about });

  const season = seasonOfDay(calendarDay(world, day));
  let next = day + 1;
  while (seasonOfDay(calendarDay(world, next)) === season) next += 1;
  const coming = seasonOfDay(calendarDay(world, next));
  add('season', next, { key: `calendar.coming.season.${coming}` });

  for (const loan of loansReport(world).loans) {
    add(`loan-${loan.id}`, day + loan.daysLeft, { key: 'calendar.coming.loan', vars: { daily: Math.round(loan.daily) }, names: { loan: loan.nameKey } });
  }

  const deaths = deathsFor(world.population, balance.time.daysPerYear, 0).died / balance.time.daysPerYear;
  const yards = deathcareReport(world).cemeteries.filter((item) => !item.closed);
  // With a crematorium the plots last longer by an amount the game cannot know, so no date is given.
  const cremates = world.services.some((record) => record.cardId === 'crematorium');
  if (yards.length > 0 && deaths > 0 && !cremates) {
    const free = yards.reduce((sum, item) => sum + Math.max(0, item.capacity - item.used), 0);
    const days = Math.floor(free / deaths);
    if (free > 0 && days <= balance.time.daysPerYear) add('cemetery', day + Math.max(1, days), { key: 'calendar.coming.cemetery', vars: { free } }, true);
  }

  const story = world.scenario ? scenarioReport(world) : null;
  if (story && !story.finished && story.hoursLeft !== null && story.hoursLeft > 0) {
    add('scenario', day + Math.ceil(story.hoursLeft / 24), { key: 'calendar.coming.scenario', names: { name: story.stage.titleKey } });
  }
  return rows.sort((a, b) => a.day - b.day);
}
