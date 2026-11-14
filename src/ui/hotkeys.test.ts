import { describe, expect, it, vi } from 'vitest';
import categories from '../data/categories.json';
import {
  HotkeyRegistry,
  actionForEvent,
  actionForKey,
  bindingForAction,
  normalizeKeyEvent,
  resolveEscape,
  type EscapeState,
} from './hotkeys';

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
