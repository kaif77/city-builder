import weatherData from '../data/weather.json';
import balance from '../data/balance.json';
import type { TerrainWorld } from './world';

/**
 * Seasons and weather (`seasons-weather.md`, approved 2026-11-19).
 *
 * Seasons follow the **game calendar month**; the weather is one of six states rolled from a
 * **per-map climate table** every 6–24 game hours, unless the player has turned the change off.
 * The effects are the §19 table in `src/data/weather.json`, applied as multipliers: solar and wind
 * output, road capacity, air pollution, tourism, fire spread and heating load.
 *
 * Snow is not rolled: each winter has a few **spells** of two to four days, planned from the city's own seed, so
 * the forecast knows them. A forecast is simply the coming days worked out early, so its certain days are always
 * right unless the player changes the weather by hand; the last two days are only likely.
 *
 * Nothing here draws or ticks by itself. The day tick calls `advanceWeatherDays`, the world carries
 * the state so it saves, and the power, traffic, pollution and fire systems read `weatherEffectsOf`.
 */

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type WeatherId = 'clear' | 'cloudy' | 'rain' | 'snow' | 'fog' | 'storm';
export type Climate = 'cold' | 'temperate' | 'tropical';

export interface WeatherEffects {
  solar: number;
  wind: number;
  /** Fraction of normal road capacity: 0.95 in rain, 0.8 in snow. */
  traffic: number;
  /** Air pollution multiplier: 0.5 in rain. */
  pollution: number;
  tourism: number;
  fire: number;
  /** Power demand multiplier: 1.1 in snow ("heating demand +10 % power"). */
  heating: number;
}

export interface WeatherState {
  season: Season;
  state: WeatherId;
  /** "Changes on its own" (§2). */
  auto: boolean;
  climate: Climate;
  /** Game hours until the next roll (auto only). */
  hoursLeft: number;
  /** The roll's seed, so a reloaded city continues the same sequence. */
  seed: number;
  /** §2's cosmetics-only switch: the weather is drawn but no multiplier applies. */
  cosmetic: boolean;
  /** What this city's snow spells are planned from. Older saves get it from their roll on the first new day. */
  spellSeed?: number;
}

export const WEATHER_STATES: readonly WeatherId[] = ['clear', 'cloudy', 'rain', 'snow', 'fog', 'storm'];
export const SEASONS: readonly Season[] = ['spring', 'summer', 'autumn', 'winter'];
export const CLIMATES: readonly Climate[] = ['cold', 'temperate', 'tropical'];

const RULES = weatherData;
export const FORECAST = weatherData.forecast;
const CHANGE_MIN = RULES.changeHours.min;
const CHANGE_MAX = RULES.changeHours.max;

export const WEATHER_NAMES = RULES.names as Record<Season | WeatherId, string>;

export function isWeatherId(value: unknown): value is WeatherId {
  return typeof value === 'string' && (WEATHER_STATES as readonly string[]).includes(value);
}

export function isSeason(value: unknown): value is Season {
  return typeof value === 'string' && (SEASONS as readonly string[]).includes(value);
}

export function isClimate(value: unknown): value is Climate {
  return typeof value === 'string' && (CLIMATES as readonly string[]).includes(value);
}

const YEAR = balance.time.daysPerYear;
const MONTH_DAYS = RULES.monthDays;

/** The day of the calendar a city's day falls on. Day 1 of a new city is 1 March; older cities began on 1 January. */
export function calendarDay(world: TerrainWorld, day: number): number {
  return day + (world.meta.calendarOffset ?? 0);
}

/** What a new city writes into its meta, so Day 1 is the start date. */
export const NEW_CITY_OFFSET = RULES.newCity.startDayOfYear - 1;

/** The month (1–12) and the day of the month for a calendar day. There are no leap years. */
export function monthDayOf(day: number): { month: number; dayOfMonth: number } {
  let left = Number.isFinite(day) && day > 0 ? (Math.floor(day) - 1) % YEAR : 0;
  for (let month = 1; month <= 12; month += 1) {
    if (left < MONTH_DAYS[month - 1]) return { month, dayOfMonth: left + 1 };
    left -= MONTH_DAYS[month - 1];
  }
  return { month: 12, dayOfMonth: 31 };
}

/** The month (1–12) for a calendar day. */
export function monthOf(day: number): number {
  return monthDayOf(day).month;
}

export function seasonForMonth(month: number): Season {
  const table = RULES.months as Record<string, Season>;
  return isSeason(table[String(month)]) ? (table[String(month)] as Season) : 'spring';
}

