// P-3.7: one approved American Hometown model per placed card, at the card's default size.
//
// `src/models/**` is READ ONLY here: we call the model's own `build()` once, copy its triangles into
// the game's merged vertex-coloured buffer and throw the materials away. The merged buffer carries no
// textures yet, so a model is baked to its silhouette plus flat colours — material colour where the
// material has one, and the average colour of its canvas texture where it is textured (Phase 13
// brings an atlas).
import * as THREE from 'three';
import manifest from '../data/americanModels.json';
import motion from '../data/motion.json';
import { americanModels } from '../models/american';
// Types only: `nightLights.ts` needs this file while it loads, so a real import here would crash the game.
import type { GlowBuffers } from './nightLights';
import type { MeshData } from './terrainMesh';

// A hoisted function: the card pictures' tool enters this import circle from the other side.
function toLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** sRGB hex → the linear RGB the merged building buffer stores. */
export function rgbOf(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1), 16);
  return [
    toLinear(((value >> 16) & 255) / 255),
    toLinear(((value >> 8) & 255) / 255),
    toLinear((value & 255) / 255),
  ];
}

/** A part of a model that turns (a rotor, a winding wheel, a carousel's ponies), around its own pivot. */
export interface MovingPart {
  geometry: MeshData;
  pivot: [number, number, number];
  axis: 'x' | 'y' | 'z';
  /** Radians a second at full speed. */
  speed: number;
  /** True when the wind drives it, so the weather sets its speed. */
  wind: boolean;
}

/** Where a model lets smoke out: the top of a chimney, in model space, and how thick its plume is. */
export interface SmokeOutlet {
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface BakedModel extends MeshData {
  /** The triangles that stand still. The moving parts are in `indices` too, for a scene with no motion. */
  still: Uint32Array;
  moving: MovingPart[];
  smoke: SmokeOutlet[];
  /** Triangles in the baked model (its LOD0). */
  triangles: number;
  /** Ground-plan size in metres, before fitting into a lot. */
  size: { x: number; z: number };
  /** How far the model's own centre sits from the model origin, so it can be centred on a lot. */
  offset: { x: number; z: number };
  /** The model's own night lights (lamps, lit windows), in the same model space; null when it has none. */
  glow: MeshData | null;
  /**
   * The lit windows that differ from house to house: a wall marked `userData.variedLights` in the
   * model gives one entry per window, as a range of `glow` vertices. Empty for every other model.
   */
  variedPanes: VariedPane[];
}

export interface VariedPane {
  /** Which marked wall it is on, counted from 0. */
  wall: number;
  /** First `glow` vertex, and one past the last. */
  start: number;
  end: number;
}

/**
 * The colour a model material glows at night, or null when it stays dark. Materials that light
 * their windows from an emissive map are skipped: the merged buffer has no textures, and glowing
 * the whole wall instead of its lit panes would be wrong.
 */
function nightLightColour(material: THREE.Material): [number, number, number] | null {
  const standard = material as THREE.MeshStandardMaterial;
  if (!standard.userData?.nightGlow || standard.emissiveMap) return null;
  const emissive = standard.emissive;
  if (!emissive || (emissive.r === 0 && emissive.g === 0 && emissive.b === 0)) return null;
  return [emissive.r, emissive.g, emissive.b];
}

/** Lot size in cells the model was drawn for, from the catalogue. */
export function modelFootprint(modelId: string): { w: number; d: number } | null {
  const found = manifest.models.find((model) => model.id === modelId);
  return found ? { w: found.footprint.w, d: found.footprint.d } : null;
}

const cache = new Map<string, BakedModel | null>();
const builds = new Map<string, number>();
const textureColours = new Map<string, [number, number, number] | null>();

/**
 * The average colour of a model's canvas texture, sampled at 61 × 61 (a coarse 8 × 8 sample of a window-grid facade landed only on glass and baked it navy). Only in the browser: in tests
 * there is no canvas, the kit returns no texture, and the material's own colour is used instead.
 */
function averageTextureColour(texture: THREE.Texture): [number, number, number] | null {
  const cached = textureColours.get(texture.uuid);
  if (cached !== undefined) return cached;
  let colour: [number, number, number] | null = null;
  const image = texture.image as (CanvasImageSource & { width?: number; height?: number }) | undefined;
  if (image && image.width && image.height && typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 61;
      canvas.height = 61;
      const context = canvas.getContext('2d');
      if (context) {
        context.drawImage(image, 0, 0, 61, 61);
        const data = context.getImageData(0, 0, 61, 61).data;
        let r = 0;
        let g = 0;
        let b = 0;
        let n = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 16) continue;
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          n += 1;
        }
        if (n > 0) colour = [toLinear(r / n / 255), toLinear(g / n / 255), toLinear(b / n / 255)];
      }
    } catch {
      colour = null;
    }
  }
  textureColours.set(texture.uuid, colour);
  return colour;
}

