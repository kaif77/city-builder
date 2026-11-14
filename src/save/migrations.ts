import { createClock } from '../engine/clock';
import { CURRENT_SAVE_VERSION } from './schema';

export type RawSave = Record<string, unknown>;

export class SaveError extends Error {
  constructor(public readonly messageKey: string) {
    super(messageKey);
    this.name = 'SaveError';
  }
}

/**
 * One migration per version step: key N upgrades a save from N to N+1.
 * Saves work on a clone, so a failed migration never overwrites the original.
 */
export const migrations: Record<number, (save: RawSave) => RawSave> = {
  0: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 1;
    if (!next.time) next.time = createClock();
    if (!next.preferences) next.preferences = { language: 'en' };
    if (!next.meta || typeof next.meta !== 'object') {
      next.meta = {
        id: 'migrated-city',
        name: 'Migrated City',
        mode: 'classic',
        mapId: 'green-valley',
        mapSize: 128,
        residents: 0,
        money: 0,
        day: 1,
        lastSaved: new Date(0).toISOString(),
      };
    }
    return next;
  },
};

export const OLDEST_SUPPORTED_VERSION = 0;

function clone(save: RawSave): RawSave {
  return JSON.parse(JSON.stringify(save)) as RawSave;
}

function isPlainObject(value: unknown): value is RawSave {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function applyMigrations(raw: RawSave): RawSave {
  if (!isPlainObject(raw)) throw new SaveError('msg.save.badFile');
  if (typeof raw.saveVersion !== 'number' || !Number.isInteger(raw.saveVersion)) {
    throw new SaveError('msg.save.badFile');
  }
  if (raw.saveVersion > CURRENT_SAVE_VERSION) {
    throw new SaveError('msg.save.tooNew');
  }

  const working = clone(raw);
  let version = working.saveVersion as number;
  while (version < CURRENT_SAVE_VERSION) {
    const step = migrations[version];
    if (!step) throw new SaveError('msg.save.badFile');
    const migrated = step(working);
    version = migrated.saveVersion as number;
    Object.assign(working, migrated);
  }
  working.saveVersion = CURRENT_SAVE_VERSION;
  return working;
}
