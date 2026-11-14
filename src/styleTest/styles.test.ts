import { describe, expect, it, vi } from 'vitest';
import en from '../i18n/locales/en.json';
import {
  blockLayout,
  buildingDefFor,
  furnitureFor,
  getStyles,
  landmarkFor,
  neutralStyle,
  styleById,
  styleOrNeutral,
  stylesFile,
  validateStylesFile,
  type StyleDef,
  type StylesFile,
} from './styles';

function hasKey(key: string): boolean {
  const value = key.split('.').reduce<unknown>((current, part) => {
    if (current && typeof current === 'object') return (current as Record<string, unknown>)[part];
    return undefined;
  }, en);
  return value !== undefined;
}

function cloneFile(): StylesFile {
  return JSON.parse(JSON.stringify(stylesFile)) as StylesFile;
}

function cloneStyle(style: StyleDef): StyleDef {
  return JSON.parse(JSON.stringify(style)) as StyleDef;
}

describe('city style data (Phase 0.5 look slice)', () => {
  it('ships American Hometown first (main look), then the three earlier looks as extras', () => {
    expect(getStyles().map((style) => style.id)).toEqual([
      'american-hometown',
      'garden-city',
      'lankan-fort-town',
      'tropical-coast',
    ]);
  });

  it('passes the full data-shape check', () => {
    expect(validateStylesFile(stylesFile)).toEqual([]);
  });

  it('has English names, descriptions and landmark names for every style', () => {
    for (const style of getStyles()) {
      expect(hasKey(style.nameKey), style.nameKey).toBe(true);
      expect(hasKey(style.descKey), style.descKey).toBe(true);
      for (const landmark of style.landmarks) {
        expect(hasKey(landmark.nameKey), landmark.nameKey).toBe(true);
      }
    }
  });

  it('supplies every block building for every style, so no fallback is needed', () => {
    for (const style of getStyles()) {
      const warn = vi.fn();
      for (const building of blockLayout.buildings) {
        const result = buildingDefFor(style, building.id, { warn });
        expect(result.fallback, `${style.id}/${building.id}`).toBe(false);
        expect(result.def?.category).toBe(building.category);
      }
      expect(warn).not.toHaveBeenCalled();
    }
  });

  it('supplies every street-furniture kind for every style', () => {
    for (const style of getStyles()) {
      const warn = vi.fn();
      for (const kind of new Set(blockLayout.furniture.map((item) => item.kind))) {
        const result = furnitureFor(style, kind, { warn });
        expect(result.fallback, `${style.id}/${kind}`).toBe(false);
      }
      expect(warn).not.toHaveBeenCalled();
    }
  });

  it('gives every style a landmark that fits the shared landmark plot', () => {
    for (const style of getStyles()) {
      const landmark = landmarkFor(style);
      expect(landmark, style.id).not.toBeNull();
      expect(landmark?.footprint).toEqual({ w: blockLayout.landmark.w, d: blockLayout.landmark.d });
    }
  });

  it('keeps all four looks clearly different from one another', () => {
    const styles = getStyles();
    for (let left = 0; left < styles.length; left += 1) {
      for (let right = left + 1; right < styles.length; right += 1) {
        const a = styles[left];
        const b = styles[right];
        expect(a.palette.ground).not.toBe(b.palette.ground);
        expect(a.palette.sky).not.toBe(b.palette.sky);
        expect(a.palette.road).not.toBe(b.palette.road);
        expect(a.roofKit.color).not.toBe(b.roofKit.color);
        expect(a.roofKit.shape).not.toBe(b.roofKit.shape);
        expect(a.facadeKit.wallColor).not.toBe(b.facadeKit.wallColor);
        expect(a.facadeKit.shape).not.toBe(b.facadeKit.shape);
        expect(a.landmarks[0]?.kind).not.toBe(b.landmarks[0]?.kind);
      }
    }

    const furnitureShapes = getStyles().map((style) =>
      style.streetFurniture.map((item) => `${item.kind}:${item.shape}`).join('|'),
    );
    expect(new Set(furnitureShapes).size).toBe(furnitureShapes.length);
  });

  it('starts all four styles unlocked (the real unlock ladder is Phase 13)', () => {
    for (const style of getStyles()) {
      expect(style.unlock).toEqual({ mode: 'start', population: 0 });
    }
  });

  it('uses the neutral look and logs a warning when a model is missing', () => {
    const broken = cloneStyle(getStyles()[0]);
    broken.buildingDefs = [];
    const warn = vi.fn();
    const result = buildingDefFor(broken, 'home-a', { warn });
    expect(result.fallback).toBe(true);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('no model for "home-a"'));
  });

  it('uses the neutral street furniture and logs a warning when a kind is missing', () => {
    const broken = cloneStyle(getStyles()[1]);
    broken.streetFurniture = [];
    const warn = vi.fn();
    const result = furnitureFor(broken, 'lamp', { warn });
    expect(result.fallback).toBe(true);
    expect(result.def).toEqual(neutralStyle.streetFurniture.find((item) => item.kind === 'lamp'));
    expect(warn).toHaveBeenCalled();
  });

  it('returns the neutral style for an unknown id', () => {
    expect(styleById('not-a-style')).toBeUndefined();
    expect(styleOrNeutral('not-a-style')).toBe(neutralStyle);
  });

  it('has the locked-style message from the spec', () => {
    expect(hasKey('msg.lock.style')).toBe(true);
    expect(en.msg.lock.style).toBe('This style unlocks at {n} residents.');
  });

  it('reports duplicate ids, missing models and bad colours', () => {
    const file = cloneFile();
    file.styles[1].id = file.styles[0].id;
    file.styles[0].buildingDefs = file.styles[0].buildingDefs.filter((def) => def.id !== 'shop');
    file.styles[2].palette.ground = 'green';
    const errors = validateStylesFile(file);
    expect(errors.some((error) => error.includes('duplicate'))).toBe(true);
    expect(errors.some((error) => error.includes('missing "shop"'))).toBe(true);
    expect(errors.some((error) => error.includes('palette.ground'))).toBe(true);
  });
});
