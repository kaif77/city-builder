// Side-by-Side Twin House — American Hometown, housing, 2×2 cells (16 × 16 m lot).
// Two homes under one barn-style gambrel roof; each half painted its own colour.
// Our own design from ordinary US two-family houses. +z faces the road.
import * as THREE from 'three';
import {
  bins,
  blob,
  box,
  cylinder,
  doorUnit,
  gablePrism,
  gambrelRoof,
  mat,
  softBox,
  textures,
  tree,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { left: '#c9d8e2', right: '#bccaa9', leftDoor: '#2f4a6b', rightDoor: '#7b2f2a', roof: '#4b4f55' },
  { left: '#f1e6cc', right: '#e8c4bf', leftDoor: '#3f6b45', rightDoor: '#2f4a6b', roof: '#5a4a44' },
];

export function buildTwinHouse(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-twin-house';
  const c = VARIANTS[variant % VARIANTS.length];

  const sideL = mat(c.left, { map: textures.clapboard(c.left) });
  const sideR = mat(c.right, { map: textures.clapboard(c.right) });
  const trim = mat('#fbfaf6', { roughness: 0.6 });
  const roof = mat(c.roof, { map: textures.shingles(c.roof), roughness: 0.95 });
  const brick = mat('#9a4a36', { map: textures.brick('#9a4a36') });
  const glass = mat('#5f7f96', { roughness: 0.15, metalness: 0.2 });
  const glassLit = mat('#5f7f96', { roughness: 0.15, metalness: 0.2, nightGlow: '#ffd58a' });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const leaf = mat('#4f8a3c', { roughness: 0.9 });
  const leafDark = mat('#3c6e2e', { roughness: 0.9 });
  const flower = mat('#e0b34a', { roughness: 0.8 });
  const lamp = mat('#fff3d0', { nightGlow: '#ffcf7a' });
  const metal = mat('#2f3338', { roughness: 0.5, metalness: 0.3 });

  const plain: WindowStyle = { frame: trim, glass, sill: trim, muntins: true };
  const lit: WindowStyle = { ...plain, glass: glassLit };

  const W = 10.6;
  const D = 7.6;
  const zc = -1.6;
  const base = 0.5;
  const wallH = 3.1;
  const eave = base + wallH;
  const front = zc + D / 2;

  box(root, W + 0.2, base, D + 0.2, brick, { y: base / 2, z: zc }, 'foundation');
  for (const side of [-1, 1]) {
    softBox(root, W / 2, wallH, D, side < 0 ? sideL : sideR, { x: (side * W) / 4, y: base + wallH / 2, z: zc }, 'walls', 0.04);
    box(root, 0.2, wallH, 0.2, trim, { x: (side * W) / 2, y: base + wallH / 2, z: front }, 'corner-board');
  }
  box(root, 0.22, wallH, 0.12, trim, { y: base + wallH / 2, z: front + 0.02 }, 'corner-board');

  // gambrel roof, one half per colour so each gable end matches its home
  const roofH = 4.6;
  const roofD = D + 0.9;
  for (const side of [-1, 1]) {
    gambrelRoof(root, W / 2 + 0.3, roofD, roofH, side < 0 ? sideL : sideR, roof, { x: side * (W / 4 + 0.15), y: eave, z: zc });
  }
  box(root, W + 0.7, 0.2, 0.08, trim, { y: eave + 0.02, z: zc + roofD / 2 + 0.02 }, 'fascia');
  box(root, W + 0.7, 0.2, 0.08, trim, { y: eave + 0.02, z: zc - roofD / 2 - 0.02 }, 'fascia');
  cylinder(root, 0.07, 0.07, W + 0.7, trim, { y: eave - 0.06, z: zc + roofD / 2 + 0.1, rz: Math.PI / 2 }, 6, 'gutter', true);
  // shared brick chimney on the ridge
  box(root, 1.1, 2.0, 0.9, brick, { y: eave + roofH + 0.4, z: zc - 0.3 }, 'chimney');
  box(root, 1.3, 0.16, 1.1, concrete, { y: eave + roofH + 1.45, z: zc - 0.3 }, 'chimney-cap');

  // shed dormers on the steep lower slope, one per home
  const hd = roofD / 2;
  const lowerRise = roofH * 0.68;
  const slopeRun = hd - hd * 0.62;
  const dormerFrontZ = zc + hd - (0.9 / lowerRise) * slopeRun;
  for (const side of [-1, 1]) {
    const x = side * (W / 4 + 0.1);
    const dz0 = dormerFrontZ;
    const dz1 = zc + 0.6;
    softBox(root, 3.2, 1.75, dz0 - dz1, side < 0 ? sideL : sideR, { x, y: eave + 0.9 + 0.875, z: (dz0 + dz1) / 2 }, 'dormer-body', 0.04);
    box(root, 3.6, 0.16, dz0 - dz1 + 0.5, roof, { x, y: eave + 2.75, z: (dz0 + dz1) / 2 + 0.15, rx: 0.12 }, 'dormer-roof');
    const face = new THREE.Group();
    face.position.set(x, 0, dz0 + 0.01);
    root.add(face);
    windowUnit(face, -0.75, eave + 1.75, 0.95, 1.05, side < 0 ? lit : plain);
    windowUnit(face, 0.75, eave + 1.75, 0.95, 1.05, plain);
  }

  // front: one door per home near the middle, a window on each outer side
  const f = new THREE.Group();
  f.position.set(0, 0, front + 0.01);
  root.add(f);
  for (const side of [-1, 1]) {
    const doorX = side * 1.3;
    doorUnit(f, doorX, base, 0.95, 2.1, mat(side < 0 ? c.leftDoor : c.rightDoor, { roughness: 0.6 }), trim, glassLit);
    windowUnit(f, side * 3.7, base + 1.6, 1.3, 1.5, side > 0 ? lit : plain);
    // stoop with two steps and a little gable hood on brackets
    box(root, 1.6, 0.34, 1.0, concrete, { x: doorX, y: 0.17, z: front + 0.5 }, 'step');
    box(root, 1.6, 0.17, 0.4, concrete, { x: doorX, y: 0.085, z: front + 1.2 }, 'step');
    gablePrism(root, 1.6, 0.45, 0.9, roof, { x: doorX, y: base + 2.75, z: front + 0.45 }, 'door-hood');
    for (const bx of [-0.65, 0.65]) {
      box(root, 0.08, 0.35, 0.5, trim, { x: doorX + bx, y: base + 2.6, z: front + 0.25 }, 'bracket');
    }
    box(root, 0.16, 0.22, 0.16, lamp, { x: doorX + side * 0.85, y: base + 1.9, z: front + 0.12 }, 'porch-light');
  }

  // gable-end windows (ground and upper floor)
  for (const side of [-1, 1]) {
    const wall = new THREE.Group();
    wall.position.set((side * W) / 2 + side * 0.01, 0, zc);
    wall.rotation.y = (side * Math.PI) / 2;
    root.add(wall);
    windowUnit(wall, -1.6, base + 1.6, 1.0, 1.4, plain);
    windowUnit(wall, 1.6, base + 1.6, 1.0, 1.4, plain);
    const gableEnd = new THREE.Group();
    gableEnd.position.set((side * (W + 0.6)) / 2 + side * 0.01, 0, zc);
    gableEnd.rotation.y = (side * Math.PI) / 2;
    root.add(gableEnd);
    windowUnit(gableEnd, 0, eave + 1.9, 1.0, 1.2, side < 0 ? lit : plain);
  }
  const back = new THREE.Group();
  back.position.set(0, 0, zc - D / 2 - 0.01);
  back.rotation.y = Math.PI;
  root.add(back);
  windowUnit(back, -3, base + 1.6, 1.1, 1.3, plain);
  windowUnit(back, 3, base + 1.6, 1.1, 1.3, plain);

  // lot: two paths, shared mailbox post, hedge between the yards, plants, tree, bins
  for (const side of [-1, 1]) {
    box(root, 1.1, 0.06, 8 - front - 1.4, concrete, { x: side * 1.3, y: 0.03, z: (front + 1.4 + 8) / 2 }, 'path');
    for (const dx of [-0.9, 0.9]) blob(root, 0.18, flower, { x: side * 1.3 + dx, y: 0.2, z: front + 2.2 }, 0, 0.8, 'shrub');
  }
  cylinder(root, 0.06, 0.06, 1.1, trim, { y: 0.55, z: 7.5 }, 6, 'mailbox-post');
  box(root, 0.9, 0.08, 0.3, trim, { y: 1.1, z: 7.5 }, 'mailbox-post');
  for (const dx of [-0.25, 0.25]) box(root, 0.3, 0.28, 0.5, metal, { x: dx, y: 1.28, z: 7.5 }, 'mailbox');
  for (let z = front + 1.6; z < 7.2; z += 0.9) blob(root, 0.42, leafDark, { y: 0.4, z }, 0, 0.9, 'shrub');
  for (const x of [-4.6, -3.4, 3.4, 4.6]) blob(root, 0.5, leaf, { x, y: 0.42, z: front + 0.6 }, 0, 0.8);
  tree(root, 6.3, 4.6, 0.9);
  bins(root, { x: -6.6, z: zc - 1.5 });

  return root;
}
