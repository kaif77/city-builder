// Founders' Monument — American Hometown, landmarks, 1×1 cell (8 × 8 m lot).
// Tall fluted stone column on stepped plinths with a bronze torch, in a small round garden.
// Our own design. No text, no logos, no real person. +z faces the road.
import * as THREE from 'three';
import { blob, box, cylinder, mat, textures } from '../kit';

export const VARIANTS = [
  { stone: '#b9b6ae', dark: '#8f8c84' },
  { stone: '#e2d8c3', dark: '#c2b79f' },
];

export function buildFoundersMonument(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-founders-monument';
  const c = VARIANTS[variant % VARIANTS.length];

  const stone = mat(c.stone, { roughness: 0.6 });
  const stoneDark = mat(c.dark, { roughness: 0.7 });
  const bronze = mat('#8a6a3a', { roughness: 0.35, metalness: 0.8 });
  const flame = mat('#e0a03a', { roughness: 0.4, metalness: 0.5, nightGlow: '#ffb050' });
  const concrete = mat('#d6d1c6', { map: textures.concrete() });
  const lawn = mat('#7fae5a', { roughness: 1 });
  const leaf = mat('#3c6e2e', { roughness: 0.9 });
  const flowers = ['#d9667a', '#e0b34a', '#f4efe2', '#8a6ad0'].map((col) => mat(col, { roughness: 0.8 }));
  const wood = mat('#7a5236', { roughness: 0.8 });
  const iron = mat('#24272b', { roughness: 0.5, metalness: 0.5 });
  const uplight = mat('#fff6e0', { nightGlow: '#fff2d0' });

  box(root, 7.9, 0.06, 7.9, lawn, { y: 0.03 }, 'lawn');
  cylinder(root, 3.7, 3.7, 0.08, concrete, { y: 0.06 }, 32, 'plaza');
  box(root, 1.4, 0.08, 0.6, concrete, { y: 0.06, z: 3.7 }, 'path');

  // stepped plinth
  box(root, 3.0, 0.4, 3.0, stoneDark, { y: 0.3 }, 'plinth');
  box(root, 2.4, 0.4, 2.4, stone, { y: 0.7 }, 'plinth');
  box(root, 1.8, 1.4, 1.8, stone, { y: 1.6 }, 'plinth');
  box(root, 2.0, 0.2, 2.0, stoneDark, { y: 2.4 }, 'cornice');
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2;
    box(root, 1.0, 0.7, 0.05, bronze, { x: Math.sin(a) * 0.91, y: 1.6, z: Math.cos(a) * 0.91, ry: a }, 'bronze-panel');
  }

  // fluted column with base and capital
  const colH = 8.5;
  cylinder(root, 0.6, 0.65, 0.4, stone, { y: 2.7 }, 20, 'column-base');
  cylinder(root, 0.42, 0.5, colH, stone, { y: 2.9 + colH / 2 }, 20, 'column');
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    box(root, 0.06, colH - 0.4, 0.06, stoneDark, { x: Math.cos(a) * 0.47, y: 2.9 + colH / 2, z: Math.sin(a) * 0.47, ry: -a }, 'flute');
  }
  box(root, 1.2, 0.35, 1.2, stone, { y: 2.9 + colH + 0.17 }, 'column-cap');
  box(root, 0.9, 0.25, 0.9, stoneDark, { y: 2.9 + colH + 0.47 }, 'column-cap');

  // bronze torch with a glowing flame (no figure)
  const tY = 2.9 + colH + 0.6;
  cylinder(root, 0.18, 0.1, 0.9, bronze, { y: tY + 0.45 }, 10, 'torch');
  cylinder(root, 0.32, 0.2, 0.3, bronze, { y: tY + 1.0 }, 12, 'torch');
  const fl = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 8), flame);
  fl.position.y = tY + 1.6;
  fl.name = 'torch-flame';
  root.add(fl);

  // garden ring: flower beds, low chain posts, benches, uplights, shrubs
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.sin(a) * 2.35;
    const z = Math.cos(a) * 2.35;
    if (Math.abs(a - Math.PI * 2) < 0.6 || a < 0.6) continue;
    blob(root, 0.28, flowers[i % flowers.length], { x, y: 0.25, z }, 0, 0.6, 'shrub');
    cylinder(root, 0.04, 0.04, 0.6, iron, { x: Math.sin(a) * 1.8, y: 0.35, z: Math.cos(a) * 1.8 }, 6, 'post');
  }
  for (const [x, z] of [[-2.9, -2.9], [2.9, -2.9], [-2.9, 2.9], [2.9, 2.9]] as [number, number][]) blob(root, 0.55, leaf, { x, y: 0.5, z }, 1, 0.85, 'shrub');
  for (const s of [-1, 1]) {
    const bx = s * 3.05;
    box(root, 0.42, 0.06, 1.5, wood, { x: bx, y: 0.48, z: 0 }, 'bench');
    box(root, 0.06, 0.38, 1.5, wood, { x: bx + s * 0.2, y: 0.74, z: 0 }, 'bench');
    for (const dz of [-0.6, 0.6]) box(root, 0.38, 0.45, 0.06, iron, { x: bx, y: 0.25, z: dz }, 'bench-leg');
  }
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    box(root, 0.22, 0.12, 0.22, uplight, { x: Math.sin(a) * 1.75, y: 0.16, z: Math.cos(a) * 1.75 }, 'uplight');
  }

  return root;
}