export function seasonOfDay(day: number): Season {
  return seasonForMonth(monthOf(day));
}

/** §21: a custom map is temperate (owner answer 2026-11-19). */
export function climateForMap(mapId: string | null | undefined): Climate {
  const table = RULES.mapClimate as Record<string, Climate>;
  const climate = mapId ? table[mapId] : undefined;
  return isClimate(climate) ? climate : (RULES.fallbackClimate as Climate);
}

/** A small deterministic generator, so a saved city keeps its weather sequence across a reload. */
function nextRandom(seed: number): { seed: number; value: number } {
  const next = (seed * 1664525 + 1013904223) % 4294967296;
  return { seed: next, value: next / 4294967296 };
}

function climateTable(climate: Climate): Record<WeatherId, number> {
  const table = (RULES.climates as Record<Climate, Record<WeatherId, number>>)[climate];
  return table ?? (RULES.climates.temperate as Record<WeatherId, number>);
}

/**
 * One roll of the weather table, weighed by the season. A state with weight 0 can never come up, and snow
 * is never rolled, it comes in spells;
 * a state that rolled while it was already raining simply keeps raining.
 */
export function rollWeather(state: WeatherState, season: Season = state.season): WeatherState {
  const table = climateTable(state.climate);
  const bySeason = (RULES.seasonWeights as Record<Season, Partial<Record<WeatherId, number>>>)[season] ?? {};
  const weight = (id: WeatherId) => (table[id] ?? 0) * (bySeason[id] ?? 1);
  const entries = WEATHER_STATES.filter((id) => weight(id) > 0);
  const total = entries.reduce((sum, id) => sum + weight(id), 0);
  if (total <= 0) return { ...state, state: 'clear', seed: state.seed };
  // Two rounds before the draw: one round alone clusters for neighbouring seeds (the multiplier is
  // small against 2^32), which would make "seed 1 … seed 80" all roll the same state.
  const squashed = nextRandom(nextRandom(state.seed).seed);
  let pick = squashed.value * total;
  let draw = nextRandom(squashed.seed);
  let chosen: WeatherId = entries[0] ?? 'clear';
  for (const id of entries) {
    pick -= weight(id);
    if (pick <= 0) {
      chosen = id;
      break;
    }
  }
  draw = nextRandom(draw.seed);
  const hours = CHANGE_MIN + Math.floor(draw.value * (CHANGE_MAX - CHANGE_MIN + 1));
  return { ...state, seed: draw.seed, state: chosen, hoursLeft: hours };
}

/** A number from 0 up to 1 that only depends on what goes in: the plan of a winter, or a doubtful forecast. */
function fixedChance(seed: number, ...parts: number[]): number {
  let hash = (Math.floor(seed) ^ 0x9e3779b9) >>> 0;
  for (const part of parts) {
    hash = Math.imul(hash ^ (part >>> 0), 0x85ebca6b) >>> 0;
    hash = (hash ^ (hash >>> 13)) >>> 0;
  }
  hash = Math.imul(hash ^ (hash >>> 16), 0xc2b2ae35) >>> 0;
  return ((hash ^ (hash >>> 15)) >>> 0) / 4294967296;
}

const between = (chance: number, min: number, max: number) => min + Math.floor(chance * (max - min + 1));

/** Winter as one stretch: 1 December is its day 0. */
const WINTER_SHIFT = MONTH_DAYS[11];
const WINTER_DAYS = MONTH_DAYS[11] + MONTH_DAYS[0] + MONTH_DAYS[1];

export interface SnowSpell {
  /** The first day, counted from 1 December, and how many days it lasts. */
  from: number;
  days: number;
}

/**
 * The snow of one winter: the winter is cut into as many parts as there are spells, and each part gets one,
 * with at least a day without snow after it.
 */
export function snowSpells(seed: number, climate: Climate, winter: number): SnowSpell[] {
  const many = RULES.snowSpells.perWinter[climate] ?? RULES.snowSpells.perWinter.temperate;
  const count = between(fixedChance(seed, winter, 1), many.min, many.max);
  const part = count > 0 ? Math.floor(WINTER_DAYS / count) : 0;
  return Array.from({ length: count }, (_, index) => {
    const days = between(fixedChance(seed, winter, 2, index), RULES.snowSpells.days.min, RULES.snowSpells.days.max);
    return { from: index * part + between(fixedChance(seed, winter, 3, index), 0, part - days - 1), days };
  });
}

