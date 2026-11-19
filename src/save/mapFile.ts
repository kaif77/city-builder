import mapsData from '../data/maps.json';
import { MAP_EDITOR, NO_WATER, clampStartMoney, edgeCellOf, freshMapId, isMapSize, type CustomMap } from '../engine/mapEditor';
import { GAME_VERSION } from './schema';
import { decodeBytes, decodeInt16, encodeBytes, encodeInt16, centimetresToMeters, gzipText, gunzipText, metersToCentimetres } from './bytes';
import { TERRAIN, type EdgeConnection } from '../engine/world';

/**
 * The `.map` file (`map-editor.md` §10): one gzipped JSON the player can keep or share, and the
 * import that reads it. The ground is packed exactly as a city save packs it — 5 bytes a cell — so
 * the same codecs serve both and the file sizes in §10 are real.
 *
 * Nothing here touches IndexedDB: the library (a later step) stores what these functions produce.
 */

export const MAP_FILE_FORMAT = MAP_EDITOR.format;
export const MAP_FILE_PLAIN = 1;
export const MAP_FILE_GZIP = 2;
export const MAP_FORMAT = MAP_EDITOR.mapFormat;

/** What a `.map` holds, before the plain/gzip wrapper (§10). */
export interface MapPayload {
  mapFormat: number;
  gameVersion: string;
  id: string;
  name: string;
  description: string;
  tags: string[];
  size: number;
  seed: number;
  heights: string;
  types: string;
  water: string;
  edges: EdgeConnection[];
  start: { x: number; z: number };
  startMoney: number | null;
  thumbnail: string;
}

const KNOWN_TAGS = new Set<string>();
for (const map of (mapsData.maps as Array<{ tags?: string[] }>)) {
  for (const tag of map.tags ?? []) KNOWN_TAGS.add(tag);
}

const BUILT_IN_IDS = new Set((mapsData.maps as Array<{ id: string }>).map((map) => map.id));

/** A built-in map may never be shadowed by a file, so its id is refused at import (§4). */
export function isBuiltInMapId(id: string): boolean {
  return BUILT_IN_IDS.has(id);
}

export function mapFileName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `${slug || 'map'}.map`;
}

/** The map as the file's payload. Pure, so the codecs are tested without a browser. */
export function mapToPayload(map: CustomMap, thumbnail = ''): MapPayload {
  const heights = new Int16Array(map.heights.length);
  for (let index = 0; index < heights.length; index += 1) {
    heights[index] = metersToCentimetres(map.heights[index]);
  }
  const water = new Int16Array(map.water.length);
  for (let index = 0; index < water.length; index += 1) {
    const level = map.water[index];
    water[index] = Number.isFinite(level) ? metersToCentimetres(level) : -32768;
  }
  return {
    mapFormat: MAP_FORMAT,
    gameVersion: GAME_VERSION,
    id: map.id,
    name: map.name,
    description: map.description,
    tags: [...map.tags],
    size: map.size,
    seed: map.seed,
    heights: encodeInt16(heights),
    types: encodeBytes(map.types),
    water: encodeInt16(water),
    edges: map.edges.map((edge) => ({ ...edge })),
    start: { x: map.start.x, z: map.start.z },
    startMoney: map.startMoney,
    thumbnail,
  };
}

export type MapReadResult =
  | { ok: true; map: CustomMap; thumbnail: string; warnings: string[] }
  | { ok: false; reasonKey: string };

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function sanitiseEdges(raw: unknown, size: number, warnings: string[]): EdgeConnection[] {
  if (!Array.isArray(raw)) return [];
  const edges: EdgeConnection[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const edge = asRecord(item);
    if (!edge) continue;
    const kind = edge.kind === 'road' || edge.kind === 'water' ? edge.kind : null;
    const x = Number(edge.x);
    const z = Number(edge.z);
    if (!kind || !Number.isFinite(x) || !Number.isFinite(z)) {
      warnings.push('dropped an edge link with an unknown kind');
      continue;
    }
    const clean: EdgeConnection = {
      kind,
      x: Math.max(0, Math.min(1, x)),
      z: Math.max(0, Math.min(1, z)),
      labelKey: typeof edge.labelKey === 'string' && edge.labelKey ? edge.labelKey : kind === 'road' ? 'map.edge.countryRoad' : 'map.edge.river',
    };
    const { side, cell } = edgeCellOf(clean, size);
    const key = `${side}:${cell}`;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push(clean);
  }
  return edges;
}

/**
 * Read a payload into a map. Never throws: a file that is not a map, a newer format, wrong array
 * lengths or a built-in id each get their own message key. Unknown tags and out-of-range heights
 * are clamped with one warning, and the map still loads (§4, §15).
 */
