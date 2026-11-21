// Springhead Artesian Well — American Hometown, utilities (water), 2×2 cells (16 × 16 m lot).
// A stone wellhouse with a pitched roof over the borehole, a flowing spout into a stone basin,
// a horizontal pressure tank on a cradle, pipework, a valve wheel, a picket fence and meadow
// planting. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  blob,
  box,
  cylinder,
  doorUnit,
  gableRoof,
  mat,
  softBox,
  textures,
  tree,
  windowUnit,
} from '../kit';

export const VARIANTS = [
  { stone: '#a9a69c', roof: '#5a6f8a', trim: '#e5dcc8', pipe: '#5c9bc4' },
  { stone: '#b4a58b', roof: '#6b4a3a', trim: '#e0d9c8', pipe: '#4f8fb8' },
];

export function buildSpringheadWell(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-springhead-well';
  const c = VARIANTS[variant % VARIANTS.length];

  const stone = mat(c.stone, { roughness: 0.9, map: textures.concrete() });
  const roofMat = mat(c.roof, { roughness: 0.75 });
  const trim = mat(c.trim, { roughness: 0.7 });
  const pipe = mat(c.pipe, { roughness: 0.4, metalness: 0.5 });
  const steel = mat('#9aa0a6', { roughness: 0.35, metalness: 0.7 });
  const water = mat('#5f9fc2', { roughness: 0.1, metalness: 0.2 });
  const spray = mat('#e8f0f4', { roughness: 0.3, transparent: true, opacity: 0.8 });
  const lawn = mat('#79a655', { roughness: 0.95 });
  const gravel = mat('#c9bfa6', { roughness: 1 });
  const glass = mat('#56738a', { roughness: 0.12, metalness: 0.25 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const door = mat('#6b4a32', { roughness: 0.6 });
  const fence = mat('#f2ead8', { roughness: 0.6 });
  const flower = [mat('#e8c34a'), mat('#c9d4e6'), mat('#d67a8c')];
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });

  box(root, 15.8, 0.08, 15.8, lawn, { y: 0.04 }, 'lawn');
  box(root, 2.0, 0.1, 6.0, gravel, { x: 0, y: 0.1, z: 5.0 }, 'path');

  // wellhouse over the borehole
  const wz = -3.6;
  const W = 5.2;
  const D = 4.4;
  const H = 3.0;
  box(root, W + 0.4, 0.4, D + 0.4, stone, { x: 0, y: 0.2, z: wz }, 'foundation');
  softBox(root, W, H, D, stone, { x: 0, y: H / 2 + 0.2, z: wz }, 'walls', 0.05);
  box(root, W + 0.3, 0.25, D + 0.3, trim, { x: 0, y: H + 0.32, z: wz }, 'cornice');
  gableRoof(root, { width: W, depth: D, eaveY: H + 0.45, rise: 1.7, overhang: 0.45, zc: wz, roof: roofMat, ends: stone, trim });
  cylinder(root, 0.35, 0.4, 1.2, steel, { x: 1.3, y: H + 2.4, z: wz - 0.6 }, 10, 'vent-stack');
  box(root, 0.9, 0.12, 0.9, steel, { x: 1.3, y: H + 3.05, z: wz - 0.6 }, 'vent-cap');
  const f = new THREE.Group();
  f.position.set(0, 0.2, wz + D / 2 + 0.02);
  root.add(f);
  doorUnit(f, -1.2, 0, 0.9, 2.1, door, trim);
  windowUnit(f, 1.2, 1.5, 0.9, 1.0, { frame: trim, glass: glassLit, sill: trim });
  for (const side of [-1, 1]) {
    const s = new THREE.Group();
    s.position.set(side * (W / 2 + 0.02), 0.2, wz);
    s.rotation.y = (side * Math.PI) / 2;
    root.add(s);
    windowUnit(s, 0, 1.5, 0.9, 1.0, { frame: trim, glass, sill: trim });
  }
  box(root, 0.4, 0.05, 0.4, lamp, { x: -1.2, y: 2.55, z: wz + D / 2 + 0.3 }, 'wall-lamp');

  // spout into a round stone basin out front, with a splashing arc
  cylinder(root, 1.9, 2.0, 0.55, stone, { x: -4.4, y: 0.3, z: 2.0 }, 18, 'basin');
  cylinder(root, 1.6, 1.6, 0.2, water, { x: -4.4, y: 0.52, z: 2.0 }, 18, 'basin-water');
  cylinder(root, 0.2, 0.25, 1.5, stone, { x: -4.4, y: 1.2, z: 2.0 }, 8, 'spout');
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * Math.PI * 2;
    blob(root, 0.12, spray, { x: -4.4 + Math.cos(a) * 0.55, y: 1.9 - Math.abs(Math.cos(a * 2)) * 0.35, z: 2.0 + Math.sin(a) * 0.55 }, 0, 1, 'spray');
  }
  // pipe from the wellhouse to the basin and onward, pressure tank on a cradle
  bar(root, new THREE.Vector3(-2.6, 0.5, wz + D / 2 + 0.2), new THREE.Vector3(-4.4, 0.6, 1.0), 0.14, pipe, 8, 'pipe');
  bar(root, new THREE.Vector3(2.6, 0.5, wz + D / 2 - 0.2), new THREE.Vector3(5.6, 0.5, 1.4), 0.14, pipe, 8, 'pipe');
  cylinder(root, 0.9, 0.9, 3.4, mat('#7e9ab0', { roughness: 0.4, metalness: 0.6 }), { x: 5.6, y: 1.45, z: 3.4, rz: Math.PI / 2 }, 16, 'pressure-tank');
  for (const dx of [-1.0, 1.0]) box(root, 0.3, 0.7, 1.7, stone, { x: 5.6 + dx, y: 0.5, z: 3.4 }, 'cradle');
  bar(root, new THREE.Vector3(5.6, 0.5, 1.4), new THREE.Vector3(5.6, 1.6, 3.0), 0.12, pipe, 8, 'pipe');
  cylinder(root, 0.3, 0.3, 0.08, pipe, { x: 5.6, y: 2.4, z: 3.4, rx: Math.PI / 2 }, 12, 'valve-wheel');

  // picket fence along the front with a gap for the path, meadow flowers, trees
  for (let x = -7.4; x <= 7.4; x += 0.9) {
    if (Math.abs(x) < 1.3) continue;
    box(root, 0.12, 0.9, 0.06, fence, { x, y: 0.5, z: 7.6 }, 'picket');
  }
  box(root, 6.2, 0.08, 0.06, fence, { x: -4.3, y: 0.75, z: 7.6 }, 'fence-rail');
  box(root, 6.2, 0.08, 0.06, fence, { x: 4.3, y: 0.75, z: 7.6 }, 'fence-rail');
  for (let k = 0; k < 9; k += 1) blob(root, 0.17, flower[k % 3], { x: -7 + k * 0.5, y: 0.25, z: 6.4 + (k % 2) * 0.3 }, 0, 0.8, 'flowers');
  tree(root, 6.2, -5.8, 0.75);
  tree(root, -6.2, -5.8, 0.75);
  tree(root, -6.4, 5.6, 0.6);
  return root;
}
