import { describe, expect, it } from 'vitest';
import { CAR_COLOURS } from './engine/explore';
import { DEFAULT_EXPLORE, EXPLORE_KEY, loadExplorePrefs, normalizeExplore, saveExplorePrefs } from './explorePrefs';

function memory(): Pick<Storage, 'getItem' | 'setItem'> & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) };
}

describe('explore preferences (drive-mode.md §10)', () => {
  it('starts with the sedan and the first colour', () => {
    expect(loadExplorePrefs(memory())).toEqual(DEFAULT_EXPLORE);
    expect(DEFAULT_EXPLORE.carId).toBe('sedan');
  });

  it('remembers the last car, colour, look and the two comfort options', () => {
    const storage = memory();
    saveExplorePrefs({ carId: 'sports', colour: CAR_COLOURS[3], look: 2, comfort: true, assist: true }, storage);
    expect(loadExplorePrefs(storage)).toEqual({ carId: 'sports', colour: CAR_COLOURS[3], look: 2, comfort: true, assist: true });
  });

  it('repairs junk: an unknown car, a colour off the palette, a bad look', () => {
    expect(normalizeExplore({ carId: 'tank', colour: 12345, look: 99, comfort: 'yes', assist: 1 })).toEqual(DEFAULT_EXPLORE);
    expect(normalizeExplore(null)).toEqual(DEFAULT_EXPLORE);
  });

  it('survives broken storage and broken JSON', () => {
    const storage = memory();
    storage.data.set(EXPLORE_KEY, '{nope');
    expect(loadExplorePrefs(storage)).toEqual(DEFAULT_EXPLORE);
    expect(loadExplorePrefs(null)).toEqual(DEFAULT_EXPLORE);
    expect(() => saveExplorePrefs(DEFAULT_EXPLORE, null)).not.toThrow();
  });
});