export function payloadToMap(raw: unknown): MapReadResult {
  const payload = asRecord(raw);
  if (!payload) return { ok: false, reasonKey: 'msg.editor.badFile' };
  const mapFormat = Number(payload.mapFormat);
  if (!Number.isFinite(mapFormat)) return { ok: false, reasonKey: 'msg.editor.badFile' };
  if (mapFormat > MAP_FORMAT) return { ok: false, reasonKey: 'msg.save.tooNew' };
  if (mapFormat < 1) return { ok: false, reasonKey: 'msg.editor.badFile' };

  const id = typeof payload.id === 'string' ? payload.id : '';
  if (isBuiltInMapId(id)) return { ok: false, reasonKey: 'msg.editor.badFile' };

  const size = Number(payload.size);
  if (!isMapSize(size)) return { ok: false, reasonKey: 'msg.editor.badFile' };

  const startRaw = asRecord(payload.start);
  const startX = Number(startRaw?.x);
  const startZ = Number(startRaw?.z);
  if (!Number.isFinite(startX) || !Number.isFinite(startZ)) return { ok: false, reasonKey: 'msg.editor.badFile' };

  const heightsRaw = decodeInt16(String(payload.heights ?? ''));
  const typesRaw = decodeBytes(String(payload.types ?? ''));
  const waterRaw = decodeInt16(String(payload.water ?? ''));
  if (heightsRaw.length !== (size + 1) * (size + 1)) return { ok: false, reasonKey: 'msg.editor.badFile' };
  if (typesRaw.length !== size * size) return { ok: false, reasonKey: 'msg.editor.badFile' };
  if (waterRaw.length !== size * size) return { ok: false, reasonKey: 'msg.editor.badFile' };

  const warnings: string[] = [];
  const heights = new Float32Array(heightsRaw.length);
  for (let index = 0; index < heightsRaw.length; index += 1) {
    const metres = centimetresToMeters(heightsRaw[index]);
    const clamped = Math.max(TERRAIN.minHeight, Math.min(TERRAIN.maxHeight, metres));
    if (clamped !== metres) warnings.push('clamped a height outside the game’s range');
    heights[index] = clamped;
  }
  const water = new Float32Array(waterRaw.length);
  for (let index = 0; index < waterRaw.length; index += 1) {
    const raw2 = waterRaw[index];
    water[index] = raw2 === -32768 ? NO_WATER : centimetresToMeters(raw2);
  }

  const tagsRaw = Array.isArray(payload.tags) ? payload.tags : [];
  const tags: string[] = [];
  for (const tag of tagsRaw) {
    if (typeof tag !== 'string') continue;
    if (!KNOWN_TAGS.has(tag)) {
      warnings.push(`dropped an unknown tag: ${tag}`);
      continue;
    }
    if (tags.length >= MAP_EDITOR.maxTags || tags.includes(tag)) continue;
    tags.push(tag);
  }

  const name = typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim() : 'Untitled Map';
  const description = typeof payload.description === 'string' ? payload.description.slice(0, MAP_EDITOR.descriptionMax) : '';
  const seed = Number(payload.seed);
  const now = new Date().toISOString();
  const map: CustomMap = {
    id: freshMapId(),
    name: name.slice(0, MAP_EDITOR.nameMax),
    description,
    tags,
    size,
    seed: Number.isFinite(seed) ? Math.floor(seed) : 1,
    heights,
    types: typesRaw,
    water,
    edges: sanitiseEdges(payload.edges, size, warnings),
    start: {
      x: Math.max(0, Math.min(size - 1, Math.round(startX))),
      z: Math.max(0, Math.min(size - 1, Math.round(startZ))),
    },
    startMoney: clampStartMoney(typeof payload.startMoney === 'number' ? payload.startMoney : null),
    source: 'imported',
    createdAt: now,
    updatedAt: now,
  };
  return { ok: true, map, thumbnail: typeof payload.thumbnail === 'string' ? payload.thumbnail : '', warnings };
}

function payloadBytes(payload: unknown): number {
  try {
    return new TextEncoder().encode(JSON.stringify(payload)).length;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

/** Write a map to the text of a `.map` file: gzipped where the browser can, plain JSON where not. */
export async function exportMapFile(map: CustomMap, thumbnail = ''): Promise<string> {
  const payload = mapToPayload(map, thumbnail);
  const plain = JSON.stringify(payload);
  const gzipped = await gzipText(plain);
  if (!gzipped) return JSON.stringify({ format: MAP_FILE_FORMAT, formatVersion: MAP_FILE_PLAIN, map: payload });
  return JSON.stringify({
    format: MAP_FILE_FORMAT,
    formatVersion: MAP_FILE_GZIP,
    data: encodeBytes(gzipped),
  });
}

/** Read a `.map` file. Never throws; every refusal has its message key. */
export async function importMapFile(text: string): Promise<MapReadResult> {
  if (new TextEncoder().encode(text).length > MAP_EDITOR.maxFileBytes['384']) {
    return { ok: false, reasonKey: 'msg.editor.badFile' };
  }
  let wrapper: Record<string, unknown> | null;
  try {
    wrapper = asRecord(JSON.parse(text));
  } catch {
    return { ok: false, reasonKey: 'msg.editor.badFile' };
  }
  if (!wrapper || wrapper.format !== MAP_FILE_FORMAT) return { ok: false, reasonKey: 'msg.editor.badFile' };
  const formatVersion = Number(wrapper.formatVersion);
  if (formatVersion > MAP_FILE_GZIP) return { ok: false, reasonKey: 'msg.save.tooNew' };

  let payload: unknown = wrapper.map;
  if (formatVersion === MAP_FILE_GZIP) {
    if (typeof wrapper.data !== 'string') return { ok: false, reasonKey: 'msg.editor.badFile' };
    const inner = await gunzipText(decodeBytes(wrapper.data));
    if (!inner) return { ok: false, reasonKey: 'msg.editor.badFile' };
    try {
      payload = JSON.parse(inner);
    } catch {
      return { ok: false, reasonKey: 'msg.editor.badFile' };
    }
  } else if (formatVersion !== MAP_FILE_PLAIN) {
    return { ok: false, reasonKey: 'msg.editor.badFile' };
  }

  const size = Number((payload as { size?: unknown } | null)?.size);
  const cap = MAP_EDITOR.maxFileBytes[String(size) as keyof typeof MAP_EDITOR.maxFileBytes];
  if (typeof cap === 'number' && payloadBytes(payload) > cap) return { ok: false, reasonKey: 'msg.editor.badFile' };

  const result = payloadToMap(payload);
  if (result.ok && result.warnings.length > 0) {
    console.warn('[map] imported with fixes', result.warnings);
  }
  return result;
}
