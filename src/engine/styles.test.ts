import { describe, expect, it } from 'vitest';
import {
  NEUTRAL_STYLE,
  resetStyleFallbackLog,
  STYLE_LADDER,
  STYLES,
  styleById,
  styleBuildingDef,
  styleChoices,
  styleFallbackLog,
  styleFurniture,
  styleLandmarks,
  styleLook,
  styleOrNeutral,
  styleRefusal,
  styleUnlocked,
  styleUnlockResidents,
  type StyleDef,
} from './styles';

const CATEGORIES = ['housing', 'shop', 'office', 'industry'] as const;
const CLASSIC = { mode: 'classic' as const, residents: 0, unlocked: [] as string[] };
const SANDBOX = { mode: 'sandbox' as const, residents: 0, unlocked: [] as string[] };

/** A pen with a gate, so the lock rules can be proved with the numbers the data will use. */
function gatedStyle(unlockResidents: number): StyleDef {
  return { ...STYLES[0], id: 'test-late', nameKey: 'styles.gardenCity.name', descKey: 'styles.gardenCity.desc', unlockResidents };
}

describe('city styles — content', () => {
  it('ships the four approved looks, all free at the start', () => {
    expect(STYLES.map((style) => style.id)).toEqual([
      'american-hometown',
      'garden-city',
      'lankan-fort-town',
      'tropical-coast',
    ]);
    expect(STYLES.every((style) => styleUnlockResidents(style) === 0)).toBe(true);
    expect(STYLE_LADDER).toEqual({ freeAtStart: 4, stepResidents: 2000 });
  });

  it('gives every shipped style a look for every building category (no fallback)', () => {
    resetStyleFallbackLog();
    for (const style of STYLES) {
      for (const category of CATEGORIES) {
        const { def, fellBack } = styleBuildingDef(style.id, category);
        expect(fellBack, `${style.id} ${category}`).toBe(false);
        expect(def?.wallColor).toMatch(/^#[0-9a-f]{6}$/i);
        expect(def?.nameKey).toBeTruthy();
      }
    }
    expect(styleFallbackLog()).toHaveLength(0);
  });

  it('gives every style its own palette, roof kit and street furniture', () => {
    for (const style of STYLES) {
      expect(style.palette.accent).toMatch(/^#[0-9a-f]{6}$/i);
      expect(style.roofKit.shape).toBeTruthy();
      expect(style.streetFurniture.length).toBeGreaterThan(0);
      expect(styleLandmarks(style.id).length).toBeGreaterThan(0);
      expect(styleFurniture(style.id)).toBe(style.streetFurniture);
    }
  });

  it('answers an unknown style id with the neutral look', () => {
    expect(styleById('not-a-style')).toBeUndefined();
    expect(styleOrNeutral('not-a-style')).toBe(NEUTRAL_STYLE);
    expect(styleOrNeutral(null)).toBe(NEUTRAL_STYLE);
    expect(styleNameOf('not-a-style')).toBe(NEUTRAL_STYLE.nameKey);
  });
});

function styleNameOf(id: string): string {
  return styleOrNeutral(id).nameKey;
}

describe('city styles — the unlock ladder', () => {
  it('free styles are open in Classic and in Sandbox', () => {
    expect(styleUnlocked(STYLES[0], CLASSIC)).toBe(true);
    expect(styleUnlocked(STYLES[0], SANDBOX)).toBe(true);
    expect(styleRefusal(STYLES[0], CLASSIC)).toBeNull();
  });

  it('a gated pen is locked below its number and open at it', () => {
    const pen = gatedStyle(2000);
    expect(styleUnlocked(pen, { ...CLASSIC, residents: 1999 })).toBe(false);
    expect(styleUnlocked(pen, { ...CLASSIC, residents: 2000 })).toBe(true);
  });

  it('gives msg.lock.style with the resident number', () => {
    const pen = gatedStyle(4000);
    expect(styleRefusal(pen, CLASSIC)).toEqual({ reasonKey: 'msg.lock.style', reasonVars: { n: 4000 } });
  });

  it('stays open once earned, even if the city shrinks', () => {
    const pen = gatedStyle(4000);
    expect(styleUnlocked(pen, { ...CLASSIC, residents: 10, unlocked: ['style:test-late'] })).toBe(true);
  });

  it('is always open in Sandbox', () => {
    expect(styleUnlocked(gatedStyle(20000), SANDBOX)).toBe(true);
  });

  it('lists every pen with its lock answer for the panel', () => {
    const choices = styleChoices(CLASSIC);
    expect(choices).toHaveLength(STYLES.length);
    expect(choices.every((choice) => choice.locked === false)).toBe(true);
    expect(choices[0].unlockResidents).toBe(0);
  });
});

describe('city styles — fallback and looks', () => {
  it('falls back to neutral and logs once when a style has no row for a category', () => {
    resetStyleFallbackLog();
    const first = styleBuildingDef('american-hometown', 'airport');
    expect(first.fellBack).toBe(true);
    expect(first.style).toBe(NEUTRAL_STYLE);
    styleBuildingDef('american-hometown', 'airport');
    expect(styleFallbackLog()).toEqual(['american-hometown:airport']);
  });

  it('reads a different wall colour per style for the same building kind', () => {
    const hometown = styleLook('american-hometown', 'homes');
    const coast = styleLook('tropical-coast', 'homes');
    expect(hometown.wall).not.toBe(coast.wall);
    for (const style of STYLES) {
      for (const type of ['homes', 'shops', 'offices', 'industry']) {
        const look = styleLook(style.id, type);
        expect(look.wall).toMatch(/^#[0-9a-f]{6}$/i);
        expect(look.roof).toMatch(/^#[0-9a-f]{6}$/i);
        expect(look.accent).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
  });

  it('gives a style-less building the neutral palette rather than a crash', () => {
    expect(styleLook('', 'homes').wall).toBe(NEUTRAL_STYLE.facadeKit.wallColor);
  });
});
