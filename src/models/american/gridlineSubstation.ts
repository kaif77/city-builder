// Gridline Substation — American Hometown, utilities (power), 1×1 cell (8 × 8 m lot).
// A fenced switchyard with two transformers, a steel gantry with insulator strings, a small
// control hut, cable trays and a lamp. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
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
  { trafo: '#7e8a7a', hut: '#d8d2c4', gantry: '#8e959b' },
  { trafo: '#8a7e6a', hut: '#c9d1c8', gantry: '#a0a6ab' },
];

export function buildGridlineSubstation(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-gridline-substation';
  const c = VARIANTS[variant % VARIANTS.length];

  const gravel = mat('#b9b09a', { roughness: 1 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const trafo = mat(c.trafo, { roughness: 0.55, metalness: 0.35 });
  const steel = mat(c.gantry, { roughness: 0.4, metalness: 0.7 });
  const insul = mat('#d9d6d0', { roughness: 0.4 });
  const wall = mat(c.hut, { roughness: 0.8 });
  const roofMat = mat('#4a4846', { roughness: 0.9 });
  const door = mat('#5a6f8a', { roughness: 0.6 });
  const dark = mat('#2f3338', { roughness: 0.7 });
  const beacon = mat('#ff3b30', { nightGlow: '#ff3b30' });

  box(root, 7.8, 0.08, 7.8, gravel, { y: 0.04 }, 'yard');
  box(root, 5.0, 0.12, 2.6, concrete, { x: -1.2, y: 0.1, z: -1.4 }, 'pad');

  // two transformers with cooling fins and bushings
  for (const [i, tx] of [-2.0, 0.6].entries()) {
    softBox(root, 2.0, 1.7, 1.6, trafo, { x: tx, y: 1.0, z: -1.4 }, 'transformer', 0.04);
    for (let f = 0; f < 6; f += 1) box(root, 0.06, 1.3, 0.5, trafo, { x: tx - 0.75 + f * 0.3, y: 0.95, z: -0.55 }, 'cooling-fin');
    for (const k of [-0.6, 0, 0.6]) {
      cylinder(root, 0.1, 0.16, 0.9, insul, { x: tx + k, y: 2.3, z: -1.4 }, 8, 'insulator');
      cylinder(root, 0.17, 0.12, 0.15, insul, { x: tx + k, y: 2.55, z: -1.4 }, 8, 'insulator');
    }
    box(root, 1.6, 0.3, 0.15, dark, { x: tx, y: 1.9 + i * 0, z: -0.6 }, 'tank-band');
  }

  // gantry: two posts, a crossbar, three insulator strings and the line drop
  const gz = 1.2;
  for (const gx of [-3.0, 3.0]) {
    bar(root, new THREE.Vector3(gx - 0.2, 0.06, gz - 0.2), new THREE.Vector3(gx, 5.6, gz), 0.07, steel, 5, 'gantry-leg');
    bar(root, new THREE.Vector3(gx + 0.2, 0.06, gz + 0.2), new THREE.Vector3(gx, 5.6, gz), 0.07, steel, 5, 'gantry-leg');
  }
  box(root, 6.4, 0.18, 0.18, steel, { y: 5.5, z: gz }, 'gantry-beam');
  for (const gx of [-2.0, 0, 2.0]) {
    for (let k = 0; k < 4; k += 1) cylinder(root, 0.12, 0.12, 0.2, insul, { x: gx, y: 5.1 - k * 0.24, z: gz }, 8, 'insulator');
    bar(root, new THREE.Vector3(gx, 4.1, gz), new THREE.Vector3(gx, 2.8, -1.1), 0.02, steel, 3, 'wire');
  }
  box(root, 0.3, 0.3, 0.3, beacon, { x: 3.0, y: 5.8, z: gz }, 'beacon');
  for (const gx of [-2.0, 0, 2.0]) box(root, 0.16, 1.9, 0.16, steel, { x: gx, y: 1.0, z: gz + 0.8 }, 'bus-post');

  // control hut at the back-right
  softBox(root, 2.0, 2.3, 1.8, wall, { x: 2.6, y: 1.25, z: -2.6 }, 'control-hut', 0.04);
  box(root, 2.3, 0.18, 2.1, roofMat, { x: 2.6, y: 2.5, z: -2.6 }, 'roof');
  const f = new THREE.Group();
  f.position.set(2.6, 0.1, -1.68);
  root.add(f);
  doorUnit(f, 0, 0, 0.8, 2.0, door, steel);
  // cable tray from the hut to the transformers
  box(root, 0.3, 0.1, 3.4, steel, { x: -0.6, y: 0.2, z: -0.2 }, 'cable-tray');
  box(root, 3.0, 0.1, 0.3, steel, { x: 1.0, y: 0.2, z: -1.0 }, 'cable-tray');

  chainLinkFence(root, [
    [-3.85, -3.85, 3.85, -3.85],
    [-3.85, -3.85, -3.85, 3.85],
    [3.85, -3.85, 3.85, 3.85],
    [-3.85, 3.85, -1.0, 3.85],
    [1.0, 3.85, 3.85, 3.85],
  ], 1.8);
  box(root, 0.12, 1.9, 0.12, steel, { x: -1.0, y: 0.95, z: 3.85 }, 'gate-post');
  box(root, 0.12, 1.9, 0.12, steel, { x: 1.0, y: 0.95, z: 3.85 }, 'gate-post');
  streetLamp(root, 2.8, 3.0, -1);
  return root;
}
