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
import { hash01 } from './hash01';
import { rgbOf, type Rgb } from './utilityMesh';

export { hash01 };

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

/**
 * A soft pool of warm light on the ground under a lamp: a fan whose centre is the lamp colour and
 * whose rim is black. The night material adds its colour to the scene, so black adds nothing and
 * the pool fades out smoothly into the dark.
 */
export function glowPool(
  buffers: GlowBuffers,
  cx: number,
  y: number,
  cz: number,
  radius: number,
  rgb: Rgb,
  threshold = 0,
  strength = 0.2,
): void {
  // Centre, a mid ring and a black rim, so the light falls off softly instead of ending at an edge.
  const segments = 24;
  const rings = [
    { at: 0.35, level: 0.62 },
    { at: 0.7, level: 0.2 },
    { at: 1, level: 0 },
  ];
  const base = buffers.positions.length / 3;
  buffers.positions.push(cx, y, cz);
  buffers.normals.push(0, 1, 0);
  buffers.colors.push(rgb[0] * strength, rgb[1] * strength, rgb[2] * strength);
  buffers.thresholds.push(threshold);
  for (const ring of rings) {
    for (let i = 0; i < segments; i += 1) {
      const angle = (i / segments) * Math.PI * 2;
      buffers.positions.push(cx + Math.cos(angle) * radius * ring.at, y, cz + Math.sin(angle) * radius * ring.at);
      buffers.normals.push(0, 1, 0);
      const level = strength * ring.level;
      buffers.colors.push(rgb[0] * level, rgb[1] * level, rgb[2] * level);
      buffers.thresholds.push(threshold);
    }
  }
  const first = base + 1;
  for (let i = 0; i < segments; i += 1) {
    const n = (i + 1) % segments;
    buffers.indices.push(base, first + i, first + n);
    for (let ring = 0; ring < rings.length - 1; ring += 1) {
      const inner = first + ring * segments;
      const outer = inner + segments;
      buffers.indices.push(inner + i, outer + i, outer + n, inner + i, outer + n, inner + n);
    }
  }
}

/**
 * A halo around a light: a round soft glow that always faces the camera. The four corners all sit on
 * the light's position; each carries its corner (-1..1) and the halo's half-size as a negative
 * `normal.z`, and the night material spreads them across the screen and fades the disc to nothing.
 */
export function glowHalo(
  buffers: GlowBuffers,
  cx: number,
  cy: number,
  cz: number,
  halfSize: number,
  rgb: Rgb,
  threshold = 0,
  strength = 0.9,
): void {
  const base = buffers.positions.length / 3;
  for (const [u, v] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    buffers.positions.push(cx, cy, cz);
    buffers.normals.push(u, v, -halfSize);
    buffers.colors.push(rgb[0] * strength, rgb[1] * strength, rgb[2] * strength);
    buffers.thresholds.push(threshold);
  }
  buffers.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

/**
 * A faint cone of light from a lamp head down to the road: brightest at the head, black at the
 * ground, so added to the scene it reads as light hanging in the air.
 */
export function glowCone(
  buffers: GlowBuffers,
  cx: number,
  headY: number,
  cz: number,
  groundY: number,
  radius: number,
  rgb: Rgb,
  threshold = 0,
  strength = 0.14,
  /** Where the cone lands, when the lamp leans its light away from straight down. */
  landX = cx,
  landZ = cz,
): void {
  const segments = 14;
  const base = buffers.positions.length / 3;
  buffers.positions.push(cx, headY, cz);
  buffers.normals.push(0, 1, 0);
  buffers.colors.push(rgb[0] * strength, rgb[1] * strength, rgb[2] * strength);
  buffers.thresholds.push(threshold);
  for (let i = 0; i < segments; i += 1) {
    const angle = (i / segments) * Math.PI * 2;
    buffers.positions.push(landX + Math.cos(angle) * radius, groundY, landZ + Math.sin(angle) * radius);
    buffers.normals.push(0, 1, 0);
    buffers.colors.push(0, 0, 0);
    buffers.thresholds.push(threshold);
  }
  for (let i = 0; i < segments; i += 1) buffers.indices.push(base, base + 1 + i, base + 1 + ((i + 1) % segments));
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

/** How many of a house's back and side windows are lit on average, and a switch-on point no night reaches. */
const HOUSE_LIT_SHARE = 0.5;
const NEVER_LIT = 2;

/**
 * When one back or side window of a placed house comes on. Some rooms stay dark and the rest come on
 * one by one, the same way every night for one house, but no wall is ever all dark.
 */
export function houseWindow(seed: number, wall: number, index: number, count: number): number {
  const always = Math.floor(hash01(seed + (wall + 1) * 104729) * count);
  const key = seed + (wall + 1) * 15485863 + (index + 1) * 7919;
  return index === always || hash01(key) < HOUSE_LIT_SHARE ? windowThreshold(key + 977) : NEVER_LIT;
}
