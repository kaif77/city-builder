// Infill homes — American Hometown, housing. Five homes for the narrow plots that zones often cut:
// a small gabled cottage and a brick row house (1×1), a long lane house (1×2), a corner walk-up (1×1)
// and a garden apartment block (2×2). Our own designs from ordinary US streets. +z faces the road.
import * as THREE from 'three';
import {
  blob, box, cylinder, doorUnit, facadeBox, facadeTextures, gablePrism, gableRoof, mat, softBox, textures, tree, type WindowStyle,
} from '../kit';
import { balcony, fireEscape, parapetRoof, roofUnit, wallFace, wallLamp, windowRows } from './infillParts';

const GLASS = '#5f7f96';
const concrete = () => mat('#cbc6bc', { map: textures.concrete() });
const glassPair = () => ({
  glass: mat(GLASS, { roughness: 0.15, metalness: 0.2 }),
  lit: mat(GLASS, { roughness: 0.15, metalness: 0.2, nightGlow: '#ffd58a' }),
});

export const COTTAGE_VARIANTS = [
  { siding: '#e9d9a8', trim: '#fbfaf6', roof: '#5b4f49', door: '#2f4a6b', shutter: '#4d6a55' },
  { siding: '#a9bfcb', trim: '#fbfaf6', roof: '#4e535b', door: '#8c3b32', shutter: '#f3efe6' },
  { siding: '#d99f86', trim: '#fbf4e8', roof: '#5a4a44', door: '#3f6148', shutter: '#6e4a36' },
];

/** Gable Cottage, 1×1: gable to the street, a deep porch, a side chimney and a tiny front garden. */
export function buildGableCottage(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-gable-cottage';
  const c = COTTAGE_VARIANTS[variant % COTTAGE_VARIANTS.length];
  const siding = mat(c.siding, { map: textures.clapboard(c.siding) });
  const roof = mat(c.roof, { map: textures.shingles(c.roof), roughness: 0.95 });
  const trim = mat(c.trim, { roughness: 0.6 });
  const door = mat(c.door, { roughness: 0.6 });
  const brick = mat('#9a4a36', { map: textures.brick('#9a4a36') });
  const leaf = mat('#4f8a3c', { roughness: 0.9 });
  const { glass, lit } = glassPair();
  const body = { z: -0.7, w: 5.6, d: 5.2 };
  const base = 0.4;
  const eave = 3.5;
  const front = body.z + body.d / 2;

  box(root, body.w + 0.16, base, body.d + 0.16, brick, { y: base / 2, z: body.z }, 'foundation');
  softBox(root, body.w, eave - base, body.d, siding, { y: (eave + base) / 2, z: body.z }, 'walls', 0.04);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(root, 0.2, eave - base, 0.2, trim, { x: sx * (body.w / 2), y: (eave + base) / 2, z: body.z + sz * (body.d / 2) }, 'corner-board');
  }
  // the gable faces the street, so the roof is built along the house and turned a quarter
  const turned = new THREE.Group();
  turned.position.set(0, 0, body.z);
  turned.rotation.y = Math.PI / 2;
  root.add(turned);
  gableRoof(turned, { width: body.d, depth: body.w, eaveY: eave, rise: 3.1, overhang: 0.4, roof, ends: siding, trim });
  box(root, 0.8, 3.6, 0.8, brick, { x: body.w / 2 - 1, y: eave + 2.0, z: body.z - 1.2 }, 'chimney');
  box(root, 1, 0.16, 1, trim, { x: body.w / 2 - 1, y: eave + 3.85, z: body.z - 1.2 }, 'chimney-cap');

  // porch across the front
  const wood = mat('#b98a55', { roughness: 0.8 });
  box(root, body.w, 0.36, 1.5, wood, { y: 0.18, z: front + 0.75 }, 'porch-floor');
  box(root, body.w + 0.3, 0.14, 1.8, roof, { y: 2.95, z: front + 0.82, rx: 0.16 }, 'porch-roof');
  for (const x of [-2.6, -0.9, 0.9, 2.6]) box(root, 0.16, 2.5, 0.16, trim, { x, y: 1.6, z: front + 1.4 }, 'porch-post');
  for (const s of [-1, 1]) {
    box(root, 1.7, 0.08, 0.08, trim, { x: s * 1.75, y: 1.1, z: front + 1.4 }, 'rail');
    for (let i = 0; i < 5; i += 1) box(root, 0.05, 0.7, 0.05, trim, { x: s * (1.1 + i * 0.32), y: 0.74, z: front + 1.4 }, 'baluster');
  }
  box(root, 1.5, 0.18, 0.5, concrete(), { y: 0.09, z: front + 1.7 }, 'step');

  const plain: WindowStyle = { frame: trim, glass, sill: trim, muntins: true };
  const shuttered: WindowStyle = { ...plain, shutter: mat(c.shutter, { roughness: 0.7 }) };
  const f = wallFace(root, 'front', body);
  doorUnit(f, 0, base, 1, 2.1, door, trim);
  windowRows(f, [-1.8, 1.8], [1.95], 0.95, 1.4, shuttered, lit);
  windowRows(f, [0], [4.7], 1, 1.3, plain, lit);
  wallLamp(f, 0.85, 2.2);
  for (const side of ['left', 'right'] as const) windowRows(wallFace(root, side, body), [-1.4, 1.2], [2], 0.95, 1.4, plain, lit, 1);
  windowRows(wallFace(root, 'back', body), [-1.4, 1.4], [2], 0.95, 1.3, plain, lit, 2);

  // front garden
  box(root, 1.1, 0.06, 0.6, concrete(), { y: 0.03, z: 3.65 }, 'path');
  for (const s of [-1, 1]) {
    box(root, 2.9, 0.08, 0.08, trim, { x: s * 2.35, y: 0.7, z: 3.85 }, 'fence-rail');
    for (let i = 0; i < 8; i += 1) box(root, 0.1, 0.8, 0.05, trim, { x: s * (1.0 + i * 0.38), y: 0.4, z: 3.9 }, 'picket');
    blob(root, 0.45, leaf, { x: s * 3.35, y: 0.42, z: front + 1.2 }, 1, 0.9);
  }
  return root;
}

