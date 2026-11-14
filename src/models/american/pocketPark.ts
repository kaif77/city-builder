// Pocket Park — American Hometown, parks, 1×1 cell (8 × 8 m lot).
// Small corner park: brick path, two benches, a maple, flower beds, low iron fence,
// drinking fountain and a lamp. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import { bar, bench, blob, box, cylinder, mat, parkLamp, textures, tree } from '../kit';

export const VARIANTS = [
  { leaf: '#4f8a3c', leafDark: '#3c6e2e', flowers: ['#d9667a', '#e0b34a', '#f4efe2'] },
  { leaf: '#d0782f', leafDark: '#b8402f', flowers: ['#e0b34a', '#b8653a', '#f4efe2'] },
];

export function buildPocketPark(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-pocket-park';
  const c = VARIANTS[variant % VARIANTS.length];

  const lawn = mat('#7fae5a', { roughness: 1 });
  const brick = mat('#a5543c', { map: textures.brick('#a5543c'), roughness: 0.9 });
  const soil = mat('#6b5a45', { roughness: 1 });
  const stone = mat('#cfc8b8', { roughness: 0.7 });
  const iron = mat('#24272b', { roughness: 0.5, metalness: 0.5 });
  const shrub = mat('#3c6e2e', { roughness: 0.9 });

  box(root, 7.9, 0.06, 7.9, lawn, { y: 0.03 }, 'lawn');
  // L-shaped brick path from the road corner into the park
  box(root, 1.6, 0.06, 5.2, brick, { x: 1.6, y: 0.07, z: 1.3 }, 'path');
  box(root, 5.0, 0.06, 1.6, brick, { x: -0.2, y: 0.07, z: -1.6 }, 'path');
  box(root, 2.6, 0.06, 2.6, brick, { x: -2.4, y: 0.07, z: -1.6 }, 'path');

  // benches and fountain round the small plaza
  bench(root, { x: -2.4, y: 0.1, z: -3.1 });
  bench(root, { x: -3.55, y: 0.1, z: -1.6, ry: Math.PI / 2 });
  cylinder(root, 0.25, 0.32, 0.9, stone, { x: -1.0, y: 0.5, z: -0.6 }, 10, 'drinking-fountain');
  cylinder(root, 0.3, 0.26, 0.12, stone, { x: -1.0, y: 1.0, z: -0.6 }, 10, 'drinking-fountain');
  cylinder(root, 0.22, 0.22, 0.85, mat('#3f5b46', { roughness: 0.7 }), { x: 2.9, y: 0.43, z: -1.6 }, 10, 'bin');

  // the maple and flower beds edged in stone
  tree(root, -1.4, 2.0, 1.0, c.leaf, c.leafDark);
  for (const [x, z, w, d] of [[-2.6, 3.0, 2.4, 1.2], [3.2, -3.2, 1.2, 1.4]] as [number, number, number, number][]) {
    box(root, w + 0.2, 0.25, d + 0.2, stone, { x, y: 0.12, z }, 'flower-bed');
    box(root, w, 0.08, d, soil, { x, y: 0.26, z }, 'flower-bed');
    for (let i = 0; i < 5; i += 1) {
      blob(root, 0.2, mat(c.flowers[i % 3], { roughness: 0.8 }), { x: x - w / 2 + 0.25 + (i * (w - 0.5)) / 4, y: 0.4, z: z + (i % 2 ? 0.2 : -0.2) }, 0, 0.8, 'shrub');
    }
  }
  for (const [x, z] of [[3.3, 3.3], [-3.4, -3.4]] as [number, number][]) blob(root, 0.55, shrub, { x, y: 0.5, z }, 1, 0.85, 'shrub');

  // low iron fence along the two road-side edges with a gap for the path
  const fy = 0.75;
  for (const [x0, z0, x1, z1] of [[-3.85, 3.85, 0.7, 3.85], [3.85, 3.85, 3.85, -3.85]] as [number, number, number, number][]) {
    bar(root, new THREE.Vector3(x0, fy, z0), new THREE.Vector3(x1, fy, z1), 0.025, iron, 4, 'fence-rail');
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.3);
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      box(root, 0.03, 0.78, 0.03, iron, { x: x0 + (x1 - x0) * t, y: 0.39, z: z0 + (z1 - z0) * t }, 'picket');
    }
  }
  parkLamp(root, 2.9, 3.2);

  return root;
}
