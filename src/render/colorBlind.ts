/**
 * Colour-blind safe palettes (accessibility.md §2, approved 2026-11-19). The modes change only
 * the things the spec names — zone overlays, map overlays and the green/red build preview — never
 * the whole interface. Every palette keeps its colour count to four plus three status colours and
 * is built from the Okabe–Ito set, which stays distinguishable under each simulated deficiency;
 * the patterns (zone marks, the preview hatch, the overlay lightness ramps) carry the meaning too.
 */

export type ColorMode = 'normal' | 'protan' | 'deutan' | 'tritan';

export const COLOR_MODES: readonly ColorMode[] = ['normal', 'protan', 'deutan', 'tritan'];

export interface OverlayColors {
  /** "Fine here" (a served cell, an allowed preview). */
  ok: string;
  /** "Look at this" (a waiting lot, a busy overlay cell). */
  warn: string;
  /** "A problem" (a refused preview, a broken lot). */
  bad: string;
}

interface ModePalette extends OverlayColors {
  /** Zone type id → hex. `normal` keeps each zone's own colour from `zones.json`. */
  zones: Record<string, string>;
}

const PALETTES: Record<ColorMode, ModePalette> = {
  normal: {
    ok: '#2fbf62',
    warn: '#d9a227',
    bad: '#e0453f',
    zones: {},
  },
  protan: {
    ok: '#0072b2',
    warn: '#f0e442',
    bad: '#d55e00',
    zones: { homes: '#0072b2', shops: '#e69f00', offices: '#009e73', industry: '#cc79a7' },
  },
  deutan: {
    ok: '#0072b2',
    warn: '#f0e442',
    bad: '#d55e00',
    zones: { homes: '#0072b2', shops: '#f0e442', offices: '#d55e00', industry: '#cc79a7' },
  },
  tritan: {
    ok: '#009e73',
    warn: '#e69f00',
    bad: '#cc79a7',
    zones: { homes: '#009e73', shops: '#e69f00', offices: '#cc79a7', industry: '#d55e00' },
  },
};

export const COLOR_MODE_LABEL_KEYS: Record<ColorMode, string> = {
  normal: 'settings.colorNormal',
  protan: 'settings.colorProtan',
  deutan: 'settings.colorDeutan',
  tritan: 'settings.colorTritan',
};

export function isColorMode(value: unknown): value is ColorMode {
  return value === 'normal' || value === 'protan' || value === 'deutan' || value === 'tritan';
}

/** The three status colours an overlay paints: allowed/ok, warning, refused/bad. */
export function overlayColors(mode: ColorMode): OverlayColors {
  const palette = PALETTES[mode] ?? PALETTES.normal;
  return { ok: palette.ok, warn: palette.warn, bad: palette.bad };
}

/** A zone's fill in this mode; an unknown type or the normal mode keeps the data's own colour. */
export function zoneColor(mode: ColorMode, typeId: string, fallback: string): string {
  const palette = PALETTES[mode] ?? PALETTES.normal;
  return palette.zones[typeId] ?? fallback;
}