export const LANE_VARIANTS = [
  { siding: '#f1ece0', trim: '#fbfaf6', roof: '#6b4b40', door: '#8c3b32', brick: '#a5543c' },
  { siding: '#9db39a', trim: '#f6f1e4', roof: '#4e535b', door: '#e0b34a', brick: '#8f4f3b' },
];

/** Lane House, 1×2: a long two-storey house with a bay window, a rear wing, a shed and a back garden. */
export function buildLaneHouse(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-lane-house';
  const c = LANE_VARIANTS[variant % LANE_VARIANTS.length];
  const siding = mat(c.siding, { map: textures.clapboard(c.siding) });
  const roof = mat(c.roof, { map: textures.shingles(c.roof), roughness: 0.95 });
  const trim = mat(c.trim, { roughness: 0.6 });
  const door = mat(c.door, { roughness: 0.6 });
  const brick = mat(c.brick, { map: textures.brick(c.brick) });
  const { glass, lit } = glassPair();
  const body = { z: 1.4, w: 5.8, d: 7.2 };
  const eave = 6.1;

  box(root, body.w + 0.16, 0.45, body.d + 0.16, brick, { y: 0.22, z: body.z }, 'foundation');
  softBox(root, body.w, eave - 0.45, body.d, siding, { y: (eave + 0.45) / 2, z: body.z }, 'walls', 0.04);
  box(root, body.w + 0.1, 0.2, body.d + 0.1, trim, { y: 3.3, z: body.z }, 'belt');
  const turned = new THREE.Group();
  turned.position.set(0, 0, body.z);
  turned.rotation.y = Math.PI / 2;
  root.add(turned);
  gableRoof(turned, { width: body.d, depth: body.w, eaveY: eave, rise: 2.7, overhang: 0.4, roof, ends: siding, trim });
  box(root, 0.8, 3.3, 0.8, brick, { x: -1.6, y: eave + 1.5, z: body.z - 2 }, 'chimney');

  // lower rear wing with its own roof
  const wing = { x: -0.7, z: -3.6, w: 4.2, d: 3 };
  softBox(root, wing.w, 2.9, wing.d, siding, { x: wing.x, y: 1.45, z: wing.z }, 'walls', 0.04);
  box(root, wing.w + 0.5, 0.18, wing.d + 0.5, roof, { x: wing.x, y: 3.2, z: wing.z, rx: -0.14 }, 'roof');

  const plain: WindowStyle = { frame: trim, glass, sill: trim, muntins: true };
  const f = wallFace(root, 'front', body);
  // two-storey bay beside the door
  softBox(f, 2.3, 5.4, 0.9, siding, { x: -1.3, y: 2.9, z: 0.4 }, 'bay', 0.04);
  box(f, 2.6, 0.2, 1.2, roof, { x: -1.3, y: 5.7, z: 0.45 }, 'porch-roof');
  const bay = new THREE.Group();
  bay.position.set(-1.3, 0, 0.86);
  f.add(bay);
  windowRows(bay, [-0.55, 0.55], [1.9, 4.6], 0.85, 1.6, plain, lit);
  doorUnit(f, 1.6, 0.45, 1, 2.15, door, trim, lit);
  box(f, 1.9, 0.14, 1.2, roof, { x: 1.6, y: 3.25, z: 0.6 }, 'door-hood');
  for (const s of [-1, 1]) box(f, 0.12, 2.6, 0.12, trim, { x: 1.6 + s * 0.8, y: 1.9, z: 1.05 }, 'porch-post');
  box(f, 1.8, 0.4, 1.2, concrete(), { x: 1.6, y: 0.2, z: 0.6 }, 'step');
  windowRows(f, [1.6], [4.6], 0.95, 1.5, plain, lit, 1);
  windowRows(f, [0], [7.1], 0.8, 0.9, plain, lit, 1);
  wallLamp(f, 0.75, 2.4);
  for (const side of ['left', 'right'] as const) windowRows(wallFace(root, side, body), [-2.2, 0, 2.2], [1.9, 4.6], 0.9, 1.45, plain, lit, 1);
  windowRows(wallFace(root, 'back', body), [-1.4, 1.4], [4.7], 0.9, 1.3, plain, lit);

  // path, hedge and back garden
  box(root, 1.1, 0.06, 1.6, concrete(), { x: 1.6, y: 0.03, z: 7.1 }, 'path');
  const hedge = mat('#4f7a3a', { roughness: 0.95 });
  softBox(root, 3.9, 0.75, 0.55, hedge, { x: -1.7, y: 0.37, z: 7.5 }, 'hedge', 0.12);
  softBox(root, 1.2, 0.75, 0.55, hedge, { x: 3.1, y: 0.37, z: 7.5 }, 'hedge', 0.12);
  tree(root, 2.4, -5.6, 0.7);
  softBox(root, 1.9, 1.9, 1.6, mat('#7a5a40'), { x: -2.6, y: 0.95, z: -6.7 }, 'shed', 0.03);
  box(root, 2.2, 0.12, 1.9, roof, { x: -2.6, y: 1.98, z: -6.7, rx: 0.12 }, 'shed-roof');
  return root;
}

