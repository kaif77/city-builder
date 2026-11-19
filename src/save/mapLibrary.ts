import { MAP_EDITOR, freshMapId, isMapSize, type CustomMap } from '../engine/mapEditor';
import { ALBUM_MAPS_STORE, listCities, withAlbumStore, type CityCard } from './album';

/**
 * The player's map library (`map-editor.md` §2.11, §3, §4, §15).
 *
 * It lives in the album's own database, in a `customMaps` store beside the cities, so the two never
 * collide and Safari's quota is asked about once. The library holds at most `MAP_EDITOR.libraryCap`
 * maps, refuses to delete a map a city is playing, offers a one-minute draft of unfinished work, and
 * skips an entry it cannot read rather than failing the whole list.
 */

/** A library entry: the map itself plus what the list shows and what its last size was (§10). */
export interface StoredMap {
  id: string;
  map: CustomMap;
  thumbnail: string;
  lastSize: number;
  createdAt: string;
  updatedAt: string;
}

export interface MapCard {
  id: string;
  name: string;
  description: string;
  tags: string[];
  size: number;
  lastSize: number;
  startMoney: number | null;
  source: CustomMap['source'];
  updatedAt: string;
  thumbnail: string;
}

export interface MapDraft {
  id: typeof MAP_DRAFT_ID;
  map: CustomMap;
  thumbnail: string;
  savedAt: string;
}

export const MAP_DRAFT_ID = 'draft';

export type SaveMapResult = { ok: true; record: StoredMap } | { ok: false; reasonKey: string };

export type DeleteMapResult =
  | { ok: true }
  | { ok: false; reasonKey: string; cities?: string[] };

const memory = new Map<string, StoredMap | MapDraft>();

function stamp(now?: string): string {
  return now ?? new Date().toISOString();
}

/** The ground arrays must match the size or the entry is not a map this build can draw. */
export function isUsableMap(value: unknown): value is CustomMap {
  if (!value || typeof value !== 'object') return false;
  const map = value as Partial<CustomMap>;
  if (typeof map.name !== 'string' || typeof map.id !== 'string') return false;
  if (typeof map.size !== 'number' || !isMapSize(map.size)) return false;
  const size = map.size;
  const corners = (size + 1) * (size + 1);
  return (
    map.heights?.length === corners &&
    map.types?.length === size * size &&
    map.water?.length === size * size &&
    Array.isArray(map.edges) &&
    !!map.start &&
    Number.isFinite(map.start.x) &&
    Number.isFinite(map.start.z)
  );
}

function usableRecord(value: unknown): value is StoredMap {
  if (!value || typeof value !== 'object') return false;
  const record = value as Partial<StoredMap>;
  return typeof record.id === 'string' && record.id !== MAP_DRAFT_ID && isUsableMap(record.map);
}

function cardOf(record: StoredMap): MapCard {
  return {
    id: record.id,
    name: record.map.name,
    description: record.map.description,
    tags: [...record.map.tags],
    size: record.map.size,
    lastSize: record.lastSize ?? record.map.size,
    startMoney: record.map.startMoney,
    source: record.map.source,
    updatedAt: record.updatedAt,
    thumbnail: record.thumbnail,
  };
}

function withMapsStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => Promise<T>,
  fallback: () => Promise<T>,
): Promise<T> {
  return withAlbumStore(ALBUM_MAPS_STORE, mode, run, fallback);
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T | null> {
  return new Promise((resolve) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

function allRecords(): Promise<unknown[]> {
  return withMapsStore(
    'readonly',
    async (store) => (await requestToPromise(store.getAll() as IDBRequest<unknown[]>)) ?? [],
    async () => [...memory.values()],
  );
}

function readRecord(id: string): Promise<unknown | null> {
  return withMapsStore(
    'readonly',
    async (store) => (await requestToPromise(store.get(id) as IDBRequest<unknown>)) ?? null,
    async () => memory.get(id) ?? null,
  );
}

async function writeRecord(record: StoredMap | MapDraft): Promise<void> {
  memory.set(record.id, record);
  await withMapsStore(
    'readwrite',
    async (store) => {
      await requestToPromise(store.put(record as unknown as object));
      return undefined;
    },
    async () => undefined,
  );
}

async function removeRecord(id: string): Promise<void> {
  memory.delete(id);
  await withMapsStore(
    'readwrite',
    async (store) => {
      await requestToPromise(store.delete(id));
      return undefined;
    },
    async () => undefined,
  );
}

/** Every map in the library, newest first. An entry that cannot be read is skipped, with one warning. */
export async function listMaps(): Promise<MapCard[]> {
  const records = await allRecords();
  const cards: MapCard[] = [];
  let warned = false;
  for (const value of records) {
    if (value && typeof value === 'object' && (value as { id?: unknown }).id === MAP_DRAFT_ID) continue;
    if (!usableRecord(value)) {
      if (!warned) {
        console.warn('[maps] skipped a library entry that could not be read', value);
        warned = true;
      }
      continue;
    }
    cards.push(cardOf(value));
  }
  return cards.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
}

export async function loadMap(id: string): Promise<StoredMap | null> {
  const value = await readRecord(id);
  return usableRecord(value) ? value : null;
}

/**
 * Save a map, or overwrite the one with its id. A new map is refused when the list is full (§3);
 * overwriting an existing map is always allowed, because it takes no new room.
 */
export async function saveMap(map: CustomMap, thumbnail = '', now = stamp()): Promise<SaveMapResult> {
  const existing = await loadMap(map.id);
  if (!existing) {
    const count = (await listMaps()).length;
    if (count >= MAP_EDITOR.libraryCap) return { ok: false, reasonKey: 'msg.editor.libraryFull' };
  }
  const record: StoredMap = {
    id: map.id,
    map: { ...map, updatedAt: now },
    thumbnail,
    lastSize: map.size,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await writeRecord(record);
  return { ok: true, record };
}

/** The cities playing this map, so a delete can name them (§3). */
export async function citiesOnMap(mapId: string): Promise<CityCard[]> {
  return (await listCities()).filter((card) => card.mapId === mapId);
}

/** Delete a map. A map a city is playing cannot be deleted; the refusal names the cities. */
export async function deleteMap(id: string): Promise<DeleteMapResult> {
  const users = await citiesOnMap(id);
  if (users.length > 0) {
    return { ok: false, reasonKey: 'msg.editor.mapInUse', cities: users.map((card) => card.name) };
  }
  await removeRecord(id);
  return { ok: true };
}

/** A name no other map in the list has: " (copy)" after a duplicate, as a copied city gets (§4). */
export function uniqueMapName(name: string, existingNames: readonly string[]): string {
  const base = name.trim() || 'Untitled Map';
  if (!existingNames.includes(base)) return base.slice(0, MAP_EDITOR.nameMax);
  for (let attempt = 2; attempt < 100; attempt += 1) {
    const suffix = attempt === 2 ? ' (copy)' : ` (copy ${attempt - 1})`;
    const candidate = `${base.slice(0, MAP_EDITOR.nameMax - suffix.length)}${suffix}`;
    if (!existingNames.includes(candidate)) return candidate;
  }
  return `${base.slice(0, MAP_EDITOR.nameMax - 8)} (copy 98)`;
}

/**
 * Add an imported map to the library: a fresh id, and " (copy)" when the name is already taken. The
 * cap and the storage refusal are the same ones a save gets (§3).
 */
export async function addImportedMap(map: CustomMap, thumbnail = '', now = stamp()): Promise<SaveMapResult> {
  const cards = await listMaps();
  if (cards.length >= MAP_EDITOR.libraryCap) return { ok: false, reasonKey: 'msg.editor.libraryFull' };
  const takenIds = new Set(cards.map((card) => card.id));
  const id = takenIds.has(map.id) ? freshMapId() : map.id;
  const name = uniqueMapName(map.name, cards.map((card) => card.name));
  return saveMap({ ...map, id, name, source: 'imported' }, thumbnail, now);
}

/** The editor's draft: rewritten every minute, offered on the next visit (§2.11, §15). */
export async function saveDraft(map: CustomMap, thumbnail = '', now = stamp()): Promise<void> {
  await writeRecord({ id: MAP_DRAFT_ID, map, thumbnail, savedAt: now });
}

/** The draft, or null. A draft that cannot be read is dropped rather than offered broken. */
export async function loadDraft(): Promise<MapDraft | null> {
  const value = await readRecord(MAP_DRAFT_ID);
  if (!value) return null;
  const draft = value as Partial<MapDraft>;
  if (!isUsableMap(draft.map)) {
    console.warn('[maps] dropped a draft that could not be read');
    await removeRecord(MAP_DRAFT_ID);
    return null;
  }
  return { id: MAP_DRAFT_ID, map: draft.map, thumbnail: draft.thumbnail ?? '', savedAt: draft.savedAt ?? '' };
}

export async function discardDraft(): Promise<void> {
  await removeRecord(MAP_DRAFT_ID);
}

/** Tests only: drop the in-memory library and draft. */
export function resetMemoryMaps(): void {
  memory.clear();
}
