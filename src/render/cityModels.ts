import * as THREE from 'three';
import { americanModels } from '../models/american';
import { buildLods } from '../models/kit';
import { rgbOf, type SmokeOutlet } from './buildingModels';
import { hash01 } from './hash01';
import type { MeshData } from './terrainMesh';
import type { BuildingRecord } from '../engine/buildings';
import { MODEL_DETAIL, plotOf, STYLE_SHARE, type ModelPaint } from './zoneModels';

/**
 * The catalogue models that stand on zoned plots, drawn as shared copies. A model has 1,000 to 4,500
 * triangles and a city thousands of buildings, so they cannot all be written into the one merged building
 * mesh: each model is kept once at four levels of detail, and every frame the camera moves each building is
 * drawn at the level its distance asks for. Walls, roofs and awnings are painted per building in the shader,
 * and so are brick courses, boards, shingles, the windows of tall walls and the lights at night.
 */

export const TIERS = 4;
/** What the paint of a corner follows. */
const ROLE = { fixed: 0, wall: 1, roof: 2, accent: 3 } as const;
/** Patterns the shader draws, by the name of the kit's texture. */
const SKIN: Record<string, number> = { clapboard: 1, brick: 2, shingles: 3, battens: 4, stripes: 5, facade: 6, curtain: 7, corrugated: 4 };
const WALL_NAMES = ['walls', 'facade', 'mill-shed', 'podium', 'tower'];
const ACCENT_NAMES = ['awning', 'sign-panel', 'canopy', 'dock-canopy', 'canopy-band', 'shutter', 'sliding-door', 'roll-up-door'];
/** Glowing parts that are lamps, not rooms: they come on in every building with power. */
const LAMP = /lamp|light|beacon|sign|neon|sconce/;
/** The lightest version leaves out everything smaller than this. */
const DISTANT_MIN_SIZE = 2.6;
const DISTANT_DROP = /^(car-|truck-|trunk|crown|stripe|shrub|planter|picket|sill|muntin|frame|mullion|gutter|fascia|rake|downspout|bench)/;

export interface CityModel {
  geometry: THREE.BufferGeometry;
  triangles: number;
}

/** What the city needs to know about a model besides its triangles; same for every detail level. */
export interface ModelInfo {
  radius: number;
  height: number;
  /** The main walls, for the scaffold and for what an upgrade adds. */
  frame: { x: number; z: number; w: number; d: number; h: number };
  top: { x: number; y: number; z: number; w: number; d: number; flat: boolean };
  smoke: SmokeOutlet[];
  wall: [number, number, number];
  roof: [number, number, number];
  accent: [number, number, number];
}

interface Source {
  info: ModelInfo;
  levels: THREE.Object3D[];
  roleOf: (material: THREE.Material) => number;
}

const sources = new Map<string, Source | null>();
const baked = new Map<string, CityModel>();

const baseOf = (material: THREE.Material): string => {
  const standard = material as THREE.MeshStandardMaterial;
  return (standard.userData.base as string | undefined) ?? `#${standard.color.getHexString()}`;
};
const skinName = (material: THREE.Material) => (material as THREE.MeshStandardMaterial).map?.name.split(':')[0] ?? '';
/** A striped awning is white with a two-colour texture; its first colour is the one that is painted. */
function plainColour(material: THREE.Material): string {
  const map = (material as THREE.MeshStandardMaterial).map;
  return map && skinName(material) === 'stripes' ? map.name.split(':')[1] : baseOf(material);
}

function meshesOf(root: THREE.Object3D): THREE.Mesh[] {
  const found: THREE.Mesh[] = [];
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh && child.visible) found.push(child as THREE.Mesh);
  });
  return found;
}

const materialOf = (mesh: THREE.Mesh) => (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material);