export const ROW_VARIANTS = [
  { brick: '#9a4a36', stone: '#e2d8c3', door: '#2f4a3a', roof: '#4a4846' },
  { brick: '#b78a62', stone: '#efe6d4', door: '#7b2f2a', roof: '#4a4846' },
  { brick: '#7d5a4c', stone: '#d6c7a6', door: '#2f4a6b', roof: '#4a4846' },
];

/** Brick Row House, 1×1, three floors: wall to wall, so neighbours join into a terrace. */
export function buildRowHouse(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-brick-rowhouse';
  const c = ROW_VARIANTS[variant % ROW_VARIANTS.length];
  const brick = mat(c.brick, { map: textures.brick(c.brick) });
  const stone = mat(c.stone, { roughness: 0.75 });
  const door = mat(c.door, { roughness: 0.6 });
  const iron = mat('#24272b', { roughness: 0.5, metalness: 0.5 });
  const { glass, lit } = glassPair();
  const body = { z: -0.95, w: 7.8, d: 5.5 };
  const top = 10;
  const style: WindowStyle = { frame: stone, glass, sill: stone, muntins: true };

  softBox(root, body.w, top, body.d, brick, { y: top / 2, z: body.z }, 'walls', 0.03);
  box(root, body.w + 0.06, 1, body.d + 0.1, stone, { y: 0.5, z: body.z }, 'basement');
  box(root, body.w + 0.06, 0.18, body.d + 0.12, stone, { y: 4.15, z: body.z }, 'ledge');
  parapetRoof(root, body, top, brick, stone, 0.5);

  const f = wallFace(root, 'front', body);
  // three-sided bay over two floors, a high stoop and an arched stone doorway
  softBox(f, 2.8, 6.4, 0.75, brick, { x: -1.9, y: 4.1, z: 0.36 }, 'bay', 0.03);
  box(f, 3.1, 0.22, 1, stone, { x: -1.9, y: 7.4, z: 0.42 }, 'cornice');
  const bay = new THREE.Group();
  bay.position.set(-1.9, 0, 0.75);
  f.add(bay);
  windowRows(bay, [-0.62, 0.62], [2.6, 5.7], 0.95, 1.8, style, lit);
  windowRows(f, [-2.7, -1.1], [8.6], 0.95, 1.5, style, lit, 2);
  windowRows(f, [1.9], [5.7, 8.6], 1.05, 1.7, style, lit, 1);
  doorUnit(f, 1.9, 1, 1.1, 2.3, door, stone, lit);
  gablePrism(f, 2, 0.5, 0.4, stone, { x: 1.9, y: 3.95, z: 0.15 }, 'pediment');
  for (let i = 0; i < 5; i += 1) box(f, 1.7, 0.2, 0.34, stone, { x: 1.9, y: 0.1 + i * 0.2, z: 1.75 - i * 0.32 }, 'step');
  for (const s of [-1, 1]) {
    box(f, 0.06, 0.06, 1.7, iron, { x: 1.9 + s * 0.85, y: 1.55, z: 0.95, rx: 0.53 }, 'rail');
    box(f, 0.07, 1, 0.07, iron, { x: 1.9 + s * 0.85, y: 0.6, z: 1.75 }, 'post');
  }
  wallLamp(f, 1.02, 2.9);
  // bracketed cornice along the top
  box(f, body.w, 0.4, 0.5, stone, { y: top - 0.05, z: 0.22 }, 'cornice');
  for (let x = -3.6; x <= 3.7; x += 0.8) box(f, 0.16, 0.4, 0.34, stone, { x, y: top - 0.42, z: 0.16 }, 'bracket');

  const b = wallFace(root, 'back', body);
  windowRows(b, [-2.4, 0, 2.4], [2.4, 5.6, 8.5], 0.95, 1.5, { frame: stone, glass, sill: stone }, lit, 1);
  box(root, 0.9, 1.7, 1.5, brick, { x: 3.3, y: top + 0.9, z: body.z - 0.8 }, 'chimney');
  roofUnit(root, -1.6, top, body.z - 0.6, 0.9);

  // iron railing and shrubs in front of the bay
  box(root, 4, 0.05, 0.05, iron, { x: -1.9, y: 0.85, z: 3.75 }, 'fence-rail');
  for (let i = 0; i < 9; i += 1) box(root, 0.05, 0.9, 0.05, iron, { x: -3.8 + i * 0.48, y: 0.45, z: 3.75 }, 'picket');
  for (const x of [-3.1, -1.9, -0.7]) blob(root, 0.38, mat('#4f8a3c', { roughness: 0.9 }), { x, y: 0.36, z: 3.35 }, 1, 0.9);
  return root;
}

