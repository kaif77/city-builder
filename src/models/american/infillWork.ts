// Infill workplaces — American Hometown, shops, offices and industry. Six buildings for the plots that
// zones often cut and the first set had nothing for: a street shop, a slim office and a yard workshop
// (1×1), a department store, a glass office and a parts works (2×2). Our own designs; signs stay blank,
// with no text and no logos. +z faces the road.
import * as THREE from 'three';
import {
  battens, bins, blob, box, curtainWallTextures, cylinder, doorUnit, drums, facadeBox, facadeTextures, gableRoof, mat, shopfront,
  smoke, softBox, streetLamp, stripes, textures, tree, truck, type WindowStyle,
} from '../kit';
import { fireEscape, parapetRoof, roofUnit, wallFace, wallLamp, windowRows } from './infillParts';

const concrete = () => mat('#cbc6bc', { map: textures.concrete() });
const frameDark = () => mat('#2b2f33', { roughness: 0.45, metalness: 0.5 });
const glassPair = (colour = '#5f7f96') => ({
  glass: mat(colour, { roughness: 0.15, metalness: 0.2 }),
  lit: mat(colour, { roughness: 0.15, metalness: 0.2, nightGlow: '#ffd58a' }),
});

export const STREET_SHOP_VARIANTS = [
  { wall: '#e6dcc6', trim: '#fbfaf6', awningA: '#2f6f8f', awningB: '#f4efe2', sign: '#2b4a5c', accent: '#e0b34a' },
  { wall: '#b5654c', trim: '#efe6d4', awningA: '#3f7a52', awningB: '#f4efe2', sign: '#2f4a3a', accent: '#f4efe2' },
  { wall: '#c9d0c2', trim: '#fbfaf6', awningA: '#c8302c', awningB: '#f4efe2', sign: '#7b2f2a', accent: '#f0d98f' },
];

/** Street Shop, 1×1: a glass shopfront under a striped awning with a flat above it. */
export function buildStreetShop(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-street-shop';
  const c = STREET_SHOP_VARIANTS[variant % STREET_SHOP_VARIANTS.length];
  const wall = mat(c.wall, { map: textures.brick(c.wall) });
  const trim = mat(c.trim, { roughness: 0.6 });
  const accent = mat(c.accent, { roughness: 0.4, nightGlow: c.accent });
  const { glass, lit } = glassPair();
  const body = { z: -0.85, w: 7.4, d: 5.5 };
  const top = 7.4;
  const style: WindowStyle = { frame: trim, glass, sill: trim, muntins: true };

  softBox(root, body.w, top, body.d, wall, { y: top / 2, z: body.z }, 'walls', 0.03);
  box(root, body.w + 0.08, 0.3, body.d + 0.08, mat('#8f877a'), { y: 0.15, z: body.z }, 'foundation');
  parapetRoof(root, body, top, wall, trim, 0.6);
  const f = wallFace(root, 'front', body);
  shopfront(f, {
    x: 0, w: body.w - 0.8, y0: 0.25, h: 2.9, glass: mat('#6f8fa3', { roughness: 0.06, metalness: 0.3, nightGlow: '#ffe2a6' }), frame: trim, door: frameDark(),
    kick: mat(c.sign, { roughness: 0.6 }), sign: mat(c.sign, { roughness: 0.5 }), signAccent: accent, doorSide: variant % 2 ? -1 : 1,
    awningMat: mat('#ffffff', { map: stripes(c.awningA, c.awningB), roughness: 0.8 }),
  });
  windowRows(f, [-2.3, 0, 2.3], [5.7], 1.1, 1.7, style, lit);
  for (const x of [-2.3, 0, 2.3]) box(f, 1.4, 0.22, 0.12, trim, { x, y: 6.72, z: 0.06 }, 'lintel');
  box(f, body.w + 0.2, 0.34, 0.5, trim, { y: top - 0.05, z: 0.2 }, 'cornice');
  // a stepped front, higher in the middle
  box(root, 3, 0.75, 0.3, wall, { y: top + 0.95, z: body.z + body.d / 2 - 0.15 }, 'parapet');
  box(root, 3.2, 0.14, 0.42, trim, { y: top + 1.38, z: body.z + body.d / 2 - 0.15 }, 'coping');
  for (const side of ['left', 'right'] as const) windowRows(wallFace(root, side, body), [-1.3, 1.3], [5.6], 0.9, 1.4, style, lit, 1);
  const b = wallFace(root, 'back', body);
  doorUnit(b, 1.8, 0.3, 0.95, 2.1, frameDark(), trim);
  windowRows(b, [-1.8, 1.4], [5.6], 0.9, 1.4, style, lit, 2);
  roofUnit(root, -1.7, top, body.z - 1);
  // pavement with a planter and a bench
  box(root, 7.9, 0.1, 2, concrete(), { y: 0.05, z: 3 }, 'sidewalk');
  const wood = mat('#7a5236', { roughness: 0.8 });
  box(root, 1.5, 0.07, 0.42, wood, { x: -2.4, y: 0.5, z: 3.3 }, 'bench');
  for (const dx of [-0.6, 0.6]) box(root, 0.07, 0.42, 0.36, frameDark(), { x: -2.4 + dx, y: 0.28, z: 3.3 }, 'bench-leg');
  softBox(root, 0.75, 0.5, 0.75, wood, { x: 3, y: 0.35, z: 3.2 }, 'planter', 0.05);
  blob(root, 0.45, mat('#4f8a3c', { roughness: 0.9 }), { x: 3, y: 0.85, z: 3.2 }, 1, 0.85, 'planter-shrub');
  return root;
}

