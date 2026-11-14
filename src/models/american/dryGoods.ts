// Corner Dry Goods — American Hometown, shops, 1×2 cells (8 × 16 m lot), two floors.
// Narrow main-street brick store: shopfront with awning, flat above, bracketed cornice.
// Our own design from ordinary US small-town main streets. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bins,
  blob,
  box,
  cylinder,
  doorUnit,
  mat,
  shopfront,
  softBox,
  stripes,
  textures,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { brick: '#a5543c', trim: '#efe6d4', awningA: '#c8302c', awningB: '#f4efe2', sign: '#2f4a3a', accent: '#e0b34a' },
  { brick: '#5f7a63', trim: '#efe6d4', awningA: '#2f6f5a', awningB: '#f4efe2', sign: '#7b2f2a', accent: '#f4efe2' },
];

export function buildDryGoods(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-dry-goods';
  const c = VARIANTS[variant % VARIANTS.length];

  const brick = mat(c.brick, { map: textures.brick(c.brick) });
  const trim = mat(c.trim, { roughness: 0.6 });
  const glass = mat('#6f8fa3', { roughness: 0.06, metalness: 0.3, nightGlow: '#ffe2a6' });
  const winGlass = mat('#56738a', { roughness: 0.15, metalness: 0.2 });
  const winLit = mat('#56738a', { roughness: 0.15, metalness: 0.2, nightGlow: '#ffd58a' });
  const awningMat = mat('#ffffff', { map: stripes(c.awningA, c.awningB), roughness: 0.8 });
  const sign = mat(c.sign, { roughness: 0.5 });
  const accent = mat(c.accent, { roughness: 0.4, nightGlow: c.accent });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const roofTar = mat('#4a4846', { roughness: 0.95 });
  const iron = mat('#24272b', { roughness: 0.5, metalness: 0.5 });
  const wood = mat('#7a5236', { roughness: 0.8 });
  const leaf = mat('#4f8a3c', { roughness: 0.9 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });

  const W = 7.4;
  const front = 5.8;
  const back = -2.6;
  const D = front - back;
  const zc = (front + back) / 2;
  const groundH = 4.3;
  const upperH = 3.3;
  const top = groundH + upperH;

  softBox(root, W, top, D, brick, { y: top / 2, z: zc }, 'walls', 0.04);
  box(root, W + 0.08, 0.3, D + 0.08, mat('#8f877a'), { y: 0.15, z: zc }, 'foundation');

  // ground floor shopfront with awning and blank sign board
  const f = new THREE.Group();
  f.position.set(0, 0, front + 0.01);
  root.add(f);
  shopfront(f, {
    x: 0,
    w: W - 0.9,
    y0: 0.3,
    h: 3.0,
    glass,
    frame: trim,
    door: iron,
    kick: mat(c.sign, { roughness: 0.6 }),
    sign,
    signAccent: accent,
    doorSide: 1,
    awningMat,
  });
  for (const sx of [-1, 1]) box(root, 0.45, groundH, 0.25, brick, { x: (sx * (W - 0.45)) / 2, y: groundH / 2, z: front + 0.12 }, 'pier');

  // upper floor: three tall windows with stone lintels
  const win: WindowStyle = { frame: trim, glass: winGlass, sill: trim, muntins: true };
  for (const [i, x] of [-2.3, 0, 2.3].entries()) {
    windowUnit(f, x, groundH + 1.6, 1.15, 1.9, i === 1 ? { ...win, glass: winLit } : win);
    box(f, 1.45, 0.24, 0.12, trim, { x, y: groundH + 2.75, z: 0.06 }, 'lintel');
  }
  // bracketed cornice with a raised middle parapet
  box(root, W + 0.3, 0.35, 0.6, trim, { y: top + 0.1, z: front + 0.15 }, 'cornice');
  for (let x = -W / 2 + 0.3; x <= W / 2 - 0.2; x += 0.75) box(root, 0.16, 0.4, 0.3, trim, { x, y: top - 0.25, z: front + 0.15 }, 'bracket');
  box(root, W, 0.9, 0.3, brick, { y: top + 0.6, z: front - 0.1 }, 'parapet');
  box(root, 3.2, 0.7, 0.3, brick, { y: top + 1.4, z: front - 0.1 }, 'parapet');
  box(root, 3.5, 0.14, 0.4, trim, { y: top + 1.8, z: front - 0.1 }, 'coping');
  box(root, W + 0.1, 0.14, 0.4, trim, { y: top + 1.08, z: front - 0.1 }, 'coping');
  box(root, W - 0.4, 0.06, D - 0.6, roofTar, { y: top + 0.03, z: zc - 0.2 }, 'roof');
  for (const sx of [-1, 1]) box(root, 0.25, 0.6, D - 0.3, brick, { x: (sx * (W - 0.25)) / 2, y: top + 0.3, z: zc - 0.15 }, 'parapet');
  box(root, 1.3, 0.8, 1.0, mat('#b9bec3', { metalness: 0.4, roughness: 0.5 }), { x: -1.4, y: top + 0.45, z: zc - 1.2 }, 'ac-unit');
  box(root, 0.7, 1.3, 0.7, brick, { x: 2.3, y: top + 0.7, z: zc - 2.6 }, 'chimney');

  // side wall: a faded painted panel (plain colour block, no text) and two windows
  const side = new THREE.Group();
  side.position.set(W / 2 + 0.01, 0, zc);
  side.rotation.y = Math.PI / 2;
  root.add(side);
  box(side, 4.2, 2.2, 0.02, mat(c.awningB, { roughness: 1, opacity: 0.85, transparent: true }), { x: 1.6, y: groundH + 1.8, z: 0.01 }, 'painted-panel');
  box(side, 3.6, 0.5, 0.025, mat(c.awningA, { roughness: 1 }), { x: 1.6, y: groundH + 1.8, z: 0.02 }, 'painted-panel');
  windowUnit(side, -2.6, groundH + 1.6, 0.9, 1.5, win);
  windowUnit(side, -2.6, 1.8, 0.9, 1.4, win);

  // back door, stair to the flat, bins
  const backFace = new THREE.Group();
  backFace.position.set(0, 0, back - 0.01);
  backFace.rotation.y = Math.PI;
  root.add(backFace);
  doorUnit(backFace, 1.8, 0.3, 0.95, 2.1, iron, trim);
  doorUnit(backFace, -1.6, groundH + 0.2, 0.9, 2.1, wood, trim);
  box(root, 2.6, 0.12, 1.3, wood, { x: 2.2, y: groundH + 0.1, z: back - 0.65 }, 'landing');
  const run = 3.6;
  box(root, 0.95, 0.12, Math.hypot(run, groundH), wood, { x: 3.0, y: groundH / 2 + 0.08, z: back - 1.3 - run / 2, rx: -Math.atan2(groundH, run) }, 'stair');
  for (const x of [1.0, 3.45]) cylinder(root, 0.06, 0.06, groundH, wood, { x, y: groundH / 2, z: back - 1.25 }, 6, 'post');
  bins(root, { x: -0.3, z: back - 1.4 });
  box(root, W, 0.06, 8 + back, concrete, { y: 0.03, z: (back - 8) / 2 }, 'path');

  // sidewalk with bench, planter, bike rack, lamp
  box(root, 7.9, 0.12, 8 - front, concrete, { y: 0.06, z: (front + 8) / 2 }, 'sidewalk');
  const bz = front + 1.6;
  box(root, 1.5, 0.06, 0.42, wood, { x: -2.3, y: 0.5, z: bz }, 'bench');
  box(root, 1.5, 0.38, 0.06, wood, { x: -2.3, y: 0.76, z: bz - 0.2 }, 'bench');
  for (const dx of [-0.65, 0.65]) box(root, 0.06, 0.45, 0.38, iron, { x: -2.3 + dx, y: 0.28, z: bz }, 'bench-leg');
  softBox(root, 0.8, 0.55, 0.8, wood, { x: 2.8, y: 0.4, z: bz }, 'planter', 0.05);
  blob(root, 0.5, leaf, { x: 2.8, y: 0.95, z: bz }, 1, 0.85, 'planter-shrub');
  for (const dx of [-0.3, 0.3]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.03, 4, 10, Math.PI), iron);
    loop.position.set(0.4 + dx, 0.12, front + 1.3);
    loop.name = 'bike-rack';
    root.add(loop);
  }
  cylinder(root, 0.06, 0.08, 3.6, iron, { x: -3.5, y: 1.8, z: 7.5 }, 8, 'lamp-post');
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), lamp);
  globe.position.set(-3.5, 3.75, 7.5);
  globe.name = 'lamp-head';
  root.add(globe);

  return root;
}
