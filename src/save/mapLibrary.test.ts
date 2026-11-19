import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MAP_EDITOR, createBlankMap, toggleEdge } from '../engine/mapEditor';
import { resetMemoryAlbum, saveCity } from './album';
import {
  MAP_DRAFT_ID,
  addImportedMap,
  citiesOnMap,
  deleteMap,
  discardDraft,
  listMaps,
  loadDraft,
  loadMap,
  resetMemoryMaps,
  saveDraft,
  saveMap,
  uniqueMapName,
} from './mapLibrary';
import { createSave } from './schema';

function map(name = 'My Hills', id = 'map-1') {
  return toggleEdge(createBlankMap({ id, name, now: '2026-11-19T00:00:00.000Z' }), 'n', 4, 'road');
}

function cityOn(mapId: string, name = 'Riverside') {
  return saveCity(`city-${name}`, createSave({ name, mapId }), '', '2026-11-19T00:00:00.000Z');
}

beforeEach(() => {
  resetMemoryAlbum();
  resetMemoryMaps();
});

describe('the map library (map-editor.md §2.11, §10)', () => {
  it('starts empty', async () => {
    expect(await listMaps()).toEqual([]);
    expect(await loadMap('map-1')).toBeNull();
  });

  it('saves a map and shows it as a card', async () => {
    const result = await saveMap(map(), 'thumb-data', '2026-11-19T01:00:00.000Z');
    expect(result.ok).toBe(true);
    const cards = await listMaps();
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({
      id: 'map-1',
      name: 'My Hills',
      size: 128,
      lastSize: 128,
      source: 'custom',
      thumbnail: 'thumb-data',
      updatedAt: '2026-11-19T01:00:00.000Z',
    });
    expect(cards[0].tags).toEqual([]);
  });

  it('loads the ground back, arrays and all', async () => {
    const source = map();
    source.heights[5] = 21;
    source.water[7] = 3;
    await saveMap(source);
    const record = await loadMap('map-1');
    expect(record?.map.heights[5]).toBe(21);
    expect(record?.map.water[7]).toBe(3);
    expect(record?.map.edges).toEqual(source.edges);
  });

  it('overwrites the same map without counting it twice', async () => {
    await saveMap(map(), '', '2026-11-19T01:00:00.000Z');
    const renamed = { ...map('My Hills Again'), updatedAt: '2026-11-19T02:00:00.000Z' };
    const second = await saveMap(renamed, '', '2026-11-19T02:00:00.000Z');
    expect(second.ok).toBe(true);
    const cards = await listMaps();
    expect(cards).toHaveLength(1);
    expect(cards[0].name).toBe('My Hills Again');
    const record = await loadMap('map-1');
    expect(record?.createdAt).toBe('2026-11-19T01:00:00.000Z');
    expect(record?.updatedAt).toBe('2026-11-19T02:00:00.000Z');
  });

  it('lists the newest map first', async () => {
    await saveMap(map('Older', 'a'), '', '2026-11-01T00:00:00.000Z');
    await saveMap(map('Newer', 'b'), '', '2026-11-02T00:00:00.000Z');
    expect((await listMaps()).map((card) => card.name)).toEqual(['Newer', 'Older']);
  });
});

describe('the 50-map cap (§3, §17 row 10)', () => {
  it('saves the 50th map and refuses the 51st, then takes a new one after a delete', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (let index = 0; index < MAP_EDITOR.libraryCap; index += 1) {
      const result = await saveMap(map(`Map ${index}`, `map-${index}`));
      expect(result.ok).toBe(true);
    }
    expect(await listMaps()).toHaveLength(MAP_EDITOR.libraryCap);
    expect(await saveMap(map('One too many', 'map-over'))).toEqual({
      ok: false,
      reasonKey: 'msg.editor.libraryFull',
    });
    expect((await deleteMap('map-0')).ok).toBe(true);
    expect((await saveMap(map('Room again', 'map-over'))).ok).toBe(true);
    warn.mockRestore();
  });

  it('refuses an import of a 51st map too', async () => {
    for (let index = 0; index < MAP_EDITOR.libraryCap; index += 1) await saveMap(map(`Map ${index}`, `map-${index}`));
    expect(await addImportedMap(map('Extra', 'imported'))).toEqual({
      ok: false,
      reasonKey: 'msg.editor.libraryFull',
    });
  });
});

