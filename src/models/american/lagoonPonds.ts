// Lagoon Treatment Ponds — American Hometown, utilities (sewage), 4×3 cells (32 × 24 m lot).
// Three earth-bermed treatment lagoons in a row, each with floating aerators, an inlet pipe,
// an outlet weir and a gravel berm road, plus a pump kiosk, reeds and a fence. Our own design.
// No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  blob,
  box,
  chainLinkFence,
  cylinder,
  doorUnit,
  mat,
  softBox,
  streetLamp,
  textures,
} from '../kit';

export const VARIANTS = [
  { water: '#6f8a62', berm: '#8f9a6a', pipe: '#8a7a64' },
  { water: '#5f8a8a', berm: '#9a9468', pipe: '#6e7a6a' },
];

export function buildLagoonPonds(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-lagoon-ponds';
  const c = VARIANTS[variant % VARIANTS.length];

  const water = mat(c.water, { roughness: 0.12, metalness: 0.15 });
  const berm = mat(c.berm, { roughness: 1 });
  const grass = mat('#79a655', { roughness: 0.95 });
  const gravel = mat('#c9bfa6', { roughness: 1 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const pipe = mat(c.pipe, { roughness: 0.6, metalness: 0.3 });
  const float = mat('#e8e2d0', { roughness: 0.6 });
  const orange = mat('#d9772f', { roughness: 0.5 });
  const reed = mat('#8a9a4a', { roughness: 1 });
  const kiosk = mat('#d8d2c4', { roughness: 0.8 });
  const roofMat = mat('#5a5f66', { roughness: 0.8 });
  const door = mat('#5a6f8a', { roughness: 0.6 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const dark = mat('#2f3338', { roughness: 0.7 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });

  box(root, 31.8, 0.08, 23.8, grass, { y: 0.04 }, 'lawn');
  box(root, 31.8, 0.06, 3.6, gravel, { y: 0.1, z: 9.9 }, 'berm-road');

  // three lagoons: berm ring made of four rounded banks, water inside, aerators on top
  for (let i = 0; i < 3; i += 1) {
    const x = -10.4 + i * 10.4;
    const z = -2.0;
    const w = 9.2;
    const d = 14.0;
    box(root, w, 0.9, d, berm, { x, y: 0.45, z }, 'lagoon-berm');
    box(root, w - 2.2, 0.12, d - 2.2, water, { x, y: 0.93, z }, 'lagoon-water');
    for (const [bx, bz, bw, bd] of [[0, -d / 2 + 0.5, w - 0.4, 1.0], [0, d / 2 - 0.5, w - 0.4, 1.0], [-w / 2 + 0.5, 0, 1.0, d - 0.4], [w / 2 - 0.5, 0, 1.0, d - 0.4]]) {
      box(root, bw, 0.18, bd, berm, { x: x + bx, y: 0.95, z: z + bz }, 'berm-crest');
    }
    // floating aerators
    for (const [ax, az] of [[-1.5, -3.2], [1.5, -0.8], [-1.0, 2.4], [1.8, 3.6]]) {
      cylinder(root, 0.7, 0.7, 0.2, float, { x: x + ax, y: 1.05, z: z + az }, 10, 'aerator');
      cylinder(root, 0.25, 0.25, 0.3, orange, { x: x + ax, y: 1.3, z: z + az }, 8, 'aerator-motor');
      blob(root, 0.55, mat('#f2f4f2', { roughness: 1 }), { x: x + ax, y: 1.1, z: z + az }, 0, 0.25, 'splash');
    }
    // outlet weir and inlet pipe
    box(root, 1.6, 0.5, 0.5, concrete, { x: x + w / 2 - 1.4, y: 0.9, z: z + d / 2 - 0.6 }, 'outlet-weir');
    if (i < 2) bar(root, new THREE.Vector3(x + w / 2 - 1.2, 0.8, z + d / 2 - 0.6), new THREE.Vector3(x + 10.4 - w / 2 + 1.4, 0.8, z - d / 2 + 0.6), 0.2, pipe, 8, 'pipe');
    // reeds on the outer slope
    for (let k = 0; k < 6; k += 1) blob(root, 0.28, reed, { x: x - w / 2 + 0.2 + k * 1.5, y: 0.5, z: z - d / 2 - 0.2 }, 0, 1.2, 'reeds');
  }
  bar(root, new THREE.Vector3(-14.0, 0.8, 6.4), new THREE.Vector3(-10.4 - 4.6 + 0.4, 0.8, -8.8), 0.25, pipe, 8, 'inlet-pipe');
  // pump kiosk at the front-right
  const kx = 11.4;
  const kz = 6.4;
  box(root, 3.2, 0.3, 2.8, concrete, { x: kx, y: 0.15, z: kz }, 'foundation');
  softBox(root, 2.8, 2.4, 2.4, kiosk, { x: kx, y: 1.5, z: kz }, 'pump-kiosk', 0.04);
  box(root, 3.2, 0.16, 2.8, roofMat, { x: kx, y: 2.8, z: kz }, 'roof');
  const f = new THREE.Group();
  f.position.set(kx, 0.3, kz + 1.22);
  root.add(f);
  doorUnit(f, -0.5, 0, 0.8, 2.0, door, concrete);
  box(root, 0.5, 0.5, 0.06, glassLit, { x: 0.8, y: 1.5, z: 0.04 }, 'kiosk-window');
  box(root, 0.4, 0.05, 0.4, lamp, { x: 0.9, y: 2.3, z: 0.3 }, 'wall-lamp');
  streetLamp(root, -3.0, 9.4, 1);
  chainLinkFence(root, [
    [-15.4, -11.4, 15.4, -11.4],
    [-15.4, -11.4, -15.4, 8.0],
    [15.4, -11.4, 15.4, 8.0],
    [-15.4, 8.0, -8.0, 8.0],
    [-4.0, 8.0, 15.4, 8.0],
  ], 2.0);
  for (const gx of [-8.0, -4.0]) box(root, 0.2, 2.2, 0.2, dark, { x: gx, y: 1.1, z: 8.0 }, 'gate-post');
  return root;
}
