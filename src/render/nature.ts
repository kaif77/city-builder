import * as THREE from 'three';
import data from '../data/nature.json';
import { CELL_METERS, TERRAIN_TYPES, type TerrainWorld } from '../engine/world';
import { hash01 } from './hash01';
import type { QualityPreset } from './quality';

/**
 * Trees, bushes, flowers and tufts of grass (better look, step 2). Every plant is our own shape built here
 * from lumps, drawn as shared copies: full of leaves close by, one simple crown further off, a speck far away.
 */
export type TreeKind = 'pine' | 'broad' | 'slim';
export type GroundKind = 'bush' | 'flowers' | 'tuft';

export interface Plant {
  kind: TreeKind;
  x: number;
  y: number;
  z: number;
  /** 1 is a tree `TREE_HEIGHT` metres tall. */
  size: number;
  seed: number;
}

export const TREE_HEIGHT = 9;
/** The kinds by the `variant` a tree of the map is saved with. */
const VARIANTS: readonly TreeKind[] = ['pine', 'slim', 'broad'];
const KINDS: readonly TreeKind[] = ['pine', 'broad', 'slim'];
const TIERS = 3;
/** How far the camera may go (as a share of its distance) or turn (radians) before the trees are sorted again. */
const STEP = 0.06;
/** Shadows of trees just outside the picture still fall into it. */
const SHADOW_MARGIN = 30;
const NATURE_DETAIL = data.detail as unknown as Record<QualityPreset, { full: number; middle: number; ground: number }>;

/** Soft noise for shaders, 0 to 1 over a plane: the ground and the leaves use the same. */
export const SOFT_NOISE = `
float roll(vec2 p) { vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(roll(i), roll(i + vec2(1.0, 0.0)), f.x), mix(roll(i + vec2(0.0, 1.0)), roll(i + 1.0), f.x), f.y);
}`;

// ---- Shapes -----------------------------------------------------------------

class Shape {
  private at: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private leaf: number[] = [];

  /** `leaf` parts take the colour of their own plant; `rgb` is then only their light and shade. */
  add(geometry: THREE.BufferGeometry, leaf: boolean, paint: (p: THREE.Vector3) => readonly [number, number, number], normal?: (p: THREE.Vector3, n: THREE.Vector3) => void): this {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const from = flat.getAttribute('position');
    const n = flat.getAttribute('normal');
    const p = new THREE.Vector3();
    const v = new THREE.Vector3();
    for (let i = 0; i < from.count; i += 1) {
      p.fromBufferAttribute(from, i);
      v.fromBufferAttribute(n, i);
      normal?.(p, v);
      this.at.push(p.x, p.y, p.z);
      this.normals.push(v.x, v.y, v.z);
      this.colors.push(...paint(p));
      this.leaf.push(leaf ? 1 : 0);
    }
    flat.dispose();
    geometry.dispose();
    return this;
  }

  /** A lump of leaves: a ball pushed in and out, dark below and light on top, lit as part of the whole crown. */
  lump(x: number, y: number, z: number, r: number, detail: number, crown: { y: number; low: number; high: number }, squash = 0.86): this {
    const ball = new THREE.IcosahedronGeometry(1, detail);
    const at = ball.getAttribute('position');
    const p = new THREE.Vector3();
    for (let i = 0; i < at.count; i += 1) {
      p.fromBufferAttribute(at, i);
      // The same corner must move the same way in each of its triangles.
      const push = 0.84 + 0.32 * hash01(Math.round(p.x * 50) * 71 + Math.round(p.y * 50) * 131 + Math.round(p.z * 50) * 193 + Math.round(x * 90 + y * 40 + z * 17));
      p.multiplyScalar(r * push);
      at.setXYZ(i, x + p.x, y + p.y * squash, z + p.z);
    }
    const tone = 0.92 + 0.16 * hash01(Math.round(x * 31 + y * 57 + z * 83));
    const middle = new THREE.Vector3(x, y, z);
    const heart = new THREE.Vector3(0, crown.y, 0);
    const away = new THREE.Vector3();
    return this.add(
      ball,
      true,
      (q) => {
        const up = Math.min(1, Math.max(0, (q.y - crown.low) / (crown.high - crown.low)));
        const light = (0.55 + 0.6 * up) * tone;
        return [light, light, light * (1 - 0.12 * up)];
      },
      (q, n) => n.copy(q).sub(middle).normalize().addScaledVector(away.copy(q).sub(heart).normalize(), 0.7).normalize(),
    );
  }

