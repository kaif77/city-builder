// P-3.7: one approved American Hometown model per placed card, at the card's default size.
//
// `src/models/**` is READ ONLY here: we call the model's own `build()` once, copy its triangles into
// the game's merged vertex-coloured buffer and throw the materials away. The merged buffer carries no
// textures yet, so a model is baked to its silhouette plus flat colours — material colour where the
// material has one, and the average colour of its canvas texture where it is textured (Phase 13
// brings an atlas).
import * as THREE from 'three';
import manifest from '../data/americanModels.json';
import { americanModels } from '../models/american';
import type { MeshData } from './terrainMesh';

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

/** sRGB hex → the linear RGB the merged building buffer stores. */
export function rgbOf(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1), 16);
  return [
    toLinear(((value >> 16) & 255) / 255),
    toLinear(((value >> 8) & 255) / 255),
    toLinear((value & 255) / 255),
  ];
}

export interface BakedModel extends MeshData {
  /** Triangles in the baked model (its LOD0). */
  triangles: number;
  /** Ground-plan size in metres, before fitting into a lot. */
  size: { x: number; z: number };
  /** How far the model's own centre sits from the model origin, so it can be centred on a lot. */
  offset: { x: number; z: number };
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

/** Copy one model's triangles out of its materials and into one vertex-coloured buffer. */
function bakeModel(modelId: string): BakedModel | null {
  const definition = americanModels[modelId];
  if (!definition) return null;
  builds.set(modelId, (builds.get(modelId) ?? 0) + 1);

  const root = definition.build(0);
  root.updateMatrixWorld(true);
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const vertex = new THREE.Vector3();
  const normal = new THREE.Vector3();
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!(mesh.isMesh === true) || !mesh.visible) return;
    const geometry = mesh.geometry as THREE.BufferGeometry;
    const position = geometry.getAttribute('position');
    if (!position) return;
    const index = geometry.getIndex();
    const normalAttribute = geometry.getAttribute('normal');
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const total = index ? index.count : position.count;
    const groups =
      geometry.groups.length > 0 ? geometry.groups : [{ start: 0, count: total, materialIndex: 0 }];

    for (const group of groups) {
      const material = materials[group.materialIndex ?? 0] ?? materials[0];
      if (!material || material.visible === false) continue;
      const colour = materialColour(material);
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
          if (vertex.x < minX) minX = vertex.x;
          if (vertex.x > maxX) maxX = vertex.x;
          if (vertex.z < minZ) minZ = vertex.z;
          if (vertex.z > maxZ) maxZ = vertex.z;
        }
        const base = positions.length / 3 - 3;
        indices.push(base, base + 1, base + 2);
      }
    }
  });

  if (indices.length === 0) return null;
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
    indices: new Uint32Array(indices),
    triangles: indices.length / 3,
    size: { x: maxX - minX, z: maxZ - minZ },
    offset: { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 },
  };
}

/** A model's baked triangles, built once and reused for the life of the page. */
export function bakedModel(modelId: string): BakedModel | null {
  if (cache.has(modelId)) return cache.get(modelId) ?? null;
  const baked = bakeModel(modelId);
  cache.set(modelId, baked);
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

export interface BufferTarget {
  positions: number[];
  normals: number[];
  colors: number[];
  indices: number[];
}

/** The yaw that turns a model's +z front towards `front` on the map. */
function yawFor(front: string | null): number {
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
  const yaw = yawFor(front);
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const start = target.positions.length / 3;
  for (let i = 0; i < baked.positions.length; i += 3) {
    const px = (baked.positions[i] - baked.offset.x) * scale;
    const pz = (baked.positions[i + 2] - baked.offset.z) * scale;
    target.positions.push(x + px * cos + pz * sin, base + baked.positions[i + 1] * scale, z - px * sin + pz * cos);
    const nx = baked.normals[i];
    const nz = baked.normals[i + 2];
    target.normals.push(nx * cos + nz * sin, baked.normals[i + 1], -nx * sin + nz * cos);
    target.colors.push(baked.colors[i], baked.colors[i + 1], baked.colors[i + 2]);
  }
  for (let i = 0; i < baked.indices.length; i += 1) target.indices.push(start + baked.indices[i]);
}
