import hotkeysConfig from '../data/hotkeys.json';

/**
 * The player's key map (accessibility.md §2–§4, approved 2026-11-19). `hotkeys.json` holds the
 * defaults; this module holds the safe editing rules: Esc is fixed, a key belongs to one action at
 * a time (a collision offers a swap), and an invalid stored map falls back to the defaults.
 */

export const FIXED_ESCAPE = hotkeysConfig.fixed['system.cancel'];

export const DEFAULT_KEYMAP: Readonly<Record<string, string>> = {
  ...(hotkeysConfig.keys as Record<string, string>),
};

export type Keymap = Record<string, string>;

/** The labels under Settings → Controls, grouped the way a player thinks of the keys. */
export const KEY_GROUPS: ReadonlyArray<{ id: 'build' | 'camera' | 'time' | 'roads'; actions: readonly string[] }> = [
  {
    id: 'build',
    actions: [
      'tools.roads',
      'tools.transport',
      'tools.utilities',
      'tools.zones',
      'tools.housing',
      'tools.shops',
      'tools.offices',
      'tools.industry',
      'tools.services',
      'tools.parks',
      'tools.yard',
      'tools.landmarks',
      'tools.terrain',
      'tools.bulldoze',
      'tools.districts',
      'tools.layers',
      'tools.budget',
    ],
  },
  {
    id: 'camera',
    actions: [
      'camera.forward',
      'camera.back',
      'camera.left',
      'camera.right',
      'camera.rotateLeft',
      'camera.rotateRight',
      'camera.tiltUp',
      'camera.tiltDown',
      'camera.home',
    ],
  },
  {
    id: 'time',
    actions: [
      'speed.x1',
      'speed.x2',
      'speed.x4',
      'system.pause',
      'system.mute',
      'system.undo',
      'system.redo',
      'system.help',
      'system.keys',
      'system.search',
      'system.hideUi',
      'system.photo',
      'system.walk',
      'system.drive',
    ],
  },
  {
    id: 'roads',
    actions: [
      'road.shape',
      'road.profile',
      'road.steepOverride',
      'road.levelUp',
      'road.levelDown',
      'road.levelUpFine',
      'road.levelDownFine',
      'road.levelUpSuperFine',
      'road.levelDownSuperFine',
      'road.side',
      'road.sideShift',
      'terrain.elevation',
      'terrain.brushSmaller',
      'terrain.brushBigger',
      'terrain.strengthDown',
      'terrain.strengthUp',
    ],
  },
];

const MODIFIERS = new Set(['mod', 'alt', 'shift']);

function normalizeBinding(binding: string): string {
  return binding
    .split('+')
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean)
    .join('+');
}

/** Esc always cancels, a bare modifier is not a shortcut, and one key holds one action. */
export function isUsableBinding(binding: string): boolean {
  const normalized = normalizeBinding(binding);
  if (!normalized || normalized === FIXED_ESCAPE) return false;
  if (/\s/.test(normalized)) return false;
  const parts = normalized.split('+');
  if (new Set(parts).size !== parts.length) return false;
  const key = parts[parts.length - 1];
  if (!key || MODIFIERS.has(key) || key.length > 12) return false;
  return parts.length <= 3;
}

/** How a binding reads in the settings panel: "t" → "T", "mod+z" → "Ctrl+Z". */
export function describeBinding(binding: string): string {
  return binding
    .split('+')
    .map((part) => {
      if (part === 'mod') return 'Ctrl';
      if (part === 'alt') return 'Alt';
      if (part === 'shift') return 'Shift';
      if (part === ' ') return 'Space';
      if (part === 'escape') return 'Esc';
      return part.length === 1 ? part.toUpperCase() : part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join('+');
}

/**
 * Read a stored map back into a complete one: unknown actions and unusable keys are dropped, an
 * action no longer in the defaults disappears, and an override that would take a key another action
 * still holds is dropped so that action keeps its own (accessibility.md §15: invalid key map → defaults).
 */
export function sanitizeKeymap(value: unknown): Keymap {
  const merged: Keymap = { ...DEFAULT_KEYMAP };
  if (!value || typeof value !== 'object') return merged;
  const stored = value as Record<string, unknown>;
  const provided = new Set(Object.keys(stored).filter((action) => action in DEFAULT_KEYMAP));
  // Bindings that stay at their default belong to no override, so an override may not take them.
  const taken = new Map<string, string>();
  for (const [action, binding] of Object.entries(DEFAULT_KEYMAP)) {
    if (!provided.has(action)) taken.set(binding, action);
  }
  for (const [action, binding] of Object.entries(stored)) {
    if (!(action in DEFAULT_KEYMAP) || typeof binding !== 'string') continue;
    const normalized = normalizeBinding(binding);
    if (!isUsableBinding(normalized)) continue;
    const owner = taken.get(normalized);
    if (owner && owner !== action) continue;
    merged[action] = normalized;
    taken.set(normalized, action);
  }
  // Some defaults deliberately share a key in different modes (V is Yard and the road profile), so
  // only an override is checked against the key it would steal; a valid map is never discarded.
  return merged;
}

export interface RemapResult {
  keymap: Keymap;
  /** The action that held the key before; the caller offers to swap the two. */
  swapped: string | null;
}

/**
 * Bind `action` to `binding`. Returns null for Esc (fixed, accessibility.md §4) or an unusable
 * key. A collision reports the other action instead of silently overwriting it.
 */
export function remapKey(keymap: Keymap, action: string, binding: string): RemapResult | null {
  if (!(action in DEFAULT_KEYMAP)) return null;
  const normalized = normalizeBinding(binding);
  if (!isUsableBinding(normalized)) return null;
  const previous = keymap[action];
  if (previous === normalized) return { keymap: { ...keymap }, swapped: null };
  const other =
    Object.keys(DEFAULT_KEYMAP).find((candidate) => candidate !== action && keymap[candidate] === normalized) ??
    null;
  const next = { ...keymap, [action]: normalized };
  // "Swap them?": the other action takes the key this one just gave up.
  if (other) next[other] = previous;
  return { keymap: next, swapped: other };
}

export function resetKeymap(): Keymap {
  return { ...DEFAULT_KEYMAP };
}