  trunk(height: number, r: number, sides: number, hex: string): this {
    const c = new THREE.Color(hex);
    return this.add(new THREE.CylinderGeometry(r * 0.6, r, height, sides, 1, true).translate(0, height / 2, 0), false, () => [c.r, c.g, c.b]);
  }

  /** One skirt of a pine: a cone whose hem goes in and out. */
  skirt(y: number, h: number, r: number, sides: number, light: number): this {
    const cone = new THREE.ConeGeometry(r, h, sides, 1, true).translate(0, y + h / 2, 0);
    const at = cone.getAttribute('position');
    for (let i = 0; i < at.count; i += 1) {
      if (at.getY(i) > y + h / 2) continue;
      const step = Math.round(((Math.atan2(at.getZ(i), at.getX(i)) / Math.PI / 2 + 1) * sides) % sides) % sides;
      const reach = step % 2 ? 0.76 : 1.04;
      at.setXYZ(i, at.getX(i) * reach, at.getY(i) + (step % 2 ? 0.35 : -0.1), at.getZ(i) * reach);
    }
    return this.add(cone, true, (p) => {
      const tone = light * (1.12 - 0.5 * ((p.y - y) / h));
      return [tone, tone, tone];
    });
  }

  done(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('aLeaf', new THREE.Float32BufferAttribute(this.leaf, 1));
    return geometry;
  }
}

const BARK = '#77604c';
const PALE_BARK = '#cfc6b2';

/** One tree at one of three levels of detail, standing on 0, `TREE_HEIGHT` metres tall. */
export function treeShape(kind: TreeKind, tier: number): THREE.BufferGeometry {
  const shape = new Shape();
  if (kind === 'pine') {
    shape.trunk(tier === 0 ? 2.4 : 1.6, 0.34, tier === 0 ? 6 : 3, BARK);
    const skirts = [5, 3, 1][tier];
    const sides = [12, 8, 5][tier];
    for (let i = 0; i < skirts; i += 1) {
      const t = i / skirts;
      const y = 1.2 + 7.2 * t;
      shape.skirt(y, i === skirts - 1 ? TREE_HEIGHT - y : (7.2 / skirts) * 1.5, 2.7 * (1 - t * 0.78), sides, 0.85 + 0.3 * t);
    }
    return shape.done();
  }
  const slim = kind === 'slim';
  const crown = slim ? { y: 5.6, low: 2.4, high: 9 } : { y: 5, low: 2, high: 9 };
  shape.trunk(slim ? 4 : 3.4, slim ? 0.24 : 0.42, tier === 0 ? 7 : 3, slim ? PALE_BARK : BARK);
  if (tier > 0) {
    if (tier === 2) return shape.lump(0, 5.5, 0, slim ? 2.4 : 3.05, 0, crown, slim ? 1.35 : 1.08).done();
    if (slim) return shape.lump(0, 4.9, 0, 2.1, 1, crown, 1.1).lump(0.2, 7.2, 0, 1.5, 0, crown, 1.1).done();
    return shape.lump(-0.4, 5, 0.2, 2.6, 1, crown, 1).lump(1.3, 6.3, -0.6, 1.8, 0, crown).lump(-0.9, 7, -0.5, 1.5, 0, crown).done();
  }
  if (slim) {
    shape.lump(0, 7.4, 0, 1.45, 1, crown, 1.1).lump(0.2, 5.6, 0.1, 1.85, 1, crown, 1);
    for (let i = 0; i < 4; i += 1) {
      const a = i * 1.7 + 0.4;
      shape.lump(Math.cos(a) * 1.15, 4.1 + (i % 2) * 1.5, Math.sin(a) * 1.15, 1.2, 1, crown);
    }
    return shape.done();
  }
  shape.lump(0, 5.5, 0, 2.25, 1, crown).lump(0.3, 7.4, -0.2, 1.65, 1, crown);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    shape.lump(Math.cos(a) * 1.75, 4.2 + (i % 2) * 1.1, Math.sin(a) * 1.75, 1.35 + (i % 3) * 0.12, 1, crown);
  }
  return shape.done();
}

