// Shared parts kit for code-built building models (our own, made by the agent).
// Units are metres. +z is the front (road side), +y is up.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// ---------- procedural textures (canvas; skipped where no canvas exists, e.g. tests) ----------

type Draw = (ctx: CanvasRenderingContext2D, size: number) => void;
const textureCache = new Map<string, THREE.Texture | null>();

function canvasTexture(key: string, draw: Draw, size = 256): THREE.Texture | null {
  if (textureCache.has(key)) return textureCache.get(key) ?? null;
  let texture: THREE.Texture | null = null;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (ctx) {
      draw(ctx, size);
      texture = new THREE.CanvasTexture(canvas);
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      // Says what it shows, e.g. `brick:#9a4a36`: the city draws the pattern itself (render/cityModels.ts).
      texture.name = key;
    }
  }
  textureCache.set(key, texture);
  return texture;
}

/** Seeded random so textures look the same every load. */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shade(hex: string, amount: number): string {
  const c = new THREE.Color(hex);
  c.multiplyScalar(amount);
  return `#${c.getHexString()}`;
}

/** Each texture covers TILE metres, so detail has the same size on every face. */
export const TILE = 2;

export const textures = {
  clapboard: (color: string) =>
    canvasTexture(`clapboard:${color}`, (ctx, s) => {
      const boards = 12; // 12 boards per 2 m = ~17 cm boards
      const h = s / boards;
      for (let i = 0; i < boards; i += 1) {
        const y = i * h;
        const grad = ctx.createLinearGradient(0, y, 0, y + h);
        grad.addColorStop(0, shade(color, 1.04));
        grad.addColorStop(0.75, color);
        grad.addColorStop(1, shade(color, 0.8));
        ctx.fillStyle = grad;
        ctx.fillRect(0, y, s, h);
        ctx.fillStyle = shade(color, 0.68);
        ctx.fillRect(0, y + h - 2, s, 2);
      }
    }),
  shingles: (color: string) =>
    canvasTexture(`shingles:${color}`, (ctx, s) => {
      const r = rng(7);
      const rows = 10;
      const h = s / rows;
      for (let row = 0; row < rows; row += 1) {
        const w = s / 8;
        const offset = row % 2 ? w / 2 : 0;
        for (let x = -w; x < s + w; x += w) {
          ctx.fillStyle = shade(color, 0.85 + r() * 0.3);
          ctx.fillRect(x + offset, row * h, w - 2, h);
        }
        ctx.fillStyle = shade(color, 0.55);
        ctx.fillRect(0, row * h + h - 3, s, 3);
      }
    }),
  brick: (color: string) =>
    canvasTexture(`brick:${color}`, (ctx, s) => {
      const r = rng(11);
      ctx.fillStyle = '#cfc6b8';
      ctx.fillRect(0, 0, s, s);
      const rows = 16; // ~12.5 cm courses over 2 m
      const h = s / rows;
      const w = h * 3;
      for (let row = 0; row < rows; row += 1) {
        const offset = row % 2 ? w / 2 : 0;
        for (let x = -w; x < s + w; x += w) {
          ctx.fillStyle = shade(color, 0.8 + r() * 0.35);
          ctx.fillRect(x + offset + 1, row * h + 1, w - 3, h - 3);
        }
      }
    }),
  concrete: () =>
    canvasTexture('concrete', (ctx, s) => {
      const r = rng(3);
      ctx.fillStyle = '#c9c5bc';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 900; i += 1) {
        ctx.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)';
        ctx.fillRect(r() * s, r() * s, 2, 2);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(0, 0, s, 2);
      ctx.fillRect(0, 0, 2, s);
    }),
  checker: () =>
    canvasTexture('checker', (ctx, s) => {
      const n = 8;
      const c = s / n;
      for (let y = 0; y < n; y += 1) {
        for (let x = 0; x < n; x += 1) {
          ctx.fillStyle = (x + y) % 2 ? '#1f1f22' : '#f2efe8';
          ctx.fillRect(x * c, y * c, c, c);
        }
      }
    }),
  paintedSteel: (color: string) =>
    canvasTexture(`steel:${color}`, (ctx, s) => {
      const r = rng(5);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, s, s);
      // weld seams
      ctx.fillStyle = shade(color, 0.86);
      for (let y = s / 4; y < s; y += s / 4) ctx.fillRect(0, y, s, 2);
      for (let x = 0; x < s; x += s / 3) ctx.fillRect(x, 0, 2, s);
      // faint rust streaks
      for (let i = 0; i < 6; i += 1) {
        const x = r() * s;
        const grad = ctx.createLinearGradient(0, 0, 0, s * 0.6);
        grad.addColorStop(0, 'rgba(140,80,40,0.35)');
        grad.addColorStop(1, 'rgba(140,80,40,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(x, 0, 3 + r() * 3, s * 0.6);
      }
    }),
  gravel: () =>
    canvasTexture('gravel', (ctx, s) => {
      const r = rng(9);
      ctx.fillStyle = '#a49c8e';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 1600; i += 1) {
        ctx.fillStyle = shade('#a49c8e', 0.7 + r() * 0.6);
        ctx.fillRect(r() * s, r() * s, 3, 3);
      }
    }),
  chainLink: () =>
    canvasTexture('chainlink', (ctx, s) => {
      ctx.clearRect(0, 0, s, s);
      ctx.strokeStyle = 'rgba(200,205,210,0.95)';
      ctx.lineWidth = 2;
      const step = s / 16;
      for (let i = -s; i < s * 2; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + s, s);
        ctx.moveTo(i, s);
        ctx.lineTo(i + s, 0);
        ctx.stroke();
      }
    }),
};

// ---------- materials ----------

export interface MatOptions {
  map?: THREE.Texture | null;
  roughness?: number;
  metalness?: number;
  transparent?: boolean;
  opacity?: number;
  /** Glows at night (emissive), dark by day. */
  nightGlow?: string;
  /** Where the night glow shows (e.g. lit windows on a facade texture). */
  emissiveMap?: THREE.Texture | null;
  side?: THREE.Side;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();

export function mat(color: string, options: MatOptions = {}): THREE.MeshStandardMaterial {
  const key = `${color}|${options.map?.uuid ?? ''}|${options.emissiveMap?.uuid ?? ''}|${options.roughness ?? ''}|${options.metalness ?? ''}|${options.opacity ?? ''}|${options.nightGlow ?? ''}|${options.side ?? ''}`;
  const cached = matCache.get(key);
  if (cached) return cached;
  const material = new THREE.MeshStandardMaterial({
    color: options.map ? '#ffffff' : color,
    map: options.map ?? null,
    roughness: options.roughness ?? 0.85,
    metalness: options.metalness ?? 0,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
    side: options.side ?? THREE.FrontSide,
  });
  if (options.nightGlow) {
    material.emissive = new THREE.Color(options.nightGlow);
    material.emissiveIntensity = 0;
    if (options.emissiveMap) material.emissiveMap = options.emissiveMap;
    material.userData.nightGlow = true;
  }
  // The plain colour behind a texture, for the game's merged buffers that carry no textures.
  material.userData.base = color;
  matCache.set(key, material);
  return material;
}

/** Turn night lights on or off for every glowing material in a model. */
export function setNight(object: THREE.Object3D, night: boolean): void {
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of list) {
      const material = m as THREE.MeshStandardMaterial;
      if (material.userData?.nightGlow) material.emissiveIntensity = night ? 1.6 : 0;
    }
  });
}