/** Whether a calendar day lies in one of the winter's snow spells. */
export function snowPlanned(seed: number, climate: Climate, day: number): boolean {
  const shifted = Math.max(0, Math.floor(day) - 1 + WINTER_SHIFT);
  const inWinter = shifted % YEAR;
  if (inWinter >= WINTER_DAYS) return false;
  return snowSpells(seed, climate, Math.floor(shifted / YEAR)).some((spell) => inWinter >= spell.from && inWinter < spell.from + spell.days);
}

/** The weather one day on. `day` is the calendar day that begins. */
function nextDay(state: WeatherState, day: number, hoursPerDay = 24): { state: WeatherState; rolled: boolean } {
  const season = seasonOfDay(day);
  const next: WeatherState = { ...state, season, spellSeed: state.spellSeed ?? state.seed };
  if (!next.auto) return { state: next, rolled: false };
  if (snowPlanned(next.spellSeed as number, next.climate, day)) {
    return { state: { ...next, state: 'snow', hoursLeft: CHANGE_MIN }, rolled: true };
  }
  next.hoursLeft -= hoursPerDay;
  return next.hoursLeft > 0 ? { state: next, rolled: false } : { state: rollWeather(next, season), rolled: true };
}

/** The weather `ahead` days from now. It only depends on what is saved, so it comes true unless the player changes it. */
export function weatherAhead(world: TerrainWorld, day: number, ahead: number): WeatherState {
  let state: WeatherState = { ...weatherOf(world, day) };
  for (let step = 1; step <= ahead; step += 1) state = nextDay(state, calendarDay(world, day + step)).state;
  return state;
}

export function weatherTomorrow(world: TerrainWorld, day: number): WeatherState {
  return weatherAhead(world, day, 1);
}

export interface ForecastDay {
  /** The city's own day number. */
  day: number;
  ahead: number;
  state: WeatherId;
  season: Season;
  /** False for the last days, which are only likely. */
  certain: boolean;
}

/** The coming days. The far ones are now and then wrong, and put right when they come nearer. */
export function weatherForecast(world: TerrainWorld, day: number): ForecastDay[] {
  const { days, certain, wrongChance } = RULES.forecast;
  const out: ForecastDay[] = [];
  let state: WeatherState = { ...weatherOf(world, day) };
  for (let ahead = 1; ahead <= days; ahead += 1) {
    const date = calendarDay(world, day + ahead);
    state = nextDay(state, date).state;
    const sure = ahead <= certain || !state.auto;
    let shown = state.state;
    const wrong = (wrongChance as Record<string, number>)[String(ahead)] ?? 0;
    if (!sure && fixedChance(state.spellSeed ?? 0, date, ahead) < wrong) {
      const others = possibleStates(state.climate).filter((id) => id !== state.state && (id !== 'snow' || state.season === 'winter'));
      shown = others[Math.floor(fixedChance(state.spellSeed ?? 0, date, ahead, 7) * others.length)] ?? shown;
    }
    out.push({ day: day + ahead, ahead, state: shown, season: state.season, certain: sure });
  }
  return out;
}

function possibleStates(climate: Climate): WeatherId[] {
  const table = climateTable(climate);
  const snow = (RULES.snowSpells.perWinter[climate]?.max ?? 0) > 0;
  return WEATHER_STATES.filter((id) => (id === 'snow' ? snow : (table[id] ?? 0) > 0));
}

/** Every weather this city can ever get, in every season, with its effects: what a careful plan has to survive. */
export function possibleWeather(state: WeatherState): WeatherEffects[] {
  if (state.cosmetic) return [weatherEffectsOf(state)];
  return possibleStates(state.climate).flatMap((id) =>
    (id === 'snow' ? (['winter'] as Season[]) : SEASONS).map((season) => weatherEffectsOf({ ...state, state: id, season })),
  );
}

/**
 * The §19 table, with the cosmetic switch applied (owner answer: effects on by default, a
 * cosmetics-only toggle in Settings; the visuals stay either way), and then the season's own small effect:
 * more sun and visitors in summer, a low sun in winter.
 */
export function weatherEffectsOf(state: WeatherState): WeatherEffects {
  const none: WeatherEffects = { solar: 1, wind: 1, traffic: 1, pollution: 1, tourism: 1, fire: 1, heating: 1 };
  if (state.cosmetic) return none;
  const row = (RULES.states as Record<WeatherId, WeatherEffects>)[state.state];
  if (!row) return none;
  const season = (RULES.seasonEffects as Record<Season, Partial<WeatherEffects>>)[state.season] ?? {};
  const out: WeatherEffects = { ...row };
  for (const key of Object.keys(season) as Array<keyof WeatherEffects>) out[key] *= season[key] ?? 1;
  return out;
}

