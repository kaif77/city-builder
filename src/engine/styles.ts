import stylesData from '../data/styles.json';
import { isLocked } from './progression';
import type { ModeId } from './world';

/**
 * City styles — Phase 13, piece P-13.1 (`docs/specs/city-styles.md`).
 *
 * A style is a whole look: a palette, a roof kit, a facade kit, street furniture, landmarks and a
 * row of building looks per category. Phase 0.5 built the data and the compare-looks screen; this
 * piece adds the rules that make a style a **pen** the player paints a district with, plus the
 * unlock ladder. Every number and colour is in `src/data/styles.json`; nothing here is hard-coded.
 *
 * The fallback is deliberately quiet: a style that is missing a building for a category uses the
 * neutral look and the miss is recorded once per style/category pair, which is what
 * `city-styles.md` §3 asks for ("Not a player error: fallback to neutral; logged").
 */

export interface StylePalette {
  ground: string;
  road: string;
  sidewalk: string;
  sky: string;
  foliage: string;
  water: string;
  accent: string;
}

export interface StyleRoofKit {
  shape: string;
  color: string;
  pitch: number;
  overhang: number;
}

export interface StyleFacadeKit {
  shape: string;
  wallColor: string;
  trimColor: string;
  windowColor: string;
  windowRatio: number;
}

export interface StyleFurniture {
  kind: string;
  shape: string;
  color: string;
  accent: string;
}

export interface StyleLandmark {
  id: string;
  nameKey: string;
  kind: string;
  color: string;
  accent: string;
  footprint: { w: number; d: number };
}

/** One style's look for one building category (the compare-looks screen draws these). */
export interface StyleBuildingDef {
  id: string;
  category: string;
  nameKey: string;
  wallColor: string;
  trimColor?: string;
  roofColor: string;
  roofShape: string;
  extras?: string[];
}

export interface StyleDef {
  id: string;
  nameKey: string;
  descKey: string;
  palette: StylePalette;
  roofKit: StyleRoofKit;
  facadeKit: StyleFacadeKit;
  streetFurniture: StyleFurniture[];
  landmarks: StyleLandmark[];
  buildingDefs: StyleBuildingDef[];
  unlockResidents: number;
}

const raw = stylesData as unknown as {
  neutral: StyleDef;
  styles: StyleDef[];
  ladder: { freeAtStart: number; stepResidents: number };
};

export const NEUTRAL_STYLE: StyleDef = raw.neutral;
export const STYLE_LADDER = { freeAtStart: raw.ladder.freeAtStart, stepResidents: raw.ladder.stepResidents };

/**
 * Every style in data order, each carrying its own unlock gate. The first `freeAtStart` styles are
 * free; every style after them needs `stepResidents` more residents than the one before it
 * (2,000, 4,000, 6,000 …). Computed here once, so a style added to the data gets its gate for free.
 */
export const STYLES: readonly StyleDef[] = raw.styles.map((style, index) => ({
  ...style,
  unlockResidents:
    typeof style.unlockResidents === 'number'
      ? style.unlockResidents
      : index < raw.ladder.freeAtStart
        ? 0
        : raw.ladder.stepResidents * (index - raw.ladder.freeAtStart + 1),
}));

export function styleById(id: string | null | undefined): StyleDef | undefined {
  if (!id) return undefined;
  return STYLES.find((style) => style.id === id);
}

/** The style, or the neutral look when the id is unknown (a save from a removed style). */
export function styleOrNeutral(id: string | null | undefined): StyleDef {
  return styleById(id) ?? NEUTRAL_STYLE;
}

/** What the player needs to unlock this style; 0 for a style that is free from the start. */
export function styleUnlockResidents(style: StyleDef): number {
  return Math.max(0, style.unlockResidents ?? 0);
}

export interface StyleContext {
  mode: ModeId;
  residents: number;
  /** Everything the city has unlocked (P-7.4). An unlock is never taken back. */
  unlocked?: readonly string[];
}

