// Stacked Flats — American Hometown, housing, 2×3 cells (16 × 24 m lot), three floors.
// Narrow brick block, one flat per floor, front bay, stacked wooden back porches.
// Our own design from ordinary US city flats. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  bins,
  blob,
  box,
  doorUnit,
  mat,
  softBox,
  textures,
  tree,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { brick: '#9a4a36', stone: '#d9cdb4', frame: '#efe8da', door: '#2e3a2f', porch: '#8a7a68' },
  { brick: '#c9a46a', stone: '#efe6d2', frame: '#3f4a3c', door: '#7b2f2a', porch: '#7d6a58' },
];

export function buildStackedFlats(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-stacked-flats';
  const c = VARIANTS[variant % VARIANTS.length];

  const brick = mat(c.brick, { map: textures.brick(c.brick) });
  const stone = mat(c.stone, { roughness: 0.8 });
  const frame = mat(c.frame, { roughness: 0.6 });
  const glass = mat('#56738a', { roughness: 0.15, metalness: 0.2 });
  const glassLit = mat('#56738a', { roughness: 0.15, metalness: 0.2, nightGlow: '#ffd58a' });
  const wood = mat(c.porch, { roughness: 0.85 });
  const iron = mat('#24272b', { roughness: 0.5, metalness: 0.5 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const roofTar = mat('#4a4846', { roughness: 0.95 });
  const fenceWood = mat('#9b8466', { roughness: 0.9 });
  const lamp = mat('#fff3d0', { nightGlow: '#ffcf7a' });
  const leafDark = mat('#3c6e2e', { roughness: 0.9 });

  const win: WindowStyle = { frame, glass, sill: stone, muntins: true };
  const winLit: WindowStyle = { ...win, glass: glassLit };
  const sideWin: WindowStyle = { frame, glass, sill: stone };

  const W = 9.6;
  const xc = -1.6;
  const front = 8;
  const back = -5;
  const D = front - back;
  const zc = (front + back) / 2;
  const base = 1.0; // raised basement
  const floorH = 3.1;
  const top = base + floorH * 3;

  box(root, W + 0.1, base, D + 0.1, stone, { x: xc, y: base / 2, z: zc }, 'basement');
  softBox(root, W, top - base, D, brick, { x: xc, y: (base + top) / 2, z: zc }, 'walls', 0.04);

  // basement windows (small, lit)
  for (const x of [xc - 3.2, xc + 1.6]) {
    box(root, 0.9, 0.45, 0.04, glassLit, { x, y: 0.55, z: front + 0.06 }, 'glass');
  }

  // front bay: three floors tall, projecting 0.9 m, two windows per floor
  const bayW = 3.6;
  const bayX = xc - W / 2 + 0.4 + bayW / 2;
  const bayD = 0.9;
  softBox(root, bayW, top - base, bayD, brick, { x: bayX, y: (base + top) / 2, z: front + bayD / 2 }, 'bay', 0.03);
  const bayFace = new THREE.Group();
  bayFace.position.set(bayX, 0, front + bayD + 0.01);
  root.add(bayFace);
  for (let floor = 0; floor < 3; floor += 1) {
    const y = base + floorH * floor + 1.65;
    windowUnit(bayFace, -0.85, y, 1.05, 1.7, floor === 1 ? winLit : win);
    windowUnit(bayFace, 0.85, y, 1.05, 1.7, win);
    box(root, bayW + 0.04, 0.16, bayD + 0.06, stone, { x: bayX, y: base + floorH * (floor + 1) - 0.08, z: front + bayD / 2 }, 'ledge');
  }
  for (const side of [-1, 1]) {
    const sideFace = new THREE.Group();
    sideFace.position.set(bayX + (side * bayW) / 2 + side * 0.01, 0, front + bayD / 2);
    sideFace.rotation.y = (side * Math.PI) / 2;
    root.add(sideFace);
    for (let floor = 0; floor < 3; floor += 1) {
      box(sideFace, 0.36, 1.5, 0.03, glass, { y: base + floorH * floor + 1.65, z: 0.01 }, 'glass');
    }
  }

  // main front: entrance on the ground floor, one window per upper floor
  const face = new THREE.Group();
  face.position.set(0, 0, front + 0.01);
  root.add(face);
  const doorX = xc + W / 2 - 2.6;
  doorUnit(face, doorX, base, 1.1, 2.3, mat(c.door, { roughness: 0.6 }), stone, glassLit);
  windowUnit(face, doorX + 1.35, base + 1.65, 0.8, 1.7, win);
  for (let floor = 1; floor < 3; floor += 1) {
    windowUnit(face, doorX - 0.1, base + floorH * floor + 1.65, 1.1, 1.7, floor === 2 ? winLit : win);
    windowUnit(face, doorX + 1.45, base + floorH * floor + 1.65, 0.8, 1.7, win);
  }
  box(root, 0.18, 0.18, 0.18, lamp, { x: doorX - 0.85, y: base + 2.0, z: front + 0.12 }, 'porch-light');

  // raised stoop with iron rails
  const stoopZ = front + 0.75;
  box(root, 1.8, base, 1.4, stone, { x: doorX, y: base / 2, z: stoopZ }, 'step');
  for (let i = 0; i < 5; i += 1) {
    const h = base - (i + 1) * (base / 6);
    box(root, 1.8, h, 0.32, stone, { x: doorX, y: h / 2, z: front + 1.45 + 0.16 + i * 0.32 }, 'step');
  }
  for (const sx of [-1, 1]) {
    bar(
      root,
      new THREE.Vector3(doorX + sx * 0.88, base + 0.9, front + 0.2),
      new THREE.Vector3(doorX + sx * 0.88, base + 0.9, front + 1.45),
      0.03,
      iron,
      4,
      'rail',
    );
    bar(
      root,
      new THREE.Vector3(doorX + sx * 0.88, base + 0.9, front + 1.45),
      new THREE.Vector3(doorX + sx * 0.88, 0.9, front + 3.1),
      0.03,
      iron,
      4,
      'rail',
    );
    bar(root, new THREE.Vector3(doorX + sx * 0.88, 0, front + 3.1), new THREE.Vector3(doorX + sx * 0.88, 0.95, front + 3.1), 0.035, iron, 4, 'post');
  }

  // cornice with brackets and a parapet
  box(root, W + 0.8, 0.35, 0.7, stone, { x: xc, y: top + 0.35, z: front + 0.2 }, 'cornice');
  box(root, bayW + 0.6, 0.35, 0.5, stone, { x: bayX, y: top + 0.35, z: front + bayD + 0.1 }, 'cornice');
  for (let x = xc - W / 2 + 0.4; x <= xc + W / 2 - 0.3; x += 0.9) {
    const z = x > bayX - bayW / 2 - 0.2 && x < bayX + bayW / 2 + 0.2 ? front + bayD + 0.15 : front + 0.15;
    box(root, 0.16, 0.38, 0.3, stone, { x, y: top - 0.02, z }, 'bracket');
  }
  box(root, W, 0.6, 0.3, brick, { x: xc, y: top + 0.6, z: back + 0.15 }, 'parapet');
  for (const sx of [-1, 1]) box(root, 0.3, 0.6, D, brick, { x: xc + sx * (W / 2 - 0.15), y: top + 0.6, z: zc }, 'parapet');
  box(root, W - 0.6, 0.06, D - 0.6, roofTar, { x: xc, y: top + 0.03, z: zc }, 'roof');
  box(root, 1.0, 0.5, 1.0, iron, { x: xc + 2.2, y: top + 0.3, z: zc - 1.5 }, 'roof-hatch');
  box(root, 0.8, 1.4, 0.7, brick, { x: xc - 3.6, y: top + 0.9, z: zc - 3.5 }, 'chimney');
  box(root, 0.95, 0.14, 0.85, stone, { x: xc - 3.6, y: top + 1.65, z: zc - 3.5 }, 'chimney-cap');

  // side windows along the gangway (right) and a few on the left
  for (const side of [-1, 1]) {
    const wall = new THREE.Group();
    wall.position.set(xc + (side * W) / 2 + side * 0.01, 0, zc);
    wall.rotation.y = (side * Math.PI) / 2;
    root.add(wall);
    for (let floor = 0; floor < 3; floor += 1) {
      const y = base + floorH * floor + 1.65;
      for (const u of side > 0 ? [-3.5, 1.5] : [0]) windowUnit(wall, u, y, 0.9, 1.4, floor === 0 && u === 1.5 ? { ...sideWin, glass: glassLit } : sideWin);
    }
  }

  // stacked wooden back porches with a zig-zag stair
  const porchD = 2.2;
  const pz = back - porchD / 2;
  const backFace = new THREE.Group();
  backFace.position.set(0, 0, back - 0.01);
  backFace.rotation.y = Math.PI;
  root.add(backFace);
  for (let floor = 0; floor < 3; floor += 1) {
    const y = base + floorH * floor;
    box(root, W - 0.4, 0.14, porchD, wood, { x: xc, y: y - 0.07, z: pz }, 'landing');
    bar(root, new THREE.Vector3(xc - W / 2 + 0.2, y + 1.0, back - porchD), new THREE.Vector3(xc + W / 2 - 2.0, y + 1.0, back - porchD), 0.04, wood, 4, 'rail');
    bar(root, new THREE.Vector3(xc - W / 2 + 0.2, y + 1.0, back), new THREE.Vector3(xc - W / 2 + 0.2, y + 1.0, back - porchD), 0.04, wood, 4, 'rail');
    doorUnit(backFace, -(xc + 1.0), y, 0.9, 2.1, wood, frame);
    windowUnit(backFace, -(xc - 2.4), y + 1.65, 1.0, 1.3, floor === 2 ? { ...sideWin, glass: glassLit } : sideWin);
    // stair flight down from this landing to the one below (or the yard)
    const yLow = floor === 0 ? 0 : base + floorH * (floor - 1);
    const sx = xc + W / 2 - 1.1;
    const rise = y - yLow;
    const run = Math.min(porchD - 0.3, rise * 0.75);
    const len = Math.hypot(run, rise);
    box(root, 1.0, 0.12, len, wood, { x: sx, y: (y + yLow) / 2 + 0.08, z: back - 0.25 - run / 2, rx: Math.atan2(rise, run) }, 'stair');
  }
  for (const x of [xc - W / 2 + 0.2, xc, xc + W / 2 - 0.2]) {
    box(root, 0.18, top - 0.3, 0.18, wood, { x, y: (top - 0.3) / 2, z: back - porchD + 0.1 }, 'post');
  }
  box(root, W - 0.2, 0.14, porchD + 0.2, roofTar, { x: xc, y: top - 0.2, z: pz }, 'porch-roof');

  // front garden with an iron fence and gate, a parkway tree
  const fz = 11.6;
  bar(root, new THREE.Vector3(-7.8, 0.95, fz), new THREE.Vector3(doorX - 1.0, 0.95, fz), 0.03, iron, 4, 'rail');
  bar(root, new THREE.Vector3(doorX + 1.0, 0.95, fz), new THREE.Vector3(7.8, 0.95, fz), 0.03, iron, 4, 'rail');
  for (let x = -7.8; x <= 7.8; x += 0.5) {
    if (Math.abs(x - doorX) < 1.0) continue;
    box(root, 0.035, 1.0, 0.035, iron, { x, y: 0.5, z: fz }, 'picket');
  }
  box(root, 1.8, 0.06, fz - (front + 3.1), concrete, { x: doorX, y: 0.03, z: (fz + front + 3.1) / 2 }, 'path');
  box(root, 1.4, 0.06, front - back + 2, concrete, { x: xc + W / 2 + 1.0, y: 0.03, z: zc - 1 }, 'path');
  for (const x of [bayX - 1.2, bayX, bayX + 1.2]) blob(root, 0.45, leafDark, { x, y: 0.42, z: front + bayD + 0.7 }, 0, 0.85);
  tree(root, -5.9, 10.0, 0.95);

  // back yard: board fence, bins, a small shed
  const by = -11.8;
  box(root, 15.8, 1.8, 0.08, fenceWood, { y: 0.9, z: by }, 'fence');
  for (const sx of [-1, 1]) box(root, 0.08, 1.8, back - porchD - by, fenceWood, { x: sx * 7.9, y: 0.9, z: (by + back - porchD) / 2 }, 'fence');
  bins(root, { x: xc + W / 2 + 1.0, z: back - 3.0 });
  softBox(root, 2.4, 2.2, 2.0, fenceWood, { x: -5.6, y: 1.1, z: -10.2 }, 'shed', 0.05);
  box(root, 2.8, 0.12, 2.4, roofTar, { x: -5.6, y: 2.3, z: -10.2, rx: 0.1 }, 'shed-roof');

  return root;
}