export function hasNightGlow(object: THREE.Object3D): boolean {
  let found = false;
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (list.some((m) => (m as THREE.MeshStandardMaterial).userData?.nightGlow)) found = true;
  });
  return found;
}

// ---------- geometry helpers ----------

/** Planar UVs in metres / TILE, picked per face from the normal, so textures keep real scale. */
export function worldUV(
  geometry: THREE.BufferGeometry,
  tileU = TILE,
  tileV = TILE,
  offsetV = 0,
): THREE.BufferGeometry {
  const pos = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  if (!pos || !normal) return geometry;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    const nx = Math.abs(normal.getX(i));
    const ny = Math.abs(normal.getY(i));
    const nz = Math.abs(normal.getZ(i));
    let u: number;
    let v: number;
    if (nx >= ny && nx >= nz) {
      u = pos.getZ(i);
      v = pos.getY(i);
    } else if (ny >= nx && ny >= nz) {
      u = pos.getX(i);
      v = pos.getZ(i);
    } else {
      u = pos.getX(i);
      v = pos.getY(i);
    }
    uv[i * 2] = u / tileU;
    uv[i * 2 + 1] = (v + offsetV) / tileV;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

export interface Place {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
}

function place<T extends THREE.Object3D>(object: T, at: Place): T {
  object.position.set(at.x ?? 0, at.y ?? 0, at.z ?? 0);
  object.rotation.set(at.rx ?? 0, at.ry ?? 0, at.rz ?? 0);
  object.castShadow = true;
  object.receiveShadow = true;
  return object;
}

/** Box by size, placed by its centre. */
export function box(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  at: Place = {},
  name = '',
): THREE.Mesh {
  const mesh = place(new THREE.Mesh(worldUV(new THREE.BoxGeometry(w, h, d)), material), at);
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

/** Box with soft bevelled edges (main walls and big parts). */
export function softBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  at: Place = {},
  name = '',
  radius = 0.06,
): THREE.Mesh {
  const geometry = worldUV(new RoundedBoxGeometry(w, h, d, 1, radius));
  const mesh = place(new THREE.Mesh(geometry, material), at);
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

export function cylinder(
  parent: THREE.Object3D,
  rTop: number,
  rBottom: number,
  h: number,
  material: THREE.Material,
  at: Place = {},
  segments = 10,
  name = '',
  open = false,
): THREE.Mesh {
  const mesh = place(
    new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, segments, 1, open), material),
    at,
  );
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

/** Thin round bar from point a to point b (legs, braces, rails). */
export function bar(
  parent: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  material: THREE.Material,
  segments = 6,
  name = '',
): THREE.Mesh {
  const length = a.distanceTo(b);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, segments), material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  mesh.castShadow = true;
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

export function blob(
  parent: THREE.Object3D,
  radius: number,
  material: THREE.Material,
  at: Place = {},
  detail = 1,
  squash = 1,
  name = 'shrub',
): THREE.Mesh {
  const mesh = place(new THREE.Mesh(new THREE.IcosahedronGeometry(radius, detail), material), at);
  mesh.scale.y = squash;
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

/** Triangular prism (gable ends, roof infill), apex up, extruded along z by depth. */
export function gablePrism(
  parent: THREE.Object3D,
  width: number,
  height: number,
  depth: number,
  material: THREE.Material,
  at: Place = {},
  name = 'gable',
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(0, height);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geometry.translate(0, 0, -depth / 2);
  geometry.computeVertexNormals();
  const mesh = place(new THREE.Mesh(worldUV(geometry), material), at);
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

// ---------- reusable building parts ----------

export interface WindowStyle {
  frame: THREE.Material;
  glass: THREE.Material;
  sill: THREE.Material;
  shutter?: THREE.Material;
  muntins?: boolean;
}

/**
 * A window set into a wall that faces +z (rotate the parent for other walls).
 * (x, y) is the window centre on the wall face; the wall face is at z = 0.
 */
export function windowUnit(
  parent: THREE.Object3D,
  x: number,
  y: number,
  w: number,
  h: number,
  style: WindowStyle,
): void {
  const t = 0.08; // frame bar thickness
  const group = new THREE.Group();
  group.name = 'window';
  group.position.set(x, y, 0);
  parent.add(group);
  // glass on the wall face; the frame stands 12 cm proud of it, which reads as a deep reveal
  box(group, w - t, h - t, 0.02, style.glass, { z: 0.01 }, 'glass');
  box(group, w, t, 0.14, style.frame, { y: h / 2 - t / 2, z: 0.07 }, 'frame');
  box(group, w, t, 0.14, style.frame, { y: -h / 2 + t / 2, z: 0.07 }, 'frame');
  box(group, t, h, 0.14, style.frame, { x: -w / 2 + t / 2, z: 0.07 }, 'frame');
  box(group, t, h, 0.14, style.frame, { x: w / 2 - t / 2, z: 0.07 }, 'frame');
  if (style.muntins) {
    box(group, 0.04, h - t, 0.03, style.frame, { z: 0.035 }, 'muntin');
    box(group, w - t, 0.04, 0.03, style.frame, { z: 0.035 }, 'muntin');
  }
  // sill sticks out under the window
  box(group, w + 0.18, 0.08, 0.24, style.sill, { y: -h / 2 - 0.03, z: 0.12 }, 'sill');
  if (style.shutter) {
    box(group, w * 0.4, h, 0.05, style.shutter, { x: -w / 2 - w * 0.22, z: 0.03 }, 'shutter');
    box(group, w * 0.4, h, 0.05, style.shutter, { x: w / 2 + w * 0.22, z: 0.03 }, 'shutter');
  }
}

/** A recessed door with a frame and a small step, on a wall facing +z at z = 0. */
export function doorUnit(
  parent: THREE.Object3D,
  x: number,
  y: number,
  w: number,
  h: number,
  door: THREE.Material,
  frame: THREE.Material,
  transom?: THREE.Material,
): void {
  const group = new THREE.Group();
  group.name = 'door';
  group.position.set(x, y, 0);
  parent.add(group);
  box(group, w, h, 0.04, door, { y: h / 2, z: 0.02 }, 'door-panel');
  // raised panels on the door
  box(group, w * 0.32, h * 0.36, 0.03, door, { x: -w * 0.2, y: h * 0.72, z: 0.05 }, 'door-panel');
  box(group, w * 0.32, h * 0.36, 0.03, door, { x: w * 0.2, y: h * 0.72, z: 0.05 }, 'door-panel');
  box(group, w * 0.32, h * 0.36, 0.03, door, { x: -w * 0.2, y: h * 0.28, z: 0.05 }, 'door-panel');
  box(group, w * 0.32, h * 0.36, 0.03, door, { x: w * 0.2, y: h * 0.28, z: 0.05 }, 'door-panel');
  box(group, 0.06, 0.06, 0.08, frame, { x: w * 0.36, y: h * 0.48, z: 0.07 }, 'door-knob');
  box(group, w + 0.28, 0.14, 0.16, frame, { y: h + 0.07, z: 0.06 }, 'door-frame');
  box(group, 0.14, h, 0.16, frame, { x: -w / 2 - 0.07, y: h / 2, z: 0.06 }, 'door-frame');
  box(group, 0.14, h, 0.16, frame, { x: w / 2 + 0.07, y: h / 2, z: 0.06 }, 'door-frame');
  if (transom) {
    box(group, w, 0.32, 0.02, transom, { y: h + 0.32, z: 0.01 }, 'transom');
    box(group, w + 0.28, 0.1, 0.16, frame, { y: h + 0.53, z: 0.06 }, 'door-frame');
  }
}

/** Count triangles in a model (for the budget check). */
export function triangleCount(object: THREE.Object3D): number {
  let total = 0;
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const g = mesh.geometry;
    total += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
  });
  return Math.round(total);
}

// ---------- facade with a window grid (tall buildings) ----------

/**
 * Brick (or stone) facade with one window per bay per floor, BAYS × FLOORS bays
 * per texture. Returns the colour map and a matching glow map (some windows lit).
 */
export const FACADE_BAYS = 4;
export const FACADE_FLOORS = 4;

export function facadeTextures(
  wall: string,
  trim: string,
  glass: string,
  seed: number,
  brickWall = true,
): { map: THREE.Texture | null; glow: THREE.Texture | null } {
  const key = `${wall}|${trim}|${glass}|${seed}|${brickWall}`;
  const layout = (ctx: CanvasRenderingContext2D, s: number, glowOnly: boolean) => {
    const r = rng(seed);
    const bw = s / FACADE_BAYS;
    const fh = s / FACADE_FLOORS;
    if (glowOnly) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, s, s);
    } else {
      ctx.fillStyle = wall;
      ctx.fillRect(0, 0, s, s);
      if (brickWall) {
        const rows = 40;
        const h = s / rows;
        for (let row = 0; row < rows; row += 1) {
          const off = row % 2 ? h * 1.5 : 0;
          for (let x = -h * 3; x < s; x += h * 3) {
            ctx.fillStyle = shade(wall, 0.84 + r() * 0.3);
            ctx.fillRect(x + off + 0.5, row * h + 0.5, h * 3 - 1.5, h - 1.5);
          }
        }
      }
    }
    for (let fy = 0; fy < FACADE_FLOORS; fy += 1) {
      for (let bx = 0; bx < FACADE_BAYS; bx += 1) {
        const x = bx * bw + bw * 0.24;
        const y = fy * fh + fh * 0.2;
        const w = bw * 0.52;
        const h = fh * 0.56;
        const lit = r() < 0.38;
        if (glowOnly) {
          if (lit) {
            ctx.fillStyle = r() < 0.5 ? '#ffd38a' : '#ffe9bf';
            ctx.fillRect(x, y, w, h);
          }
          continue;
        }
        ctx.fillStyle = trim; // lintel and sill
        ctx.fillRect(x - bw * 0.05, y - fh * 0.06, w + bw * 0.1, fh * 0.06);
        ctx.fillRect(x - bw * 0.04, y + h, w + bw * 0.08, fh * 0.05);
        const grad = ctx.createLinearGradient(0, y, 0, y + h);
        grad.addColorStop(0, shade(glass, 1.15));
        grad.addColorStop(1, shade(glass, 0.75));
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = shade(trim, 0.9); // sash bar
        ctx.fillRect(x, y + h * 0.48, w, 2);
        ctx.fillRect(x + w / 2 - 1, y, 2, h);
      }
    }
  };
  return {
    map: canvasTexture(`facade:${key}`, (ctx, s) => layout(ctx, s, false), 512),
    glow: canvasTexture(`facade-glow:${key}`, (ctx, s) => layout(ctx, s, true), 512),
  };
}