/** The weather a city starts with: the season of its start day, clear, changing on its own. */
export function defaultWeather(climate: Climate, day = 1): WeatherState {
  const season = seasonOfDay(day);
  return { season, state: 'clear', auto: true, climate, hoursLeft: CHANGE_MIN, seed: 12345, cosmetic: false };
}

/** The world's weather block, made on first use so an older save needs no special case. */
export function weatherOf(world: TerrainWorld, day = 1): WeatherState {
  if (world.weather) return world.weather;
  world.weather = defaultWeather(climateForMap(world.meta.mapId), calendarDay(world, day));
  return world.weather;
}

/** Every new city gets its own weather. The Daily Challenge passes the seed of its date, so it is fair to everyone. */
export function startNewWeather(world: TerrainWorld, seed = Math.floor(Math.random() * 4294967296)): WeatherState {
  world.weather = null;
  const state = weatherOf(world, 1);
  state.seed = state.spellSeed = Math.abs(Math.floor(seed)) % 4294967296;
  return state;
}

export interface WeatherChange {
  from: WeatherId;
  to: WeatherId;
  season: Season;
  /** The season changed on this roll. */
  newSeason: boolean;
}

/**
 * The day tick: every day that passed is worked out in turn, so a forecast that was shown also comes true
 * when several days are skipped at once. `day` is the city's day that has just begun.
 */
export function advanceWeatherDays(world: TerrainWorld, days: number, day: number, hoursPerDay = 24): WeatherChange[] {
  const state = weatherOf(world, day);
  const changes: WeatherChange[] = [];
  const passed = Math.max(0, Math.floor(days));
  for (let at = day - passed + 1; at <= day; at += 1) {
    const from = state.state;
    const season = state.season;
    const next = nextDay(state, calendarDay(world, at), hoursPerDay);
    Object.assign(state, next.state);
    if (state.season !== season) changes.push({ from, to: state.state, season: state.season, newSeason: true });
    if (next.rolled) changes.push({ from, to: state.state, season: state.season, newSeason: false });
  }
  return changes;
}

export function setWeatherState(world: TerrainWorld, id: WeatherId): WeatherState {
  const state = weatherOf(world);
  if (isWeatherId(id)) state.state = id;
  return state;
}

export function setSeason(world: TerrainWorld, season: Season): WeatherState {
  const state = weatherOf(world);
  if (isSeason(season)) state.season = season;
  return state;
}

export function setWeatherAuto(world: TerrainWorld, auto: boolean): WeatherState {
  const state = weatherOf(world);
  state.auto = auto === true;
  return state;
}

/** §2: effects on by default; the switch turns them off and keeps the visuals. */
export function setWeatherCosmetic(world: TerrainWorld, cosmetic: boolean): WeatherState {
  const state = weatherOf(world);
  state.cosmetic = cosmetic === true;
  return state;
}

// ---------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------

export function weatherToSave(world: TerrainWorld): WeatherState {
  return { ...weatherOf(world) };
}

/** Junk is repaired to the default; an unknown weather state becomes clear (§15). */
export function applySavedWeather(world: TerrainWorld, raw: unknown, day = 1): void {
  if (!raw || typeof raw !== 'object') {
    world.weather = null;
    return;
  }
  const item = raw as Partial<WeatherState>;
  const climate = isClimate(item.climate) ? item.climate : climateForMap(world.meta.mapId);
  const season = isSeason(item.season) ? item.season : seasonOfDay(calendarDay(world, day));
  const state = isWeatherId(item.state) ? item.state : 'clear';
  const hoursLeft = Number(item.hoursLeft);
  const seed = Number(item.seed);
  const spellSeed = Number(item.spellSeed);
  world.weather = {
    season,
    state,
    auto: item.auto !== false,
    climate,
    hoursLeft: Number.isFinite(hoursLeft) ? Math.min(CHANGE_MAX, Math.max(1, Math.floor(hoursLeft))) : CHANGE_MIN,
    seed: Number.isFinite(seed) ? Math.abs(Math.floor(seed)) % 4294967296 : 12345,
    cosmetic: item.cosmetic === true,
    ...(item.spellSeed !== undefined && Number.isFinite(spellSeed) ? { spellSeed: Math.abs(Math.floor(spellSeed)) % 4294967296 } : {}),
  };
}
