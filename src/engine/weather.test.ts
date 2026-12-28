import { describe, expect, it } from 'vitest';
import {
  SEASONS,
  WEATHER_STATES,
  advanceWeatherDays,
  applySavedWeather,
  climateForMap,
  defaultWeather,
  monthOf,
  rollWeather,
  seasonForMonth,
  seasonOfDay,
  setSeason,
  setWeatherAuto,
  setWeatherCosmetic,
  setWeatherState,
  weatherEffectsOf,
  weatherOf,
  weatherToSave,
  type Season,
  type WeatherId,
  type WeatherState,
} from './weather';
import { flatWorld } from '../test/worlds';

/**
 * Seasons & weather (`seasons-weather.md`, approved 2026-11-19). Every §19 row and every rule the
 * spec gives has a case here: the calendar's season, the per-map climate, the roll (deterministic,
 * 6–24 hours, no snow in the tropics), the effect multipliers, the cosmetics switch, and the save.
 */

function state(overrides: Partial<WeatherState> = {}): WeatherState {
  return { season: 'summer', state: 'clear', auto: true, climate: 'temperate', hoursLeft: 6, seed: 7, ...overrides, cosmetic: overrides.cosmetic ?? false };
}

describe('the season follows the game calendar (§2, owner answer: calendar month)', () => {
  // Until 2026-12-29 every month had 30 days; the approved calendar shows real dates.
  it('a 365-day year is twelve months of their real length', () => {
    expect(monthOf(1)).toBe(1);
    expect(monthOf(31)).toBe(1);
    expect(monthOf(32)).toBe(2);
    expect(monthOf(365)).toBe(12);
    expect(monthOf(366)).toBe(1);
  });

  it('winter is December to February, spring March to May, summer June to August, autumn the rest', () => {
    expect(seasonForMonth(12)).toBe('winter');
    expect(seasonForMonth(1)).toBe('winter');
    expect(seasonForMonth(2)).toBe('winter');
    expect(seasonForMonth(3)).toBe('spring');
    expect(seasonForMonth(6)).toBe('summer');
    expect(seasonForMonth(9)).toBe('autumn');
    expect(seasonForMonth(11)).toBe('autumn');
  });

  it('a known day maps to its season and junk reads as spring', () => {
    expect(seasonOfDay(1)).toBe('winter');
    expect(seasonForMonth(99)).toBe('spring');
    expect(seasonOfDay(Number.NaN)).toBe('winter');
  });
});

describe('the climate comes from the map (§2, owner answer: a small per-map table)', () => {
  it('reads the built-in maps and falls back to temperate', () => {
    expect(climateForMap('coral-bay')).toBe('tropical');
    expect(climateForMap('twin-lakes')).toBe('cold');
    expect(climateForMap('green-valley')).toBe('temperate');
    // A custom map, or none at all, is temperate.
    expect(climateForMap(undefined)).toBe('temperate');
    expect(climateForMap('my-own-map')).toBe('temperate');
  });

  it('a new world makes its own weather from its map', () => {
    const world = flatWorld();
    expect(world.weather).toBeNull();
    const weather = weatherOf(world, 1);
    expect(world.weather).toBe(weather);
    expect(weather.climate).toBe(climateForMap(world.meta.mapId));
    expect(weather.state).toBe('clear');
    expect(weather.auto).toBe(true);
  });
});

describe('the weather roll (§2, §20)', () => {
  it('only rolls states the climate allows, and never snow in the tropics', () => {
    for (let seed = 1; seed < 60; seed += 1) {
      const tropical = rollWeather(state({ climate: 'tropical', seed, season: 'winter' }));
      expect(tropical.state).not.toBe('snow');
      expect(WEATHER_STATES).toContain(tropical.state);
    }
  });

  // Since 2026-12-29 snow is planned in spells (below); a roll never brings a single odd day of it.
  it('a roll never brings snow, in any season', () => {
    for (const season of SEASONS) {
      for (let seed = 1; seed < 80; seed += 1) expect(rollWeather(state({ climate: 'cold', seed, season })).state).not.toBe('snow');
    }
  });

  it('spring has more rain, autumn more storms and fog, and summer more sun and no fog', () => {
    const share = (season: Season, id: WeatherId) => {
      let hits = 0;
      for (let seed = 1; seed <= 3000; seed += 1) if (rollWeather(state({ seed: seed * 7919, season })).state === id) hits += 1;
      return hits / 3000;
    };
    expect(share('spring', 'rain')).toBeGreaterThan(share('winter', 'rain') * 1.3);
    expect(share('autumn', 'storm')).toBeGreaterThan(share('winter', 'storm') * 1.2);
    expect(share('autumn', 'fog')).toBeGreaterThan(share('winter', 'fog') * 1.5);
    expect(share('summer', 'clear')).toBeGreaterThan(share('winter', 'clear') * 1.2);
    expect(share('summer', 'fog')).toBe(0);
  });

  it('waits 6 to 24 game hours, and the same seed gives the same roll', () => {
    const first = rollWeather(state({ seed: 42 }));
    const again = rollWeather(state({ seed: 42 }));
    expect(again).toEqual(first);
    expect(first.hoursLeft).toBeGreaterThanOrEqual(6);
    expect(first.hoursLeft).toBeLessThanOrEqual(24);
    expect(first.seed).not.toBe(42);
  });
});