/** Box whose UVs repeat every (bayW × FACADE_BAYS) by (floorH × FACADE_FLOORS), floors starting at the box bottom. */
export function facadeBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  at: Place,
  bayW: number,
  floorH: number,
  name = 'facade',
): THREE.Mesh {
  const geometry = worldUV(new THREE.BoxGeometry(w, h, d), bayW * FACADE_BAYS, floorH * FACADE_FLOORS, h / 2);
  const mesh = place(new THREE.Mesh(geometry, material), at);
  mesh.name = name;
  // The window grid of the wall, so the game can draw the windows without the texture.
  mesh.userData.windows = { bay: bayW, floor: floorH };
  parent.add(mesh);
  return mesh;
}

// ---------- gambrel (barn) roof ----------

/**
 * Gambrel roof volume running along x: steep lower slopes, shallow upper slopes.
 * The two end faces use `ends` (siding), the slopes use `roof`.
 */
export function gambrelRoof(
  parent: THREE.Object3D,
  length: number,
  depth: number,
  height: number,
  ends: THREE.Material,
  roof: THREE.Material,
  at: Place = {},
  name = 'roof:gambrel',
): THREE.Mesh {
  const hd = depth / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hd, 0);
  shape.lineTo(hd, 0);
  shape.lineTo(hd * 0.62, height * 0.68);
  shape.lineTo(0, height);
  shape.lineTo(-hd * 0.62, height * 0.68);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false });
  geometry.translate(0, 0, -length / 2);
  geometry.computeVertexNormals();
  worldUV(geometry);
  const mesh = place(new THREE.Mesh(geometry, [ends, roof]), { ...at, ry: (at.ry ?? 0) + Math.PI / 2 });
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

// ---------- props ----------

/** A parked car (generic, no brand), nose towards +z before rotation. */
export function car(parent: THREE.Object3D, color: string, at: Place = {}): THREE.Group {
  const group = new THREE.Group();
  group.name = 'car';
  const paint = mat(color, { roughness: 0.3, metalness: 0.5 });
  const glassMat = mat('#2c3a46', { roughness: 0.1, metalness: 0.3 });
  const tyre = mat('#1c1d1f', { roughness: 0.9 });
  const chrome = mat('#d6d9dc', { roughness: 0.2, metalness: 0.9 });
  const lampMat = mat('#fff6d8', { nightGlow: '#fff1c4' });
  const tail = mat('#9a1d1d', { nightGlow: '#ff3b30' });
  softBox(group, 1.8, 0.62, 4.3, paint, { y: 0.62 }, 'car-body', 0.12);
  softBox(group, 1.6, 0.55, 2.2, glassMat, { y: 1.2, z: -0.25 }, 'car-cabin', 0.12);
  box(group, 1.62, 0.08, 2.0, paint, { y: 1.5, z: -0.25 }, 'car-roof');
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 12), tyre);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx * 0.82, 0.34, sz * 1.35);
      wheel.castShadow = true;
      wheel.name = 'car-wheel';
      group.add(wheel);
    }
    box(group, 0.3, 0.14, 0.05, lampMat, { x: sx * 0.6, y: 0.7, z: 2.16 }, 'car-headlight');
    box(group, 0.3, 0.12, 0.05, tail, { x: sx * 0.62, y: 0.72, z: -2.16 }, 'car-taillight');
  }
  box(group, 1.84, 0.1, 0.12, chrome, { y: 0.4, z: 2.17 }, 'car-bumper');
  box(group, 1.84, 0.1, 0.12, chrome, { y: 0.4, z: -2.17 }, 'car-bumper');
  place(group, at);
  parent.add(group);
  return group;
}

