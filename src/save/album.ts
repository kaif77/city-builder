import savesConfig from '../data/saves.json';
import type { SaveData } from './schema';
import { serializeSave } from './save';

/**
 * The city album (saves.md §2): every city the player has, in the browser's IndexedDB.
 *
 * One database holds three things — the cities here, the map library and the map editor's draft —
 * so Safari's quota is asked about once. When IndexedDB is missing (private browsing, a test
 * environment) the album falls back to an in-memory store: the game still plays, and the player is
 * warned that saves may vanish (`saves.md` §4).
 */

export const ALBUM_DB = 'terranova.album';
export const ALBUM_STORE = 'cities';
/** The map library's store, in the same database (map-editor.md §2.11, §10). */
export const ALBUM_MAPS_STORE = 'customMaps';
/** Version 2 adds the map library; opening an older version from another tab would hide both. */
export const ALBUM_DB_VERSION = 2;

export interface CityCard {
  id: string;
  name: string;
  mode: string;
  mapId: string;
  mapSize: number;
  residents: number;
  money: number;
  day: number;
  updatedAt: string;
  thumbnail: string;
}

export interface AutosaveEntry {
  at: string;
  thumbnail: string;
  save: SaveData;
}

export interface CityRecord {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  thumbnail: string;
  save: SaveData;
  /** The last `saves.autosavesKept` autosaves, newest first. */
  autosaves: AutosaveEntry[];
}

export interface AlbumMeter {
  count: number;
  bytes: number;
  quota: number | null;
  usage: number | null;
}

const memory = new Map<string, CityRecord>();
let memoryOnly = false;

function hasIndexedDb(): boolean {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch {
    return false;
  }
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (!hasIndexedDb()) return Promise.resolve(null);
  return new Promise((resolve) => {
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(ALBUM_DB, ALBUM_DB_VERSION);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const store of [ALBUM_STORE, ALBUM_MAPS_STORE]) {
        if (!db.objectStoreNames.contains(store)) db.createObjectStore(store, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T | null> {
  return new Promise((resolve) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

/**
 * Run something against one of the album database's stores. The map library shares this, so the
 * browser's quota (and Safari's private mode) is asked about once for cities, maps and the draft.
 */
export function withAlbumStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => Promise<T>,
  fallback: () => Promise<T>,
): Promise<T> {
  return openDatabase().then(async (db) => {
    if (!db) {
      memoryOnly = true;
      return fallback();
    }
    try {
      const store = db.transaction(storeName, mode).objectStore(storeName);
      return await run(store);
    } catch {
      memoryOnly = true;
      return fallback();
    } finally {
      db.close();
    }
  });
}

function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => Promise<T>,
  fallback: () => Promise<T>,
): Promise<T> {
  return withAlbumStore(ALBUM_STORE, mode, run, fallback);
}

export function albumIsMemoryOnly(): boolean {
  return memoryOnly || !hasIndexedDb();
}

function newId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch {
    // Older browsers: fall through to a stamp.
  }
  return `city-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export function cardOf(record: CityRecord): CityCard {
  const meta = record.save.meta;
  return {
    id: record.id,
    name: record.name,
    mode: meta.mode,
    mapId: meta.mapId,
    mapSize: meta.mapSize,
    residents: meta.residents,
    money: meta.money,
    day: meta.day,
    updatedAt: record.updatedAt,
    thumbnail: record.thumbnail,
  };
}

export async function listCities(): Promise<CityCard[]> {
  const records = await withStore(
    'readonly',
    async (store) => {
      const all = await requestToPromise(store.getAll() as IDBRequest<CityRecord[]>);
      return all ?? [];
    },
    async () => [...memory.values()],
  );
  return records
    .map(cardOf)
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
}

export async function loadCity(id: string): Promise<CityRecord | null> {
  return withStore(
    'readonly',
    async (store) => (await requestToPromise(store.get(id) as IDBRequest<CityRecord>)) ?? null,
    async () => memory.get(id) ?? null,
  );
}

export async function putCity(record: CityRecord): Promise<void> {
  memory.set(record.id, record);
  await withStore(
    'readwrite',
    async (store) => {
      await requestToPromise(store.put(record));
      return undefined;
    },
    async () => undefined,
  );
}

/** Save (or overwrite) a city. `keep` is the number of autosaves the album keeps. */
export async function saveCity(
  id: string,
  save: SaveData,
  thumbnail: string,
  now = new Date().toISOString(),
  keep = savesConfig.autosavesKept,
): Promise<CityRecord> {
  const existing = await loadCity(id);
  const record: CityRecord = {
    id,
    name: save.meta.name,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    thumbnail,
    save,
    autosaves: existing?.autosaves ?? [],
  };
  if (keep > 0) {
    record.autosaves = [{ at: now, thumbnail, save }, ...record.autosaves].slice(0, keep);
  }
  await putCity(record);
  return record;
}

export async function deleteCity(id: string): Promise<void> {
  memory.delete(id);
  await withStore(
    'readwrite',
    async (store) => {
      await requestToPromise(store.delete(id));
      return undefined;
    },
    async () => undefined,
  );
}

export async function renameCity(id: string, name: string): Promise<CityRecord | null> {
  const record = await loadCity(id);
  if (!record) return null;
  const trimmed = name.trim().slice(0, 32);
  if (!trimmed) return record;
  const next: CityRecord = {
    ...record,
    name: trimmed,
    save: { ...record.save, meta: { ...record.save.meta, name: trimmed } },
  };
  await putCity(next);
  return next;
}

/** Duplicate a city under a new id (saves.md §21); the copy's name gains " (copy)". */
export async function duplicateCity(id: string, now = new Date().toISOString()): Promise<CityRecord | null> {
  const record = await loadCity(id);
  if (!record) return null;
  const copyId = newId();
  const name = `${record.name} (copy)`.slice(0, 32);
  const copy: CityRecord = {
    ...record,
    id: copyId,
    name,
    createdAt: now,
    updatedAt: now,
    save: { ...record.save, meta: { ...record.save.meta, id: copyId, name, lastSaved: now } },
    autosaves: [],
  };
  await putCity(copy);
  return copy;
}

export async function cityCount(): Promise<number> {
  return (await listCities()).length;
}

/** The storage meter (saves.md §2): "N saves, X MB of ~Y GB the browser allows". */
export async function albumMeter(): Promise<AlbumMeter> {
  const cities = await listCities();
  let bytes = 0;
  for (const card of cities) {
    const record = await loadCity(card.id);
    if (!record) continue;
    try {
      bytes += new TextEncoder().encode(serializeSave(record.save)).length;
      bytes += record.thumbnail.length;
      for (const entry of record.autosaves) {
        bytes += new TextEncoder().encode(serializeSave(entry.save)).length;
      }
    } catch {
      // A record that cannot be measured still counts as a city.
    }
  }
  let quota: number | null = null;
  let usage: number | null = null;
  try {
    const estimate = await navigator.storage?.estimate?.();
    quota = estimate?.quota ?? null;
    usage = estimate?.usage ?? null;
  } catch {
    // No storage estimate: the meter still shows the cities' own size.
  }
  return { count: cities.length, bytes, quota, usage };
}

/** The newest autosave of a city, offered when its main save is unreadable (§15). */
export function latestAutosave(record: CityRecord): AutosaveEntry | null {
  return record.autosaves[0] ?? null;
}

export function freshCityId(): string {
  return newId();
}

/** Tests only: drop the in-memory album and forget that IndexedDB was missing. */
export function resetMemoryAlbum(): void {
  memory.clear();
  memoryOnly = false;
}
