import { isEnabledLanguage, type Language } from './i18n';
import { isGraphicsPreset, type QualityPreset } from './render/quality';
import { DEFAULT_AUDIO, normalizeAudio, type AudioVolumes } from './audio/mixer';
import { isColorMode, type ColorMode } from './render/colorBlind';
import { DEFAULT_KEYMAP, sanitizeKeymap, type Keymap } from './ui/keymap';

export interface Preferences {
  language: Language;
  uiScale: number;
  /** The chosen graphics preset; null until the first launch picks one from the device. */
  graphics: QualityPreset | null;
  /** The four channel volumes and mute (audio.md §10). */
  audio: AudioVolumes;
  /** Colour-blind palette for overlays, zones and the build preview (accessibility.md §2). */
  colorMode: ColorMode;
  /** The player's key map; every `hotkeys.json` action except Esc (accessibility.md §2). */
  keymap: Keymap;
  /** Accessibility §2: no screen animations and a stepped camera, for players who need less motion. */
  reducedMotion: boolean;
  /** graphics-settings.md §2: the frames-per-second counter in the top bar. */
  showFps: boolean;
  /** graphics-settings.md §4: drop a preset once per session when the game stays under 25 FPS. */
  autoDropFps: boolean;
  /** City messages (2026-12-28): a new serious warning drops the game to 1x. Off until the player asks for it. */
  slowForWarnings: boolean;
  /** The haze over smoky ground in the normal game (pollution.md §6). The Air pollution view always shows it. */
  smokeHaze: boolean;
}

export const UI_SCALE_MIN = 85;
export const UI_SCALE_MAX = 130;
export const UI_SCALE_STEP = 5;

const STORAGE_KEY = 'terra-nova.preferences';
const DEFAULTS: Preferences = {
  language: 'en',
  uiScale: 100,
  graphics: null,
  audio: { ...DEFAULT_AUDIO },
  colorMode: 'normal',
  keymap: { ...DEFAULT_KEYMAP },
  reducedMotion: false,
  showFps: false,
  autoDropFps: true,
  slowForWarnings: false,
  smokeHaze: true,
};

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function safeStorage(): StorageLike | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

/** Until the player chooses in Settings, "reduced motion" follows the computer's own setting. */
export function systemReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)')?.matches === true;
}

export function clampUiScale(value: number): number {
  if (!Number.isFinite(value)) return DEFAULTS.uiScale;
  const stepped = Math.round(value / UI_SCALE_STEP) * UI_SCALE_STEP;
  return Math.min(UI_SCALE_MAX, Math.max(UI_SCALE_MIN, stepped));
}

export function loadPreferences(storage: StorageLike | null = safeStorage()): Preferences {
  if (!storage) return { ...DEFAULTS, reducedMotion: systemReducedMotion() };
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULTS, reducedMotion: systemReducedMotion() };
    const parsed = JSON.parse(raw) as Partial<Preferences>;
    const language =
      typeof parsed.language === 'string' && isEnabledLanguage(parsed.language)
        ? parsed.language
        : DEFAULTS.language;
    const uiScale = typeof parsed.uiScale === 'number' && Number.isFinite(parsed.uiScale)
      ? clampUiScale(parsed.uiScale)
      : DEFAULTS.uiScale;
    const graphics = isGraphicsPreset(parsed.graphics) ? parsed.graphics : DEFAULTS.graphics;
    const audio = normalizeAudio(parsed.audio);
    const colorMode = isColorMode(parsed.colorMode) ? parsed.colorMode : DEFAULTS.colorMode;
    const keymap = sanitizeKeymap(parsed.keymap);
    const reducedMotion = typeof parsed.reducedMotion === 'boolean' ? parsed.reducedMotion : systemReducedMotion();
    const showFps = parsed.showFps === true;
    // On unless the player turned it off: an old preference file keeps the approved default.
    const autoDropFps = parsed.autoDropFps !== false;
    return { language, uiScale, graphics, audio, colorMode, keymap, reducedMotion, showFps, autoDropFps, slowForWarnings: parsed.slowForWarnings === true, smokeHaze: parsed.smokeHaze !== false };
  } catch {
    return { ...DEFAULTS, reducedMotion: systemReducedMotion() };
  }
}

export function savePreferences(prefs: Preferences, storage: StorageLike | null = safeStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Private browsing or full storage: preferences simply do not persist.
  }
}

/** Forget every saved preference (About → Reset the app). The album is never touched. */
export function resetPreferences(storage: StorageLike | null = safeStorage()): Preferences {
  if (storage) {
    try {
      (storage as { removeItem?: (key: string) => void }).removeItem?.(STORAGE_KEY);
    } catch {
      // A blocked storage has nothing to forget.
    }
  }
  return loadPreferences(storage);
}

/**
 * Apply the UI scale (accessibility.md §2, approved 2026-11-19). Every panel and HUD size in
 * `styles.css` is in rem, so one root font size grows the interface and leaves the 3D view alone.
 */
export function applyUiScale(
  scale: number,
  root: Pick<HTMLElement, 'style'> | null = typeof document === 'undefined' ? null : document.documentElement,
): void {
  if (!root) return;
  root.style.setProperty('--ui-scale', String(clampUiScale(scale) / 100));
}

/** Accessibility §2: reduced motion is a root flag, so CSS and the 3D camera read one switch. */
export function applyReducedMotion(
  on: boolean,
  root: Pick<HTMLElement, 'dataset'> | null = typeof document === 'undefined' ? null : document.documentElement,
): void {
  if (!root) return;
  root.dataset.reducedMotion = on ? 'true' : 'false';
}
