/**
 * The city's night lights (day-night spec §2): street lamps switch on at dusk and building
 * windows light one by one through the evening.
 *
 * Every mesh in the city is one merged, vertex-coloured buffer lit by the sun, so a lamp head
 * cannot simply become emissive. Instead the builders write the small panels that should glow into
 * a second buffer — this one — and the scene draws it with an unlit material whose strength follows
 * the clock. Each vertex carries an `aGlow` threshold: at strength 0 (day) nothing shows, and as
 * dusk deepens a panel comes on once the strength passes its own threshold. Lamps use 0 (all at
 * dusk); windows use a spread of thresholds, which is what makes them light one by one (§12's
 * "window lights via instance attribute").
 */
import balance from '../data/balance.json';
import type { ClockState } from '../engine/clock';
import type { MeshData } from './terrainMesh';
import { rgbOf, type Rgb } from './utilityMesh';

const TIME = balance.time;

/** Sodium-warm light, the colour of the lamp heads and lit windows. */
export const LAMP_GLOW: Rgb = rgbOf('#ffe0a3');
export const WINDOW_GLOW: Rgb = rgbOf('#ffd9a0');

export interface GlowBuffers {
  positions: number[];
  normals: number[];
  colors: number[];
  indices: number[];
  /** Per vertex: the night strength at which this panel starts to come on (0 = at dusk). */
  thresholds: number[];
}

export interface GlowMeshData extends MeshData {
  thresholds: Float32Array;
}

export function emptyGlow(): GlowBuffers {
  return { positions: [], normals: [], colors: [], indices: [], thresholds: [] };
}

export function glowTriangles(buffers: GlowBuffers): number {
  return buffers.indices.length / 3;
}

/** Add one flat panel, given its four corners in scene metres (wound either way; the material draws both sides). */
export function glowQuad(
  buffers: GlowBuffers,
  a: readonly number[],
  b: readonly number[],
  c: readonly number[],
  d: readonly number[],
  rgb: Rgb,
  threshold = 0,
): void {
  const base = buffers.positions.length / 3;
  for (const point of [a, b, c, d]) {
    buffers.positions.push(point[0], point[1], point[2]);
    buffers.normals.push(0, 1, 0);
    buffers.colors.push(rgb[0], rgb[1], rgb[2]);
    buffers.thresholds.push(threshold);
  }
  buffers.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

/** Add a box of glowing panels (a lamp head, a glowing fitting) in scene metres. */
export function glowBox(
  buffers: GlowBuffers,
  cx: number,
  cz: number,
  y0: number,
  y1: number,
  width: number,
  depth: number,
  rgb: Rgb,
  threshold = 0,
): void {
  const hx = width / 2;
  const hz = depth / 2;
  const p = (x: number, y: number, z: number) => [cx + x, y, cz + z];
  glowQuad(buffers, p(-hx, y1, hz), p(hx, y1, hz), p(hx, y1, -hz), p(-hx, y1, -hz), rgb, threshold);
  glowQuad(buffers, p(-hx, y0, -hz), p(hx, y0, -hz), p(hx, y0, hz), p(-hx, y0, hz), rgb, threshold);
  glowQuad(buffers, p(-hx, y0, hz), p(hx, y0, hz), p(hx, y1, hz), p(-hx, y1, hz), rgb, threshold);
  glowQuad(buffers, p(hx, y0, -hz), p(-hx, y0, -hz), p(-hx, y1, -hz), p(hx, y1, -hz), rgb, threshold);
  glowQuad(buffers, p(hx, y0, hz), p(hx, y0, -hz), p(hx, y1, -hz), p(hx, y1, hz), rgb, threshold);
  glowQuad(buffers, p(-hx, y0, -hz), p(-hx, y0, hz), p(-hx, y1, hz), p(-hx, y1, -hz), rgb, threshold);
}

export function toGlowMesh(buffers: GlowBuffers): GlowMeshData {
  return {
    positions: new Float32Array(buffers.positions),
    normals: new Float32Array(buffers.normals),
    colors: new Float32Array(buffers.colors),
    indices: new Uint32Array(buffers.indices),
    thresholds: new Float32Array(buffers.thresholds),
  };
}

function smooth(from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/**
 * How strongly the night lights burn: 0 in daylight, 1 at full night. Lamps and windows come on
 * through dusk (§20's Dusk begins at 18:30 and lasts two hours) and go out again through the first
 * hour after dawn. A fixed preset pins it, so Evening shows the city half-lit and Night fully on.
 */
export function glowStrength(clock: Pick<ClockState, 'minute' | 'fixedPreset'>): number {
  const preset = clock.fixedPreset;
  if (preset === 'night') return 1;
  if (preset === 'evening') return 0.6;
  if (preset) return 0;
  const minute = clock.minute;
  if (minute < TIME.dawnMinute || minute >= TIME.duskMinute + 120) return 1;
  if (minute < TIME.dawnMinute + 60) return 1 - smooth(TIME.dawnMinute, TIME.dawnMinute + 60, minute);
  if (minute < TIME.duskMinute) return 0;
  return smooth(TIME.duskMinute, TIME.duskMinute + 120, minute);
}

/** A stable 0..1 number from any integer, so the same window lights at the same minute every load. */
export function hash01(seed: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** The strength at which a window comes on: spread across dusk, so they light one by one. */
export function windowThreshold(seed: number): number {
  return 0.06 + hash01(seed) * 0.7;
}

/** A cheap number from a record id, so each building's windows keep their own pattern. */
export function seedOf(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}
