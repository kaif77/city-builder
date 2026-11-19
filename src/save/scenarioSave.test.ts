import { describe, expect, it } from 'vitest';
import { CURRENT_SAVE_VERSION, createSave } from './schema';
import { applyMigrations } from './migrations';
import { parseSave, serializeSave } from './save';

/** Save version 21: the scenario runner and the quest season (Phase 12). */

function version20(): Record<string, unknown> {
  const save = createSave({ mode: 'classic' }) as unknown as Record<string, unknown>;
  const copy = JSON.parse(JSON.stringify(save)) as Record<string, unknown>;
  copy.saveVersion = 20;
  delete copy.scenario;
  delete copy.quests;
  return copy;
}

describe('save version 21', () => {
  it('is in every save from version 21 on', () => {
    // Phase 13 moved the current version to 22; the scenario block itself is unchanged.
    expect(CURRENT_SAVE_VERSION).toBeGreaterThanOrEqual(21);
    const fresh = createSave();
    expect(fresh.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(fresh.scenario).toBeNull();
    expect(fresh.quests).toBeNull();
  });

  it('loads a version 20 city as free play with no quest paid', () => {
    const migrated = applyMigrations(version20());
    expect(migrated.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(migrated.scenario).toBeNull();
    expect(migrated.quests).toBeNull();
    // Nothing the player built or spent changes.
    expect((migrated.meta as { mode: string }).mode).toBe('classic');
    expect((migrated.budget as { treasury: number }).treasury).toBe(100000);
  });

  it('round-trips a scenario block exactly through the text form', () => {
    const save = createSave({ mode: 'scenario' });
    save.scenario = {
      id: 'river-bend',
      kind: 'campaign',
      stage: 1,
      stageIds: ['first-street', 'crossing-town', 'the-resort'],
      fork: 'resort',
      startedDay: 4,
      hours: 30,
      totalHours: 90,
      holds: { '1:0': 3 },
      bonuses: ['0:0'],
      parMarks: [true, false, false],
      overtime: [],
      status: 'playing',
      forkOpen: false,
      rule: null,
      disasterHours: 12,
    };
    save.quests = { season: 1, paid: ['springHomes'] };
    const loaded = parseSave(serializeSave(save));
    expect(loaded.scenario).toEqual(save.scenario);
    expect(loaded.quests).toEqual(save.quests);
  });

  it('keeps a scenario city’s mode in the save meta', () => {
    const save = createSave({ mode: 'scenario' });
    expect(save.meta.mode).toBe('scenario');
  });
});
