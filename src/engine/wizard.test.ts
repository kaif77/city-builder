import { describe, expect, it } from 'vitest';
import { createBlankMap } from './mapEditor';
import en from '../i18n/locales/en.json';
import {
  DEFAULT_STYLE_ID,
  MAP_SUMMARIES,
  MODES,
  START_YEAR_MAX,
  START_YEAR_MIN,
  clampStartYear,
  defaultNameKeys,
  defaultWizardState,
  mapLock,
  nextStep,
  previousStep,
  setCustomMap,
  setMap,
  sizeOptions,
  sizesOf,
  startMoneyForMode,
  storageHasRoom,
  toNewCityConfig,
  validateCityName,
  type WizardState,
} from './wizard';

const named = (state: WizardState, cityName = 'Maple Bend'): WizardState => ({ ...state, cityName });

function lookup(key: string): unknown {
  return key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], en);
}

describe('wizard defaults', () => {
  it('starts on step 1 with the first map, its first size, American Hometown, Classic, 1950', () => {
    const state = defaultWizardState();
    expect(state).toMatchObject({
      step: 1,
      mapId: 'green-valley',
      size: 128,
      styleId: DEFAULT_STYLE_ID,
      mode: 'classic',
      difficulty: 'casual',
      startYear: 1950,
    });
    expect(DEFAULT_STYLE_ID).toBe('american-hometown');
  });

  it('the default name comes from our own word lists', () => {
    for (const map of MAP_SUMMARIES) {
      const { prefixKey, suffixKey } = defaultNameKeys(map.id);
      expect(typeof lookup(prefixKey)).toBe('string');
      expect(typeof lookup(suffixKey)).toBe('string');
    }
  });

  it('modes: Sandbox ∞, Classic 100,000, Tough 50,000', () => {
    expect(startMoneyForMode('sandbox')).toBeNull();
    expect(startMoneyForMode('classic')).toBe(100000);
    expect(startMoneyForMode('tough')).toBe(50000);
    expect(MODES.tough.buildCostMult).toBe(1.25);
    expect(MODES.sandbox.unlockAll).toBe(true);
  });
});

describe('validation (maps-new-city aspect 3)', () => {
  it('an empty name shows msg.city.nameEmpty', () => {
    expect(validateCityName('')).toEqual({ ok: false, reasonKey: 'msg.city.nameEmpty' });
    expect(validateCityName('    ')).toEqual({ ok: false, reasonKey: 'msg.city.nameEmpty' });
    const result = nextStep({ ...defaultWizardState(), step: 2 });
    expect(result.errorKey).toBe('msg.city.nameEmpty');
    expect(result.state.step).toBe(2);
  });

  it('a 33-character name shows msg.city.nameLong; 32 is fine; 1 is fine', () => {
    expect(validateCityName('a'.repeat(33))).toEqual({ ok: false, reasonKey: 'msg.city.nameLong', vars: { max: 32 } });
    expect(validateCityName('a'.repeat(32)).ok).toBe(true);
    expect(validateCityName('Q').ok).toBe(true);
    const result = nextStep({ ...named(defaultWizardState(), 'x'.repeat(33)), step: 2 });
    expect(result.errorKey).toBe('msg.city.nameLong');
  });

  it('counts letters, not bytes (accented and other scripts)', () => {
    expect(validateCityName('é'.repeat(32)).ok).toBe(true);
    expect(validateCityName('é'.repeat(33)).ok).toBe(false);
  });

  it('only offers the sizes a map has (Twin Lakes has no 384)', () => {
    expect(sizeOptions('twin-lakes')).toEqual([128, 256]);
    const state = { ...named(setMap(defaultWizardState(), 'twin-lakes')), step: 2 as const, size: 384 };
    expect(nextStep(state).errorKey).toBe('msg.wizard.sizeNotOffered');
  });

  it('a locked map (Scenarios only) cannot be picked', () => {
    const maps = [{ id: 'secret', sizes: [128], seed: 1, lockedBy: 'Harbour Rescue' }];
    expect(mapLock(maps[0])).toEqual({ ok: false, reasonKey: 'msg.lock.scenario', vars: { scenario: 'Harbour Rescue' } });
    const result = nextStep({ ...defaultWizardState(), mapId: 'secret' }, maps);
    expect(result.errorKey).toBe('msg.lock.scenario');
    expect(result.state.step).toBe(1);
    expect(MAP_SUMMARIES.every((map) => mapLock(map) === null)).toBe(true);
  });

  it('a full browser storage blocks Build here', () => {
    expect(storageHasRoom({ usage: 100, quota: 100 })).toBe(false);
    expect(storageHasRoom({ usage: 10, quota: 100 })).toBe(true);
    expect(storageHasRoom(null)).toBe(true);
  });

  it('start year stays within 1900–2000', () => {
    expect(clampStartYear(1850)).toBe(START_YEAR_MIN);
    expect(clampStartYear(2050)).toBe(START_YEAR_MAX);
    expect(clampStartYear(1975.4)).toBe(1975);
    expect(clampStartYear(Number.NaN)).toBe(1950);
  });
});