export const DEPARTMENT_VARIANTS = [
  { wall: '#e2d5bd', trim: '#fbfaf6', glass: '#56738a', accent: '#8c3b32', awning: '#8c3b32' },
  { wall: '#a5543c', trim: '#efe6d4', glass: '#4f6f86', accent: '#2f4a3a', awning: '#2f6f5a' },
];

/** Department Store, 2×2, three tall floors: a rounded corner tower, a glass street front and a roof sign frame. */
export function buildDepartmentStore(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-department-store';
  const c = DEPARTMENT_VARIANTS[variant % DEPARTMENT_VARIANTS.length];
  const tex = facadeTextures(c.wall, c.trim, c.glass, 401 + variant, variant === 1);
  const wall = mat(c.wall, { map: tex.map, emissiveMap: tex.glow, nightGlow: '#ffffff', roughness: 0.85 });
  const plain = mat(c.wall, { roughness: 0.85 });
  const trim = mat(c.trim, { roughness: 0.65 });
  const accent = mat(c.accent, { roughness: 0.6 });
  const shopGlass = mat('#6f8fa3', { roughness: 0.06, metalness: 0.3, nightGlow: '#ffe2a6' });
  const body = { z: -0.9, w: 14.4, d: 12.4 };
  const foot = 4.4;
  const floor = 3.9;
  const top = foot + floor * 2;
  const front = body.z + body.d / 2;

  box(root, body.w, foot, body.d, plain, { y: foot / 2, z: body.z }, 'walls');
  facadeBox(root, body.w, top - foot, body.d, wall, { y: (top + foot) / 2, z: body.z }, body.w / 7, floor, 'facade');
  box(root, body.w + 0.4, 0.35, body.d + 0.4, trim, { y: foot, z: body.z }, 'ledge');
  box(root, body.w + 0.8, 0.5, body.d + 0.8, trim, { y: top, z: body.z }, 'cornice');
  parapetRoof(root, body, top + 0.2, plain, trim, 0.8);
  const f = wallFace(root, 'front', body);
  for (const [i, x] of [-5.1, -0.9, 3.3].entries()) {
    shopfront(f, {
      x, w: 3.8, y0: 0.15, h: 3.1, glass: shopGlass, frame: frameDark(), door: frameDark(), kick: accent, doorSide: i === 1 ? 0 : 1,
      awningMat: mat('#ffffff', { map: stripes(c.awning, '#f4efe2'), roughness: 0.8 }),
    });
  }
  for (let i = 0; i <= 6; i += 1) box(f, 0.4, top - foot - 0.3, 0.22, trim, { x: -7 + i * 1.9, y: (top + foot) / 2, z: 0.1 }, 'pier');
  // the round corner tower with its own cap
  const cx = body.w / 2 - 1.7;
  const cz = front - 1.6;
  cylinder(root, 2.1, 2.1, top + 2.4, plain, { x: cx, y: (top + 2.4) / 2, z: cz }, 16, 'tower');
  for (const y of [1.9, foot + 2, foot + floor + 2]) cylinder(root, 2.16, 2.16, 2.1, shopGlass, { x: cx, y, z: cz }, 16, 'window-band', true);
  for (const y of [foot, top, top + 2.3]) cylinder(root, 2.4, 2.4, 0.35, trim, { x: cx, y, z: cz }, 16, 'cornice');
  cylinder(root, 0.4, 2.2, 1.7, accent, { x: cx, y: top + 3.3, z: cz }, 16, 'crown');
  cylinder(root, 0.05, 0.08, 1.8, frameDark(), { x: cx, y: top + 5, z: cz }, 6, 'spire');
  // blank roof sign on a frame
  for (const x of [-4.6, -1.6]) box(root, 0.14, 2, 0.14, frameDark(), { x, y: top + 1.6, z: front - 1 }, 'sign-post');
  box(root, 4.6, 1.3, 0.2, accent, { x: -3.1, y: top + 2.3, z: front - 0.9 }, 'sign-panel');
  box(root, 3.8, 0.14, 0.06, mat('#f0d98f', { nightGlow: '#ffd58a' }), { x: -3.1, y: top + 2.3, z: front - 0.76 }, 'neon');
  roofUnit(root, -4.4, top + 0.2, -4, 1.5);
  roofUnit(root, 0.2, top + 0.2, -4.6, 1.5);
  box(root, 4.4, 0.7, 2.4, shopGlass, { x: -0.6, y: top + 0.6, z: -0.6 }, 'skylight');
  // pavement, trees and the loading door behind
  box(root, 15.8, 0.1, 8 - front, concrete(), { y: 0.05, z: (front + 8) / 2 }, 'sidewalk');
  for (const x of [-6.2, 0]) tree(root, x, 6.9, 0.55);
  streetLamp(root, 3.6, 7.4, 1);
  const b = wallFace(root, 'back', body);
  box(b, 3, 3.1, 0.12, mat('#9aa1a6', { metalness: 0.3, roughness: 0.6 }), { x: -3, y: 1.7, z: 0.05 }, 'loading-door');
  return root;
}