/** Trash bins (pair) for back yards and lanes. */
export function bins(parent: THREE.Object3D, at: Place = {}): void {
  const body = mat('#3f5b46', { roughness: 0.7 });
  const lid = mat('#2f4536', { roughness: 0.7 });
  for (const dx of [-0.35, 0.35]) {
    cylinder(parent, 0.28, 0.24, 0.95, body, { x: (at.x ?? 0) + dx, y: 0.48, z: at.z ?? 0 }, 10, 'bin');
    cylinder(parent, 0.3, 0.3, 0.06, lid, { x: (at.x ?? 0) + dx, y: 0.98, z: at.z ?? 0 }, 10, 'bin-lid');
  }
}

/** Simple street lamp with a glowing head. */
export function streetLamp(parent: THREE.Object3D, x: number, z: number, armDir = -1): void {
  const pole = mat('#3c4148', { roughness: 0.5, metalness: 0.5 });
  const head = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  cylinder(parent, 0.07, 0.1, 4.2, pole, { x, y: 2.1, z }, 8, 'lamp-post');
  bar(parent, new THREE.Vector3(x, 4.1, z), new THREE.Vector3(x + armDir * 0.8, 4.3, z), 0.05, pole, 6, 'lamp-arm');
  box(parent, 0.5, 0.14, 0.3, head, { x: x + armDir * 0.85, y: 4.22, z }, 'lamp-head');
}

/** A rounded tree: trunk plus a few leafy blobs. */
export function tree(parent: THREE.Object3D, x: number, z: number, size = 1, light = '#4f8a3c', dark = '#3c6e2e'): void {
  const bark = mat('#6b4a32');
  const a = mat(light, { roughness: 0.9 });
  const b = mat(dark, { roughness: 0.9 });
  cylinder(parent, 0.16 * size, 0.24 * size, 3 * size, bark, { x, y: 1.5 * size, z }, 7, 'trunk');
  blob(parent, 1.7 * size, a, { x, y: 4.0 * size, z }, 1, 0.85, 'crown');
  blob(parent, 1.25 * size, b, { x: x + 0.8 * size, y: 3.4 * size, z: z + 0.4 * size }, 1, 0.85, 'crown');
  blob(parent, 1.15 * size, a, { x: x - 0.7 * size, y: 3.6 * size, z: z - 0.5 * size }, 1, 0.85, 'crown');
}

// ---------- detail levels (LOD) ----------

/** Small parts hidden in the middle detail level. */
const DROP_MID = new Set([
  'muntin', 'baluster', 'picket', 'picket-tip', 'ladder-rung', 'ac-grille', 'catwalk-post', 'door-knob',
  'mailbox-flag', 'booth', 'booth-back', 'table', 'stool', 'fence-rail', 'rail', 'rake', 'gutter', 'downspout',
  'bench-leg', 'lamp-arm', 'belt', 'corner-board', 'mullion', 'bin-lid', 'car-headlight', 'car-taillight',
  'car-bumper', 'bracket', 'roof-hatch', 'vent-cap', 'shutter', 'door-panel', 'sign-post', 'neon', 'sign-star',
  'transom', 'beacon-mast', 'fence-top', 'truck-glass', 'drum', 'hose', 'clock-hand',
  'score-panel', 'base', 'rubber', 'home-plate', 'backstop-pole', 'foul-line', 'flag', 'bulb', 'rubbish',
  'flute', 'dome-rib', 'stanchion', 'rope', 'bogie', 'sleeper',
]);

/** Further parts hidden in the far detail level (plus anything smaller than FAR_MIN_SIZE). */
const DROP_FAR = new Set([
  'frame', 'sill', 'door-frame', 'porch-post', 'step', 'fence', 'fence-post', 'mailbox', 'mailbox-post',
  'catwalk-rail', 'ladder-rail', 'wall-lamp', 'lamp-head', 'lamp-post', 'vent', 'ac-unit', 'planter',
  'planter-shrub', 'bench', 'counter', 'counter-top', 'checker-floor', 'girt', 'brace', 'chimney-cap',
  'porch-light', 'door-light', 'pump-light', 'pump-door', 'car-wheel', 'bin', 'shrub', 'ledge', 'lintel',
  'stair', 'landing', 'post',
]);
const FAR_MIN_SIZE = 1.2;

function filteredClone(model: THREE.Object3D, drop: (mesh: THREE.Mesh) => boolean): THREE.Object3D {
  const copy = model.clone(true);
  const remove: THREE.Object3D[] = [];
  copy.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && drop(mesh)) remove.push(mesh);
  });
  for (const mesh of remove) mesh.removeFromParent();
  return copy;
}

function maxSize(mesh: THREE.Mesh): number {
  const g = mesh.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  const size = g.boundingBox!.getSize(new THREE.Vector3());
  return Math.max(size.x * mesh.scale.x, size.y * mesh.scale.y, size.z * mesh.scale.z);
}

/** Close / middle / far versions of a model, switched by camera distance. */
export function buildLods(model: THREE.Object3D, distances: number[]): THREE.LOD {
  const lod = new THREE.LOD();
  lod.name = `lod:${model.name}`;
  const mid = filteredClone(model, (mesh) => DROP_MID.has(mesh.name));
  const far = filteredClone(
    model,
    (mesh) => DROP_MID.has(mesh.name) || DROP_FAR.has(mesh.name) || maxSize(mesh) < FAR_MIN_SIZE,
  );
  mid.name = `${model.name}:mid`;
  far.name = `${model.name}:far`;
  lod.addLevel(model, distances[0] ?? 0);
  lod.addLevel(mid, distances[1] ?? 140);
  lod.addLevel(far, distances[2] ?? 320);
  return lod;
}

// ---------- gable roof (ridge along x) ----------

export interface GableRoofSpec {
  width: number; // wall length along x
  depth: number; // wall depth along z
  eaveY: number; // top of the walls
  rise: number; // ridge height above the walls
  overhang: number;
  zc?: number;
  xc?: number;
  roof: THREE.Material;
  ends: THREE.Material;
  trim: THREE.Material;
  gutters?: boolean;
}

/** Gable roof with thickness, gable-end walls, fascia, rake boards and optional gutters. Returns ridge height. */
export function gableRoof(parent: THREE.Object3D, s: GableRoofSpec): number {
  const zc = s.zc ?? 0;
  const xc = s.xc ?? 0;
  const half = s.depth / 2;
  const slope = Math.atan(s.rise / half);
  const run = half + s.overhang;
  const slabLen = run / Math.cos(slope);
  const ridgeY = s.eaveY + s.rise;
  gablePrism(parent, s.depth, s.rise, s.width, s.ends, { x: xc, y: s.eaveY, z: zc, ry: Math.PI / 2 }, 'gable-ends');
  for (const side of [1, -1]) {
    const midRun = run / 2;
    box(
      parent,
      s.width + s.overhang * 2,
      0.2,
      slabLen,
      s.roof,
      { x: xc, y: ridgeY - midRun * Math.tan(slope) + 0.1, z: zc + side * midRun, rx: side * slope },
      'roof',
    );
    const eaveY = ridgeY - run * Math.tan(slope);
    box(parent, s.width + s.overhang * 2, 0.2, 0.06, s.trim, { x: xc, y: eaveY, z: zc + side * (run + 0.02) }, 'fascia');
    if (s.gutters !== false) {
      cylinder(
        parent,
        0.07,
        0.07,
        s.width + s.overhang * 2,
        s.trim,
        { x: xc, y: eaveY - 0.07, z: zc + side * (run + 0.09), rz: Math.PI / 2 },
        6,
        'gutter',
        true,
      );
    }
    for (const sx of [-1, 1]) {
      box(
        parent,
        0.08,
        0.22,
        slabLen,
        s.trim,
        { x: xc + sx * (s.width / 2 + s.overhang), y: ridgeY - midRun * Math.tan(slope) + 0.02, z: zc + side * midRun, rx: side * slope },
        'rake',
      );
    }
  }
  return ridgeY;
}