/** A bush, a patch of flowers or a tuft of grass, standing on 0. */
export function groundShape(kind: GroundKind): THREE.BufferGeometry {
  const shape = new Shape();
  if (kind === 'bush') {
    const crown = { y: 0.3, low: -0.2, high: 1.6 };
    return shape.lump(0, 0.55, 0, 0.85, 1, crown).lump(0.7, 0.4, 0.25, 0.6, 1, crown).lump(-0.55, 0.42, -0.4, 0.65, 1, crown).done();
  }
  const upright = (_: THREE.Vector3, n: THREE.Vector3) => n.set(0, 1, 0);
  const green = new THREE.Color(data.leaves.tuft[0]);
  const count = kind === 'flowers' ? 16 : 7;
  for (let i = 0; i < count; i += 1) {
    const a = i * 2.4;
    const far = Math.sqrt((i + 0.4) / count) * (kind === 'flowers' ? 1.9 : 0.6);
    const x = Math.cos(a) * far;
    const z = Math.sin(a) * far;
    const h = 0.35 + 0.3 * hash01(i * 37 + 5);
    // A blade: one thin triangle seen from both sides.
    const blade = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(x - Math.sin(a) * 0.09, 0, z + Math.cos(a) * 0.09),
      new THREE.Vector3(x + Math.sin(a) * 0.09, 0, z - Math.cos(a) * 0.09),
      new THREE.Vector3(x + Math.cos(a) * 0.16, h, z + Math.sin(a) * 0.16),
    ]);
    blade.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
    if (kind === 'tuft') shape.add(blade, true, (p) => (p.y > 0.1 ? [1.15, 1.15, 1] : [0.75, 0.75, 0.75]), upright);
    else {
      shape.add(blade, false, () => [green.r, green.g, green.b], upright);
      const petal = 0.2 + 0.08 * hash01(i * 53 + 11);
      shape.add(new THREE.ConeGeometry(petal, 0.1, 5, 1, true).rotateX(Math.PI).translate(x + Math.cos(a) * 0.16, h, z + Math.sin(a) * 0.16), true, () => [1, 1, 1], upright);
    }
  }
  return shape.done();
}

// ---- Which plants, and where --------------------------------------------------

/** Every tree of the map that nothing stands on, in scene metres. */
export function mapTrees(world: TerrainWorld): Plant[] {
  const half = (world.size * CELL_METERS) / 2;
  const out: Plant[] = [];
  for (const tree of world.trees) {
    const x = Math.floor(tree.x);
    const z = Math.floor(tree.z);
    if (world.isWater(x, z) || world.isBlockedCell(x, z)) continue;
    out.push({
      kind: VARIANTS[tree.variant] ?? 'broad',
      x: tree.x * CELL_METERS - half,
      y: world.heightAt(tree.x, tree.z) - 0.2,
      z: tree.z * CELL_METERS - half,
      size: 0.7 + tree.height * 0.35,
      seed: z * world.size + x,
    });
  }
  return out;
}

export interface GroundPlant {
  kind: GroundKind;
  x: number;
  y: number;
  z: number;
  size: number;
  seed: number;
}

/** Soft patches over the map, 0 to 1, so flowers stand together. */
function patch(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const ease = (t: number) => t * t * (3 - 2 * t);
  const corner = (cx: number, cz: number) => hash01(cx * 4517 + cz * 9176 + 77);
  const fx = ease(x - ix);
  const near = corner(ix, iz) + (corner(ix + 1, iz) - corner(ix, iz)) * fx;
  const far = corner(ix, iz + 1) + (corner(ix + 1, iz + 1) - corner(ix, iz + 1)) * fx;
  return near + (far - near) * ease(z - iz);
}