export const SLIM_OFFICE_VARIANTS = [
  { wall: '#b98d6a', trim: '#efe8da', glass: '#56738a', accent: '#2f3b33' },
  { wall: '#c7ccd1', trim: '#fbfaf6', glass: '#4c6a80', accent: '#40566b' },
];

/** Slim Office, 1×1, four floors: tall windows between stone piers over a glass lobby. */
export function buildSlimOffice(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-slim-office';
  const c = SLIM_OFFICE_VARIANTS[variant % SLIM_OFFICE_VARIANTS.length];
  const wall = mat(c.wall, { map: textures.brick(c.wall) });
  const stone = mat(c.trim, { roughness: 0.7 });
  const accent = mat(c.accent, { roughness: 0.6 });
  const { glass, lit } = glassPair(c.glass);
  const dark = frameDark();
  const body = { z: -0.3, w: 7.3, d: 5.4 };
  const floor = 3.4;
  const foot = 3.9;
  const top = foot + floor * 3;

  softBox(root, body.w, top, body.d, wall, { y: top / 2, z: body.z }, 'walls', 0.03);
  box(root, body.w + 0.12, foot, body.d + 0.12, stone, { y: foot / 2, z: body.z }, 'base');
  const f = wallFace(root, 'front', { ...body, d: body.d + 0.12 });
  shopfront(f, { x: 0, w: 5.6, y0: 0.15, h: 3, glass: mat('#6f8fa3', { roughness: 0.06, metalness: 0.3, nightGlow: '#ffeccc' }), frame: dark, door: dark, kick: accent, doorSide: 0 });
  softBox(f, 3, 0.22, 1.2, accent, { y: 3.45, z: 0.6 }, 'canopy', 0.04);
  const style: WindowStyle = { frame: dark, glass, sill: stone, muntins: true };
  const ys = [0, 1, 2].map((i) => foot + floor * i + 1.75);
  windowRows(f, [-2.2, 0, 2.2], ys, 1.5, 2.3, style, lit);
  for (const x of [-3.35, -1.1, 1.1, 3.35]) box(f, 0.42, top - foot, 0.3, stone, { x, y: (top + foot) / 2, z: 0.1 }, 'pier');
  for (const side of ['left', 'right'] as const) windowRows(wallFace(root, side, body), [-1.5, 1.5], ys, 1.1, 1.9, { frame: dark, glass, sill: stone }, lit, 1);
  box(root, body.w + 0.6, 0.45, body.d + 0.6, stone, { y: top, z: body.z }, 'cornice');
  parapetRoof(root, body, top + 0.2, wall, stone, 0.5);
  fireEscape(wallFace(root, 'back', body), 0, foot, floor, 3, dark);
  softBox(root, 2.3, 1.9, 2, stone, { x: -1.6, y: top + 1.1, z: body.z - 1.2 }, 'penthouse', 0.04);
  roofUnit(root, 1.7, top + 0.2, body.z);
  box(root, 7.9, 0.1, 1.5, concrete(), { y: 0.05, z: 3.2 }, 'sidewalk');
  for (const s of [-1, 1]) {
    softBox(root, 0.8, 0.5, 0.8, accent, { x: s * 3.1, y: 0.35, z: 3.2 }, 'planter', 0.04);
    blob(root, 0.45, mat('#4f8a3c', { roughness: 0.9 }), { x: s * 3.1, y: 0.85, z: 3.2 }, 1, 0.9, 'planter-shrub');
  }
  return root;
}