describe('wizard lifecycle (maps-new-city aspect 20)', () => {
  it('Step1 → Step2 when a map is chosen', () => {
    const result = nextStep(setMap(defaultWizardState(), 'coral-bay'));
    expect(result.errorKey).toBeUndefined();
    expect(result.state.step).toBe(2);
    expect(result.state.mapId).toBe('coral-bay');
  });

  it('Step2 → Step3 when the name is valid', () => {
    const result = nextStep({ ...named(defaultWizardState()), step: 2 });
    expect(result.state.step).toBe(3);
  });

  it('Back steps through the wizard and never below step 1', () => {
    const three: WizardState = { ...named(defaultWizardState()), step: 3 };
    expect(previousStep(three).step).toBe(2);
    expect(previousStep(previousStep(three)).step).toBe(1);
    expect(previousStep(previousStep(previousStep(three))).step).toBe(1);
  });

  it('changing the map resets the size to one that map offers', () => {
    const state = { ...setMap(defaultWizardState(), 'coral-bay'), size: 384 };
    expect(setMap(state, 'twin-lakes').size).toBe(128);
  });

  it('keeps a chosen size when going back and forward', () => {
    const state: WizardState = { ...named(defaultWizardState()), step: 1, size: 256 };
    expect(nextStep(state).state.size).toBe(256);
  });

  it('Step3 → Loading hands over a clean config', () => {
    const config = toNewCityConfig({ ...named(defaultWizardState(), '  Maple Bend  '), step: 3, startYear: 1999.6 });
    expect(config).toEqual({
      mapId: 'green-valley',
      size: 128,
      cityName: 'Maple Bend',
      styleId: 'american-hometown',
      mode: 'classic',
      difficulty: 'casual',
      startYear: 2000,
    });
  });
});

describe("a city on a player's own map (map-editor.md §7)", () => {
  const map = createBlankMap({ name: 'Field', size: 256, now: '2026-11-19T00:00:00.000Z' });

  it("offers exactly the map's own size, never the built-in list", () => {
    expect(sizesOf({ mapId: map.id, customMap: map })).toEqual([256]);
    expect(sizesOf({ mapId: 'green-valley' })).toEqual(sizeOptions('green-valley'));
  });

  it('picks the map, its size and its picture in one move', () => {
    const state = setCustomMap(defaultWizardState(), map, 'data:image/png;base64,xx');
    expect(state.mapId).toBe(map.id);
    expect(state.size).toBe(256);
    expect(state.customThumbnail).toBe('data:image/png;base64,xx');
  });

  it('leaves the map step without asking the built-in list about the map', () => {
    const result = nextStep(setCustomMap(defaultWizardState(), map));
    expect(result.errorKey).toBeUndefined();
    expect(result.state.step).toBe(2);
    expect(result.state.size).toBe(256);
  });

  it('sends the map itself with the city config, and drops it when a built-in is picked', () => {
    const picked = setCustomMap(defaultWizardState(), map);
    const config = toNewCityConfig({ ...picked, cityName: 'Field City' });
    expect(config.customMap).toBe(map);
    expect(config.size).toBe(256);
    expect(setMap(picked, 'green-valley').customMap).toBeUndefined();
  });
});