describe('deleting a map (§3, §4)', () => {
  it('deletes a map nothing is playing', async () => {
    await saveMap(map());
    expect(await deleteMap('map-1')).toEqual({ ok: true });
    expect(await listMaps()).toEqual([]);
  });

  it('refuses while a city plays it, and names the city', async () => {
    await saveMap(map());
    await cityOn('map-1', 'Riverside');
    const refused = await deleteMap('map-1');
    expect(refused.ok).toBe(false);
    if (refused.ok) return;
    expect(refused.reasonKey).toBe('msg.editor.mapInUse');
    expect(refused.cities).toEqual(['Riverside']);
    expect(await listMaps()).toHaveLength(1);
  });

  it('allows a delete once that city is gone, and ignores cities on built-in maps', async () => {
    await saveMap(map());
    await cityOn('green-valley', 'Built-in city');
    expect(await citiesOnMap('map-1')).toEqual([]);
    expect((await deleteMap('map-1')).ok).toBe(true);
  });
});

describe('importing into the library (§4, §17 row 8)', () => {
  it('gives a taken id a new one and a taken name " (copy)"', async () => {
    await saveMap(map('My Hills', 'map-1'));
    const first = await addImportedMap(map('My Hills', 'map-1'), '', '2026-11-19T03:00:00.000Z');
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.record.id).not.toBe('map-1');
    expect(first.record.map.name).toBe('My Hills (copy)');
    expect(first.record.map.source).toBe('imported');

    const second = await addImportedMap(map('My Hills', 'map-1'), '', '2026-11-19T04:00:00.000Z');
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.record.map.name).toBe('My Hills (copy 2)');
    expect(second.record.id).not.toBe(first.record.id);
    expect(await listMaps()).toHaveLength(3);
  });

  it('names copies without going past the name limit', () => {
    expect(uniqueMapName('Free', [])).toBe('Free');
    expect(uniqueMapName('Free', ['Free'])).toBe('Free (copy)');
    expect(uniqueMapName('Free', ['Free', 'Free (copy)'])).toBe('Free (copy 2)');
    const long = 'x'.repeat(MAP_EDITOR.nameMax);
    expect(uniqueMapName(long, [long]).length).toBeLessThanOrEqual(MAP_EDITOR.nameMax);
  });
});

describe('what the list does with a broken entry (§15)', () => {
  it('skips it with one warning and still lists the good maps', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await saveMap(map('Good', 'good'));
    const broken = map('Broken', 'broken');
    broken.heights = new Float32Array(4);
    await saveMap(broken);
    const cards = await listMaps();
    expect(cards.map((card) => card.name)).toEqual(['Good']);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe('the one-minute draft (§2.11, §15)', () => {
  it('saves, loads and discards the draft, and never lists it as a map', async () => {
    await saveDraft(map('Work in progress', 'draft-map'), 'thumb', '2026-11-19T05:00:00.000Z');
    expect(await listMaps()).toEqual([]);
    const draft = await loadDraft();
    expect(draft?.id).toBe(MAP_DRAFT_ID);
    expect(draft?.map.name).toBe('Work in progress');
    expect(draft?.savedAt).toBe('2026-11-19T05:00:00.000Z');
    await discardDraft();
    expect(await loadDraft()).toBeNull();
  });

  it('drops a draft that cannot be read instead of offering it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const broken = map('Broken draft', 'draft');
    broken.types = new Uint8Array(3);
    await saveDraft(broken);
    expect(await loadDraft()).toBeNull();
    expect(await loadDraft()).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