export const WALKUP_VARIANTS = [
  { brick: '#a5654a', trim: '#efe6d4', glass: '#56738a', sign: '#2f4a3a' },
  { brick: '#cdb892', trim: '#f4efe2', glass: '#4f6f86', sign: '#7b2f2a' },
];

/** Corner Walk-Up, 1×1, six floors: slim brick flats with a stone foot, balconies and a fire escape. */
export function buildCornerWalkup(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-corner-walkup';
  const c = WALKUP_VARIANTS[variant % WALKUP_VARIANTS.length];
  const tex = facadeTextures(c.brick, c.trim, c.glass, 211 + variant);
  const wall = mat(c.brick, { map: tex.map, emissiveMap: tex.glow, nightGlow: '#ffffff', roughness: 0.85 });
  const brick = mat(c.brick, { map: textures.brick(c.brick) });
  const stone = mat(c.trim, { roughness: 0.75 });
  const iron = mat('#24272b', { roughness: 0.5, metalness: 0.5 });
  const { glass, lit } = glassPair();
  const body = { z: -0.25, w: 7.2, d: 5.6 };
  const foot = 3.6;
  const floor = 3.1;
  const top = foot + floor * 5;

  box(root, body.w + 0.1, foot, body.d + 0.1, stone, { y: foot / 2, z: body.z }, 'base');
  facadeBox(root, body.w, top - foot, body.d, wall, { y: (top + foot) / 2, z: body.z }, body.w / 4, floor, 'facade');
  box(root, body.w + 0.35, 0.28, body.d + 0.35, stone, { y: foot, z: body.z }, 'ledge');
  box(root, body.w + 0.3, 0.22, body.d + 0.3, stone, { y: top - floor, z: body.z }, 'ledge');
  box(root, body.w + 0.7, 0.4, body.d + 0.7, stone, { y: top, z: body.z }, 'cornice');
  for (let x = -3.4; x <= 3.5; x += 0.85) box(root, 0.18, 0.4, 0.3, stone, { x, y: top - 0.38, z: body.z + body.d / 2 + 0.16 }, 'bracket');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(root, 0.42, top - foot, 0.42, stone, { x: sx * (body.w / 2), y: (top + foot) / 2, z: body.z + sz * (body.d / 2) }, 'quoin');
  }
  parapetRoof(root, body, top + 0.15, brick, stone, 0.55);

  const f = wallFace(root, 'front', { ...body, d: body.d + 0.1 });
  doorUnit(f, 0, 0.15, 1.3, 2.3, mat(c.sign, { roughness: 0.6 }), stone, lit);
  softBox(f, 2.4, 0.2, 1, mat(c.sign, { roughness: 0.6 }), { y: 3.15, z: 0.5 }, 'canopy', 0.04);
  windowRows(f, [-2.3, 2.3], [1.75], 1.7, 1.9, { frame: iron, glass, sill: stone, muntins: true }, lit);
  wallLamp(f, -1.05, 2.3);
  wallLamp(f, 1.05, 2.3);
  // French balconies up the middle
  for (let i = 0; i < 5; i += 1) balcony(f, 0, foot + floor * i + 0.12, 2.9, 0.75, stone, iron);
  fireEscape(wallFace(root, 'back', body), 0, foot, floor, 5, iron);
  softBox(root, 2.4, 2.2, 2.2, brick, { x: 1.3, y: top + 1.2, z: body.z - 1.3 }, 'penthouse', 0.04);
  roofUnit(root, -1.8, top + 0.15, body.z + 0.8, 0.9);
  box(root, 7.9, 0.1, 0.9, concrete(), { y: 0.05, z: 3.5 }, 'sidewalk');
  for (const s of [-1, 1]) blob(root, 0.4, mat('#4f8a3c', { roughness: 0.9 }), { x: s * 3.2, y: 0.4, z: 3.4 }, 1, 0.9);
  return root;
}