function materialColour(material: THREE.Material): [number, number, number] {
  const standard = material as THREE.MeshStandardMaterial;
  if (standard.map) {
    const average = averageTextureColour(standard.map);
    if (average) return average;
  }
  const hex = standard.color ? standard.color.getHexString() : 'ffffff';
  return rgbOf(`#${hex}`);
}

interface Mover {
  model: string;
  names: string[];
  axis: string;
  speed: number;
  wind: boolean;
  pivot?: number[];
}

/** `smoke()` in the model kit draws one plume as this many puffs, the lowest one first. */
const PUFFS_PER_PLUME = 4;

/** True when the mesh, or a group it sits in, is one of the named moving parts. */
function isPartOf(node: THREE.Object3D, names: readonly string[]): boolean {
  for (let at: THREE.Object3D | null = node; at; at = at.parent) if (names.includes(at.name)) return true;
  return false;
}

/** The marked wall a mesh stands on, or null. */
function variedWallOf(node: THREE.Object3D): THREE.Object3D | null {
  for (let at: THREE.Object3D | null = node; at; at = at.parent) if (at.userData.variedLights) return at;
  return null;
}

/** Copy one model's triangles out of its materials and into one vertex-coloured buffer. */
function bakeModel(modelId: string, variant: number): BakedModel | null {
  const definition = americanModels[modelId];
  if (!definition) return null;
  builds.set(modelId, (builds.get(modelId) ?? 0) + 1);

  const root = definition.build(variant);
  root.updateMatrixWorld(true);
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  // The night lights of the same model, baked alongside: their triangles only, in the colour the
  // model's material glows (day-night §2).
  const glowPositions: number[] = [];
  const glowNormals: number[] = [];
  const glowColors: number[] = [];
  const glowIndices: number[] = [];
  const variedPanes: VariedPane[] = [];
  const variedWalls: THREE.Object3D[] = [];
  const vertex = new THREE.Vector3();
  const normal = new THREE.Vector3();
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const still: number[] = [];
  const smoke: SmokeOutlet[] = [];
  let puffs = 0;
  // Each mover is baked twice: into the body (for a scene with no motion) and on its own, around its pivot.
  const movers = (motion.movers as Mover[])
    .filter((mover) => mover.model === modelId)
    .map((mover) => {
      const at = new THREE.Vector3();
      if (mover.pivot) at.fromArray(mover.pivot);
      else root.getObjectByName(mover.names[0])?.getWorldPosition(at);
      return { mover, at, positions: [] as number[], normals: [] as number[], colors: [] as number[], indices: [] as number[] };
    });

  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!(mesh.isMesh === true) || !mesh.visible) return;
    const geometry = mesh.geometry as THREE.BufferGeometry;
    if (mesh.name === 'smoke') {
      // The kit's puffs are see-through blobs; baked they were solid grey boulders over the chimney.
      // Only the outlet is kept, and the scene draws a moving plume from it.
      if (puffs % PUFFS_PER_PLUME === 0) {
        mesh.getWorldPosition(vertex);
        geometry.computeBoundingSphere();
        const radius = (geometry.boundingSphere?.radius ?? 0.5) * mesh.getWorldScale(normal).x;
        smoke.push({ x: vertex.x, y: vertex.y, z: vertex.z, radius });
      }
      puffs += 1;
      return;
    }
    const part = movers.find((item) => isPartOf(mesh, item.mover.names));
    const position = geometry.getAttribute('position');
    if (!position) return;
    const index = geometry.getIndex();
    const normalAttribute = geometry.getAttribute('normal');
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const total = index ? index.count : position.count;
    const groups =
      geometry.groups.length > 0 ? geometry.groups : [{ start: 0, count: total, materialIndex: 0 }];

    const glowStart = glowPositions.length / 3;
    for (const group of groups) {
      const material = materials[group.materialIndex ?? 0] ?? materials[0];
      if (!material || material.visible === false) continue;
      const colour = materialColour(material);
      const glowColour = nightLightColour(material);
      const end = Math.min(group.start + group.count, total);
      for (let i = group.start; i + 2 < end; i += 3) {
        for (let corner = 0; corner < 3; corner += 1) {
          const at = index ? index.getX(i + corner) : i + corner;
          vertex.fromBufferAttribute(position, at).applyMatrix4(mesh.matrixWorld);
          if (normalAttribute) {
            normal.fromBufferAttribute(normalAttribute, at).applyMatrix3(normalMatrix).normalize();
          } else {
            normal.set(0, 1, 0);
          }
          positions.push(vertex.x, vertex.y, vertex.z);
          normals.push(normal.x, normal.y, normal.z);
          colors.push(colour[0], colour[1], colour[2]);
          if (glowColour) {
            glowPositions.push(vertex.x, vertex.y, vertex.z);
            glowNormals.push(normal.x, normal.y, normal.z);
            glowColors.push(glowColour[0], glowColour[1], glowColour[2]);
          }
          if (vertex.x < minX) minX = vertex.x;
          if (vertex.x > maxX) maxX = vertex.x;
          if (vertex.z < minZ) minZ = vertex.z;
          if (vertex.z > maxZ) maxZ = vertex.z;
        }
        const base = positions.length / 3 - 3;
        indices.push(base, base + 1, base + 2);
        if (part) {
          const from = part.positions.length / 3;
          for (let i3 = base * 3; i3 < base * 3 + 9; i3 += 3) {
            part.positions.push(positions[i3] - part.at.x, positions[i3 + 1] - part.at.y, positions[i3 + 2] - part.at.z);
            part.normals.push(normals[i3], normals[i3 + 1], normals[i3 + 2]);
            part.colors.push(colors[i3], colors[i3 + 1], colors[i3 + 2]);
          }
          part.indices.push(from, from + 1, from + 2);
        } else {
          still.push(base, base + 1, base + 2);
        }
        if (glowColour) {
          const glowBase = glowPositions.length / 3 - 3;
          glowIndices.push(glowBase, glowBase + 1, glowBase + 2);
        }
      }
    }
    const glowEnd = glowPositions.length / 3;
    const wall = glowEnd > glowStart ? variedWallOf(mesh) : null;
    if (wall) {
      if (!variedWalls.includes(wall)) variedWalls.push(wall);
      variedPanes.push({ wall: variedWalls.indexOf(wall), start: glowStart, end: glowEnd });
    }
  });

  if (indices.length === 0) return null;
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
    indices: new Uint32Array(indices),
    still: new Uint32Array(still),
    smoke,
    moving: movers
      .filter((part) => part.indices.length > 0)
      .map((part) => ({
        geometry: {
          positions: new Float32Array(part.positions),
          normals: new Float32Array(part.normals),
          colors: new Float32Array(part.colors),
          indices: new Uint32Array(part.indices),
        },
        pivot: [part.at.x, part.at.y, part.at.z] as [number, number, number],
        axis: part.mover.axis as MovingPart['axis'],
        speed: part.mover.speed,
        wind: part.mover.wind,
      })),
    triangles: indices.length / 3,
    size: { x: maxX - minX, z: maxZ - minZ },
    offset: { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 },
    glow:
      glowIndices.length > 0
        ? {
            positions: new Float32Array(glowPositions),
            normals: new Float32Array(glowNormals),
            colors: new Float32Array(glowColors),
            indices: new Uint32Array(glowIndices),
          }
        : null,
    variedPanes,
  };
}