/** The bushes, flowers and tufts within `reach` metres of a spot. Worked out from the tile alone, so they never move. */
export function groundPlants(world: TerrainWorld, sceneX: number, sceneZ: number, reach: number, woods: ReadonlySet<number>): GroundPlant[] {
  const { chance, steepest } = data;
  const half = (world.size * CELL_METERS) / 2;
  const midX = Math.floor((sceneX + half) / CELL_METERS);
  const midZ = Math.floor((sceneZ + half) / CELL_METERS);
  const cells = Math.ceil(reach / CELL_METERS);
  const out: GroundPlant[] = [];
  for (let z = midZ - cells; z <= midZ + cells; z += 1) {
    for (let x = midX - cells; x <= midX + cells; x += 1) {
      if (!world.inBounds(x, z) || (x - midX) ** 2 + (z - midZ) ** 2 > cells * cells) continue;
      const index = world.cellIndex(x, z);
      if (world.isWater(x, z) || world.isBlockedCell(x, z) || world.surfaces?.[index]) continue;
      const growth = TERRAIN_TYPES[world.types[index]]?.treeGrowth ?? 0;
      // Nothing grows on rock, snow and gravel.
      if (growth < 0.09 || world.slopePercent(x, z) > steepest) continue;
      const roll = (salt: number) => hash01(index * 13 + salt * 7919);
      const wooded = woods.has(index);
      const add = (kind: GroundKind, salt: number, size: number) => {
        // Under a tree a bush keeps off the trunk.
        const cx = x + (wooded ? (roll(salt) > 0.5 ? 0.78 : 0.2) : 0.2 + roll(salt) * 0.6);
        const cz = z + 0.2 + roll(salt + 1) * 0.6;
        out.push({ kind, x: cx * CELL_METERS - half, y: world.heightAt(cx, cz) - 0.06, z: cz * CELL_METERS - half, size, seed: index + salt });
      };
      const beside = wooded || woods.has(index + 1) || woods.has(index - 1) || woods.has(index + world.size) || woods.has(index - world.size);
      if (roll(1) < (beside ? chance.bushInWoods : chance.bush)) add('bush', 2, 0.8 + roll(4) * 0.8);
      if (!wooded && patch(x / 5, z / 5) > chance.flowersFrom && roll(5) < chance.flowers) add('flowers', 6, 0.9 + roll(8) * 0.7);
      if (roll(9) < chance.tuft) add('tuft', 10, 0.8 + roll(12) * 0.7);
    }
  }
  return out;
}

/** The level of detail at a distance: 0 all leaves, 2 the lightest. */
export function treeTier(distance: number, preset: QualityPreset): number {
  const { full, middle } = NATURE_DETAIL[preset];
  return distance < full ? 0 : distance < middle ? 1 : 2;
}

// ---- Drawing --------------------------------------------------------------------

const palette = (list: readonly string[]) => list.map((hex) => new THREE.Color(hex));
const LEAVES = {
  pine: palette(data.leaves.pine),
  broad: palette(data.leaves.broad),
  slim: palette(data.leaves.slim),
  bush: palette(data.leaves.bush),
  tuft: palette(data.leaves.tuft),
  flowers: palette(data.flowers),
};

interface Copies {
  mesh: THREE.InstancedMesh;
  room: number;
  used: number;
}

export class Nature {
  readonly group = new THREE.Group();
  readonly material: THREE.MeshStandardMaterial;
  private readonly small: THREE.MeshStandardMaterial;
  private readonly shapes = new Map<string, THREE.BufferGeometry>();
  private readonly copies = new Map<string, Copies>();
  private readonly sources = new Map<string, readonly Plant[]>();
  private trees: Array<Plant & { matrix: THREE.Matrix4; color: THREE.Color }> = [];
  private woods = new Set<number>();
  private treesDirty = true;
  private groundDirty = true;
  private groundAt = '';
  private readonly seenLens = new THREE.Matrix4();
  private readonly seenAt = new THREE.Vector3();
  private readonly seenTurn = new THREE.Quaternion();