export const APARTMENT_VARIANTS = [
  { wall: '#d9cbb0', trim: '#f6f1e4', glass: '#56738a', accent: '#a4573f' },
  { wall: '#b06a50', trim: '#efe6d4', glass: '#4f6f86', accent: '#40566b' },
  { wall: '#b9c4c9', trim: '#f7f6f1', glass: '#4c6a80', accent: '#3f6b5a' },
];

/** Garden Apartments, 2×2, seven floors: two set-back wings, corner balconies, a lobby and a court garden. */
export function buildGardenApartments(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-garden-apartments';
  const c = APARTMENT_VARIANTS[variant % APARTMENT_VARIANTS.length];
  const tex = facadeTextures(c.wall, c.trim, c.glass, 307 + variant, false);
  const wall = mat(c.wall, { map: tex.map, emissiveMap: tex.glow, nightGlow: '#ffffff', roughness: 0.85 });
  const plainWall = mat(c.wall, { roughness: 0.85 });
  const trim = mat(c.trim, { roughness: 0.7 });
  const accent = mat(c.accent, { roughness: 0.7 });
  const rail = mat('#3a3f44', { roughness: 0.5, metalness: 0.4 });
  const leaf = mat('#4f8a3c', { roughness: 0.9 });
  const { lit } = glassPair();
  const floor = 3.1;
  const foot = 0.5;
  // the middle block is the tallest; both wings are a floor lower and come forward
  const core = { x: 0, z: -2.2, w: 6.4, d: 8.6 };
  const coreTop = foot + floor * 7;
  const wingTop = foot + floor * 6;
  box(root, 15.2, foot, 11.6, trim, { y: foot / 2, z: -1.4 }, 'foundation');
  facadeBox(root, core.w, coreTop - foot, core.d, wall, { y: (coreTop + foot) / 2, z: core.z }, core.w / 3, floor, 'facade');
  parapetRoof(root, core, coreTop, plainWall, trim);
  for (const s of [-1, 1]) {
    const wing = { x: s * 5.2, z: -1.4, w: 4.6, d: 10.8 };
    facadeBox(root, wing.w, wingTop - foot, wing.d, wall, { x: wing.x, y: (wingTop + foot) / 2, z: wing.z }, wing.w / 2, floor, 'facade');
    parapetRoof(root, wing, wingTop, plainWall, trim);
    box(root, wing.w + 0.2, 0.22, wing.d + 0.2, trim, { x: wing.x, y: foot + floor, z: wing.z }, 'ledge');
    const f = wallFace(root, 'front', wing);
    box(f, 0.5, wingTop - foot - 0.6, 0.16, accent, { x: s * 1.9, y: (wingTop + foot) / 2, z: 0.06 }, 'corner-fin');
    for (let i = 1; i < 6; i += 1) balcony(f, -s * 0.5, foot + floor * i + 0.1, 3, 1.1, trim, rail);
    roofUnit(root, wing.x, wingTop, wing.z - 2.4);
  }
  // lobby between the wings
  const f = wallFace(root, 'front', core);
  box(f, 4.6, 2.8, 0.16, lit, { y: foot + 1.4, z: 0.08 }, 'glass');
  for (const x of [-2.3, -0.75, 0.75, 2.3]) box(f, 0.12, 2.8, 0.24, rail, { x, y: foot + 1.4, z: 0.12 }, 'mullion');
  softBox(f, 5.2, 0.28, 2.2, accent, { y: foot + 3.0, z: 1.1 }, 'canopy', 0.05);
  for (const s of [-1, 1]) {
    cylinder(f, 0.1, 0.1, 3, rail, { x: s * 2.3, y: foot + 1.5, z: 2 }, 8, 'post');
    wallLamp(f, s * 2.1, foot + 2.5);
  }
  for (let i = 0; i < 3; i += 1) box(root, 3, 0.17, 0.4, trim, { y: 0.42 - i * 0.16, z: 4.6 + i * 0.4 }, 'step');
  softBox(root, 3, 2.3, 3.4, plainWall, { y: coreTop + 1.15, z: core.z - 1.6 }, 'penthouse', 0.05);
  roofUnit(root, 1.6, coreTop, core.z + 2);
  // court garden
  box(root, 2.4, 0.06, 2.8, concrete(), { y: 0.03, z: 6.5 }, 'path');
  const hedge = mat('#4f7a3a', { roughness: 0.95 });
  for (const s of [-1, 1]) {
    softBox(root, 5.9, 0.8, 0.6, hedge, { x: s * 4.7, y: 0.4, z: 7.5 }, 'hedge', 0.14);
    tree(root, s * 5.4, 5.8, 0.6);
    blob(root, 0.5, leaf, { x: s * 2.2, y: 0.46, z: 6.2 }, 1, 0.9);
  }
  return root;
}
