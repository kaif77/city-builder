import { describe, expect, it } from 'vitest';
import { loadPreferences, savePreferences } from './prefs';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value;
    },
    dump: () => data,
  };
}

describe('preferences', () => {
  it('defaults to English and 100% scale', () => {
    expect(loadPreferences(memoryStorage())).toEqual({ language: 'en', uiScale: 100 });
  });

  it('saves and reloads the chosen language', () => {
    const storage = memoryStorage();
    savePreferences({ language: 'ta', uiScale: 100 }, storage);
    expect(loadPreferences(storage).language).toBe('ta');
  });

  it('ignores an unknown language and clamps the scale', () => {
    const storage = memoryStorage({
      'terra-nova.preferences': JSON.stringify({ language: 'xx', uiScale: 400 }),
    });
    const prefs = loadPreferences(storage);
    expect(prefs.language).toBe('en');
    expect(prefs.uiScale).toBe(130);
  });

  it('survives corrupt storage', () => {
    const storage = memoryStorage({ 'terra-nova.preferences': '{oops' });
    expect(loadPreferences(storage).language).toBe('en');
  });
});