describe('the approved effects table (§19)', () => {
  it('matches every row exactly', () => {
    const expected = {
      clear: { solar: 1.0, wind: 1.0, traffic: 1.0, pollution: 1.0, tourism: 1.0, fire: 1.0, heating: 1.0 },
      cloudy: { solar: 0.5, wind: 1.0, traffic: 1.0, pollution: 1.0, tourism: 1.0, fire: 1.0, heating: 1.0 },
      rain: { solar: 0.3, wind: 1.1, traffic: 0.95, pollution: 0.5, tourism: 1.0, fire: 1.0, heating: 1.0 },
      snow: { solar: 0.2, wind: 1.0, traffic: 0.8, pollution: 1.0, tourism: 1.0, fire: 1.0, heating: 1.1 },
      fog: { solar: 0.4, wind: 0.6, traffic: 0.9, pollution: 1.0, tourism: 0.9, fire: 1.0, heating: 1.0 },
      storm: { solar: 0.1, wind: 1.4, traffic: 0.85, pollution: 1.0, tourism: 1.0, fire: 0.5, heating: 1.0 },
    } as const;
    for (const id of WEATHER_STATES) {
      // Spring and autumn add nothing of their own, so the table shows as it is.
      expect(weatherEffectsOf(state({ state: id, season: 'spring' }))).toEqual(expected[id]);
      expect(weatherEffectsOf(state({ state: id, season: 'autumn' }))).toEqual(expected[id]);
    }
  });

  it('summer brings more sun and visitors, winter a low sun', () => {
    expect(weatherEffectsOf(state({ season: 'summer' }))).toMatchObject({ solar: 1.1, tourism: 1.1, heating: 1 });
    expect(weatherEffectsOf(state({ season: 'winter' }))).toMatchObject({ solar: 0.85, tourism: 1, heating: 1 });
  });

  it('the cosmetics switch leaves every multiplier at 1', () => {
    for (const id of WEATHER_STATES) {
      expect(weatherEffectsOf(state({ state: id, cosmetic: true }))).toEqual({
        solar: 1,
        wind: 1,
        traffic: 1,
        pollution: 1,
        tourism: 1,
        fire: 1,
        heating: 1,
      });
    }
  });
});

describe('the day tick (§20, owner answer: the roll follows the calendar)', () => {
  it('moves to the new season when the month turns', () => {
    const world = flatWorld();
    world.weather = defaultWeather('temperate', 1);
    expect(world.weather.season).toBe('winter');
    const changes = advanceWeatherDays(world, 100, 100);
    expect(world.weather.season).toBe(seasonOfDay(100));
    expect(world.weather.season).not.toBe('winter');
    expect(changes.some((change) => change.newSeason)).toBe(true);
  });

  // Until 2026-12-29 a skipped week rolled once; now each day is worked out, so a shown forecast comes true.
  it('rolls when the hours run out, and once for each day of a week skipped at once', () => {
    const world = flatWorld();
    world.weather = state({ season: seasonOfDay(1), hoursLeft: 6, auto: true, seed: 3 });
    const changes = advanceWeatherDays(world, 1, 1);
    expect(changes).toHaveLength(1);
    expect(changes[0].newSeason).toBe(false);
    expect(world.weather.hoursLeft).toBeGreaterThanOrEqual(6);

    const skipped = flatWorld();
    skipped.weather = state({ hoursLeft: 6, auto: true, seed: 3 });
    const many = advanceWeatherDays(skipped, 7, 7);
    expect(many.filter((change) => !change.newSeason)).toHaveLength(7);
  });

  it('does nothing on its own while auto is off', () => {
    const world = flatWorld();
    world.weather = state({ hoursLeft: 6, auto: false, state: 'rain' });
    advanceWeatherDays(world, 3, 3);
    expect(world.weather.state).toBe('rain');
    expect(world.weather.hoursLeft).toBe(6);
  });

  it('the player can set the season, the weather and the two switches', () => {
    const world = flatWorld();
    weatherOf(world, 1);
    setSeason(world, 'autumn');
    setWeatherState(world, 'snow');
    setWeatherAuto(world, false);
    setWeatherCosmetic(world, true);
    expect(world.weather).toMatchObject({ season: 'autumn', state: 'snow', auto: false, cosmetic: true });
    // Junk is ignored rather than saved.
    setSeason(world, 'monsoon' as never);
    setWeatherState(world, 'hail' as never);
    expect(world.weather).toMatchObject({ season: 'autumn', state: 'snow' });
    expect(SEASONS).toHaveLength(4);
  });
});

describe('the weather saves and loads (§10)', () => {
  it('round-trips every field', () => {
    const world = flatWorld();
    world.weather = state({ season: 'winter', state: 'fog', auto: false, climate: 'cold', hoursLeft: 19, seed: 99, cosmetic: true });
    const saved = weatherToSave(world);
    const loaded = flatWorld();
    applySavedWeather(loaded, saved, 1);
    expect(weatherToSave(loaded)).toEqual(saved);
  });

  it('repairs junk: an unknown state becomes clear and a missing block is simply absent', () => {
    const world = flatWorld();
    applySavedWeather(world, { state: 'hail', season: 'monsoon', climate: 'lunar', hoursLeft: 'soon', seed: -4, auto: 'yes' }, 1);
    // A non-boolean auto keeps the approved default (on); the rest is repaired field by field.
    expect(world.weather).toMatchObject({ state: 'clear', climate: 'temperate', seed: 4, auto: true });
    applySavedWeather(world, null, 1);
    expect(world.weather).toBeNull();
  });
});