  constructor(
    scene: THREE.Scene,
    private readonly world: TerrainWorld,
    private readonly preset: QualityPreset,
    private readonly shadows: boolean,
    sway: (shader: THREE.WebGLProgramParametersWithUniforms) => void,
  ) {
    this.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    this.material.onBeforeCompile = (shader) => {
      sway(shader);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aLeaf;\nvarying float vLeaf;\nvarying vec3 vSpot;\nvarying vec3 vFace;')
        .replace('#include <color_vertex>', '#include <color_vertex>\nif (aLeaf < 0.5) vColor.rgb = color;\nvLeaf = aLeaf;\nvSpot = position;\nvFace = normal;');
      // Clusters of leaves, light and dark between them.
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying float vLeaf;\nvarying vec3 vSpot;\nvarying vec3 vFace;${SOFT_NOISE}`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          if (vLeaf > 0.5) {
            // Seen from three sides and blended by which way the leaf faces, or the pattern would smear.
            vec3 side = pow(abs(vFace), vec3(3.0));
            side /= side.x + side.y + side.z;
            float leaves = soft(vSpot.zy * 3.3) * side.x + soft(vSpot.xz * 3.3) * side.y + soft(vSpot.xy * 3.3) * side.z;
            leaves = leaves * 0.55 + 0.45 * (soft(vSpot.zy * 8.3) * side.x + soft(vSpot.xz * 8.3) * side.y + soft(vSpot.xy * 8.3) * side.z);
            leaves = smoothstep(0.3, 0.7, leaves);
            float fine = 1.0 - smoothstep(0.12, 0.4, fwidth(vSpot.x) + fwidth(vSpot.y) + fwidth(vSpot.z));
            diffuseColor.rgb *= 1.0 + (leaves - 0.5) * 0.6 * fine;
          }`,
        );
    };
    this.small = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
    this.small.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aLeaf;')
        .replace('#include <color_vertex>', '#include <color_vertex>\nif (aLeaf < 0.5) vColor.rgb = color;');
      // Lit from above whichever side is seen, or half of the blades would be black.
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        () => THREE.ShaderChunk.normal_fragment_begin.replace(/float faceDirection = [^;]+;/, 'float faceDirection = 1.0;'),
      );
    };
    scene.add(this.group);
  }

  /** The trees of one part of the city ('map', 'gardens', 'parks'); they replace the ones given before. */
  set(source: string, plants: readonly Plant[]): void {
    this.sources.set(source, plants);
    if (source === 'map') {
      this.woods = new Set(plants.map((plant) => plant.seed));
      this.groundDirty = true;
    }
    const up = new THREE.Vector3(0, 1, 0);
    const spin = new THREE.Quaternion();
    this.trees = [...this.sources.values()].flat().map((plant) => {
      const list = LEAVES[plant.kind];
      const wide = plant.size * (0.92 + hash01(plant.seed * 3 + 1) * 0.16);
      return {
        ...plant,
        matrix: new THREE.Matrix4().compose(
          new THREE.Vector3(plant.x, plant.y, plant.z),
          spin.setFromAxisAngle(up, hash01(plant.seed * 3 + 2) * 6.28),
          new THREE.Vector3(wide, plant.size, wide),
        ),
        color: list[Math.floor(hash01(plant.seed * 7 + 5) * list.length)].clone().multiplyScalar(0.9 + hash01(plant.seed * 11 + 3) * 0.2),
      };
    });
    this.treesDirty = true;
  }

  /** What the ground looks like has changed: bushes and flowers are chosen again. */
  touch(): void {
    this.groundDirty = true;
  }

  counts() {
    const used = (keys: string[]) => keys.reduce((sum, key) => sum + (this.copies.get(key)?.used ?? 0), 0);
    let triangles = 0;
    for (const { mesh, used: n } of this.copies.values()) triangles += (mesh.geometry.getAttribute('position').count / 3) * n;
    return { trees: this.trees.length, street: this.sources.get('streets')?.length ?? 0, full: used(KINDS.map((kind) => `${kind}:0`)), bushes: used(['bush']), flowers: used(['flowers']), tufts: used(['tuft']), plantTriangles: triangles };
  }

  /** Choose what is drawn for this camera; (x, z) is the spot looked at. True when the picture changed. */
  update(camera: THREE.PerspectiveCamera, x: number, z: number, distance: number): boolean {
    let changed = this.updateGround(x, z, distance);
    camera.updateMatrixWorld();
    // Sorting a whole forest on every frame of a camera move costs more than drawing it. Trees a little
    // outside the picture are taken along, and they are sorted again only when that little is used up.
    const step = Math.max(distance, 20) * STEP;
    const same = camera.position.distanceTo(this.seenAt) < step && camera.quaternion.angleTo(this.seenTurn) < STEP && camera.projectionMatrix.equals(this.seenLens);
    if (!this.treesDirty && same) return changed;
    this.treesDirty = false;
    this.seenAt.copy(camera.position);
    this.seenTurn.copy(camera.quaternion);
    this.seenLens.copy(camera.projectionMatrix);
    const view = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    changed = true;
    const frustum = new THREE.Frustum().setFromProjectionMatrix(view);
    const ball = new THREE.Sphere();
    const lists = new Map<string, Array<{ matrix: THREE.Matrix4; color: THREE.Color }>>();
    for (const kind of KINDS) for (let tier = 0; tier < TIERS; tier += 1) lists.set(`${kind}:${tier}`, []);
    for (const tree of this.trees) {
      ball.center.set(tree.x, tree.y + tree.size * 5, tree.z);
      const far = camera.position.distanceTo(ball.center);
      ball.radius = tree.size * 5.5 + (this.shadows ? SHADOW_MARGIN : 0) + step + far * STEP * 1.3;
      if (!frustum.intersectsSphere(ball)) continue;
      lists.get(`${tree.kind}:${treeTier(far, this.preset)}`)!.push(tree);
    }
    for (const [key, list] of lists) this.fill(key, list);
    return changed;
  }

  private updateGround(x: number, z: number, distance: number): boolean {
    const reach = NATURE_DETAIL[this.preset].ground;
    const shown = distance < reach * 1.6;
    // Chosen again after every 32 metres, not on every step.
    const at = shown ? `${Math.round(x / 32)}:${Math.round(z / 32)}` : '';
    if (at === this.groundAt && !(this.groundDirty && shown)) return false;
    this.groundAt = at;
    this.groundDirty = false;
    const lists: Record<GroundKind, Array<{ matrix: THREE.Matrix4; color: THREE.Color }>> = { bush: [], flowers: [], tuft: [] };
    if (shown) {
      const spin = new THREE.Quaternion();
      const up = new THREE.Vector3(0, 1, 0);
      for (const plant of groundPlants(this.world, x, z, reach, this.woods)) {
        const list = LEAVES[plant.kind];
        // Neighbouring flowers share a colour, so a patch reads as one kind.
        const pick = plant.kind === 'flowers' ? hash01(Math.floor(plant.x / 40) * 311 + Math.floor(plant.z / 40) * 757) : hash01(plant.seed * 7 + 5);
        lists[plant.kind].push({
          matrix: new THREE.Matrix4().compose(new THREE.Vector3(plant.x, plant.y, plant.z), spin.setFromAxisAngle(up, hash01(plant.seed) * 6.28), new THREE.Vector3().setScalar(plant.size)),
          color: list[Math.floor(pick * list.length)],
        });
      }
    }
    for (const kind of ['bush', 'flowers', 'tuft'] as const) this.fill(kind, lists[kind]);
    return true;
  }

  private fill(key: string, list: ReadonlyArray<{ matrix: THREE.Matrix4; color: THREE.Color }>): void {
    let copies = this.copies.get(key);
    if (!copies || copies.room < list.length) {
      if (list.length === 0) return;
      if (copies) this.drop(copies);
      const room = Math.ceil(list.length * 1.4) + 8;
      const leafy = key !== 'flowers' && key !== 'tuft';
      const mesh = new THREE.InstancedMesh(this.shapeOf(key), leafy ? this.material : this.small, room);
      mesh.setColorAt(0, new THREE.Color());
      mesh.frustumCulled = false;
      mesh.castShadow = this.shadows && leafy;
      mesh.receiveShadow = this.shadows;
      this.group.add(mesh);
      copies = { mesh, room, used: 0 };
      this.copies.set(key, copies);
    }
    const { mesh } = copies;
    list.forEach((item, i) => {
      item.matrix.toArray(mesh.instanceMatrix.array, i * 16);
      item.color.toArray(mesh.instanceColor!.array, i * 3);
    });
    copies.used = list.length;
    mesh.count = list.length;
    mesh.visible = list.length > 0;
    for (const [attribute, size] of [[mesh.instanceMatrix, 16], [mesh.instanceColor!, 3]] as const) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, list.length * size);
      attribute.needsUpdate = true;
    }
  }

  private shapeOf(key: string): THREE.BufferGeometry {
    let shape = this.shapes.get(key);
    if (!shape) {
      const [kind, tier] = key.split(':');
      shape = tier === undefined ? groundShape(kind as GroundKind) : treeShape(kind as TreeKind, Number(tier));
      this.shapes.set(key, shape);
    }
    return shape;
  }

  private drop(copies: Copies): void {
    this.group.remove(copies.mesh);
    copies.mesh.dispose();
  }

  dispose(): void {
    for (const copies of this.copies.values()) this.drop(copies);
    for (const shape of this.shapes.values()) shape.dispose();
    this.copies.clear();
    this.material.dispose();
    this.small.dispose();
    this.group.removeFromParent();
  }
}