function sourceOf(modelId: string): Source | null {
  const kept = sources.get(modelId);
  if (kept !== undefined) return kept;
  const definition = americanModels[modelId];
  if (!definition) {
    sources.set(modelId, null);
    return null;
  }
  const root = definition.build(0);
  root.updateMatrixWorld(true);
  const meshes = meshesOf(root);
  const smoke: SmokeOutlet[] = [];
  let puffs = 0;
  const all = new THREE.Box3();
  const at = new THREE.Vector3();
  for (const mesh of meshes) {
    if (mesh.name !== 'smoke') {
      all.expandByObject(mesh);
      continue;
    }
    // The kit draws a plume as four puffs, the lowest first; only the outlet is kept, as for placed buildings.
    if (puffs % 4 === 0) {
      mesh.getWorldPosition(at);
      mesh.geometry.computeBoundingSphere();
      smoke.push({ x: at.x, y: at.y, z: at.z, radius: (mesh.geometry.boundingSphere?.radius ?? 0.5) * mesh.scale.x });
    }
    puffs += 1;
  }
  const named = (names: readonly string[]) => names.flatMap((name) => meshes.filter((mesh) => mesh.name === name));
  const biggest = (list: THREE.Mesh[]) =>
    list
      .map((mesh) => ({ mesh, box: new THREE.Box3().setFromObject(mesh, true) }))
      .sort((a, b) => volume(b.box) - volume(a.box))[0];
  const volume = (box: THREE.Box3) => {
    const size = box.getSize(new THREE.Vector3());
    return size.x * size.y * size.z;
  };
  const walls = biggest(named(WALL_NAMES));
  const roofs = meshes.filter((mesh) => mesh.name.startsWith('roof')).map((mesh) => ({ mesh, box: new THREE.Box3().setFromObject(mesh, true) }));
  const roof = roofs.sort((a, b) => b.box.max.y - a.box.max.y)[0];
  const accent = named(ACCENT_NAMES)[0];
  const wallBox = walls?.box ?? all;
  const roofBox = roof?.box ?? wallBox;
  const flat = roof ? roofBox.max.y - roofBox.min.y < 0.6 : true;
  const size = all.getSize(new THREE.Vector3());
  const centre = (box: THREE.Box3) => ({ x: (box.min.x + box.max.x) / 2, z: (box.min.z + box.max.z) / 2, w: box.max.x - box.min.x, d: box.max.z - box.min.z });

  const wallBase = walls ? plainColour(materialOf(walls.mesh)) : null;
  const roofBase = roof && !flat ? plainColour(materialOf(roof.mesh)) : null;
  const accentBase = accent ? plainColour(materialOf(accent)) : null;
  const roleOf = (material: THREE.Material) => {
    if (skinName(material) === 'curtain' || material.userData.nightGlow && !(material as THREE.MeshStandardMaterial).emissiveMap) return ROLE.fixed;
    const base = plainColour(material);
    return base === wallBase ? ROLE.wall : base === roofBase ? ROLE.roof : base === accentBase ? ROLE.accent : ROLE.fixed;
  };
  const lods = buildLods(root, [0, 1, 2]).levels.map((level) => level.object);
  const source: Source = {
    info: {
      radius: size.length() / 2,
      height: all.max.y,
      frame: { ...centre(wallBox), h: wallBox.max.y },
      top: { ...centre(roofBox), y: flat ? roofBox.max.y : wallBox.max.y, flat },
      smoke,
      wall: rgbOf(wallBase ?? '#ffffff'),
      roof: rgbOf(roofBase ?? '#ffffff'),
      accent: rgbOf(accentBase ?? '#ffffff'),
    },
    levels: [lods[0], lods[1], lods[2], lods[2]],
    roleOf,
  };
  sources.set(modelId, source);
  return source;
}

export function modelInfo(modelId: string): ModelInfo | null {
  return sourceOf(modelId)?.info ?? null;
}

/** How tall a building stands: its models when it grew on a zone, its floors when it was placed by hand. */
export function drawnHeight(building: BuildingRecord): number {
  const tallest = plotOf(building).reduce((top, piece) => Math.max(top, modelInfo(piece.model)?.height ?? 0), 0);
  return tallest || Math.max(1, building.floors) * 3.2;
}

