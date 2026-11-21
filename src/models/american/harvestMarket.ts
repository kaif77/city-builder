// Harvest Square Seasonal Market — American Hometown, parks, 2×2 cells (16 × 16 m lot).
// A paved square with four canopy stalls (striped canopies, produce crates, pumpkins and flower
// buckets), a central string-light pole, a flower cart and benches. Our own design.
// No text, no brands, no price boards with writing. +z faces the road.
import * as THREE from 'three';
import {
  bench,
  blob,
  box,
  cylinder,
  mat,
  parkLamp,
  textures,
  tree,
} from '../kit';

export const VARIANTS = [
  { a: '#c8453a', b: '#f2ead8', crate: '#b0884f', fruit: ['#e07a2f', '#c8453a', '#8ab04a'] },
  { a: '#2f7a8a', b: '#f2ead8', crate: '#9b7a52', fruit: ['#d9b32f', '#8ab04a', '#7a3f8a'] },
];

export function buildHarvestMarket(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-harvest-market';
  const c = VARIANTS[variant % VARIANTS.length];

  const paving = mat('#d6cfc0', { map: textures.concrete() });
  const lawn = mat('#7fae58', { roughness: 0.95 });
  const canopyA = mat(c.a, { roughness: 0.7, side: THREE.DoubleSide });
  const canopyB = mat(c.b, { roughness: 0.7, side: THREE.DoubleSide });
  const pole = mat('#9b7a52', { roughness: 0.8 });
  const crate = mat(c.crate, { roughness: 0.9 });
  const table = mat('#c9b48a', { roughness: 0.9 });
  const steel = mat('#9aa0a6', { roughness: 0.35, metalness: 0.7 });
  const bulb = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const leaf = mat('#3c6e2e', { roughness: 0.9 });
  const fruit = c.fruit.map((colour) => mat(colour, { roughness: 0.7 }));

  box(root, 15.8, 0.08, 15.8, lawn, { y: 0.04 }, 'lawn');
  box(root, 13.6, 0.1, 12.4, paving, { y: 0.1, z: -0.4 }, 'plaza');

  // four stalls, two rows, each with a striped canopy and a counter of produce
  const stalls: [number, number][] = [[-4.2, -4.0], [4.2, -4.0], [-4.2, 1.4], [4.2, 1.4]];
  for (const [i, [sx, sz]] of stalls.entries()) {
    const w = 4.2;
    const d = 2.4;
    for (const dx of [-w / 2, w / 2]) for (const dz of [-d / 2, d / 2]) cylinder(root, 0.06, 0.06, 2.6, pole, { x: sx + dx, y: 1.35, z: sz + dz }, 6, 'stall-post');
    // canopy: alternating stripes tilted to the front
    for (let k = 0; k < 6; k += 1) {
      const strip = box(root, w / 6, 0.07, d + 0.5, k % 2 ? canopyA : canopyB, { x: sx - w / 2 + (k + 0.5) * (w / 6), y: 2.75, z: sz, rx: 0.12 }, 'canopy');
      strip.castShadow = true;
    }
    box(root, w + 0.1, 0.45, 0.06, i % 2 ? canopyB : canopyA, { x: sx, y: 2.45, z: sz + d / 2 + 0.28, rx: 0.12 }, 'valance');
    // counter and goods
    box(root, w - 0.4, 0.9, 0.8, table, { x: sx, y: 0.5, z: sz + 0.6 }, 'counter');
    box(root, w - 0.3, 0.06, 0.9, pole, { x: sx, y: 0.97, z: sz + 0.6 }, 'counter-top');
    for (let k = 0; k < 4; k += 1) {
      const gx = sx - 1.4 + k * 0.95;
      box(root, 0.75, 0.32, 0.55, crate, { x: gx, y: 1.17, z: sz + 0.6 }, 'crate');
      for (let m = 0; m < 3; m += 1) blob(root, 0.17, fruit[(i + k + m) % fruit.length], { x: gx - 0.2 + m * 0.2, y: 1.45, z: sz + 0.52 + (m % 2) * 0.15 }, 0, 0.9, 'produce');
    }
    box(root, w - 0.6, 0.5, 0.5, crate, { x: sx, y: 0.25, z: sz - 0.6 }, 'back-crate');
  }

  // pumpkins and flower buckets on the ground
  for (const [x, z] of [[-1.4, 5.6], [-0.4, 5.9], [0.6, 5.5], [1.4, 5.9]]) blob(root, 0.4, fruit[0], { x, y: 0.4, z }, 0, 0.8, 'pumpkin');
  for (const [x, z] of [[-6.8, 5.2], [6.8, 5.2]]) {
    cylinder(root, 0.3, 0.24, 0.5, steel, { x, y: 0.35, z }, 8, 'bucket');
    for (let m = 0; m < 3; m += 1) blob(root, 0.18, fruit[(m + 1) % 3], { x: x - 0.2 + m * 0.2, y: 0.72, z }, 0, 0.9, 'flowers');
  }

  // central string-light pole with a flower cart and benches
  cylinder(root, 0.1, 0.12, 4.6, pole, { x: 0, y: 2.4, z: -1.2 }, 8, 'light-pole');
  for (const [ex, ez] of [[-4.2, -4.0], [4.2, -4.0], [-4.2, 1.4], [4.2, 1.4]]) {
    const a = new THREE.Vector3(0, 4.5, -1.2);
    const b = new THREE.Vector3(ex * 0.9, 2.9, ez);
    const n = 7;
    for (let k = 1; k < n; k += 1) {
      const t = k / n;
      box(root, 0.16, 0.16, 0.16, bulb, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * 0.25, z: a.z + (b.z - a.z) * t }, 'bulb');
    }
  }
  box(root, 1.6, 0.9, 0.9, table, { x: 0, y: 0.7, z: 5.0 - 0.0 }, 'cart-body');
  for (const dx of [-0.7, 0.7]) cylinder(root, 0.3, 0.3, 0.1, steel, { x: dx, y: 0.3, z: 5.0, rz: Math.PI / 2 }, 10, 'cart-wheel');
  bench(root, { x: -7.0, y: 0.1, z: -0.4, ry: Math.PI / 2 });
  bench(root, { x: 7.0, y: 0.1, z: -0.4, ry: -Math.PI / 2 });
  parkLamp(root, -2.2, 6.6, 3.2);
  parkLamp(root, 2.2, 6.6, 3.2);
  for (const [x, z] of [[-6.0, -6.6], [6.0, -6.6]]) tree(root, x, z, 0.65);
  for (let x = -7.0; x <= -4.0; x += 1.0) blob(root, 0.34, leaf, { x, y: 0.34, z: 7.2 }, 0, 0.85, 'shrub');
  return root;
}
