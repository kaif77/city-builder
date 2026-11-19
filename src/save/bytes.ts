/**
 * Base64 codecs for the city's ground (saves.md §10).
 *
 * The world keeps its ground in typed arrays (a height per corner, a ground type and a water level
 * per cell). Writing those straight into JSON costs four to eight characters a number, so the save
 * stores them as base64 of their raw little-endian bytes: 5 bytes a cell on disk (height 2, type 1,
 * water 2), which is the figure `map-editor.md` §10 quotes. The codecs are pure, so the round trip
 * is unit-tested without a browser or a database.
 */

const CHUNK = 0x8000;

function toBinary(bytes: Uint8Array): string {
  let text = '';
  for (let index = 0; index < bytes.length; index += CHUNK) {
    text += String.fromCharCode(...bytes.subarray(index, index + CHUNK));
  }
  return text;
}

function fromBinary(text: string): Uint8Array {
  const bytes = new Uint8Array(text.length);
  for (let index = 0; index < text.length; index += 1) bytes[index] = text.charCodeAt(index);
  return bytes;
}

export function encodeBytes(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  if (typeof btoa === 'function') return btoa(toBinary(bytes));
  // Node without a DOM (older test runners): Buffer is the only base64 writer there.
  return Buffer.from(bytes).toString('base64');
}

export function decodeBytes(text: string): Uint8Array {
  if (!text) return new Uint8Array(0);
  try {
    if (typeof atob === 'function') return fromBinary(atob(text));
    return new Uint8Array(Buffer.from(text, 'base64'));
  } catch {
    return new Uint8Array(0);
  }
}

function viewOf(bytes: Uint8Array): DataView {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

/** Little-endian 16-bit values (heights and water levels in centimetres). */
export function encodeInt16(values: Int16Array): string {
  const bytes = new Uint8Array(values.length * 2);
  const view = viewOf(bytes);
  for (let index = 0; index < values.length; index += 1) view.setInt16(index * 2, values[index], true);
  return encodeBytes(bytes);
}

export function decodeInt16(text: string): Int16Array {
  const bytes = decodeBytes(text);
  const count = Math.floor(bytes.length / 2);
  const values = new Int16Array(count);
  const view = viewOf(bytes);
  for (let index = 0; index < count; index += 1) values[index] = view.getInt16(index * 2, true);
  return values;
}

export function encodeUint32(values: Uint32Array): string {
  const bytes = new Uint8Array(values.length * 4);
  const view = viewOf(bytes);
  for (let index = 0; index < values.length; index += 1) view.setUint32(index * 4, values[index], true);
  return encodeBytes(bytes);
}

export function decodeUint32(text: string): Uint32Array {
  const bytes = decodeBytes(text);
  const count = Math.floor(bytes.length / 4);
  const values = new Uint32Array(count);
  const view = viewOf(bytes);
  for (let index = 0; index < count; index += 1) values[index] = view.getUint32(index * 4, true);
  return values;
}

/** Metres → whole centimetres, the unit the save stores. */
export function metersToCentimetres(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-32767, Math.min(32767, Math.round(value * 100)));
}

export function centimetresToMeters(value: number): number {
  return value / 100;
}

/**
 * gzip for the exported files (`.city` and `.map`). The browser's own streams when they exist, and
 * null when they do not, so the caller writes plain JSON and every test environment round-trips.
 */
export function hasCompression(): boolean {
  return typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';
}

export async function gzipText(text: string): Promise<Uint8Array | null> {
  if (!hasCompression()) return null;
  try {
    const bytes = new TextEncoder().encode(text);
    const stream = new Blob([bytes as unknown as BlobPart]).stream().pipeThrough(new CompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    return null;
  }
}

export async function gunzipText(bytes: Uint8Array): Promise<string | null> {
  if (!hasCompression()) return null;
  try {
    const stream = new Blob([bytes as unknown as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(stream).text();
  } catch {
    return null;
  }
}