// ---------- shops: striped awnings, shopfronts, blank sign boards ----------

export function stripes(a: string, b: string): THREE.Texture | null {
  return canvasTexture(`stripes:${a}:${b}`, (ctx, s) => {
    const n = 8;
    for (let i = 0; i < n; i += 1) {
      ctx.fillStyle = i % 2 ? b : a;
      ctx.fillRect((i * s) / n, 0, s / n, s);
    }
  });
}

/** Sloped awning over a shopfront on a wall facing +z at z = 0, with a front valance. */
export function awning(parent: THREE.Object3D, x: number, w: number, y: number, depth: number, material: THREE.Material): void {
  const tilt = 0.38;
  box(parent, w, 0.05, depth / Math.cos(tilt), material, { x, y: y - (depth / 2) * Math.tan(tilt), z: depth / 2, rx: tilt }, 'awning');
  box(parent, w, 0.28, 0.04, material, { x, y: y - depth * Math.tan(tilt) - 0.12, z: depth + 0.01 }, 'awning-valance');
}

export interface ShopfrontSpec {
  x: number;
  w: number;
  y0?: number;
  h: number; // glass + kickplate height
  glass: THREE.Material;
  frame: THREE.Material;
  door: THREE.Material;
  kick?: THREE.Material;
  sign?: THREE.Material;
  signAccent?: THREE.Material;
  doorSide?: -1 | 0 | 1;
  awningMat?: THREE.Material;
}

/**
 * Shop window with a kickplate, mullions, a recessed glass door with transom, a blank
 * sign board above (no text; a small round emblem instead) and an optional awning.
 * Built on a wall facing +z at z = 0.
 */
export function shopfront(parent: THREE.Object3D, s: ShopfrontSpec): void {
  const y0 = s.y0 ?? 0;
  const g = new THREE.Group();
  g.name = 'shopfront';
  g.position.set(s.x, 0, 0);
  parent.add(g);
  const kickH = 0.5;
  const doorW = 1.1;
  const side = s.doorSide ?? 1;
  const doorX = side === 0 ? 0 : side * (s.w / 2 - doorW / 2 - 0.25);
  box(g, s.w, kickH, 0.12, s.kick ?? s.frame, { y: y0 + kickH / 2, z: 0.06 }, 'kickplate');
  const glassH = s.h - kickH;
  // display glass either side of the door
  const left = -s.w / 2 + 0.15;
  const right = s.w / 2 - 0.15;
  const doorL = doorX - doorW / 2 - 0.1;
  const doorR = doorX + doorW / 2 + 0.1;
  const panes: [number, number][] = [];
  if (doorL - left > 0.4) panes.push([left, doorL]);
  if (right - doorR > 0.4) panes.push([doorR, right]);
  for (const [a, b] of panes) {
    box(g, b - a, glassH, 0.04, s.glass, { x: (a + b) / 2, y: y0 + kickH + glassH / 2, z: 0.02 }, 'glass');
    const n = Math.max(1, Math.round((b - a) / 1.6));
    for (let i = 1; i < n; i += 1) {
      box(g, 0.07, glassH, 0.1, s.frame, { x: a + ((b - a) * i) / n, y: y0 + kickH + glassH / 2, z: 0.06 }, 'mullion');
    }
  }
  // recessed glass door with a transom
  box(g, doorW, s.h - 0.5, 0.04, s.glass, { x: doorX, y: y0 + (s.h - 0.5) / 2, z: -0.3 }, 'door-panel');
  box(g, doorW, 0.4, 0.04, s.glass, { x: doorX, y: y0 + s.h - 0.25, z: -0.3 }, 'transom');
  box(g, doorW + 0.1, 0.06, 0.4, s.frame, { x: doorX, y: y0 + s.h - 0.48, z: -0.12 }, 'door-frame');
  box(g, 0.08, s.h, 0.42, s.frame, { x: doorX - doorW / 2 - 0.04, y: y0 + s.h / 2, z: -0.1 }, 'door-frame');
  box(g, 0.08, s.h, 0.42, s.frame, { x: doorX + doorW / 2 + 0.04, y: y0 + s.h / 2, z: -0.1 }, 'door-frame');
  box(g, 0.06, 0.3, 0.06, s.door, { x: doorX + doorW * 0.35, y: y0 + 1.05, z: -0.25 }, 'door-knob');
  // frame round the whole front
  box(g, s.w + 0.1, 0.12, 0.16, s.frame, { y: y0 + s.h + 0.06, z: 0.08 }, 'frame');
  for (const sx of [-1, 1]) box(g, 0.12, s.h, 0.16, s.frame, { x: (sx * (s.w + 0.02)) / 2, y: y0 + s.h / 2, z: 0.08 }, 'frame');
  // blank sign board with a round emblem (no words)
  if (s.sign) {
    box(g, s.w * 0.92, 0.75, 0.12, s.sign, { y: y0 + s.h + 0.55, z: 0.1 }, 'sign-panel');
    const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 14), s.signAccent ?? s.frame);
    emblem.rotation.x = Math.PI / 2;
    emblem.position.set(-s.w * 0.3, y0 + s.h + 0.55, 0.19);
    emblem.name = 'sign-star';
    g.add(emblem);
    box(g, s.w * 0.4, 0.12, 0.04, s.signAccent ?? s.frame, { x: s.w * 0.08, y: y0 + s.h + 0.55, z: 0.18 }, 'sign-star');
  }
  if (s.awningMat) awning(g, 0, s.w * 0.96, y0 + s.h + 0.05, 1.3, s.awningMat);
}

/** Painted parking bay lines in a row along x, bays facing +z or -z. */
export function parkingLines(parent: THREE.Object3D, x0: number, x1: number, z: number, length: number, bay = 2.7): void {
  const paint = mat('#f2efe8', { roughness: 0.6 });
  for (let x = x0; x <= x1 + 0.01; x += bay) box(parent, 0.12, 0.02, length, paint, { x, y: 0.075, z }, 'stripe');
}

// ---------- glass curtain wall (office towers) ----------

