// Playground — American Hometown, parks, 2×2 cells (16 × 16 m lot).
// Fenced playground: swings, slide, climbing dome, sandbox, see-saw and spring riders,
// with benches and shade trees. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import { bar, bench, box, cylinder, mat, parkLamp, playground, softBox, textures, tree } from '../kit';

export const VARIANTS = [
  { a: '#c8302c', b: '#2f6fa8' },
  { a: '#3f7d4a', b: '#e0b34a' },
];

export function buildPlaygroundPark(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-playground';
  const c = VARIANTS[variant % VARIANTS.length];

  const lawn = mat('#7fae5a', { roughness: 1 });
  const sand = mat('#e2cf9a', { roughness: 1 });
  const wood = mat('#9b7a52', { roughness: 0.85 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const a = mat(c.a, { roughness: 0.4 });
  const b = mat(c.b, { roughness: 0.4 });
  const spring = mat('#5d6066', { roughness: 0.4, metalness: 0.7 });
  const picket = mat('#f2f0ea', { roughness: 0.6 });

  box(root, 15.9, 0.06, 15.9, lawn, { y: 0.03 }, 'lawn');
  playground(root, -1.0, -2.0, c.a);

  // sandbox with a wooden edge
  const sx = 4.2;
  const sz = 3.6;
  for (const [dx, dz, w, d] of [[0, -1.3, 3.0, 0.2], [0, 1.3, 3.0, 0.2], [-1.4, 0, 0.2, 2.6], [1.4, 0, 0.2, 2.6]] as [number, number, number, number][]) {
    box(root, w, 0.3, d, wood, { x: sx + dx, y: 0.15, z: sz + dz }, 'sandbox');
  }
  box(root, 2.6, 0.08, 2.4, sand, { x: sx, y: 0.12, z: sz }, 'sand');
  box(root, 0.6, 0.3, 0.4, a, { x: sx - 0.5, y: 0.3, z: sz + 0.3 }, 'toy');

  // see-saw
  const kx = -5.2;
  const kz = 3.8;
  box(root, 0.3, 0.6, 0.3, b, { x: kx, y: 0.3, z: kz }, 'see-saw');
  box(root, 3.2, 0.08, 0.3, a, { x: kx, y: 0.65, z: kz, rz: 0.12 }, 'see-saw');
  for (const s of [-1, 1]) bar(root, new THREE.Vector3(kx + s * 1.3, 0.75 + s * 0.16, kz - 0.2), new THREE.Vector3(kx + s * 1.3, 0.75 + s * 0.16, kz + 0.2), 0.03, spring, 4, 'see-saw');

  // spring riders
  for (const [x, z, m] of [[-1.6, 4.4, a], [0.2, 4.6, b]] as [number, number, THREE.Material][]) {
    cylinder(root, 0.12, 0.12, 0.5, spring, { x, y: 0.25, z }, 8, 'spring');
    softBox(root, 0.9, 0.5, 0.35, m, { x, y: 0.75, z }, 'spring-rider', 0.12);
    box(root, 0.25, 0.3, 0.2, m, { x: x + 0.4, y: 1.05, z }, 'spring-rider');
  }

  // low picket fence with a gate gap, path to the gate, benches, trees, lamp
  const e = 7.8;
  const fence: [number, number, number, number][] = [
    [-e, e, -1.0, e],
    [1.0, e, e, e],
    [e, e, e, -e],
    [e, -e, -e, -e],
    [-e, -e, -e, e],
  ];
  for (const [x0, z0, x1, z1] of fence) {
    bar(root, new THREE.Vector3(x0, 0.75, z0), new THREE.Vector3(x1, 0.75, z1), 0.03, picket, 4, 'fence-rail');
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.7);
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      box(root, 0.08, 0.9, 0.04, picket, { x: x0 + (x1 - x0) * t, y: 0.45, z: z0 + (z1 - z0) * t, ry: Math.abs(x1 - x0) < 0.01 ? Math.PI / 2 : 0 }, 'picket');
    }
  }
  box(root, 2.0, 0.06, 3.0, concrete, { y: 0.06, z: 6.4 }, 'path');
  bench(root, { x: -4.0, y: 0.06, z: 6.6, ry: Math.PI });
  bench(root, { x: 4.0, y: 0.06, z: 6.6, ry: Math.PI });
  bench(root, { x: 6.6, y: 0.06, z: -2.0, ry: -Math.PI / 2 });
  tree(root, -6.0, -6.0, 0.9);
  tree(root, 5.8, -5.6, 0.85);
  parkLamp(root, 1.6, 7.0);
  parkLamp(root, -6.6, 1.0);

  return root;
}