export const GLASS_OFFICE_VARIANTS = [
  { glass: '#5f8aa3', mullion: '#d9dee2', spandrel: '#3f5b6e', stone: '#d8d3c8' },
  { glass: '#6f9a92', mullion: '#e6e2d6', spandrel: '#3e5f59', stone: '#cfc6b4' },
];

/** Glass Office, 2×2, ten floors: a stone foot, a glass shaft with a set-back top and a planted terrace. */
export function buildGlassOffice(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-glass-office';
  const c = GLASS_OFFICE_VARIANTS[variant % GLASS_OFFICE_VARIANTS.length];
  const tex = curtainWallTextures(c.glass, c.mullion, c.spandrel, 501 + variant);
  const curtain = mat(c.glass, { map: tex.map, emissiveMap: tex.glow, nightGlow: '#ffffff', roughness: 0.2, metalness: 0.3 });
  const stone = mat(c.stone, { roughness: 0.75 });
  const metal = mat(c.mullion, { roughness: 0.45, metalness: 0.4 });
  const dark = frameDark();
  const lobby = mat('#6f8fa3', { roughness: 0.06, metalness: 0.3, nightGlow: '#ffeccc' });
  const floor = 3.5;
  const foot = 5;
  const step = foot + floor * 6;
  const top = foot + floor * 9;
  const z = -1;

  box(root, 14.6, foot, 12, stone, { y: foot / 2, z }, 'base');
  box(root, 14.9, 0.4, 12.3, metal, { y: foot, z }, 'ledge');
  const f = wallFace(root, 'front', { z, w: 14.6, d: 12 });
  box(f, 10.4, 3.9, 0.14, lobby, { y: 2.1, z: 0.05 }, 'glass');
  for (let i = 0; i <= 7; i += 1) box(f, 0.14, 3.9, 0.3, dark, { x: -5.2 + i * 1.486, y: 2.1, z: 0.1 }, 'mullion');
  softBox(f, 5, 0.3, 2.1, metal, { y: 4.2, z: 1.05 }, 'canopy', 0.05);
  for (const s of [-1, 1]) {
    cylinder(f, 0.13, 0.13, 4.1, dark, { x: s * 2.2, y: 2.05, z: 1.9 }, 8, 'post');
    wallLamp(f, s * 5.9, 3.1);
  }
  for (const side of ['left', 'right'] as const) {
    const g = wallFace(root, side, { z, w: 14.6, d: 12 });
    box(g, 8, 2.8, 0.12, lobby, { y: 2.4, z: 0.04 }, 'glass');
    for (let i = 0; i <= 5; i += 1) box(g, 0.12, 2.8, 0.24, dark, { x: -4 + i * 1.6, y: 2.4, z: 0.08 }, 'mullion');
  }
  facadeBox(root, 12.6, step - foot, 10.2, curtain, { y: (step + foot) / 2, z }, 12.6 / 6, floor, 'tower');
  facadeBox(root, 9, top - step, 7.6, curtain, { x: -1.4, y: (top + step) / 2, z: z - 0.8 }, 9 / 4, floor, 'setback');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(root, 0.5, step - foot + 0.8, 0.5, metal, { x: sx * 6.3, y: (step + foot) / 2 + 0.4, z: z + sz * 5.1 }, 'corner-fin');
  }
  // planted terrace on the step
  box(root, 12.8, 0.3, 10.4, metal, { y: step + 0.05, z }, 'roof');
  const leaf = mat('#4f8a3c', { roughness: 0.9 });
  softBox(root, 9.5, 0.6, 0.8, stone, { x: -0.6, y: step + 0.5, z: z + 4.3 }, 'planter', 0.05);
  for (let i = 0; i < 5; i += 1) blob(root, 0.75, leaf, { x: -4.4 + i * 1.9, y: step + 1.2, z: z + 4.3 }, 1, 0.9, 'terrace-shrub');
  blob(root, 1.1, leaf, { x: 4.6, y: step + 1.3, z: z + 0.5 }, 1, 1, 'terrace-shrub');
  box(root, 9.3, 0.4, 7.9, metal, { x: -1.4, y: top, z: z - 0.8 }, 'roof');
  softBox(root, 4.6, 1.9, 3.6, mat('#9aa1a6', { roughness: 0.6 }), { x: -1.4, y: top + 1.1, z: z - 0.8 }, 'penthouse', 0.05);
  cylinder(root, 0.06, 0.1, 5, dark, { x: -3, y: top + 4, z: z - 0.8 }, 6, 'spire');
  box(root, 0.3, 0.3, 0.3, mat('#d5503e', { nightGlow: '#ff5a46' }), { x: -3, y: top + 6.6, z: z - 0.8 }, 'beacon');
  roofUnit(root, 1.6, top + 0.2, z - 0.8, 1.2);
  // forecourt
  box(root, 15.8, 0.1, 3, concrete(), { y: 0.05, z: 6.5 }, 'plaza');
  for (const s of [-1, 1]) {
    tree(root, s * 6, 6.6, 0.62);
    softBox(root, 2.4, 0.5, 0.8, stone, { x: s * 3.4, y: 0.35, z: 7 }, 'planter', 0.05);
    blob(root, 0.5, leaf, { x: s * 3.4, y: 0.85, z: 7 }, 1, 0.8, 'planter-shrub');
  }
  return root;
}

