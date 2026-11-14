import { sanitizeClock } from '../engine/clock';
import { applyMigrations, SaveError, type RawSave } from './migrations';
import { CURRENT_SAVE_VERSION, type SaveData } from './schema';

export const SAVE_MESSAGES = {
  noSpace: 'msg.save.noSpace',
  badFile: 'msg.save.badFile',
  tooNew: 'msg.save.tooNew',
  confirmDelete: 'msg.save.confirmDelete',
  unsavedPrompt: 'msg.save.unsavedPrompt',
} as const;

export type SaveLifecycle = 'new' | 'dirty' | 'saved' | 'gone';

export function serializeSave(save: SaveData): string {
  return JSON.stringify(save);
}

function assertSaveShape(save: RawSave): asserts save is RawSave & SaveData {
  if (!save.meta || typeof save.meta !== 'object') throw new SaveError('msg.save.badFile');
  if (!Array.isArray(save.buildings)) throw new SaveError('msg.save.badFile');
  if (!Array.isArray(save.loans)) throw new SaveError('msg.save.badFile');
  if (!save.time || typeof save.time !== 'object') throw new SaveError('msg.save.badFile');
}

export function parseSave(text: string): SaveData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SaveError('msg.save.badFile');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new SaveError('msg.save.badFile');
  }
  const migrated = applyMigrations(raw as RawSave);
  assertSaveShape(migrated);
  migrated.time = sanitizeClock(migrated.time);
  return migrated as SaveData;
}

export function loadSave(text: string): SaveData {
  return parseSave(text);
}

export function nextLifecycle(current: SaveLifecycle, event: 'save' | 'edit' | 'delete'): SaveLifecycle {
  if (event === 'delete') {
    return current === 'saved' || current === 'dirty' ? 'gone' : current;
  }
  if (event === 'edit') {
    return current === 'gone' ? current : 'dirty';
  }
  return current === 'gone' ? current : 'saved';
}

export function isCurrentVersion(save: SaveData): boolean {
  return save.saveVersion === CURRENT_SAVE_VERSION;
}