/** One model at one level of detail, made once and kept for the life of the page. */
export function cityModel(modelId: string, tier: number): CityModel | null {
  const key = `${modelId}:${tier}`;
  const kept = baked.get(key);
  if (kept) return kept;
  const source = sourceOf(modelId);
  if (!source) return null;
  const root = source.levels[tier];
  root.updateMatrixWorld(true);
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const skins: number[] = [];
  const facades: number[] = [];
  const lamps: number[] = [];
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const local = new THREE.Vector3();
  let panes = 0;
  for (const mesh of meshesOf(root)) {
    if (mesh.name === 'smoke') continue;
    const geometry = mesh.geometry;
    const bounds = geometry.boundingBox ?? (geometry.computeBoundingBox(), geometry.boundingBox!);
    const size = bounds.getSize(new THREE.Vector3()).multiply(mesh.scale);
    if (tier === 3 && (DISTANT_DROP.test(mesh.name) || Math.max(size.x, size.y, size.z) < DISTANT_MIN_SIZE)) continue;
    const position = geometry.getAttribute('position');
    const normalAt = geometry.getAttribute('normal');
    const index = geometry.getIndex();
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    const material = materialOf(mesh) as THREE.MeshStandardMaterial;
    const colour = rgbOf(plainColour(material));
    const role = source.roleOf(material);
    const windows = mesh.userData.windows as { bay: number; floor: number } | undefined;
    // A wall with a window grid says so itself, so it has its windows even where no texture could be made.
    const skin = SKIN[skinName(material)] ?? (windows ? SKIN.facade : 0);
    const lights = material.userData.nightGlow === true && !material.emissiveMap;
    const lamp = lights && LAMP.test(mesh.name);
    if (lights && !lamp) panes += 1;
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i += 1) {
      const from = index ? index.getX(i) : i;
      local.fromBufferAttribute(position, from);
      normal.fromBufferAttribute(normalAt, from);
      let u = -1;
      let v = -1;
      if (windows && Math.abs(normal.y) < 0.5) {
        const side = Math.abs(normal.x) > 0.5;
        const span = side ? size.z : size.x;
        const along = ((side ? local.z : local.x) + span / 2) / span;
        u = Math.min(1, Math.max(0, along)) * Math.max(1, Math.round(span / windows.bay));
        v = ((local.y + size.y / 2) / size.y) * Math.max(1, Math.round(size.y / windows.floor));
      }
      point.copy(local).applyMatrix4(mesh.matrixWorld);
      normal.applyMatrix3(normalMatrix).normalize();
      positions.push(point.x, point.y, point.z);
      normals.push(normal.x, normal.y, normal.z);
      colors.push(colour[0], colour[1], colour[2]);
      skins.push(role, skin);
      facades.push(u, v);
      if (lights) lamps.push(material.emissive.r, material.emissive.g, material.emissive.b, lamp ? 0 : panes);
      else lamps.push(0, 0, 0, 0);
    }
  }
  const geometry = new THREE.BufferGeometry();
  const set = (name: string, values: number[], size: number) => geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(values), size));
  set('position', positions, 3);
  set('normal', normals, 3);
  set('color', colors, 3);
  set('aSkin', skins, 2);
  set('aFacade', facades, 2);
  set('aLamp', lamps, 4);
  const model = { geometry, triangles: positions.length / 9 };
  baked.set(key, model);
  return model;
}

/** One model standing in the city. */
export interface ModelItem {
  /** The building it belongs to: a plot can hold several. */
  id: string;
  model: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  seed: number;
  /** Someone is in and the power is on. */
  lit: boolean;
  paint: ModelPaint;
}

type Rgb = readonly [number, number, number];

/** What the shader multiplies a part's own colour by to paint it. */
export function paintRatio(own: Rgb, wanted: string, style: string | undefined): [number, number, number] {
  const target = rgbOf(wanted);
  const lean = style ? rgbOf(style) : target;
  return [0, 1, 2].map((i) => (target[i] + (lean[i] - target[i]) * STYLE_SHARE) / Math.max(0.02, own[i])) as [number, number, number];
}

/** The detail level at a distance, with the distances scaled by `reach`. */
export function tierAt(distance: number, metres: readonly number[], reach = 1): number {
  for (let tier = 0; tier < metres.length; tier += 1) if (distance < metres[tier] * reach) return tier;
  return metres.length;
}

const REACHES = [1, 0.75, 0.55, 0.4, 0.25, 0.12, 0];

/** The furthest reach whose triangles stay inside the budget: detail gives way, buildings never do. */
export function reachWithin(seen: ReadonlyArray<{ model: string; distance: number }>, metres: readonly number[], budget: number): number {
  for (const reach of REACHES) {
    let triangles = 0;
    for (const item of seen) triangles += cityModel(item.model, tierAt(item.distance, metres, reach))?.triangles ?? 0;
    if (triangles <= budget) return reach;
  }
  return 0;
}

interface Placed extends ModelItem {
  info: ModelInfo;
  data: Float32Array;
}

