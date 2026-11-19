import { CURRENT_SAVE_VERSION, type SaveData } from './schema';
import { parseSave } from './save';
import { SaveError } from './migrations';
import { decodeBytes, encodeBytes } from './bytes';
import type { CityRecord } from './album';

/**
 * The `.city` file (saves.md §2/§10): one export the player can keep or share, and the import that
 * reads it. The file is gzipped when the browser can, and plain JSON when it cannot, so an old
 * browser still writes a file this game can read and a test environment still round-trips.
 */

export const CITY_FILE_FORMAT = 'terranova.city';
export const CITY_FILE_PLAIN = 1;
export const CITY_FILE_GZIP = 2;

export interface CityFile {
  format: string;
  formatVersion: number;
  thumbnail: string;
  save: SaveData;
}

function hasCompression(): boolean {
  return typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';
}

async function gzipBytes(text: string): Promise<Uint8Array | null> {
  if (!hasCompression()) return null;
  try {
    const bytes = new TextEncoder().encode(text);
    const stream = new Blob([bytes as unknown as BlobPart]).stream().pipeThrough(new CompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    return null;
  }
}

async function gunzipBytes(bytes: Uint8Array): Promise<string | null> {
  if (!hasCompression()) return null;
  try {
    const stream = new Blob([bytes as unknown as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(stream).text();
  } catch {
    return null;
  }
}

export function cityFileName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `${slug || 'city'}.city`;
}

/** Write a city to the text of a `.city` file. */
export async function exportCityFile(record: CityRecord): Promise<string> {
  const payload: CityFile = {
    format: CITY_FILE_FORMAT,
    formatVersion: CITY_FILE_PLAIN,
    thumbnail: record.thumbnail,
    save: record.save,
  };
  const plain = JSON.stringify(payload);
  const gzipped = await gzipBytes(plain);
  if (!gzipped) return plain;
  return JSON.stringify({
    format: CITY_FILE_FORMAT,
    formatVersion: CITY_FILE_GZIP,
    data: encodeBytes(gzipped),
  });
}

export type ImportResult =
  | { ok: true; save: SaveData; thumbnail: string }
  | { ok: false; reasonKey: string };

/** Read a `.city` file. Never throws: every bad file has its own message key. */
export async function importCityFile(text: string): Promise<ImportResult> {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reasonKey: 'msg.save.badFile' };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, reasonKey: 'msg.save.badFile' };
  const header = raw as Record<string, unknown>;
  if (header.format !== CITY_FILE_FORMAT) return { ok: false, reasonKey: 'msg.save.badFile' };

  let payload: Record<string, unknown> = header;
  if (header.formatVersion === CITY_FILE_GZIP) {
    if (typeof header.data !== 'string') return { ok: false, reasonKey: 'msg.save.badFile' };
    const text = await gunzipBytes(decodeBytes(header.data));
    if (!text) return { ok: false, reasonKey: 'msg.save.badFile' };
    try {
      payload = JSON.parse(text) as Record<string, unknown>;
    } catch {
      return { ok: false, reasonKey: 'msg.save.badFile' };
    }
  } else if (header.formatVersion !== CITY_FILE_PLAIN) {
    // A format written by a newer build of the game.
    return { ok: false, reasonKey: 'msg.save.tooNew' };
  }

  const save = payload.save;
  if (!save || typeof save !== 'object') return { ok: false, reasonKey: 'msg.save.badFile' };
  const version = (save as { saveVersion?: unknown }).saveVersion;
  if (typeof version === 'number' && version > CURRENT_SAVE_VERSION) {
    return { ok: false, reasonKey: 'msg.save.tooNew' };
  }
  try {
    const parsed = parseSave(JSON.stringify(save));
    return { ok: true, save: parsed, thumbnail: typeof payload.thumbnail === 'string' ? payload.thumbnail : '' };
  } catch (error) {
    if (error instanceof SaveError) return { ok: false, reasonKey: error.messageKey };
    return { ok: false, reasonKey: 'msg.save.badFile' };
  }
}
