import { describe, expect, it, vi } from 'vitest';
import { UI_SCALE_MAX, UI_SCALE_MIN, applyUiScale, clampUiScale, loadPreferences, savePreferences } from './prefs';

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
  it('defaults to English, 100% scale and no graphics choice yet', () => {
    expect(loadPreferences(memoryStorage())).toEqual({ language: 'en', uiScale: 100, graphics: null });
  });

  it('saves and reloads the language, the scale and the graphics preset', () => {
    const storage = memoryStorage();
    savePreferences({ language: 'en', uiScale: 110, graphics: 'medium' }, storage);
    expect(loadPreferences(storage)).toEqual({ language: 'en', uiScale: 110, graphics: 'medium' });
  });

  it('falls back to English when a stored language is not enabled yet', () => {
    const storage = memoryStorage({
      'terra-nova.preferences': JSON.stringify({ language: 'ta', uiScale: 100 }),
    });
    expect(loadPreferences(storage).language).toBe('en');
  });

  it('ignores an unknown language, clamps the scale and drops an unknown preset', () => {
    const storage = memoryStorage({
      'terra-nova.preferences': JSON.stringify({ language: 'xx', uiScale: 400, graphics: 'ultra' }),
    });
    const prefs = loadPreferences(storage);
    expect(prefs.language).toBe('en');
    expect(prefs.uiScale).toBe(UI_SCALE_MAX);
    expect(prefs.graphics).toBeNull();
  });

  it('keeps the scale on its 5% steps and inside 85-130', () => {
    expect(clampUiScale(112)).toBe(110);
    expect(clampUiScale(113)).toBe(115);
    expect(clampUiScale(10)).toBe(UI_SCALE_MIN);
    expect(clampUiScale(300)).toBe(UI_SCALE_MAX);
    expect(clampUiScale(Number.NaN)).toBe(100);
  });

  it('applies the scale as a root multiplier the stylesheet reads', () => {
    const setProperty = vi.fn();
    applyUiScale(115, { style: { setProperty } } as unknown as Pick<HTMLElement, 'style'>);
    expect(setProperty).toHaveBeenCalledWith('--ui-scale', '1.15');
  });

  it('survives corrupt storage', () => {
    const storage = memoryStorage({ 'terra-nova.preferences': '{oops' });
    expect(loadPreferences(storage).language).toBe('en');
  });
});