export const YARD_WORKSHOP_VARIANTS = [
  { wall: '#a8b3a0', trim: '#f1ece0', roof: '#5b5f66', door: '#b8483a' },
  { wall: '#b98d6a', trim: '#efe6d4', roof: '#7a4b3c', door: '#2f6f8f' },
];

/** Yard Workshop, 1×1: a board-clad hall with a roller door, a lean-to, a flue and stacked stock. */
export function buildYardWorkshop(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-yard-workshop';
  const c = YARD_WORKSHOP_VARIANTS[variant % YARD_WORKSHOP_VARIANTS.length];
  const wall = mat(c.wall, { map: battens(c.wall) });
  const trim = mat(c.trim, { roughness: 0.7 });
  const roof = mat(c.roof, { roughness: 0.6, metalness: 0.2 });
  const door = mat(c.door, { roughness: 0.6 });
  const steel = mat('#9aa1a6', { roughness: 0.5, metalness: 0.4 });
  const wood = mat('#a87f52', { roughness: 0.85 });
  const { glass, lit } = glassPair();
  const body = { x: -0.7, z: -1.1, w: 5.6, d: 5.1 };
  const eave = 3.9;

  box(root, 7.9, 0.06, 7.9, mat('#8f8b83', { roughness: 0.95 }), { y: 0.03 }, 'yard');
  softBox(root, body.w, eave, body.d, wall, { x: body.x, y: eave / 2, z: body.z }, 'walls', 0.03);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(root, 0.22, eave, 0.22, trim, { x: body.x + sx * (body.w / 2), y: eave / 2, z: body.z + sz * (body.d / 2) }, 'corner-board');
  }
  const turned = new THREE.Group();
  turned.position.set(body.x, 0, body.z);
  turned.rotation.y = Math.PI / 2;
  root.add(turned);
  gableRoof(turned, { width: body.d, depth: body.w, eaveY: eave, rise: 1.7, overhang: 0.3, roof, ends: wall, trim });
  const f = wallFace(root, 'front', body);
  box(f, 3, 3, 0.1, door, { x: -0.8, y: 1.55, z: 0.05 }, 'roll-up-door');
  for (let i = 0; i < 7; i += 1) box(f, 3, 0.05, 0.05, trim, { x: -0.8, y: 0.4 + i * 0.4, z: 0.12 }, 'door-slat');
  box(f, 3.4, 0.24, 0.2, trim, { x: -0.8, y: 3.18, z: 0.08 }, 'door-frame');
  doorUnit(f, 1.95, 0.06, 0.95, 2.1, door, trim);
  wallLamp(f, 1.15, 2.7);
  windowRows(f, [0], [4.45], 1, 0.8, { frame: trim, glass, sill: trim, muntins: true }, lit);
  const style: WindowStyle = { frame: trim, glass, sill: trim, muntins: true };
  windowRows(wallFace(root, 'left', body), [-1.5, 1.5], [2.3], 1.5, 1.1, style, lit);
  windowRows(wallFace(root, 'back', body), [-1.5, 1.5], [2.3], 1.5, 1.1, style, lit, 1);
  // lean-to over the working side
  box(root, 1.9, 0.12, 4.6, roof, { x: 3.0, y: 2.75, z: -1.3, rz: -0.18 }, 'lean-to-roof');
  for (const z of [-3.4, 0.8]) box(root, 0.14, 2.5, 0.14, trim, { x: 3.7, y: 1.25, z }, 'post');
  for (let i = 0; i < 4; i += 1) box(root, 1.3, 0.14, 2.8, wood, { x: 2.95, y: 0.2 + i * 0.2, z: -1.8 }, 'plank');
  cylinder(root, 0.24, 0.24, 3.2, steel, { x: -2.4, y: eave + 1.4, z: -2.3 }, 10, 'flue');
  cylinder(root, 0.36, 0.36, 0.14, steel, { x: -2.4, y: eave + 3.1, z: -2.3 }, 10, 'flue-cap');
  smoke(root, -2.4, eave + 3.3, -2.3, 0.35);
  drums(root, 3, 2.4, c.door);
  box(root, 1.1, 0.9, 1.1, wood, { x: -3, y: 0.5, z: 2.9 }, 'crate');
  box(root, 0.8, 0.7, 0.8, wood, { x: -1.9, y: 0.4, z: 3.1 }, 'crate');
  return root;
}

