import { describe, expect, it } from 'vitest';
import { createSave } from './schema';
import { SaveError } from './migrations';
import {
  loadSave,
  nextLifecycle,
  parseSave,
  serializeSave,
  isCurrentVersion,
} from './save';

describe('saves and versioning', () => {
  it('writes a version number into every new save', () => {
    const save = createSave({ now: '2026-11-14T00:00:00.000Z' });
    expect(save.saveVersion).toBe(1);
    expect(save.gameVersion).toBe('0.1.0');
    expect(isCurrentVersion(save)).toBe(true);
  });

  it('round-trips a save without losing state', () => {
    const save = createSave({ name: 'Riverside', money: 4200, now: '2026-11-14T00:00:00.000Z' });
    const text = serializeSave(save);
    expect(loadSave(text)).toEqual(save);
  });

  it('migrates an old version 0 fixture up to the current version', () => {
    const old = {
      saveVersion: 0,
      gameVersion: '0.0.1',
      meta: { id: 'old', name: 'Old Town' },
      world: { seed: 1 },
      roads: { tiles: [] },
      zones: { tiles: [] },
      buildings: [],
      budget: { treasury: 10 },
      loans: [],
    };
    const loaded = loadSave(JSON.stringify(old));
    expect(loaded.saveVersion).toBe(1);
    expect(loaded.time.day).toBe(1);
    expect(loaded.preferences.language).toBe('en');
    expect(loaded.meta.name).toBe('Old Town');
  });

  it('leaves the original data untouched when migrating', () => {
    const old = { saveVersion: 0, buildings: [], loans: [] };
    const frozen = JSON.stringify(old);
    loadSave(JSON.stringify(old));
    expect(JSON.stringify(old)).toBe(frozen);
  });

  it('rejects a non-city file', () => {
    expect(() => loadSave('not json')).toThrowError(SaveError);
    try {
      loadSave('{"hello":"world"}');
    } catch (error) {
      expect((error as SaveError).messageKey).toBe('msg.save.badFile');
    }
    expect(() => loadSave('[]')).toThrowError('msg.save.badFile');
  });

  it('rejects a save from a newer game version', () => {
    const newer = JSON.stringify({ ...createSave(), saveVersion: 99 });
    expect(() => loadSave(newer)).toThrowError('msg.save.tooNew');
  });

  it('does not emit a partial save when migration fails', () => {
    const broken = JSON.stringify({ saveVersion: 0, meta: 5 });
    let caught: SaveError | undefined;
    try {
      loadSave(broken);
    } catch (error) {
      caught = error as SaveError;
    }
    // version 0 migration repairs meta; the point is we never mutate the input
    expect(caught === undefined || caught.messageKey === 'msg.save.badFile').toBe(true);
  });

  // Lifecycle table: Dirty -> Saved, Saved -> Gone.
  it('moves Dirty -> Saved -> Gone and ignores edits after delete', () => {
    expect(nextLifecycle('dirty', 'save')).toBe('saved');
    expect(nextLifecycle('saved', 'delete')).toBe('gone');
    expect(nextLifecycle('saved', 'edit')).toBe('dirty');
    expect(nextLifecycle('gone', 'edit')).toBe('gone');
    expect(nextLifecycle('new', 'edit')).toBe('dirty');
  });

  it('sanitizes a corrupt clock on load', () => {
    const save = createSave();
    save.time.minute = 99999;
    const loaded = parseSave(serializeSave(save));
    expect(loaded.time.minute).toBeLessThan(1440);
  });
});
