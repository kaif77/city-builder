// Reedline Library — American Hometown, services (education), 2×2 cells (16 × 16 m lot).
// Brick reading hall with a stone portico (four columns and a pediment), tall windows with
// stone heads, a hipped-look gable roof with a small cupola, a book-return box and a reading
// garden. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bench,
  blob,
  box,
  cylinder,
  doorUnit,
  flagpole,
  gablePrism,
  gableRoof,
  mat,
  parkLamp,
  softBox,
  textures,
  tree,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { brick: '#a9583f', stone: '#e5dcc8', roof: '#4f5f52', accent: '#2f6fa8' },
  { brick: '#8f9196', stone: '#ddd5c2', roof: '#6b4a3a', accent: '#7b2f2a' },
];

export function buildReedLibrary(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-reed-library';
  const c = VARIANTS[variant % VARIANTS.length];

  const brick = mat(c.brick, { map: textures.brick(c.brick) });
  const stone = mat(c.stone, { roughness: 0.75 });
  const roofMat = mat(c.roof, { roughness: 0.8 });
  const glass = mat('#56738a', { roughness: 0.12, metalness: 0.25 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const door = mat(c.accent, { roughness: 0.55 });
  const lawn = mat('#7fae58', { roughness: 0.95 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const leaf = mat('#3c6e2e', { roughness: 0.9 });
  const dark = mat('#2f3b4a', { roughness: 0.5, metalness: 0.3 });

  const W = 11;
  const D = 7.6;
  const front = 2.2;
  const zc = front - D / 2;
  const H = 4.6;

  box(root, 15.8, 0.08, 15.8, lawn, { y: 0.04 }, 'lawn');
  box(root, W + 0.4, 0.5, D + 0.4, stone, { y: 0.25, z: zc }, 'foundation');
  softBox(root, W, H, D, brick, { y: H / 2 + 0.05, z: zc }, 'walls', 0.04);
  box(root, W + 0.5, 0.4, D + 0.5, stone, { y: H + 0.25, z: zc }, 'cornice');
  gableRoof(root, { width: W, depth: D, eaveY: H + 0.45, rise: 2.4, overhang: 0.5, zc, roof: roofMat, ends: brick, trim: stone });

  // cupola on the ridge
  const ridge = H + 0.45 + 2.4;
  softBox(root, 1.6, 1.3, 1.6, stone, { y: ridge + 0.55, z: zc }, 'cupola', 0.04);
  for (const s of [-1, 1]) {
    box(root, 0.6, 0.7, 0.05, glassLit, { x: s * 0.4, y: ridge + 0.6, z: zc + 0.82 }, 'cupola-glass');
  }
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.35, 1.1, 4), roofMat);
  cap.rotation.y = Math.PI / 4;
  cap.position.set(0, ridge + 1.75, zc);
  cap.castShadow = true;
  cap.name = 'cupola-roof';
  root.add(cap);

  // tall windows along both sides and the front flanks
  const win: WindowStyle = { frame: stone, glass, sill: stone, muntins: true };
  const f = new THREE.Group();
  f.position.set(0, 0, front + 0.02);
  root.add(f);
  for (const dx of [-4.1, -2.5, 2.5, 4.1]) {
    windowUnit(f, dx, 2.6, 0.95, 2.4, dx === 2.5 || dx === -4.1 ? { ...win, glass: glassLit } : win);
    box(f, 1.2, 0.26, 0.14, stone, { x: dx, y: 3.95, z: 0.07 }, 'lintel');
    box(f, 0.3, 0.26, 0.2, stone, { x: dx, y: 4.2, z: 0.09 }, 'keystone');
  }
  for (const side of [-1, 1]) {
    const s = new THREE.Group();
    s.position.set(side * (W / 2 + 0.02), 0, zc);
    s.rotation.y = (side * Math.PI) / 2;
    root.add(s);
    for (const u of [-2.4, 0, 2.4]) {
      windowUnit(s, u, 2.6, 0.95, 2.4, u === 0 ? { ...win, glass: glassLit } : win);
      box(s, 1.2, 0.26, 0.14, stone, { x: u, y: 3.95, z: 0.07 }, 'lintel');
    }
  }

  // portico: four columns, entablature, pediment, wide steps, recessed door
  const px = 0;
  const pz = front + 1.9;
  box(root, 5.2, 0.35, 3.6, stone, { x: px, y: 0.18, z: front + 1.6 }, 'portico-floor');
  for (const dx of [-2.2, -0.75, 0.75, 2.2]) {
    cylinder(root, 0.26, 0.3, 3.8, stone, { x: px + dx, y: 2.25, z: pz + 0.7 }, 10, 'column');
    box(root, 0.7, 0.2, 0.7, stone, { x: px + dx, y: 0.45, z: pz + 0.7 }, 'column-base');
    box(root, 0.7, 0.22, 0.7, stone, { x: px + dx, y: 4.25, z: pz + 0.7 }, 'column-cap');
  }
  box(root, 5.6, 0.5, 3.9, stone, { x: px, y: 4.5, z: front + 1.7 }, 'entablature');
  gablePrism(root, 5.8, 1.5, 0.5, stone, { x: px, y: 4.75, z: pz + 0.55 }, 'pediment');
  box(root, 2.0, 0.9, 0.06, glassLit, { x: px, y: 5.35, z: pz + 0.82 }, 'pediment-glass');
  for (let i = 0; i < 3; i += 1) {
    box(root, 5.6 + i * 0.4, 0.2, 0.55, stone, { x: px, y: 0.1 + i * 0.1 - 0.1 + 0.1, z: front + 3.7 + i * 0.4 }, 'step');
  }
  const d = new THREE.Group();
  d.position.set(0, 0.35, front + 0.04);
  root.add(d);
  doorUnit(d, -0.6, 0, 1.0, 2.6, door, stone, glassLit);
  doorUnit(d, 0.6, 0, 1.0, 2.6, door, stone, glassLit);

  // book-return box, bench, path, lamps, flag
  box(root, 1.6, 0.12, 1.4, concrete, { x: 0, y: 0.1, z: 7.2 }, 'path');
  box(root, 0.7, 1.0, 0.5, dark, { x: 3.2, y: 0.5, z: front + 4.7 }, 'book-return');
  box(root, 0.5, 0.08, 0.04, mat('#d8dde2'), { x: 3.2, y: 0.8, z: front + 4.97 }, 'book-slot');
  bench(root, { x: -3.6, y: 0.08, z: front + 3.0, ry: 0 });
  bench(root, { x: 6.2, y: 0.08, z: zc + 1.0, ry: -Math.PI / 2 });
  parkLamp(root, 3.4, front + 3.0, 3.4);
  parkLamp(root, -3.4, front + 3.0, 3.4);
  flagpole(root, -6.6, front + 4.4, 7.2, c.accent);

  // reading garden at the back-right, hedges and trees
  for (let x = -6.4; x <= -3.2; x += 1.1) blob(root, 0.45, leaf, { x, y: 0.4, z: front + 0.6 }, 0, 0.85, 'shrub');
  for (let x = 3.2; x <= 6.4; x += 1.1) blob(root, 0.45, leaf, { x, y: 0.4, z: front + 0.6 }, 0, 0.85, 'shrub');
  tree(root, 5.6, front + 3.8, 0.8);
  tree(root, -5.8, zc - 2.5, 0.85);
  tree(root, 5.8, zc - 3.0, 0.85);

  return root;
}
