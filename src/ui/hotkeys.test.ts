import { afterEach, describe, expect, it, vi } from 'vitest';
import categories from '../data/categories.json';
import { DEFAULT_KEYMAP } from './keymap';
import {
  HotkeyRegistry,
  actionForEvent,
  actionForKey,
  bindingForAction,
  cameraAxes,
  normalizeKeyEvent,
  resolveEscape,
  roadToolIntent,
  setKeymap,
  type EscapeState,
} from './hotkeys';

afterEach(() => setKeymap({ ...DEFAULT_KEYMAP }));

describe('hotkey registry', () => {
  it('resolves plain letters, punctuation and function keys', () => {
    expect(actionForEvent({ key: 't' })).toBe('tools.roads');
    expect(actionForEvent({ key: ',' })).toBe('tools.transport');
    expect(actionForEvent({ key: 'B' })).toBe('tools.bulldoze');
    expect(actionForEvent({ key: 'F1' })).toBe('system.help');
    expect(actionForEvent({ key: '?' })).toBe('system.keys');
  });

  it('resolves Ctrl+S style modifiers', () => {
    expect(normalizeKeyEvent({ key: 'z', ctrlKey: true })).toBe('mod+z');
    expect(actionForEvent({ key: 'z', ctrlKey: true })).toBe('system.undo');
    expect(actionForEvent({ key: 'y', metaKey: true })).toBe('system.redo');
  });

  it('treats Escape as the fixed cancel action', () => {
    expect(actionForEvent({ key: 'Escape' })).toBe('system.cancel');
  });

  it('runs the handler registered for an action', () => {
    const registry = new HotkeyRegistry();
    const handler = vi.fn();
    registry.on('tools.roads', handler);
    expect(registry.handleEvent({ key: 't' })).toBe('tools.roads');
    expect(handler).toHaveBeenCalledOnce();
  });

  it('can be disabled', () => {
    const registry = new HotkeyRegistry();
    const handler = vi.fn();
    registry.on('tools.roads', handler);
    registry.setEnabled(false);
    expect(registry.handleEvent({ key: 't' })).toBeNull();
    expect(handler).not.toHaveBeenCalled();
  });

  it('follows a remapped key map', () => {
    setKeymap({ ...DEFAULT_KEYMAP, 'tools.roads': '8', 'tools.parks': 't' });
    expect(actionForEvent({ key: '8' })).toBe('tools.roads');
    expect(actionForEvent({ key: 't' })).toBe('tools.parks');
    expect(bindingForAction('tools.roads')).toBe('8');
  });

  it('maps every bottom-bar category hotkey to an action', () => {
    for (const category of categories) {
      if (!category.hotkey) continue;
      const binding = bindingForAction(category.hotkey);
      expect(binding, category.id).toBeDefined();
      expect(actionForKey(binding as string)).toBe(category.hotkey);
    }
    expect(actionForKey('t')).toBe('tools.roads');
    expect(actionForKey('\\')).toBe('tools.terrain');
  });
});

describe('Esc rule', () => {
  const base: EscapeState = { armedTool: null, openPanel: null, paused: false };

  it('cancels the tool first and does not pause (E-UI-01)', () => {
    expect(resolveEscape({ ...base, armedTool: 'bulldoze' })).toEqual({
      armedTool: null,
      openPanel: null,
      paused: false,
    });
  });

  it('closes the panel when no tool is armed', () => {
    expect(resolveEscape({ ...base, openPanel: 'roads' })).toEqual({
      armedTool: null,
      openPanel: null,
      paused: false,
    });
  });

  it('opens pause when nothing is armed (E-UI-02)', () => {
    expect(resolveEscape(base).paused).toBe(true);
  });

  it('closes pause on a second Esc', () => {
    expect(resolveEscape({ ...base, paused: true }).paused).toBe(false);
  });

  it('tool wins even when a panel is also open', () => {
    const next = resolveEscape({ armedTool: 'roads', openPanel: 'roads', paused: false });
    expect(next.armedTool).toBeNull();
    expect(next.openPanel).toBe('roads');
  });
});

describe('road tool shared keys', () => {
  it('gives the armed road tool the profile and side keys the map holds', () => {
    expect(roadToolIntent({ key: 'v' })).toBe('profile');
    expect(roadToolIntent({ key: 'V', shiftKey: false })).toBe('profile');
    expect(roadToolIntent({ key: 'm' })).toBe('side');
    expect(roadToolIntent({ key: 'M', shiftKey: true })).toBe('side');
    expect(roadToolIntent({ key: 't' })).toBeNull();
  });

  it('follows a remapped profile and side key, and hands the old key back to its panel', () => {
    setKeymap({ ...DEFAULT_KEYMAP, 'road.profile': '8', 'road.side': '9' });
    expect(roadToolIntent({ key: '8' })).toBe('profile');
    expect(roadToolIntent({ key: '9' })).toBe('side');
    // The keys the defaults shared are the Yard and Budget panels' own again.
    expect(roadToolIntent({ key: 'v' })).toBeNull();
    expect(actionForEvent({ key: 'v' })).toBe('tools.yard');
    expect(roadToolIntent({ key: 'm' })).toBeNull();
    expect(actionForEvent({ key: 'm' })).toBe('tools.budget');
  });

  it('reads a modifier binding as one key', () => {
    setKeymap({ ...DEFAULT_KEYMAP, 'road.profile': 'alt+p' });
    expect(roadToolIntent({ key: 'p', altKey: true })).toBe('profile');
    expect(roadToolIntent({ key: 'p' })).toBeNull();
  });
});

describe('camera axes', () => {
  it('starts at the WASD letters and follows a remap', () => {
    expect(cameraAxes()).toEqual({
      forward: 'w',
      back: 's',
      left: 'a',
      right: 'd',
      rotateLeft: 'q',
      rotateRight: 'e',
      tiltUp: 'r',
      tiltDown: 'f',
    });
    setKeymap({ ...DEFAULT_KEYMAP, 'camera.forward': 'arrowup', 'camera.tiltUp': 'shift+r' });
    expect(cameraAxes().forward).toBe('arrowup');
    // Shift+W must still pan while Shift is held for a straight road, so the modifier is dropped.
    expect(cameraAxes().tiltUp).toBe('r');
  });
});