/**
 * Is the style usable? Sandbox says yes to every style; otherwise its own gate decides, and a style
 * already on the unlock list stays unlocked even if the city shrinks (P-7.4's rule).
 */
export function styleUnlocked(style: StyleDef, ctx: StyleContext): boolean {
  return !isLocked(ctx.unlocked, `style:${style.id}`, styleUnlockResidents(style), ctx.residents, ctx.mode === 'sandbox');
}

/** The refusal a locked pen gives, or null when it may be used (`city-styles.md` §3). */
export function styleRefusal(
  style: StyleDef,
  ctx: StyleContext,
): { reasonKey: string; reasonVars?: Record<string, string | number> } | null {
  if (styleUnlocked(style, ctx)) return null;
  return { reasonKey: 'msg.lock.style', reasonVars: { n: styleUnlockResidents(style) } };
}

/** Every style with its lock answer, in the order the panel lists them. */
export interface StyleChoice {
  style: StyleDef;
  locked: boolean;
  unlockResidents: number;
}

export function styleChoices(ctx: StyleContext): StyleChoice[] {
  return STYLES.map((style) => ({
    style,
    locked: !styleUnlocked(style, ctx),
    unlockResidents: styleUnlockResidents(style),
  }));
}

/** Style ids recorded as missing a building for a category, so a log is written once each. */
const fallbackLog: string[] = [];

export function resetStyleFallbackLog(): void {
  fallbackLog.length = 0;
}

export function styleFallbackLog(): readonly string[] {
  return fallbackLog;
}

/**
 * The look a style gives one building category, with the neutral fallback the spec asks for.
 * `fellBack` is true when the style has no row for that category — never a player error, but worth
 * a single log line so a missing model shows up in development instead of quietly in game.
 */
export function styleBuildingDef(
  styleId: string,
  category: string,
): { def: StyleBuildingDef | undefined; style: StyleDef; fellBack: boolean } {
  const style = styleOrNeutral(styleId);
  const found = style.buildingDefs.find((def) => def.category === category);
  if (found) return { def: found, style, fellBack: false };
  const key = `${style.id}:${category}`;
  if (!fallbackLog.includes(key)) {
    fallbackLog.push(key);
    if (typeof console !== 'undefined') console.warn(`[styles] ${style.id} has no ${category} look; using neutral`);
  }
  return { def: NEUTRAL_STYLE.buildingDefs.find((def) => def.category === category), style: NEUTRAL_STYLE, fellBack: true };
}

/** What the renderer needs to paint a grown or placed building in a style. */
export interface StyleLook {
  wall: string;
  roof: string;
  accent: string;
}

/**
 * Wall, roof and accent colours for a building of this zone type in this style. Homes and shops
 * read the facade kit (the painted wall) and the roof kit; offices and industry lean on the
 * palette so the three kinds read apart at a glance.
 */
export function styleLook(styleId: string, typeId: string): StyleLook {
  const style = styleOrNeutral(styleId);
  const facade = style.facadeKit;
  const roof = style.roofKit;
  switch (typeId) {
    case 'homes':
      return { wall: facade.wallColor, roof: roof.color, accent: facade.trimColor };
    case 'shops':
      return { wall: style.palette.sidewalk, roof: roof.color, accent: style.palette.accent };
    case 'offices':
      return { wall: facade.wallColor, roof: facade.trimColor, accent: style.palette.accent };
    case 'industry':
      return { wall: style.palette.accent, roof: roof.color, accent: facade.trimColor };
    default:
      return { wall: facade.wallColor, roof: roof.color, accent: facade.trimColor };
  }
}

/** The style's own street furniture set, for the renderer's kerb props. */
export function styleFurniture(styleId: string): StyleFurniture[] {
  return styleOrNeutral(styleId).streetFurniture;
}

/** The style's landmarks; a district may place them anywhere (`city-styles.md` §4). */
export function styleLandmarks(styleId: string): StyleLandmark[] {
  return styleOrNeutral(styleId).landmarks;
}