const VERTEX_HEAD = `#include <common>
attribute vec2 aSkin;
attribute vec2 aFacade;
attribute vec4 aLamp;
attribute vec3 iWall;
attribute vec3 iRoof;
attribute vec3 iAccent;
attribute vec2 iHouse;
uniform float uNight;
varying vec2 vFacade;
varying vec3 vSpot;
varying vec3 vSide;
varying vec3 vLamp;
varying float vSkin;
varying vec2 vHouse;
float roll(float at) { return fract(sin(at * 12.9898 + iHouse.x * 78.233) * 43758.5453); }`;

const FRAGMENT_HEAD = `#include <common>
uniform float uNight;
varying vec2 vFacade;
varying vec3 vSpot;
varying vec3 vSide;
varying vec3 vLamp;
varying float vSkin;
varying vec2 vHouse;
float line(float at, float width) {
  float blur = fwidth(at) + 0.0001;
  float edge = abs(fract(at) - 0.5) * 2.0;
  return smoothstep(1.0 - width - blur, 1.0 - width + blur, edge) * (1.0 - smoothstep(0.3, 0.8, blur));
}
float cellRoll(vec2 cell) { return fract(sin(dot(cell, vec2(12.9898, 78.233)) + vHouse.x * 37.719) * 43758.5453); }`;

/** Brick, boards, shingles, stripes and windows, drawn from where the pixel is on the model. */
const FRAGMENT_SKIN = `#include <color_fragment>
int skin = int(vSkin + 0.5);
float across = abs(vSide.x) > abs(vSide.z) ? vSpot.z : vSpot.x;
vec3 roomLight = vec3(0.0);
if (skin == 1) diffuseColor.rgb *= 1.0 - 0.2 * line(vSpot.y / 0.26, 0.2);
else if (skin == 2) {
  float row = vSpot.y / 0.3;
  float shift = mod(floor(row), 2.0) * 0.5;
  diffuseColor.rgb *= 1.0 - 0.16 * max(line(row + 0.5, 0.16), line(across / 0.8 + shift, 0.08));
  diffuseColor.rgb *= 1.0 + 0.1 * (cellRoll(vec2(floor(across / 0.8 + shift), floor(row))) - 0.5) * (1.0 - smoothstep(0.2, 0.6, fwidth(row)));
} else if (skin == 3) diffuseColor.rgb *= 1.0 - 0.22 * line(vSpot.y / 0.24, 0.22);
else if (skin == 4) diffuseColor.rgb *= 1.0 - 0.22 * line(across / 0.42, 0.18);
else if (skin == 5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.86, 0.76), step(0.5, fract(across / 0.84)));
if (vFacade.x >= 0.0) {
  vec2 cell = fract(vFacade);
  vec2 blur = fwidth(vFacade) + 0.002;
  bool curtain = skin == 7;
  vec2 from = curtain ? vec2(0.04, 0.04) : vec2(0.25, 0.22);
  vec2 to = curtain ? vec2(0.96, 0.78) : vec2(0.75, 0.80);
  vec2 low = smoothstep(from - blur, from + blur, cell);
  vec2 high = 1.0 - smoothstep(to - blur, to + blur, cell);
  float pane = low.x * low.y * high.x * high.y;
  float far = smoothstep(0.35, 0.8, max(blur.x, blur.y));
  pane = mix(pane, curtain ? 0.68 : 0.29, far);
  if (!curtain) {
    // A stone sill and lintel, and a bar across the middle of the sash.
    float wide = smoothstep(0.2 - blur.x, 0.2 + blur.x, cell.x) * (1.0 - smoothstep(0.8 - blur.x, 0.8 + blur.x, cell.x));
    float band = max(smoothstep(0.15, 0.17, cell.y) * (1.0 - step(0.22, cell.y)), step(0.80, cell.y) * (1.0 - smoothstep(0.86, 0.88, cell.y)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.72, 0.6), wide * band * (1.0 - far));
    pane *= 1.0 - 0.75 * (1.0 - far) * (1.0 - smoothstep(0.012, 0.012 + blur.y, abs(cell.y - 0.51)));
  } else diffuseColor.rgb = mix(diffuseColor.rgb * 0.45, vec3(0.62), 0.12);
  vec3 glass = curtain ? mix(vec3(0.07, 0.17, 0.24), vec3(0.24, 0.42, 0.52), cell.y) : mix(vec3(0.05, 0.09, 0.14), vec3(0.20, 0.30, 0.38), cell.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, glass, pane * 0.92);
  float room = cellRoll(floor(vFacade) + floor(vSide.xz * 3.0) * 17.0);
  float on = room < 0.55 ? smoothstep(0.06 + room * 1.27, 0.24 + room * 1.27, uNight) : 0.0;
  roomLight = vec3(1.0, 0.70, 0.36) * pane * mix(on, 0.5 * uNight, far) * vHouse.y;
}`;

