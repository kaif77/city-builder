import hotkeysConfig from '../data/hotkeys.json';

export interface KeyEventLike {
  key: string;
  /** Physical key; used so Shift+[ is not read as "{" on most keyboards. */
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
}

const KEYS = hotkeysConfig.keys as Record<string, string>;
export const FIXED_ESCAPE = hotkeysConfig.fixed['system.cancel'];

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