export const PARTS_WORKS_VARIANTS = [
  { brick: '#9a5a44', trim: '#e2d8c3', roof: '#5b5f66', accent: '#d09a33' },
  { brick: '#b7aa92', trim: '#efe8da', roof: '#6b4b40', accent: '#2f6f8f' },
];

/** Parts Works, 2×2: a brick hall under a saw-tooth glass roof, a tall stack, a tank and a loading dock. */
export function buildPartsWorks(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-parts-works';
  const c = PARTS_WORKS_VARIANTS[variant % PARTS_WORKS_VARIANTS.length];
  const brick = mat(c.brick, { map: textures.brick(c.brick) });
  const trim = mat(c.trim, { roughness: 0.75 });
  const roof = mat(c.roof, { roughness: 0.7 });
  const accent = mat(c.accent, { roughness: 0.6 });
  const steel = mat('#a7adb1', { roughness: 0.5, metalness: 0.4 });
  const { glass, lit } = glassPair('#7d9aa8');
  const body = { x: -1.3, z: -1.7, w: 12.4, d: 11.6 };
  const top = 6.4;

  box(root, 15.8, 0.06, 15.8, mat('#7f7d79', { roughness: 0.95 }), { y: 0.03 }, 'yard');
  box(root, body.w, top, body.d, brick, { x: body.x, y: top / 2, z: body.z }, 'walls');
  box(root, body.w + 0.2, 0.7, body.d + 0.2, trim, { x: body.x, y: 0.35, z: body.z }, 'foundation');
  box(root, body.w + 0.3, 0.35, body.d + 0.3, trim, { x: body.x, y: top, z: body.z }, 'cornice');
  // saw-tooth roof: a glass face to the street side and a long slope behind each
  const teeth = 4;
  const run = body.d / teeth;
  for (let i = 0; i < teeth; i += 1) {
    const zf = body.z + body.d / 2 - run * i - 0.15;
    box(root, body.w - 0.4, 1.9, 0.12, i % 2 ? glass : lit, { x: body.x, y: top + 1.05, z: zf }, 'sawtooth');
    for (let k = 0; k <= 6; k += 1) box(root, 0.1, 1.9, 0.2, steel, { x: body.x - body.w / 2 + 0.3 + k * ((body.w - 0.6) / 6), y: top + 1.05, z: zf }, 'mullion');
    box(root, body.w, 0.18, Math.hypot(run, 1.9), roof, { x: body.x, y: top + 1.1, z: zf - run / 2, rx: -Math.atan2(1.9, run) }, 'roof');
  }
  const f = wallFace(root, 'front', body);
  // loading dock with two doors, an office door and tall works windows
  for (const x of [-3.9, 0.1]) {
    box(f, 3, 3.3, 0.12, steel, { x, y: 2.4, z: 0.06 }, 'roll-up-door');
    for (let i = 0; i < 6; i += 1) box(f, 3, 0.05, 0.05, trim, { x, y: 1.1 + i * 0.52, z: 0.14 }, 'door-slat');
    box(f, 3.5, 0.3, 1.5, accent, { x, y: 4.35, z: 0.75 }, 'dock-canopy');
    wallLamp(f, x + 1.9, 3.7);
  }
  box(f, 8, 0.75, 1.5, concrete(), { x: -1.9, y: 0.4, z: 0.75 }, 'loading-platform');
  doorUnit(f, 4.3, 0.1, 1.1, 2.2, accent, trim);
  windowRows(f, [4.3], [4.2], 1.8, 1.4, { frame: trim, glass, sill: trim, muntins: true }, lit);
  for (const side of ['left', 'right', 'back'] as const) {
    windowRows(wallFace(root, side, body), [-4, -1.35, 1.35, 4], [3.5], 1.7, 2.6, { frame: trim, glass, sill: trim, muntins: true }, lit, 1);
  }
  // stack, tank and pipe on the working side
  cylinder(root, 0.7, 1, 15, brick, { x: 6.5, y: 7.5, z: -5.8 }, 14, 'stack');
  for (const y of [11.4, 14.6]) cylinder(root, 0.95, 0.95, 0.4, trim, { x: 6.5, y, z: -5.8 }, 14, 'stack-band');
  smoke(root, 6.5, 15.4, -5.8, 0.7, -0.5);
  cylinder(root, 1.2, 1.2, 4, steel, { x: 6.4, y: 2.1, z: -1.8 }, 14, 'gas-tank');
  cylinder(root, 0.2, 1.25, 0.6, steel, { x: 6.4, y: 4.4, z: -1.8 }, 14, 'tank-roof');
  cylinder(root, 0.16, 0.16, 3, steel, { x: 6.4, y: 3.4, z: -4, rx: Math.PI / 2 }, 8, 'pipe');
  truck(root, c.accent, { x: 5.9, z: 3.8 });
  bins(root, { x: -6.6, z: 6 });
  return root;
}