function makeMaterial(night: { value: number }): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = night;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', VERTEX_HEAD).replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vFacade = aFacade;
      vSpot = position;
      vSide = normal;
      vSkin = aSkin.y;
      vHouse = iHouse;
      vColor.rgb *= aSkin.x < 0.5 ? vec3(1.0) : aSkin.x < 1.5 ? iWall : aSkin.x < 2.5 ? iRoof : iAccent;
      float at = aLamp.w < 0.5 ? 0.02 : 0.06 + 0.7 * roll(aLamp.w);
      float home = aLamp.w < 0.5 || roll(aLamp.w + 0.37) < 0.8 ? 1.0 : 0.0;
      vLamp = aLamp.rgb * smoothstep(at, at + 0.18, uNight) * home * iHouse.y;`,
    );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', FRAGMENT_HEAD)
      .replace('#include <color_fragment>', FRAGMENT_SKIN)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vLamp + roomLight;');
  };
  return material;
}

/** The numbers of one instance besides its place: three paints, then the building's own number and its light. */
const INSTANCE_PARTS: Array<[name: string, size: number]> = [['iWall', 3], ['iRoof', 3], ['iAccent', 3], ['iHouse', 2]];

interface Batch {
  mesh: THREE.InstancedMesh;
  parts: THREE.InstancedBufferAttribute[];
  room: number;
  used: number;
}

/** Shadows of buildings just outside the picture still fall into it. */
const SHADOW_MARGIN = 45;

export class CityModels {
  readonly group = new THREE.Group();
  readonly material: THREE.MeshStandardMaterial;
  private placed: Placed[] = [];
  private batches = new Map<string, Batch>();
  private dirty = true;
  private seenFrom = new THREE.Matrix4();
  private drawn = { buildings: 0, triangles: 0, reach: 1 };

  constructor(scene: THREE.Scene, night: { value: number }, private shadows: boolean, private detail: keyof Omit<typeof MODEL_DETAIL, '_note'>) {
    this.material = makeMaterial(night);
    scene.add(this.group);
  }

  set(items: readonly ModelItem[]): void {
    this.placed = items.flatMap((item) => {
      const info = modelInfo(item.model);
      if (!info) return [];
      const { paint } = item;
      const data = new Float32Array([
        ...paintRatio(info.wall, paint.wall, paint.style?.wall),
        ...paintRatio(info.roof, paint.roof, paint.style?.roof),
        ...paintRatio(info.accent, paint.accent, paint.style?.accent),
        hash01(item.seed), item.lit ? 1 : 0,
      ]);
      return [{ ...item, info, data }];
    });
    this.dirty = true;
  }

  /** The triangles of one building in scene metres, for the crumble when it is pulled down. */
  piecesOf(id: string): MeshData | null {
    const positions: number[] = [];
    const normals: number[] = [];
    const colors: number[] = [];
    const at = new THREE.Vector3();
    const matrix = new THREE.Matrix4();
    for (const item of this.placed) {
      if (item.id !== id) continue;
      const geometry = cityModel(item.model, 2)!.geometry;
      const get = (name: string) => geometry.getAttribute(name) as THREE.BufferAttribute;
      placeMatrix(item, 1, matrix);
      const turn = new THREE.Matrix3().setFromMatrix4(matrix);
      for (let i = 0; i < get('position').count; i += 1) {
        at.fromBufferAttribute(get('position'), i).applyMatrix4(matrix);
        positions.push(at.x, at.y, at.z);
        at.fromBufferAttribute(get('normal'), i).applyMatrix3(turn);
        normals.push(at.x, at.y, at.z);
        const role = get('aSkin').getX(i);
        for (let c = 0; c < 3; c += 1) colors.push(get('color').getComponent(i, c) * (role > 0 ? item.data[(role - 1) * 3 + c] : 1));
      }
    }
    if (positions.length === 0) return null;
    return {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      colors: new Float32Array(colors),
      indices: Uint32Array.from({ length: positions.length / 3 }, (_, i) => i),
    };
  }

  /**
   * Sort the buildings in view into their detail levels. Does nothing while neither the camera nor the city
   * has changed. `growth` is how far up a new building has risen, 1 when it stands. True when it redrew.
   */
  update(camera: THREE.PerspectiveCamera, growth: ((id: string) => number) | null): boolean {
    camera.updateMatrixWorld();
    const view = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!this.dirty && !growth && view.equals(this.seenFrom)) return false;
    this.dirty = growth !== null;
    this.seenFrom.copy(view);
    const frustum = new THREE.Frustum().setFromProjectionMatrix(view);
    const ball = new THREE.Sphere();
    const seen: Array<{ item: Placed; model: string; distance: number }> = [];
    for (const item of this.placed) {
      ball.center.set(item.x, item.y + item.info.height / 2, item.z);
      ball.radius = item.info.radius + (this.shadows ? SHADOW_MARGIN : 0);
      if (!frustum.intersectsSphere(ball)) continue;
      seen.push({ item, model: item.model, distance: Math.max(0, camera.position.distanceTo(ball.center) - item.info.radius) });
    }
    const { metres, triangles: budget } = MODEL_DETAIL[this.detail];
    const reach = reachWithin(seen, metres, budget);
    for (const batch of this.batches.values()) batch.used = 0;
    const wanted = new Map<string, number>();
    const keys = seen.map(({ model, distance }) => {
      const key = `${model}:${tierAt(distance, metres, reach)}`;
      wanted.set(key, (wanted.get(key) ?? 0) + 1);
      return key;
    });
    const matrix = new THREE.Matrix4();
    let triangles = 0;
    seen.forEach(({ item }, i) => {
      const batch = this.batchFor(keys[i], wanted.get(keys[i])!);
      placeMatrix(item, growth?.(item.id) ?? 1, matrix);
      batch.mesh.setMatrixAt(batch.used, matrix);
      let from = 0;
      for (const part of batch.parts) {
        for (let k = 0; k < part.itemSize; k += 1) part.array[batch.used * part.itemSize + k] = item.data[from + k];
        from += part.itemSize;
      }
      batch.used += 1;
    });
    for (const [key, batch] of this.batches) {
      batch.mesh.count = batch.used;
      batch.mesh.visible = batch.used > 0;
      if (batch.used === 0) continue;
      batch.mesh.instanceMatrix.needsUpdate = true;
      for (const part of batch.parts) part.needsUpdate = true;
      const [model, tier] = key.split(':');
      triangles += cityModel(model, Number(tier))!.triangles * batch.used;
    }
    this.drawn = { buildings: seen.length, triangles, reach };
    return true;
  }

  /** What the last frame drew (browser tests and measurements). */
  stats() {
    return { ...this.drawn, placed: this.placed.length, batches: [...this.batches.values()].filter((batch) => batch.used > 0).length };
  }

  private batchFor(key: string, wanted: number): Batch {
    const kept = this.batches.get(key);
    if (kept && kept.room >= wanted) return kept;
    if (kept) this.drop(kept);
    const [model, tier] = key.split(':');
    const room = Math.max(8, Math.ceil(wanted * 1.5));
    // The corners are shared with every other copy; only the per-building numbers are this batch's own.
    const geometry = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(cityModel(model, Number(tier))!.geometry.attributes)) geometry.setAttribute(name, attribute);
    const parts = INSTANCE_PARTS.map(([name, size]) => {
      const attribute = new THREE.InstancedBufferAttribute(new Float32Array(room * size), size);
      geometry.setAttribute(name, attribute);
      return attribute;
    });
    const mesh = new THREE.InstancedMesh(geometry, this.material, room);
    mesh.frustumCulled = false;
    mesh.castShadow = this.shadows;
    mesh.receiveShadow = this.shadows;
    this.group.add(mesh);
    const batch = { mesh, parts, room, used: 0 };
    this.batches.set(key, batch);
    return batch;
  }

  private drop(batch: Batch): void {
    this.group.remove(batch.mesh);
    batch.mesh.geometry.dispose();
    batch.mesh.dispose();
  }

  dispose(): void {
    for (const batch of this.batches.values()) this.drop(batch);
    this.batches.clear();
    this.material.dispose();
    this.group.removeFromParent();
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const spin = new THREE.Quaternion();
const stretch = new THREE.Vector3();
const spot = new THREE.Vector3();

function placeMatrix(item: ModelItem, growth: number, out: THREE.Matrix4): THREE.Matrix4 {
  return out.compose(spot.set(item.x, item.y, item.z), spin.setFromAxisAngle(UP, item.yaw), stretch.set(1, Math.max(0.02, growth), 1));
}