/** Glass curtain wall: FACADE_BAYS × FACADE_FLOORS panels with mullions and spandrel bands, plus a lit-office glow map. */
export function curtainWallTextures(
  glass: string,
  mullion: string,
  spandrel: string,
  seed: number,
): { map: THREE.Texture | null; glow: THREE.Texture | null } {
  const key = `${glass}|${mullion}|${spandrel}|${seed}`;
  const layout = (ctx: CanvasRenderingContext2D, s: number, glowOnly: boolean) => {
    const r = rng(seed);
    const bw = s / FACADE_BAYS;
    const fh = s / FACADE_FLOORS;
    ctx.fillStyle = glowOnly ? '#000000' : spandrel;
    ctx.fillRect(0, 0, s, s);
    for (let fy = 0; fy < FACADE_FLOORS; fy += 1) {
      for (let bx = 0; bx < FACADE_BAYS; bx += 1) {
        const x = bx * bw;
        const y = fy * fh + fh * 0.22;
        const h = fh * 0.78;
        const lit = r() < 0.34;
        if (glowOnly) {
          if (lit) {
            ctx.fillStyle = r() < 0.5 ? '#b9cbe0' : '#e6d2ac';
            ctx.fillRect(x + 5, y + 3, bw - 10, h - 6);
          }
          continue;
        }
        const grad = ctx.createLinearGradient(x, y, x + bw, y + h);
        grad.addColorStop(0, shade(glass, 1.25));
        grad.addColorStop(0.5, glass);
        grad.addColorStop(1, shade(glass, 0.8 + r() * 0.15));
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, bw, h);
      }
    }
    if (glowOnly) return;
    ctx.fillStyle = mullion;
    for (let bx = 0; bx <= FACADE_BAYS; bx += 1) ctx.fillRect(bx * bw - 2, 0, 4, s);
    for (let fy = 0; fy <= FACADE_FLOORS; fy += 1) ctx.fillRect(0, fy * fh - 2, s, 4);
  };
  return {
    map: canvasTexture(`curtain:${key}`, (ctx, s) => layout(ctx, s, false), 512),
    glow: canvasTexture(`curtain-glow:${key}`, (ctx, s) => layout(ctx, s, true), 512),
  };
}

/** Round clock face with hands, facing +z, glowing at night. */
export function clockFace(parent: THREE.Object3D, x: number, y: number, z: number, radius: number, rim: THREE.Material): void {
  const face = mat('#f4efe2', { nightGlow: '#fff6e0', roughness: 0.5 });
  const hands = mat('#24272b', { roughness: 0.5 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.08, 20), face);
  disc.rotation.x = Math.PI / 2;
  disc.position.set(x, y, z);
  disc.name = 'clock';
  parent.add(disc);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.1, 4, 20), rim);
  ring.position.set(x, y, z + 0.04);
  ring.name = 'clock';
  parent.add(ring);
  box(parent, radius * 0.08, radius * 0.75, 0.04, hands, { x, y: y + radius * 0.32, z: z + 0.07 }, 'clock-hand');
  box(parent, radius * 0.55, radius * 0.08, 0.04, hands, { x: x + radius * 0.24, y, z: z + 0.07 }, 'clock-hand');
}

/** Plain flagpole with a coloured flag (no design). */
export function flagpole(parent: THREE.Object3D, x: number, z: number, height: number, flagColour: string): void {
  const pole = mat('#d6d9dc', { roughness: 0.3, metalness: 0.8 });
  cylinder(parent, 0.05, 0.08, height, pole, { x, y: height / 2, z }, 8, 'flagpole');
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mat('#d4a84a', { metalness: 0.7, roughness: 0.3 }));
  ball.position.set(x, height + 0.05, z);
  ball.name = 'flagpole';
  parent.add(ball);
  box(parent, 1.6, 0.95, 0.03, mat(flagColour, { roughness: 0.8, side: THREE.DoubleSide }), { x: x + 0.85, y: height - 0.6, z }, 'flag');
}

// ---------- industry: metal and board textures, trucks, drums, smoke ----------

/** Vertical corrugated metal sheeting. */
export function corrugated(color: string): THREE.Texture | null {
  return canvasTexture(`corrugated:${color}`, (ctx, s) => {
    const ribs = 20;
    const w = s / ribs;
    for (let i = 0; i < ribs; i += 1) {
      const grad = ctx.createLinearGradient(i * w, 0, (i + 1) * w, 0);
      grad.addColorStop(0, shade(color, 0.78));
      grad.addColorStop(0.5, shade(color, 1.12));
      grad.addColorStop(1, shade(color, 0.78));
      ctx.fillStyle = grad;
      ctx.fillRect(i * w, 0, w, s);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, s / 2, s, 2);
  });
}

/** Vertical board-and-batten siding (barns, sheds). */
export function battens(color: string): THREE.Texture | null {
  return canvasTexture(`battens:${color}`, (ctx, s) => {
    const r = rng(13);
    const boards = 10;
    const w = s / boards;
    for (let i = 0; i < boards; i += 1) {
      ctx.fillStyle = shade(color, 0.88 + r() * 0.2);
      ctx.fillRect(i * w, 0, w, s);
      ctx.fillStyle = shade(color, 0.62);
      ctx.fillRect(i * w + w - 4, 0, 4, s);
      ctx.fillStyle = shade(color, 1.1);
      ctx.fillRect(i * w + w - 7, 0, 3, s);
    }
  });
}

/** Box truck (generic, no brand), cab towards +z before rotation. Length about 7 m. */
export function truck(parent: THREE.Object3D, cabColour: string, at: Place = {}, boxColour = '#eceae4'): THREE.Group {
  const group = new THREE.Group();
  group.name = 'truck';
  const cab = mat(cabColour, { roughness: 0.35, metalness: 0.4 });
  const body = mat(boxColour, { roughness: 0.6 });
  const glassMat = mat('#2c3a46', { roughness: 0.1, metalness: 0.3 });
  const tyre = mat('#1c1d1f', { roughness: 0.9 });
  const chassis = mat('#2b2f33', { roughness: 0.6 });
  const lampMat = mat('#fff6d8', { nightGlow: '#fff1c4' });
  box(group, 2.3, 0.4, 6.8, chassis, { y: 0.75 }, 'truck-chassis');
  softBox(group, 2.4, 2.9, 4.8, body, { y: 2.45, z: -1.0 }, 'truck-box', 0.06);
  softBox(group, 2.3, 2.1, 1.8, cab, { y: 1.95, z: 2.4 }, 'truck-cab', 0.12);
  box(group, 2.1, 0.8, 0.05, glassMat, { y: 2.45, z: 3.31 }, 'truck-glass');
  for (const sx of [-1, 1]) {
    box(group, 0.05, 0.7, 1.0, glassMat, { x: sx * 1.16, y: 2.45, z: 2.5 }, 'truck-glass');
    box(group, 0.3, 0.16, 0.05, lampMat, { x: sx * 0.85, y: 1.3, z: 3.31 }, 'car-headlight');
    for (const z of [2.3, -1.6, -2.8]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 12), tyre);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx * 1.0, 0.5, z);
      wheel.castShadow = true;
      wheel.name = 'car-wheel';
      group.add(wheel);
    }
  }
  place(group, at);
  parent.add(group);
  return group;
}