export const BOILER_HOUSE_VARIANTS = [
  { brick: '#8d4f3c', trim: '#d8cdb8', accent: '#c98f2f' },
  { brick: '#8b8f92', trim: '#e6e1d6', accent: '#2f6f8f' },
];

/** Boiler House, 1×1: a tall flat-roofed brick block with a high stack, a silo and a pipe bridge, so a small plot of heavy industry never looks like a home. */
export function buildBoilerHouse(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-boiler-house';
  const c = BOILER_HOUSE_VARIANTS[variant % BOILER_HOUSE_VARIANTS.length];
  const brick = mat(c.brick, { map: textures.brick(c.brick) });
  const trim = mat(c.trim, { roughness: 0.75 });
  const accent = mat(c.accent, { roughness: 0.6 });
  const steel = mat('#a7adb1', { roughness: 0.5, metalness: 0.4 });
  const { glass, lit } = glassPair('#7d9aa8');
  const body = { x: -1, z: -0.9, w: 5.2, d: 5.6 };
  const top = 7.2;

  box(root, 7.9, 0.06, 7.9, mat('#7f7d79', { roughness: 0.95 }), { y: 0.03 }, 'yard');
  box(root, body.w, top, body.d, brick, { x: body.x, y: top / 2, z: body.z }, 'walls');
  box(root, body.w + 0.16, 0.5, body.d + 0.16, trim, { x: body.x, y: 0.25, z: body.z }, 'foundation');
  parapetRoof(root, body, top, brick, trim, 0.5);
  roofUnit(root, body.x + 0.9, top, body.z + 1.2);
  const f = wallFace(root, 'front', body);
  box(f, 2.6, 3, 0.1, steel, { x: -0.9, y: 1.55, z: 0.05 }, 'roll-up-door');
  for (let i = 0; i < 6; i += 1) box(f, 2.6, 0.05, 0.05, trim, { x: -0.9, y: 0.5 + i * 0.45, z: 0.12 }, 'door-slat');
  box(f, 3.1, 0.25, 1.1, accent, { x: -0.9, y: 3.4, z: 0.55 }, 'dock-canopy');
  doorUnit(f, 1.6, 0.06, 0.95, 2.1, accent, trim);
  wallLamp(f, 0.75, 2.7);
  const style: WindowStyle = { frame: trim, glass, sill: trim, muntins: true };
  windowRows(f, [-1.5, 0, 1.5], [5.2], 0.95, 2, style, lit);
  for (const side of ['left', 'back'] as const) windowRows(wallFace(root, side, body), [-1.6, 0, 1.6], [4.6], 0.95, 2.8, style, lit, 1);
  // the stack, a silo on legs and the pipe between it and the hall
  cylinder(root, 0.5, 0.78, 13, brick, { x: 2.75, y: 6.5, z: -2.8 }, 12, 'stack');
  for (const y of [10, 12.7]) cylinder(root, 0.68, 0.68, 0.35, trim, { x: 2.75, y, z: -2.8 }, 12, 'stack-band');
  smoke(root, 2.75, 13.3, -2.8, 0.55, -0.4);
  cylinder(root, 0.95, 0.95, 3.4, steel, { x: 2.8, y: 3.5, z: 0.4 }, 12, 'silo');
  cylinder(root, 0.12, 1, 0.6, steel, { x: 2.8, y: 5.5, z: 0.4 }, 12, 'silo-roof');
  for (const sx of [-0.6, 0.6]) for (const sz of [-0.6, 0.6]) box(root, 0.14, 1.9, 0.14, steel, { x: 2.8 + sx, y: 0.95, z: 0.4 + sz }, 'silo-leg');
  cylinder(root, 0.14, 0.14, 1.4, accent, { x: 1.9, y: 4.6, z: 0.4, rz: Math.PI / 2 }, 8, 'pipe');
  drums(root, 2.7, 3, c.accent);
  return root;
}
