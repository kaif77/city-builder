import { describe, expect, it, vi } from 'vitest';
import { UI_SCALE_MAX, UI_SCALE_MIN, applyUiScale, clampUiScale, loadPreferences, savePreferences } from './prefs';
import { DEFAULT_KEYMAP } from './ui/keymap';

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
  it('defaults to English, 100% scale, no graphics choice yet and the spec audio levels', () => {
    expect(loadPreferences(memoryStorage())).toEqual({
      language: 'en',
      uiScale: 100,
      graphics: null,
      audio: { master: 100, music: 70, effects: 100, ambience: 80, muted: false },
      colorMode: 'normal',
      keymap: DEFAULT_KEYMAP,
      reducedMotion: false,
      showFps: false,
      autoDropFps: true,
      slowForWarnings: false,
      smokeHaze: true,
    });
  });

  it('saves and reloads the language, the scale, the graphics preset and the audio levels', () => {
    const storage = memoryStorage();
    const audio = { master: 90, music: 40, effects: 100, ambience: 0, muted: true };
    const keymap = { ...DEFAULT_KEYMAP, 'tools.roads': '8', 'tools.parks': 't' };
    savePreferences(
      {
        language: 'en',
        uiScale: 110,
        graphics: 'medium',
        audio,
        colorMode: 'deutan',
        keymap,
        reducedMotion: true,
        showFps: true,
        autoDropFps: false,
        slowForWarnings: true,
        smokeHaze: false,
      },
      storage,
    );
    expect(loadPreferences(storage)).toEqual({
      language: 'en',
      uiScale: 110,
      graphics: 'medium',
      audio,
      colorMode: 'deutan',
      keymap,
      reducedMotion: true,
      showFps: true,
      autoDropFps: false,
      slowForWarnings: true,
      smokeHaze: false,
    });
  });

  it('keeps the smoke haze on for a file written before it existed, and remembers a no', () => {
    expect(loadPreferences(memoryStorage({ 'terra-nova.preferences': '{"language":"en"}' })).smokeHaze).toBe(true);
    expect(loadPreferences(memoryStorage({ 'terra-nova.preferences': '{"smokeHaze":false}' })).smokeHaze).toBe(false);
  });

  it('keeps the auto-drop on for a file written before it existed, and remembers a no', () => {
    const old = memoryStorage({ 'terra-nova.preferences': JSON.stringify({ language: 'en', uiScale: 100 }) });
    expect(loadPreferences(old).autoDropFps).toBe(true);
    expect(loadPreferences(old).showFps).toBe(false);
    const off = loadPreferences(
      memoryStorage({ 'terra-nova.preferences': JSON.stringify({ autoDropFps: false, showFps: true }) }),
    );
    expect(off.autoDropFps).toBe(false);
    expect(off.showFps).toBe(true);
  });

  it('repairs stored audio levels instead of trusting them', () => {
    const storage = memoryStorage({
      'terra-nova.preferences': JSON.stringify({ audio: { master: 500, effects: 'loud', muted: true } }),
    });
    const prefs = loadPreferences(storage);
    expect(prefs.audio.master).toBe(100);
    expect(prefs.audio.effects).toBe(100);
    expect(prefs.audio.music).toBe(70);
    expect(prefs.audio.muted).toBe(true);
  });

  it('repairs an unknown colour mode and a broken key map', () => {
    const storage = memoryStorage({
      'terra-nova.preferences': JSON.stringify({ colorMode: 'sepia', keymap: 'roads' }),
    });
    const prefs = loadPreferences(storage);
    expect(prefs.colorMode).toBe('normal');
    expect(prefs.keymap).toEqual(DEFAULT_KEYMAP);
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

  it('reduced motion follows the computer until the player chooses', () => {
    const before = globalThis.matchMedia;
    globalThis.matchMedia = (() => ({ matches: true })) as unknown as typeof matchMedia;
    try {
      expect(loadPreferences(memoryStorage({})).reducedMotion).toBe(true);
      expect(loadPreferences(memoryStorage({ 'terra-nova.preferences': '{"language":"en"}' })).reducedMotion).toBe(true);
      expect(loadPreferences(memoryStorage({ 'terra-nova.preferences': '{"reducedMotion":false}' })).reducedMotion).toBe(false);
    } finally {
      globalThis.matchMedia = before;
    }
  });
});
