import hotkeysConfig from '../data/hotkeys.json';
import { DEFAULT_KEYMAP, type Keymap } from './keymap';

export interface KeyEventLike {
  key: string;
  /** Physical key; used so Shift+[ is not read as "{" on most keyboards. */
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
}

/** `hotkeys.json` is the default; App swaps in the player's saved map at startup. */
let KEYS: Keymap = { ...DEFAULT_KEYMAP };
export const FIXED_ESCAPE = hotkeysConfig.fixed['system.cancel'];

export function setKeymap(keymap: Keymap): void {
  KEYS = keymap;
}

/** Keys whose shifted character differs by layout; we bind them by the physical key. */
const SHIFTED_CODES: Record<string, string> = {
  Backslash: '\\',
  BracketLeft: '[',
  BracketRight: ']',
};

function normalizeToken(token: string): string {
  const lower = token.toLowerCase();
  if (lower === 'space') return ' ';
  return lower;
}

/** Turn a key event into a canonical string such as "t", "?", "mod+z". */
export function normalizeKeyEvent(event: KeyEventLike): string {
  const parts: string[] = [];
  if (event.ctrlKey || event.metaKey) parts.push('mod');
  if (event.altKey) parts.push('alt');
  if (event.shiftKey) parts.push('shift');
  let key = (event.shiftKey && event.code && SHIFTED_CODES[event.code]) || normalizeToken(event.key);
  if (key === 'escape' || key === 'esc') key = 'escape';
  parts.push(key);
  return parts.join('+');
}

export function actionForKey(key: string): string | null {
  const wanted = key.toLowerCase();
  for (const [action, binding] of Object.entries(KEYS)) {
    if (binding.toLowerCase() === wanted) return action;
  }
  return null;
}

export function actionForEvent(event: KeyEventLike): string | null {
  const key = normalizeKeyEvent(event);
  if (key === 'escape') return 'system.cancel';
  return actionForKey(key);
}

export function bindingForAction(action: string): string | undefined {
  return KEYS[action];
}

/**
 * While a road tool is armed two keys the rest of the game uses elsewhere belong to the road: the
 * height profile (V is also the Yard panel) and the side treatment (M is also the Budget panel).
 * Reading the player's map here means a remapped key still reaches the road, and the key it gave
 * up goes back to its own panel (accessibility.md §3).
 */
export function roadToolIntent(event: KeyEventLike): 'profile' | 'side' | null {
  const pressed = normalizeKeyEvent(event);
  if (pressed === bindingForAction('road.profile')) return 'profile';
  if (pressed === bindingForAction('road.side') || pressed === bindingForAction('road.sideShift')) return 'side';
  return null;
}

/** The key each camera axis currently holds, without its modifiers. */
export interface CameraAxes {
  forward: string;
  back: string;
  left: string;
  right: string;
  rotateLeft: string;
  rotateRight: string;
  tiltUp: string;
  tiltDown: string;
}

/**
 * The 3D view pans on a held key, so it needs the key alone: Shift+W is still forward while Shift is
 * held for a straight road. Reading the map here is what makes a remapped camera key actually move
 * the camera.
 */
export function cameraAxes(): CameraAxes {
  const keyOf = (action: string): string => {
    const binding = bindingForAction(action) ?? '';
    return binding.split('+').pop() ?? '';
  };
  return {
    forward: keyOf('camera.forward'),
    back: keyOf('camera.back'),
    left: keyOf('camera.left'),
    right: keyOf('camera.right'),
    rotateLeft: keyOf('camera.rotateLeft'),
    rotateRight: keyOf('camera.rotateRight'),
    tiltUp: keyOf('camera.tiltUp'),
    tiltDown: keyOf('camera.tiltDown'),
  };
}

export type HotkeyHandler = () => void;

export class HotkeyRegistry {
  private handlers = new Map<string, Set<HotkeyHandler>>();
  private enabled = true;

  on(action: string, handler: HotkeyHandler): () => void {
    const set = this.handlers.get(action) ?? new Set<HotkeyHandler>();
    set.add(handler);
    this.handlers.set(action, set);
    return () => set.delete(handler);
  }

  dispatch(action: string): boolean {
    const set = this.handlers.get(action);
    if (!set || set.size === 0) return false;
    for (const handler of set) handler();
    return true;
  }

  handleEvent(event: KeyEventLike): string | null {
    if (!this.enabled) return null;
    const action = actionForEvent(event);
    if (!action) return null;
    if (this.dispatch(action)) return action;
    return null;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  actions(): string[] {
    return Object.keys(KEYS);
  }
}

export interface EscapeState {
  armedTool: string | null;
  openPanel: string | null;
  paused: boolean;
}

/** Esc order: tool first, then panel, then pause. */
export function resolveEscape(state: EscapeState): EscapeState {
  if (state.armedTool) {
    return { ...state, armedTool: null };
  }
  if (state.openPanel) {
    return { ...state, openPanel: null };
  }
  return { ...state, paused: !state.paused };
}
