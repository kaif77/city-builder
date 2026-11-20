import { describe, expect, it } from 'vitest';
import zonesData from '../data/zones.json';
import { COLOR_MODES, COLOR_MODE_LABEL_KEYS, isColorMode, overlayColors, zoneColor } from './colorBlind';

describe('colour-blind palettes (accessibility.md §2 and §17)', () => {
  it('offers the four modes the spec lists', () => {
    expect(COLOR_MODES).toEqual(['normal', 'protan', 'deutan', 'tritan']);
    expect(isColorMode('tritan')).toBe(true);
    expect(isColorMode('greyscale')).toBe(false);
    expect(isColorMode(undefined)).toBe(false);
  });

  it('keeps the data colour in normal mode', () => {
    for (const type of zonesData.types) {
      expect(zoneColor('normal', type.id, type.color)).toBe(type.color);
    }
  });

  it('gives every mode four distinct zone colours that do not reuse the normal fill', () => {
    for (const mode of COLOR_MODES) {
      const colours = zonesData.types.map((type) => zoneColor(mode, type.id, type.color));
      expect(new Set(colours).size, mode).toBe(zonesData.types.length);
      if (mode !== 'normal') {
        for (const [index, type] of zonesData.types.entries()) {
          expect(colours[index]).not.toBe(type.color);
        }
      }
    }
  });

  it('keeps ok, warning and problem apart in every mode', () => {
    for (const mode of COLOR_MODES) {
      const { ok, warn, bad } = overlayColors(mode);
      expect(new Set([ok, warn, bad]).size, mode).toBe(3);
    }
    // The normal mode still uses the theme's own green / amber / red.
    expect(overlayColors('normal')).toEqual({ ok: '#2fbf62', warn: '#d9a227', bad: '#e0453f' });
  });

  it('falls back to the data colour for an unknown zone type', () => {
    expect(zoneColor('deutan', 'moonbase', '#123456')).toBe('#123456');
  });

  it('has a label key for every mode', () => {
    for (const mode of COLOR_MODES) expect(COLOR_MODE_LABEL_KEYS[mode]).toMatch(/^settings\.color/);
  });
});