/** Pickup truck (generic), nose towards +z before rotation. */
export function pickup(parent: THREE.Object3D, colour: string, at: Place = {}): THREE.Group {
  const group = new THREE.Group();
  group.name = 'car';
  const paint = mat(colour, { roughness: 0.35, metalness: 0.45 });
  const glassMat = mat('#2c3a46', { roughness: 0.1, metalness: 0.3 });
  const tyre = mat('#1c1d1f', { roughness: 0.9 });
  softBox(group, 1.9, 0.75, 5.2, paint, { y: 0.8 }, 'car-body', 0.12);
  softBox(group, 1.8, 0.7, 1.7, glassMat, { y: 1.45, z: 0.6 }, 'car-cabin', 0.12);
  box(group, 1.82, 0.08, 1.5, paint, { y: 1.82, z: 0.6 }, 'car-roof');
  box(group, 1.7, 0.1, 2.0, mat('#2b2f33'), { y: 1.2, z: -1.4 }, 'truck-bed');
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12), tyre);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx * 0.9, 0.42, sz * 1.65);
      wheel.castShadow = true;
      wheel.name = 'car-wheel';
      group.add(wheel);
    }
  }
  place(group, at);
  parent.add(group);
  return group;
}

/** A small group of oil drums. */
export function drums(parent: THREE.Object3D, x: number, z: number, colour = '#2f6fa8'): void {
  const drum = mat(colour, { roughness: 0.5, metalness: 0.4 });
  for (const [dx, dz] of [[0, 0], [0.65, 0.1], [0.3, 0.6]]) {
    cylinder(parent, 0.3, 0.3, 0.9, drum, { x: x + dx, y: 0.45, z: z + dz }, 10, 'drum');
  }
}

/** Soft smoke puffs rising from a stack top. */
export function smoke(parent: THREE.Object3D, x: number, y: number, z: number, scale = 1, drift = 1): void {
  const puff = mat('#d9d6d0', { roughness: 1, transparent: true, opacity: 0.55 });
  const steps: [number, number, number, number][] = [
    [0, 0.6, 0, 0.9],
    [0.6, 1.8, 0.3, 1.2],
    [1.4, 3.1, 0.7, 1.5],
    [2.4, 4.4, 1.1, 1.8],
  ];
  for (const [dx, dy, dz, r] of steps) {
    blob(parent, r * scale, puff, { x: x + dx * scale * drift, y: y + dy * scale, z: z + dz * scale }, 0, 0.85, 'smoke');
  }
}

/** Stretch a geometry's default UVs so a texture repeats su × sv times. */
export function scaleUV(geometry: THREE.BufferGeometry, su: number, sv: number): THREE.BufferGeometry {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  return geometry;
}

// ---------- service vehicles (generic: no lettering, no badges) ----------

function lightBar(group: THREE.Object3D, y: number, z: number, a: string, b: string): void {
  box(group, 0.5, 0.16, 0.3, mat(a, { nightGlow: a }), { x: -0.3, y, z }, 'light-bar');
  box(group, 0.5, 0.16, 0.3, mat(b, { nightGlow: b }), { x: 0.3, y, z }, 'light-bar');
}

/** Fire engine: red cab and body, white stripe, ladder on top. Cab towards +z. */
export function fireEngine(parent: THREE.Object3D, at: Place = {}): THREE.Group {
  const group = truck(parent, '#c8302c', {}, '#c8302c');
  group.name = 'fire-engine';
  const white = mat('#f4efe2', { roughness: 0.5 });
  const steel = mat('#c9ced3', { roughness: 0.3, metalness: 0.8 });
  box(group, 2.44, 0.18, 4.6, white, { y: 1.6, z: -1.0 }, 'stripe');
  for (const dx of [-0.45, 0.45]) box(group, 0.08, 0.08, 5.6, steel, { x: dx, y: 4.0, z: -0.6 }, 'ladder-rail');
  for (let z = -3.2; z <= 2.0; z += 0.5) box(group, 0.9, 0.05, 0.05, steel, { y: 4.0, z }, 'ladder-rung');
  lightBar(group, 3.1, 2.4, '#ff3b30', '#ff3b30');
  place(group, at);
  return group;
}

/** Patrol car: white with a dark stripe and a red/blue light bar. Nose towards +z. */
export function patrolCar(parent: THREE.Object3D, at: Place = {}, stripe = '#24303c'): THREE.Group {
  const group = car(parent, '#f2f0ea', {});
  group.name = 'patrol-car';
  box(group, 1.84, 0.2, 2.6, mat(stripe, { roughness: 0.4 }), { y: 0.7, z: 0.1 }, 'stripe');
  lightBar(group, 1.62, -0.25, '#ff3b30', '#2f7dff');
  place(group, at);
  return group;
}

/** Ambulance: white van body, coloured stripe, light bar. Cab towards +z. */
export function ambulance(parent: THREE.Object3D, stripe: string, at: Place = {}): THREE.Group {
  const group = truck(parent, '#f2f0ea', {}, '#f2f0ea');
  group.name = 'ambulance';
  box(group, 2.44, 0.35, 4.6, mat(stripe, { roughness: 0.4 }), { y: 1.9, z: -1.0 }, 'stripe');
  lightBar(group, 3.95, 1.2, '#ff3b30', '#ffffff');
  place(group, at);
  return group;
}

/** Yellow school bus (generic, no lettering). Front towards +z. Length about 10 m. */
export function schoolBus(parent: THREE.Object3D, at: Place = {}): THREE.Group {
  const group = new THREE.Group();
  group.name = 'school-bus';
  const yellow = mat('#f2b53a', { roughness: 0.45, metalness: 0.2 });
  const black = mat('#1f2124', { roughness: 0.6 });
  const glassMat = mat('#2c3a46', { roughness: 0.1, metalness: 0.3 });
  const tyre = mat('#1c1d1f', { roughness: 0.9 });
  softBox(group, 2.4, 2.6, 8.6, yellow, { y: 1.9, z: -0.6 }, 'bus-body', 0.18);
  softBox(group, 2.3, 1.3, 1.5, yellow, { y: 1.25, z: 4.3 }, 'bus-hood', 0.15);
  for (const sx of [-1, 1]) {
    box(group, 0.05, 0.75, 7.6, glassMat, { x: sx * 1.21, y: 2.55, z: -0.5 }, 'truck-glass');
    for (let z = -4.0; z <= 3.0; z += 1.0) box(group, 0.07, 0.8, 0.08, yellow, { x: sx * 1.23, y: 2.55, z }, 'mullion');
    box(group, 0.06, 0.12, 8.5, black, { x: sx * 1.22, y: 1.6, z: -0.6 }, 'stripe');
    for (const z of [3.3, -3.4]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 12), tyre);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx * 1.05, 0.5, z);
      wheel.name = 'car-wheel';
      group.add(wheel);
    }
  }
  box(group, 2.2, 0.9, 0.05, glassMat, { y: 2.55, z: 3.71 }, 'truck-glass');
  box(group, 2.4, 0.3, 0.15, black, { y: 0.75, z: 5.05 }, 'car-bumper');
  for (const sx of [-1, 1]) box(group, 0.25, 0.18, 0.06, mat('#ff3b30', { nightGlow: '#ff3b30' }), { x: sx * 0.9, y: 3.0, z: 3.72 }, 'light-bar');
  place(group, at);
  parent.add(group);
  return group;
}

