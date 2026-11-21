import { describe, expect, it } from 'vitest';
import {
  DEFAULT_KEYMAP,
  FIXED_ESCAPE,
  KEY_GROUPS,
  describeBinding,
  isUsableBinding,
  remapKey,
  resetKeymap,
  sanitizeKeymap,
  type Keymap,
} from './keymap';

const base = (): Keymap => ({ ...DEFAULT_KEYMAP });

describe('the key map (accessibility.md §2–§4 and §17)', () => {
  it('starts from every hotkeys.json entry', () => {
    expect(base()['tools.roads']).toBe('t');
    expect(base()['system.undo']).toBe('mod+z');
    expect(base()[FIXED_ESCAPE]).toBeUndefined();
  });

  it('groups every action exactly once', () => {
    const grouped = KEY_GROUPS.flatMap((group) => group.actions);
    expect(new Set(grouped).size).toBe(grouped.length);
    expect(new Set(grouped)).toEqual(new Set(Object.keys(DEFAULT_KEYMAP)));
  });

  it('refuses Esc, bare modifiers and empty bindings', () => {
    expect(isUsableBinding('escape')).toBe(false);
    expect(isUsableBinding('shift')).toBe(false);
    expect(isUsableBinding('')).toBe(false);
    expect(isUsableBinding('shift+shift+t')).toBe(false);
    expect(isUsableBinding('shift+t')).toBe(true);
    expect(isUsableBinding('mod+shift+z')).toBe(true);
  });

  it('remaps a free key at once', () => {
    const result = remapKey(base(), 'tools.roads', '8');
    expect(result).not.toBeNull();
    expect(result!.keymap['tools.roads']).toBe('8');
    expect(result!.swapped).toBeNull();
  });

  it('reports a collision so the caller can offer the swap', () => {
    const result = remapKey(base(), 'tools.roads', 'k');
    expect(result!.swapped).toBe('tools.parks');
    expect(result!.keymap['tools.roads']).toBe('k');
    expect(result!.keymap['tools.parks']).toBe('t');
  });

  it('refuses an Esc remap (fixed cancel key)', () => {
    expect(remapKey(base(), 'tools.roads', 'escape')).toBeNull();
    expect(remapKey(base(), 'tools.roads', 'Escape')).toBeNull();
  });

  it('resets every action to the defaults', () => {
    const changed = { ...base(), 'tools.roads': '8' };
    expect(resetKeymap()).toEqual(DEFAULT_KEYMAP);
    expect(remapKey(changed, 'tools.roads', '9')!.keymap['tools.roads']).toBe('9');
  });

  it('repairs a stored map: unknown actions and keys dropped, collisions become defaults', () => {
    const repaired = sanitizeKeymap({
      'tools.roads': '8',
      'tools.parks': 'not a key',
      'moon.base': 'q',
      'tools.layers': 'escape',
    });
    expect(repaired['tools.roads']).toBe('8');
    expect(repaired['tools.parks']).toBe('k');
    expect(repaired['tools.layers']).toBe('i');
    expect(repaired['moon.base']).toBeUndefined();
    // Two actions may not hold one key: that map is discarded for the defaults.
    const collision = sanitizeKeymap({ 'tools.roads': 'k' });
    expect(collision['tools.roads']).toBe('t');
    expect(collision['tools.parks']).toBe('k');
  });

  it('reads a stored map without escaping to a partial one', () => {
    const saved = { ...base(), 'tools.roads': '8', 'tools.parks': 't' };
    expect(sanitizeKeymap(saved)).toEqual(saved);
  });

  it('describes a binding for the settings panel', () => {
    expect(describeBinding('t')).toBe('T');
    expect(describeBinding('mod+z')).toBe('Ctrl+Z');
    expect(describeBinding('shift+pageup')).toBe('Shift+Pageup');
    expect(describeBinding(' ')).toBe('Space');
    expect(describeBinding('escape')).toBe('Esc');
  });
});
