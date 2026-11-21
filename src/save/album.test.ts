import { beforeEach, describe, expect, it } from 'vitest';
import savesConfig from '../data/saves.json';
import {
  albumMeter,
  cardOf,
  deleteCity,
  duplicateCity,
  freshCityId,
  latestAutosave,
  listCities,
  loadCity,
  renameCity,
  resetMemoryAlbum,
  saveCity,
} from './album';
import { createSave } from './schema';
import { cityFileName, exportCityFile, importCityFile } from './cityFile';

function save(name: string, overrides: Parameters<typeof createSave>[0] = {}) {
  return createSave({ name, ...overrides });
}

beforeEach(() => {
  resetMemoryAlbum();
});

describe('the city album (saves.md §2)', () => {
  it('starts empty and lists the cities newest first', async () => {
    expect(await listCities()).toEqual([]);
    await saveCity('a', save('First'), '', '2026-11-01T00:00:00.000Z');
    await saveCity('b', save('Second'), '', '2026-11-02T00:00:00.000Z');
    const cards = await listCities();
    expect(cards.map((card) => card.name)).toEqual(['Second', 'First']);
    expect(cards[0].money).toBe(100000);
    expect(cards[0].day).toBe(1);
  });

  it('writes a card with the mode, the map, the people and the day', async () => {
    const record = await saveCity('c', save('Carded', { mode: 'tough', mapSize: 256 }), 'thumb', '2026-11-05T00:00:00.000Z');
    const card = cardOf(record);
    expect(card).toMatchObject({ name: 'Carded', mode: 'tough', mapSize: 256, residents: 0, day: 1, thumbnail: 'thumb' });
  });

  it('keeps the last three autosaves, newest first', async () => {
    for (let index = 0; index < 5; index += 1) {
      await saveCity('d', save('Auto'), '', `2026-11-0${index + 1}T00:00:00.000Z`);
    }
    const record = await loadCity('d');
    expect(record?.autosaves.length).toBe(savesConfig.autosavesKept);
    expect(record?.autosaves[0].at).toBe('2026-11-05T00:00:00.000Z');
    expect(latestAutosave(record!)).toBe(record!.autosaves[0]);
  });

  it('renames a city and its save together', async () => {
    await saveCity('e', save('Old Name'), '');
    const renamed = await renameCity('e', '  New Name  ');
    expect(renamed?.name).toBe('New Name');
    expect((await loadCity('e'))?.save.meta.name).toBe('New Name');
    expect((await renameCity('e', '   '))?.name).toBe('New Name');
    expect(await renameCity('nope', 'X')).toBeNull();
  });

  it('duplicates under a new id, with a copy name and an empty autosave list', async () => {
    await saveCity('f', save('Original'), 'thumb');
    const copy = await duplicateCity('f', '2026-11-10T00:00:00.000Z');
    expect(copy).not.toBeNull();
    expect(copy!.id).not.toBe('f');
    expect(copy!.name).toBe('Original (copy)');
    expect(copy!.save.meta.id).toBe(copy!.id);
    expect(copy!.autosaves).toEqual([]);
    expect((await listCities()).length).toBe(2);
    expect(await duplicateCity('missing')).toBeNull();
  });

  it('deletes a city and leaves the others', async () => {
    await saveCity('g', save('Gone'), '');
    await saveCity('h', save('Stays'), '');
    await deleteCity('g');
    expect((await listCities()).map((card) => card.id)).toEqual(['h']);
    expect(await loadCity('g')).toBeNull();
  });

  it('measures its cities for the storage meter', async () => {
    await saveCity('i', save('Measured'), 'x'.repeat(64));
    const meter = await albumMeter();
    expect(meter.count).toBe(1);
    expect(meter.bytes).toBeGreaterThan(0);
  });

  it('mints a different id every time', () => {
    expect(freshCityId()).not.toBe(freshCityId());
  });
});

describe('the .city file (saves.md §2/§21)', () => {
  it('exports a city and imports it back with its name and money', async () => {
    const record = { id: 'x', name: 'Harbour', createdAt: '', updatedAt: '', thumbnail: 't', save: save('Harbour', { money: 42000 }), autosaves: [] };
    const text = await exportCityFile(record);
    expect(text).toContain('terranova.city');
    const result = await importCityFile(text);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.save.meta.name).toBe('Harbour');
      expect(result.save.meta.money).toBe(42000);
      expect(result.thumbnail).toBe('t');
    }
  });

  it('names the file after the city', () => {
    expect(cityFileName('Port Azure')).toBe('port-azure.city');
    expect(cityFileName('  ?? ')).toBe('city.city');
  });

  it("refuses a file that isn't a city", async () => {
    expect(await importCityFile('nope')).toEqual({ ok: false, reasonKey: 'msg.save.badFile' });
    expect(await importCityFile('{"format":"other"}')).toEqual({ ok: false, reasonKey: 'msg.save.badFile' });
    expect(await importCityFile('[]')).toEqual({ ok: false, reasonKey: 'msg.save.badFile' });
  });

  it('refuses a city from a newer game version', async () => {
    const text = JSON.stringify({
      format: 'terranova.city',
      formatVersion: 1,
      thumbnail: '',
      save: { ...save('Future'), saveVersion: 99 },
    });
    expect(await importCityFile(text)).toEqual({ ok: false, reasonKey: 'msg.save.tooNew' });
  });

  it('refuses an unknown file format version', async () => {
    const text = JSON.stringify({ format: 'terranova.city', formatVersion: 7, data: '' });
    expect(await importCityFile(text)).toEqual({ ok: false, reasonKey: 'msg.save.tooNew' });
  });
});
