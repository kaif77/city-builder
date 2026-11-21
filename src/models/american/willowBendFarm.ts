// Willow Bend Petting Farm — American Hometown, parks, 3×3 cells (24 × 24 m lot).
// A red gambrel-roof barn with a hayloft door, a fenced paddock with sheep and goats, hay bales,
// a feed trough, a pond with a duck, a picket entrance gate, a scarecrow and shade trees.
// Our own design. No text, no brands. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  blob,
  box,
  cylinder,
  gambrelRoof,
  mat,
  softBox,
  textures,
  tree,
} from '../kit';

export const VARIANTS = [
  { barn: '#a8432f', trim: '#f2ead8', roof: '#5b5f66' },
  { barn: '#5a7a5f', trim: '#f2ead8', roof: '#6b4a3a' },
];

export function buildWillowBendFarm(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-willow-bend-farm';
  const c = VARIANTS[variant % VARIANTS.length];

  const barn = mat(c.barn, { map: textures.clapboard(c.barn), roughness: 0.85 });
  const trim = mat(c.trim, { roughness: 0.7 });
  const roofMat = mat(c.roof, { roughness: 0.75, metalness: 0.2 });
  const grass = mat('#7fae58', { roughness: 0.95 });
  const dirt = mat('#a58a62', { roughness: 1 });
  const fence = mat('#9b7a52', { roughness: 0.85 });
  const hay = mat('#d9b95a', { roughness: 1 });
  const wool = mat('#f2efe6', { roughness: 1 });
  const dark = mat('#3a342e', { roughness: 0.9 });
  const goat = mat('#b9946a', { roughness: 0.9 });
  const water = mat('#5f9fc2', { roughness: 0.1, metalness: 0.2 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const stoneM = mat('#9a978f', { roughness: 0.95 });

  box(root, 23.8, 0.08, 23.8, grass, { y: 0.04 }, 'lawn');
  box(root, 14, 0.08, 9, dirt, { x: 3, y: 0.09, z: 5 }, 'paddock');

  // barn at the back-left
  const bw = 11;
  const bd = 7;
  const bx = -5.5;
  const bz = -7.6;
  const wh = 3.6;
  softBox(root, bw, wh, bd, barn, { x: bx, y: wh / 2, z: bz }, 'walls', 0.04);
  gambrelRoof(root, bw + 0.6, bd + 0.6, 3.8, barn, roofMat, { x: bx, y: wh, z: bz });
  for (const dx of [-bw / 2, bw / 2]) for (const dz of [-bd / 2, bd / 2]) box(root, 0.3, wh, 0.3, trim, { x: bx + dx, y: wh / 2, z: bz + dz }, 'corner-board');
  // big sliding door with X bracing, hayloft door above
  const fz = bz + bd / 2 + 0.05;
  box(root, 3.6, 3.0, 0.1, mat('#8a2f24'), { x: bx, y: 1.5, z: fz }, 'sliding-door');
  box(root, 3.9, 0.2, 0.14, trim, { x: bx, y: 3.1, z: fz + 0.02 }, 'door-frame');
  for (const s of [-1, 1]) box(root, 0.2, 3.0, 0.14, trim, { x: bx + s * 1.9, y: 1.5, z: fz + 0.02 }, 'door-frame');
  for (const s of [-1, 1]) bar(root, new THREE.Vector3(bx - 1.7, s > 0 ? 0.2 : 2.8, fz + 0.1), new THREE.Vector3(bx + 1.7, s > 0 ? 2.8 : 0.2, fz + 0.1), 0.05, trim, 4, 'brace');
  box(root, 1.5, 1.7, 0.1, trim, { x: bx, y: wh + 1.4, z: fz - 0.2 }, 'hayloft-door');
  box(root, 1.2, 1.4, 0.06, glassLit, { x: bx, y: wh + 1.4, z: fz - 0.12 }, 'hayloft-glass');
  box(root, 0.12, 0.7, 0.4, trim, { x: bx, y: wh + 2.6, z: fz }, 'hoist');
  // lean-to with a feed trough and a weathervane
  box(root, 3.5, 2.4, 3.2, barn, { x: bx + bw / 2 + 1.7, y: 1.2, z: bz + 1.2 }, 'lean-to');
  const lean = box(root, 4.0, 0.15, 3.8, roofMat, { x: bx + bw / 2 + 1.7, y: 2.6, z: bz + 1.2, rz: -0.12 }, 'lean-to-roof');
  lean.castShadow = true;
  cylinder(root, 0.04, 0.04, 1.8, dark, { x: bx, y: wh + 4.9, z: bz }, 5, 'weathervane');
  box(root, 0.9, 0.35, 0.05, dark, { x: bx + 0.3, y: wh + 5.6, z: bz }, 'weathervane');

  // paddock fence with a picket gate to the road
  const px0 = -4;
  const px1 = 10.5;
  const pz0 = 0.6;
  const pz1 = 9.6;
  const run = (x0: number, z0: number, x1: number, z1: number) => {
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.8));
    bar(root, new THREE.Vector3(x0, 0.95, z0), new THREE.Vector3(x1, 0.95, z1), 0.04, fence, 4, 'fence-rail');
    bar(root, new THREE.Vector3(x0, 0.5, z0), new THREE.Vector3(x1, 0.5, z1), 0.04, fence, 4, 'fence-rail');
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      box(root, 0.12, 1.2, 0.12, fence, { x: x0 + (x1 - x0) * t, y: 0.6, z: z0 + (z1 - z0) * t }, 'fence-post');
    }
  };
  run(px0, pz0, px1, pz0);
  run(px0, pz0, px0, pz1);
  run(px1, pz0, px1, pz1);
  run(px0, pz1, 2.2, pz1);
  run(5.0, pz1, px1, pz1);
  for (const s of [2.5, 4.7]) box(root, 0.2, 1.7, 0.2, trim, { x: s, y: 0.85, z: pz1 }, 'gate-post');
  bar(root, new THREE.Vector3(2.5, 1.6, pz1), new THREE.Vector3(4.7, 1.6, pz1), 0.05, trim, 4, 'gate-arch');

  // animals: sheep (wool body, dark head) and goats
  const animals: [number, number, number, boolean][] = [[-1.2, 3.4, 0.4, true], [1.4, 5.2, -0.6, true], [5.6, 2.8, 1.2, false], [8.0, 6.4, 0.2, true], [3.2, 7.4, 2.6, false]];
  for (const [x, z, ry, sheep] of animals) {
    const a = new THREE.Group();
    a.position.set(x, 0, z);
    a.rotation.y = ry;
    a.name = 'animal';
    root.add(a);
    if (sheep) blob(a, 0.55, wool, { y: 0.7 }, 1, 0.8, 'sheep-wool');
    else box(a, 1.0, 0.55, 0.45, goat, { y: 0.75 }, 'goat-body');
    box(a, 0.3, 0.3, 0.28, sheep ? dark : goat, { x: 0.6, y: 0.95 }, 'animal-head');
    for (const lx of [-0.25, 0.25]) for (const lz of [-0.15, 0.15]) box(a, 0.08, 0.45, 0.08, dark, { x: lx, y: 0.23, z: lz }, 'animal-leg');
  }

  // hay bales, trough, pond, scarecrow
  for (const [x, z] of [[-3.0, -2.2], [-1.6, -2.2], [-2.3, -2.2]]) {
    const y = x === -2.3 ? 1.35 : 0.55;
    cylinder(root, 0.45, 0.45, 0.8, hay, { x, y, z, rz: Math.PI / 2 }, 10, 'hay-bale');
  }
  box(root, 2.0, 0.4, 0.5, fence, { x: 7.8, y: 0.25, z: 1.8 }, 'trough');
  box(root, 1.8, 0.1, 0.3, water, { x: 7.8, y: 0.45, z: 1.8 }, 'trough-water');
  cylinder(root, 2.4, 2.5, 0.2, stoneM, { x: -8.6, y: 0.15, z: 4.6 }, 16, 'pond-edge');
  cylinder(root, 2.1, 2.1, 0.22, water, { x: -8.6, y: 0.18, z: 4.6 }, 16, 'pond-water');
  blob(root, 0.22, wool, { x: -8.0, y: 0.38, z: 4.9 }, 0, 0.8, 'duck');
  box(root, 0.1, 2.2, 0.1, fence, { x: 9.2, y: 1.1, z: -1.2 }, 'scarecrow-post');
  box(root, 1.4, 0.1, 0.1, fence, { x: 9.2, y: 1.7, z: -1.2 }, 'scarecrow-arm');
  blob(root, 0.28, hay, { x: 9.2, y: 2.35, z: -1.2 }, 0, 1, 'scarecrow-head');
  box(root, 0.6, 0.15, 0.6, mat('#7a4a36'), { x: 9.2, y: 2.62, z: -1.2 }, 'scarecrow-hat');
  for (const dx of [-0.35, 0.35]) box(root, 0.3, 0.05, 0.3, lamp, { x: bx + dx * 4, y: 3.3, z: fz + 0.4 }, 'barn-lamp');
  tree(root, -10.2, -1.4, 0.8);
  tree(root, 10.0, -6.8, 0.8);
  tree(root, -10.0, 9.8, 0.7);
  return root;
}