/** Playground: swing set, slide, climbing frame, on a soft surface. Centre at (x, z). */
export function playground(parent: THREE.Object3D, x: number, z: number, colour = '#c8302c'): void {
  const soft = mat('#b0563a', { roughness: 1 });
  const frame = mat('#2f6fa8', { roughness: 0.4, metalness: 0.5 });
  const bright = mat(colour, { roughness: 0.4 });
  const yellow = mat('#e0b34a', { roughness: 0.4 });
  box(parent, 9.0, 0.06, 6.0, soft, { x, y: 0.05, z }, 'play-surface');
  // swing set
  const sx = x - 2.6;
  for (const dx of [-1.6, 1.6]) {
    bar(parent, new THREE.Vector3(sx + dx, 0.08, z - 0.9), new THREE.Vector3(sx + dx, 2.4, z), 0.06, frame, 6, 'swing-frame');
    bar(parent, new THREE.Vector3(sx + dx, 0.08, z + 0.9), new THREE.Vector3(sx + dx, 2.4, z), 0.06, frame, 6, 'swing-frame');
  }
  bar(parent, new THREE.Vector3(sx - 1.6, 2.4, z), new THREE.Vector3(sx + 1.6, 2.4, z), 0.06, frame, 6, 'swing-frame');
  for (const dx of [-0.7, 0.7]) {
    for (const ds of [-0.22, 0.22]) bar(parent, new THREE.Vector3(sx + dx + ds, 2.4, z), new THREE.Vector3(sx + dx + ds, 0.55, z), 0.015, frame, 3, 'swing-chain');
    box(parent, 0.55, 0.05, 0.25, bright, { x: sx + dx, y: 0.55, z }, 'swing-seat');
  }
  // slide with a ladder and platform
  const px = x + 2.4;
  box(parent, 1.2, 0.1, 1.2, yellow, { x: px, y: 1.6, z: z - 1.2 }, 'slide-deck');
  for (const [dx, dz] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) {
    cylinder(parent, 0.05, 0.05, 2.4, frame, { x: px + dx, y: 1.2, z: z - 1.2 + dz }, 6, 'post');
  }
  const run = 2.4;
  box(parent, 0.7, 0.06, Math.hypot(run, 1.5), bright, { x: px, y: 0.85, z: z - 1.2 + 0.6 + run / 2, rx: Math.atan2(1.5, run) }, 'slide');
  const roofCone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.7, 4), bright);
  roofCone.rotation.y = Math.PI / 4;
  roofCone.position.set(px, 2.75, z - 1.2);
  roofCone.name = 'slide-roof';
  parent.add(roofCone);
  // climbing dome
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), mat('#3f7d4a', { roughness: 0.4 }));
  dome.position.set(x + 0.2, 0.05, z + 1.6);
  dome.name = 'climbing-frame';
  parent.add(dome);
}

/** Chain-link fence along line segments [x0, z0, x1, z1], with posts and a top rail. */
export function chainLinkFence(parent: THREE.Object3D, segments: [number, number, number, number][], height = 1.8): void {
  const post = mat('#8e959b', { roughness: 0.5, metalness: 0.6 });
  const tex = textures.chainLink();
  const mesh = new THREE.MeshStandardMaterial({
    map: tex,
    color: tex ? '#ffffff' : '#b8bec4',
    transparent: true,
    opacity: tex ? 1 : 0.35,
    alphaTest: 0.3,
    side: THREE.DoubleSide,
    roughness: 0.6,
    metalness: 0.4,
  });
  for (const [x0, z0, x1, z1] of segments) {
    const length = Math.hypot(x1 - x0, z1 - z0);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(length, height), mesh);
    scaleUV(panel.geometry, length / 1.2, height / 1.2);
    panel.position.set((x0 + x1) / 2, height / 2 + 0.05, (z0 + z1) / 2);
    panel.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    panel.name = 'fence';
    parent.add(panel);
    bar(parent, new THREE.Vector3(x0, height + 0.05, z0), new THREE.Vector3(x1, height + 0.05, z1), 0.03, post, 4, 'fence-top');
    const n = Math.max(1, Math.round(length / 3));
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      cylinder(parent, 0.05, 0.05, height + 0.1, post, { x: x0 + (x1 - x0) * t, y: (height + 0.1) / 2, z: z0 + (z1 - z0) * t }, 6, 'fence-post');
    }
  }
}

/** Size of a model's ground plan, ignoring parts named in `overhang` (e.g. turbine blades). Exact (vertex) bounds. */
export function groundSize(object: THREE.Object3D, overhang: string[] = []): THREE.Vector3 {
  const box3 = new THREE.Box3();
  object.updateMatrixWorld(true);
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    let skip = false;
    for (let p: THREE.Object3D | null = mesh; p; p = p.parent) if (overhang.includes(p.name)) skip = true;
    if (!skip) box3.expandByObject(mesh, true);
  });
  return box3.getSize(new THREE.Vector3());
}

// ---------- park furniture ----------

/** Park bench facing +z before rotation (wood slats, iron legs). */
export function bench(parent: THREE.Object3D, at: Place = {}): THREE.Group {
  const g = new THREE.Group();
  g.name = 'bench';
  const wood = mat('#7a5236', { roughness: 0.8 });
  const iron = mat('#24272b', { roughness: 0.5, metalness: 0.5 });
  box(g, 1.6, 0.06, 0.45, wood, { y: 0.48 }, 'bench');
  box(g, 1.6, 0.36, 0.06, wood, { y: 0.74, z: -0.2 }, 'bench');
  for (const dx of [-0.65, 0.65]) box(g, 0.06, 0.48, 0.42, iron, { x: dx, y: 0.24 }, 'bench-leg');
  place(g, at);
  parent.add(g);
  return g;
}

/** Picnic table with two attached benches. */
export function picnicTable(parent: THREE.Object3D, at: Place = {}, colour = '#9b7a52'): THREE.Group {
  const g = new THREE.Group();
  g.name = 'picnic-table';
  const wood = mat(colour, { roughness: 0.85 });
  box(g, 1.9, 0.07, 0.8, wood, { y: 0.75 }, 'table');
  for (const s of [-1, 1]) box(g, 1.9, 0.06, 0.3, wood, { y: 0.45, z: s * 0.65 }, 'bench');
  for (const dx of [-0.7, 0.7]) {
    for (const s of [-1, 1]) box(g, 0.07, 0.95, 0.07, wood, { x: dx, y: 0.4, z: s * 0.35, rx: s * 0.55 }, 'bench-leg');
  }
  place(g, at);
  parent.add(g);
  return g;
}

/** Globe park lamp. */
export function parkLamp(parent: THREE.Object3D, x: number, z: number, height = 3.2): void {
  const iron = mat('#24272b', { roughness: 0.5, metalness: 0.5 });
  cylinder(parent, 0.06, 0.09, height, iron, { x, y: height / 2, z }, 8, 'lamp-post');
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), mat('#fff4dc', { nightGlow: '#ffcf7a' }));
  globe.position.set(x, height + 0.15, z);
  globe.name = 'lamp-head';
  parent.add(globe);
}

/** Barbecue grill on a post. */
export function grill(parent: THREE.Object3D, x: number, z: number): void {
  const iron = mat('#2b2f33', { roughness: 0.5, metalness: 0.6 });
  cylinder(parent, 0.06, 0.06, 0.8, iron, { x, y: 0.4, z }, 6, 'post');
  box(parent, 0.8, 0.25, 0.5, iron, { x, y: 0.9, z }, 'grill');
}
