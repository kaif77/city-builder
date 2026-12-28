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
}

export const WEATHER_STATES: readonly WeatherId[] = ['clear', 'cloudy', 'rain', 'snow', 'fog', 'storm'];
export const SEASONS: readonly Season[] = ['spring', 'summer', 'autumn', 'winter'];
export const CLIMATES: readonly Climate[] = ['cold', 'temperate', 'tropical'];

const RULES = weatherData;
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

/** The game month (1–12) for a day number, on the approved 365-day year. */
export function monthOf(day: number): number {
  const year = balance.time.daysPerYear;
  const safe = Number.isFinite(day) && day > 0 ? Math.floor(day) : 1;
  // Twelve months of thirty days; the extra days of the 365-day year belong to December.
  const dayOfYear = (safe - 1) % year;
  return Math.min(12, Math.floor(dayOfYear / 30) + 1);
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
 * One roll of the weather table. A state with weight 0 can never come up (no snow in the tropics);
 * a state that rolled while it was already raining simply keeps raining.
 */
export function rollWeather(state: WeatherState, season: Season = state.season): WeatherState {
  const table = climateTable(state.climate);
  const entries = WEATHER_STATES.filter((id) => (table[id] ?? 0) > 0 && snowAllowed(id, season, state.climate));
  const total = entries.reduce((sum, id) => sum + (table[id] ?? 0), 0);
  if (total <= 0) return { ...state, state: 'clear', seed: state.seed };
  // Two rounds before the draw: one round alone clusters for neighbouring seeds (the multiplier is
  // small against 2^32), which would make "seed 1 … seed 80" all roll the same state.
  const squashed = nextRandom(nextRandom(state.seed).seed);
  let pick = squashed.value * total;
  let draw = nextRandom(squashed.seed);
  let chosen: WeatherId = entries[0] ?? 'clear';
  for (const id of entries) {
    pick -= table[id] ?? 0;
    if (pick <= 0) {
      chosen = id;
      break;
    }
  }
  draw = nextRandom(draw.seed);
  const hours = CHANGE_MIN + Math.floor(draw.value * (CHANGE_MAX - CHANGE_MIN + 1));
  return { ...state, seed: draw.seed, state: chosen, hoursLeft: hours };
}

/**
 * The weather of the next day. The roll only depends on the saved seed, so the forecast is always right
 * unless the player changes the weather by hand.
 */
export function weatherTomorrow(world: TerrainWorld, day: number, hoursPerDay = 24): WeatherState {
  const state = weatherOf(world, day);
  const season = seasonOfDay(day + 1);
  return state.auto && state.hoursLeft <= hoursPerDay ? { ...rollWeather(state, season), season } : { ...state, season };
}

/** Every weather this city can ever get, with its effects: what a careful plan has to survive. */
export function possibleWeather(state: WeatherState): WeatherEffects[] {
  if (state.cosmetic) return [weatherEffectsOf(state)];
  const table = climateTable(state.climate);
  return WEATHER_STATES.filter((id) => (table[id] ?? 0) > 0).map((id) => weatherEffectsOf({ ...state, state: id }));
}

function snowAllowed(id: WeatherId, season: Season, climate: Climate): boolean {
  if (id !== 'snow') return true;
  if (climate === 'tropical') return false;
  return season === 'winter';
}

/**
 * The §19 table, with the cosmetic switch applied (owner answer: effects on by default, a
 * cosmetics-only toggle in Settings; the visuals stay either way).
 */
export function weatherEffectsOf(state: WeatherState): WeatherEffects {
  const none: WeatherEffects = { solar: 1, wind: 1, traffic: 1, pollution: 1, tourism: 1, fire: 1, heating: 1 };
  if (state.cosmetic) return none;
  const row = (RULES.states as Record<WeatherId, WeatherEffects>)[state.state];
  return row ? { ...row } : none;
}

/** A season's own small effect on solar output: summer sun, winter sun (spec §21 "sun height"). */
export function seasonSolarFactor(season: Season): number {
  if (season === 'summer') return 1.1;
  if (season === 'winter') return 0.85;
  return 1;
}

/** A new city's weather: the season of its start day, clear or cloudy, changing on its own. */
export function defaultWeather(climate: Climate, day = 1): WeatherState {
  const season = seasonOfDay(day);
  return { season, state: 'clear', auto: true, climate, hoursLeft: CHANGE_MIN, seed: 12345, cosmetic: false };
}

/** The world's weather block, made on first use so an older save needs no special case. */
export function weatherOf(world: TerrainWorld, day = 1): WeatherState {
  if (world.weather) return world.weather;
  world.weather = defaultWeather(climateForMap(world.meta.mapId), day);
  return world.weather;
}

export interface WeatherChange {
  from: WeatherId;
  to: WeatherId;
  season: Season;
  /** The season changed on this roll. */
  newSeason: boolean;
}

/**
 * The day tick: move the calendar's season if the month changed, then roll the weather when its
 * hours run out. `hoursPerDay` is 24 — one call a day is the ordinary path, and a skipped-ahead
 * city rolls once rather than replaying every missed hour.
 */
export function advanceWeatherDays(world: TerrainWorld, days: number, day: number, hoursPerDay = 24): WeatherChange[] {
  const state = weatherOf(world, day);
  const changes: WeatherChange[] = [];
  const season = seasonOfDay(day);
  if (season !== state.season) {
    state.season = season;
    changes.push({ from: state.state, to: state.state, season, newSeason: true });
  }
  if (!state.auto) return changes;
  state.hoursLeft -= Math.max(0, Math.floor(days)) * hoursPerDay;
  if (state.hoursLeft > 0) return changes;
  const before = state.state;
  const rolled = rollWeather(state, state.season);
  Object.assign(state, rolled);
  changes.push({ from: before, to: state.state, season: state.season, newSeason: false });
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
  const season = isSeason(item.season) ? item.season : seasonOfDay(day);
  const state = isWeatherId(item.state) ? item.state : 'clear';
  const hoursLeft = Number(item.hoursLeft);
  const seed = Number(item.seed);
  world.weather = {
    season,
    state,
    auto: item.auto !== false,
    climate,
    hoursLeft: Number.isFinite(hoursLeft) ? Math.min(CHANGE_MAX, Math.max(1, Math.floor(hoursLeft))) : CHANGE_MIN,
    seed: Number.isFinite(seed) ? Math.abs(Math.floor(seed)) % 4294967296 : 12345,
    cosmetic: item.cosmetic === true,
  };
}