/** A model's baked triangles, built once and reused for the life of the page. `variant` picks its colours. */
export function bakedModel(modelId: string, variant = 0): BakedModel | null {
  const key = variant ? `${modelId}#${variant}` : modelId;
  if (cache.has(key)) return cache.get(key) ?? null;
  const baked = bakeModel(modelId, variant);
  cache.set(key, baked);
  return baked;
}

/** How many times a model has actually been built (tests: the cache must keep this at one). */
export function bakeCount(modelId: string): number {
  return builds.get(modelId) ?? 0;
}

/** Forget the cache and the counters (tests only). */
export function resetModelBakeCache(): void {
  cache.clear();
  builds.clear();
  textureColours.clear();
}

/** One plume in the scene, in scene metres. */
export interface SmokeSource {
  x: number;
  y: number;
  z: number;
  radius: number;
}

/** One turning part in the scene: which model part, where its pivot is, and how it is turned and scaled. */
export interface Spinner {
  part: MovingPart;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

/**
 * What the mesh builders found that should move. A builder that is given one leaves the turning parts
 * out of its merged buffer and lists them here instead; without one everything is drawn standing still.
 */
export interface MotionSink {
  smoke: SmokeSource[];
  spinners: Spinner[];
  /** Set by the builder before each record: a stopped plant does not smoke and its rotor stands still. */
  running: boolean;
}

export function emptyMotion(): MotionSink {
  return { smoke: [], spinners: [], running: true };
}

export interface BufferTarget {
  positions: number[];
  normals: number[];
  colors: number[];
  indices: number[];
  motion?: MotionSink;
}

/** The yaw that turns a model's +z front towards `front` on the map. */
export function yawFor(front: string | null): number {
  if (front === 'N') return Math.PI;
  if (front === 'E') return Math.PI / 2;
  if (front === 'W') return -Math.PI / 2;
  return 0;
}

/**
 * Append a baked model to the merged building buffer, centred on (x, z) and standing on `base`,
 * turned so its front faces `front` and scaled to fit the lot.
 */
export function appendBakedModel(
  target: BufferTarget,
  baked: BakedModel,
  x: number,
  base: number,
  z: number,
  front: string | null,
  scale: number,
): void {
  const sink = target.motion;
  // A stopped rotor is part of the body, exactly as it is without motion.
  const turning = sink?.running === true && baked.moving.length > 0;
  appendBakedGeometry(target, turning ? { ...baked, indices: baked.still } : baked, baked, x, base, z, front, scale);
  if (!sink?.running) return;
  const yaw = yawFor(front);
  const place = (px: number, py: number, pz: number) => {
    const dx = (px - baked.offset.x) * scale;
    const dz = (pz - baked.offset.z) * scale;
    return { x: x + dx * Math.cos(yaw) + dz * Math.sin(yaw), y: base + py * scale, z: z - dx * Math.sin(yaw) + dz * Math.cos(yaw) };
  };
  for (const part of baked.moving) sink.spinners.push({ part, ...place(...part.pivot), yaw, scale });
  for (const outlet of baked.smoke) sink.smoke.push({ ...place(outlet.x, outlet.y, outlet.z), radius: outlet.radius * scale });
}

/** The same transform for any of a model's buffers; `frame` supplies the centre it is fitted to. */
function appendBakedGeometry(
  target: BufferTarget,
  geometry: MeshData,
  frame: BakedModel,
  x: number,
  base: number,
  z: number,
  front: string | null,
  scale: number,
): void {
  const yaw = yawFor(front);
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const start = target.positions.length / 3;
  for (let i = 0; i < geometry.positions.length; i += 3) {
    const px = (geometry.positions[i] - frame.offset.x) * scale;
    const pz = (geometry.positions[i + 2] - frame.offset.z) * scale;
    target.positions.push(x + px * cos + pz * sin, base + geometry.positions[i + 1] * scale, z - px * sin + pz * cos);
    const nx = geometry.normals[i];
    const nz = geometry.normals[i + 2];
    target.normals.push(nx * cos + nz * sin, geometry.normals[i + 1], -nx * sin + nz * cos);
    target.colors.push(geometry.colors[i], geometry.colors[i + 1], geometry.colors[i + 2]);
  }
  for (let i = 0; i < geometry.indices.length; i += 1) target.indices.push(start + geometry.indices[i]);
}

/**
 * Append a model's own night lights to the glow buffer, in the same place and turn as its body.
 * They come on just after the street lamps, so a placed building's windows and signage light with
 * the rest of the city (day-night §2). `paneAt` gives each window on a marked wall its own switch-on
 * point (`houseWindow` in `nightLights.ts`), so every house lights a different mix.
 */
export function appendBakedGlow(
  target: GlowBuffers | undefined,
  baked: BakedModel,
  x: number,
  base: number,
  z: number,
  front: string | null,
  scale: number,
  threshold = 0.12,
  paneAt?: (wall: number, index: number, count: number) => number,
): void {
  if (!target || !baked.glow) return;
  const before = target.positions.length / 3;
  appendBakedGeometry(target, baked.glow, baked, x, base, z, front, scale);
  const added = target.positions.length / 3 - before;
  const first = target.thresholds.length;
  for (let i = 0; i < added; i += 1) target.thresholds.push(threshold);
  if (!paneAt) return;
  const walls = new Map<number, VariedPane[]>();
  for (const pane of baked.variedPanes) walls.set(pane.wall, [...(walls.get(pane.wall) ?? []), pane]);
  for (const [wall, panes] of walls) {
    panes.forEach((pane, index) => {
      target.thresholds.fill(paneAt(wall, index, panes.length), first + pane.start, first + pane.end);
    });
  }
}
