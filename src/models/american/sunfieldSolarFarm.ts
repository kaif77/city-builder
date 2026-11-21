// Sunfield Solar Farm — American Hometown, utilities (power), 4×4 cells (32 × 32 m lot).
// Five rows of tilted blue panels on steel posts, a small control building with an inverter
// yard, a transformer, a chain-link fence with a gate, a gravel service track and a lamp.
// Our own design. No text, no logos. +z faces the road.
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
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { panel: '#2b4a7a', frame: '#c9ced3', wall: '#d8d2c4', roof: '#5a5f66' },
  { panel: '#1f3a5c', frame: '#aeb4ba', wall: '#c9d1c8', roof: '#4a4846' },
];

export function buildSunfieldSolarFarm(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-sunfield-solar-farm';
  const c = VARIANTS[variant % VARIANTS.length];

  const panel = mat(c.panel, { roughness: 0.25, metalness: 0.45, nightGlow: '#0d1d36' });
  const frame = mat(c.frame, { roughness: 0.4, metalness: 0.7 });
  const steel = mat('#8e959b', { roughness: 0.5, metalness: 0.6 });
  const gravel = mat('#c9bfa6', { roughness: 1 });
  const grass = mat('#86b25e', { roughness: 0.95 });
  const wall = mat(c.wall, { roughness: 0.8 });
  const roofMat = mat(c.roof, { roughness: 0.8 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const door = mat('#5a6f8a', { roughness: 0.6 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const trafo = mat('#7e8a7a', { roughness: 0.6, metalness: 0.3 });
  const insul = mat('#d9d6d0', { roughness: 0.4 });

  box(root, 31.8, 0.08, 31.8, grass, { y: 0.04 }, 'lawn');
  box(root, 31.0, 0.06, 6.0, gravel, { y: 0.1, z: 12.5 }, 'track');

  // rows of panels: each row is six tilted modules on a rail, with posts underneath
  const tilt = 0.5;
  for (let row = 0; row < 5; row += 1) {
    const z = -12.4 + row * 4.4;
    bar(root, new THREE.Vector3(-13.6, 0.95, z), new THREE.Vector3(10.0, 0.95, z), 0.05, steel, 5, 'rail');
    for (let m = 0; m < 6; m += 1) {
      const x = -12.1 + m * 3.9;
      box(root, 3.6, 0.07, 3.0, panel, { x, y: 1.45, z, rx: -tilt }, 'panel');
      box(root, 3.7, 0.09, 0.08, frame, { x, y: 1.45 + 1.5 * Math.sin(tilt) * 0.97, z: z - 1.5 * Math.cos(tilt) + 0.02 }, 'panel-frame');
      box(root, 0.06, 0.1, 2.9, frame, { x, y: 1.46, z, rx: -tilt }, 'panel-seam');
      for (const dx of [-1.4, 1.4]) bar(root, new THREE.Vector3(x + dx, 0.06, z + 1.1), new THREE.Vector3(x + dx, 1.05, z + 0.8), 0.045, steel, 5, 'post');
    }
  }

  // control building and inverter yard at the front-right
  const bx = 8.4;
  const bz = 9.4;
  box(root, 5.6, 0.4, 4.4, concrete, { x: bx, y: 0.2, z: bz }, 'foundation');
  softBox(root, 5.2, 3.0, 4.0, wall, { x: bx, y: 1.9, z: bz }, 'control-building', 0.04);
  box(root, 5.8, 0.25, 4.6, roofMat, { x: bx, y: 3.55, z: bz, rx: 0.04 }, 'roof');
  const f = new THREE.Group();
  f.position.set(bx, 0.4, bz + 2.02);
  root.add(f);
  doorUnit(f, -1.2, 0, 0.9, 2.1, door, frame);
  windowUnit(f, 1.2, 1.7, 1.1, 0.9, { frame, glass: glassLit, sill: frame } as WindowStyle);
  for (const dx of [-2.6, 2.6]) {
    box(root, 1.2, 1.6, 0.8, steel, { x: bx + dx * 1.35, y: 0.8, z: bz - 0.8 }, 'inverter');
    for (let g = 0; g < 4; g += 1) box(root, 1.0, 0.04, 0.05, frame, { x: bx + dx * 1.35, y: 0.5 + g * 0.3, z: bz - 0.38 }, 'inverter-vent');
  }
  // transformer with insulators and a service pole
  box(root, 2.2, 1.6, 1.6, trafo, { x: -8.6, y: 0.8, z: 10.0 }, 'transformer');
  for (const dx of [-0.7, 0, 0.7]) cylinder(root, 0.12, 0.16, 0.8, insul, { x: -8.6 + dx, y: 2.0, z: 10.0 }, 8, 'insulator');
  cylinder(root, 0.12, 0.16, 6.0, mat('#6b4a32'), { x: -6.2, y: 3.0, z: 10.0 }, 8, 'service-pole');
  box(root, 2.0, 0.1, 0.1, mat('#6b4a32'), { x: -6.2, y: 5.8, z: 10.0 }, 'service-arm');
  for (const dx of [-0.8, 0.8]) cylinder(root, 0.07, 0.09, 0.3, insul, { x: -6.2 + dx, y: 6.0, z: 10.0 }, 6, 'insulator');
  bar(root, new THREE.Vector3(-8.6, 2.5, 10.0), new THREE.Vector3(-7.0, 5.9, 10.0), 0.02, steel, 3, 'wire');

  // fence all round with a gate gap on the front-left
  chainLinkFence(root, [
    [-15.4, -15.4, 15.4, -15.4],
    [-15.4, -15.4, -15.4, 15.4],
    [15.4, -15.4, 15.4, 15.4],
    [-15.4, 15.4, -5.0, 15.4],
    [-1.0, 15.4, 15.4, 15.4],
  ], 2.0);
  box(root, 0.2, 2.2, 0.2, steel, { x: -5.0, y: 1.1, z: 15.4 }, 'gate-post');
  box(root, 0.2, 2.2, 0.2, steel, { x: -1.0, y: 1.1, z: 15.4 }, 'gate-post');
  streetLamp(root, -3.0, 13.4, 1);
  return root;
}
