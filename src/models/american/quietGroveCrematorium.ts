// Quiet Grove Crematorium — American Hometown, services (death care), 2×2 cells (16 × 16 m lot).
// A low stone-and-brick chapel building with a columned porch, a tall brick chimney stack,
// a memorial garden with a reflecting pool and benches, a service door and a plain dark van.
// Our own design. No text, no religious symbols, no smoke. +z faces the road.
import * as THREE from 'three';
import {
  bench,
  blob,
  box,
  car,
  cylinder,
  doorUnit,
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
  { brick: '#8d8f93', stone: '#e5dcc8', roof: '#4f5f52', accent: '#5a6f8a' },
  { brick: '#a2755a', stone: '#ddd5c2', roof: '#4d4a46', accent: '#6b7f5a' },
];

export function buildQuietGroveCrematorium(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-quiet-grove-crematorium';
  const c = VARIANTS[variant % VARIANTS.length];

  const brick = mat(c.brick, { map: textures.brick(c.brick) });
  const stone = mat(c.stone, { roughness: 0.75 });
  const roofMat = mat(c.roof, { roughness: 0.8 });
  const glass = mat('#56738a', { roughness: 0.12, metalness: 0.25 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const door = mat(c.accent, { roughness: 0.55 });
  const lawn = mat('#79a655', { roughness: 0.95 });
  const gravel = mat('#c9bfa6', { roughness: 1 });
  const water = mat('#5f9fc2', { roughness: 0.1, metalness: 0.2 });
  const leaf = mat('#3c6e2e', { roughness: 0.9 });
  const flower = mat('#d67a8c');
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const win: WindowStyle = { frame: stone, glass, sill: stone, muntins: true };

  box(root, 15.8, 0.08, 15.8, lawn, { y: 0.04 }, 'lawn');

  const W = 10;
  const D = 6.4;
  const zc = -3.8;
  const H = 3.8;
  box(root, W + 0.4, 0.45, D + 0.4, stone, { y: 0.22, z: zc }, 'foundation');
  softBox(root, W, H, D, brick, { y: H / 2 + 0.05, z: zc }, 'walls', 0.04);
  box(root, W + 0.5, 0.35, D + 0.5, stone, { y: H + 0.22, z: zc }, 'cornice');
  gableRoof(root, { width: W, depth: D, eaveY: H + 0.4, rise: 1.9, overhang: 0.5, zc, roof: roofMat, ends: brick, trim: stone });

  // columned porch
  const front = zc + D / 2;
  box(root, 5.6, 0.3, 2.8, stone, { y: 0.15, z: front + 1.4 }, 'porch-floor');
  for (const dx of [-2.4, -0.8, 0.8, 2.4]) {
    cylinder(root, 0.2, 0.24, 3.0, stone, { x: dx, y: 1.8, z: front + 2.5 }, 10, 'column');
    box(root, 0.5, 0.2, 0.5, stone, { x: dx, y: 3.4, z: front + 2.5 }, 'column-cap');
  }
  softBox(root, 6.0, 0.5, 3.2, stone, { y: 3.65, z: front + 1.45 }, 'porch-roof', 0.04);
  for (const dx of [-1.2, 1.2]) box(root, 0.4, 0.05, 0.4, lamp, { x: dx, y: 3.36, z: front + 1.6 }, 'porch-light');
  const f = new THREE.Group();
  f.position.set(0, 0.3, front + 0.02);
  root.add(f);
  doorUnit(f, -0.6, 0, 1.0, 2.4, door, stone, glassLit);
  doorUnit(f, 0.6, 0, 1.0, 2.4, door, stone, glassLit);
  for (const dx of [-3.6, 3.6]) windowUnit(f, dx, 2.2, 1.0, 1.7, { ...win, glass: glassLit });
  for (let i = 0; i < 2; i += 1) box(root, 5.4 + i * 0.6, 0.15, 0.5, stone, { y: 0.07, z: front + 3.0 + i * 0.4 }, 'step');
  // side windows and a service door at the back
  for (const side of [-1, 1]) {
    const s = new THREE.Group();
    s.position.set(side * (W / 2 + 0.02), 0, zc);
    s.rotation.y = (side * Math.PI) / 2;
    root.add(s);
    for (const u of [-1.6, 1.6]) windowUnit(s, u, 2.3, 0.9, 1.4, win);
  }

  // tall brick chimney stack behind the ridge
  const sx = 3.4;
  const sz = zc - D / 2 + 0.9;
  softBox(root, 1.5, 9.4, 1.5, brick, { x: sx, y: 4.7, z: sz }, 'stack', 0.04);
  box(root, 1.8, 0.3, 1.8, stone, { x: sx, y: 9.5, z: sz }, 'stack-cap');
  box(root, 1.7, 0.2, 1.7, stone, { x: sx, y: 6.0, z: sz }, 'stack-band');

  // memorial garden: pool, benches, hedges, flower beds
  box(root, 3.8, 0.2, 1.6, stone, { x: -4.6, y: 0.1, z: 3.6 }, 'pool-kerb');
  box(root, 3.4, 0.22, 1.2, water, { x: -4.6, y: 0.12, z: 3.6 }, 'pool-water');
  bench(root, { x: -4.6, y: 0.08, z: 5.6, ry: Math.PI });
  bench(root, { x: 5.4, y: 0.08, z: 3.0, ry: -Math.PI / 2 });
  box(root, 1.8, 0.1, 6.0, gravel, { y: 0.1, z: 4.6 }, 'path');
  for (let x = -7.4; x <= -5.6; x += 0.9) blob(root, 0.38, leaf, { x, y: 0.35, z: 0.8 }, 0, 0.85, 'shrub');
  for (let x = 5.6; x <= 7.2; x += 0.9) blob(root, 0.38, leaf, { x, y: 0.35, z: 0.8 }, 0, 0.85, 'shrub');
  for (const x of [-7.0, -6.2, 6.2, 7.0]) blob(root, 0.22, flower, { x, y: 0.2, z: 6.8 }, 0, 0.7, 'flowers');
  parkLamp(root, 1.6, 6.6, 3.0);
  parkLamp(root, -1.6, 6.6, 3.0);
  car(root, '#2f3338', { x: 5.4, y: 0.06, z: -5.0, ry: Math.PI / 2 });
  tree(root, -5.8, -6.0, 0.8);
  tree(root, 6.0, 5.8, 0.7);
  tree(root, -6.0, 6.2, 0.7);
  return root;
}
