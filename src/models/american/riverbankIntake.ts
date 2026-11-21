// Riverbank Water Intake — American Hometown, utilities (water), 2×2 cells (16 × 16 m lot).
// A concrete intake structure standing at the water's edge with a steel trash screen, a pump
// house with a gabled roof, a jetty with a small gantry crane, a valve chamber and pipes running
// inland. The back of the lot is river. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  box,
  cylinder,
  doorUnit,
  gableRoof,
  mat,
  softBox,
  textures,
  windowUnit,
} from '../kit';

export const VARIANTS = [
  { concrete: '#c4c1b8', wall: '#d8d2c4', roof: '#5a6f8a', pipe: '#5c9bc4' },
  { concrete: '#b3b8ba', wall: '#c9d1c8', roof: '#6b4a3a', pipe: '#4f8fb8' },
];

export function buildRiverbankIntake(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-riverbank-intake';
  const c = VARIANTS[variant % VARIANTS.length];

  const concrete = mat(c.concrete, { map: textures.concrete(), roughness: 0.9 });
  const wall = mat(c.wall, { roughness: 0.8 });
  const roofMat = mat(c.roof, { roughness: 0.75 });
  const pipe = mat(c.pipe, { roughness: 0.4, metalness: 0.5 });
  const steel = mat('#8e959b', { roughness: 0.4, metalness: 0.7 });
  const water = mat('#4f8fb8', { roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.92 });
  const lawn = mat('#79a655', { roughness: 0.95 });
  const gravel = mat('#c9bfa6', { roughness: 1 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const door = mat('#5a6f8a', { roughness: 0.6 });
  const wood = mat('#8a6b46', { roughness: 0.9 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const yellow = mat('#d9a43a', { roughness: 0.5 });

  box(root, 15.8, 0.08, 15.8, lawn, { y: 0.04 }, 'bank');
  box(root, 15.8, 0.1, 6.2, water, { y: 0.12, z: -4.8 }, 'river');
  box(root, 15.8, 0.5, 0.5, concrete, { y: 0.3, z: -1.7 }, 'bank-wall');
  box(root, 3.0, 0.1, 6.0, gravel, { x: 3.0, y: 0.1, z: 4.6 }, 'path');

  // intake structure: concrete block over the water with a steel trash screen
  box(root, 5.4, 3.6, 3.4, concrete, { x: -3.6, y: 1.8, z: -2.6 }, 'intake-block');
  box(root, 5.8, 0.4, 3.8, concrete, { x: -3.6, y: 3.8, z: -2.6 }, 'intake-deck');
  box(root, 4.4, 2.6, 0.12, mat('#2a3a3a', { roughness: 0.6 }), { x: -3.6, y: 1.6, z: -4.3 }, 'screen-back');
  for (let i = 0; i < 14; i += 1) box(root, 0.07, 2.8, 0.1, steel, { x: -5.5 + i * 0.3, y: 1.6, z: -4.4 }, 'screen-bar');
  for (const y of [0.5, 1.6, 2.7]) box(root, 4.4, 0.1, 0.14, steel, { x: -3.6, y, z: -4.45 }, 'screen-rail');
  for (const s of [-1, 1]) {
    bar(root, new THREE.Vector3(-3.6 + s * 2.4, 3.9, -4.3), new THREE.Vector3(-3.6 + s * 2.4, 4.9, -4.3), 0.05, steel, 5, 'rail-post');
  }
  bar(root, new THREE.Vector3(-6.0, 4.9, -4.3), new THREE.Vector3(-1.2, 4.9, -4.3), 0.04, steel, 4, 'rail');

  // pump house with gabled roof beside it
  const hx = 3.6;
  const hz = -1.0;
  const W = 5.4;
  const D = 4.4;
  box(root, W + 0.4, 0.4, D + 0.4, concrete, { x: hx, y: 0.2, z: hz }, 'foundation');
  softBox(root, W, 3.2, D, wall, { x: hx, y: 2.0, z: hz }, 'pump-house', 0.05);
  gableRoof(root, { width: W, depth: D, eaveY: 3.6, rise: 1.6, overhang: 0.45, zc: hz, xc: hx, roof: roofMat, ends: wall, trim: concrete });
  const f = new THREE.Group();
  f.position.set(hx, 0.2, hz + D / 2 + 0.02);
  root.add(f);
  doorUnit(f, -1.2, 0, 0.9, 2.1, door, concrete);
  windowUnit(f, 1.2, 1.6, 1.0, 1.1, { frame: concrete, glass: glassLit, sill: concrete });
  cylinder(root, 0.3, 0.35, 1.2, steel, { x: hx + 1.6, y: 4.4, z: hz - 0.8 }, 10, 'vent-stack');
  box(root, 0.4, 0.05, 0.4, lamp, { x: hx - 1.2, y: 2.7, z: hz + D / 2 + 0.3 }, 'wall-lamp');

  // pipes: from the intake along the bank, into the pump house, then inland
  bar(root, new THREE.Vector3(-2.2, 1.0, -1.0), new THREE.Vector3(hx - W / 2, 1.0, -1.0), 0.3, pipe, 10, 'pipe');
  bar(root, new THREE.Vector3(hx + 0.5, 0.45, hz + D / 2), new THREE.Vector3(hx + 0.5, 0.45, 7.2), 0.3, pipe, 10, 'pipe');
  for (const z of [2.6, 5.4]) box(root, 0.8, 0.12, 0.7, steel, { x: hx + 0.5, y: 0.78, z }, 'pipe-flange');
  box(root, 1.0, 0.8, 1.0, concrete, { x: -1.0, y: 0.4, z: 1.6 }, 'valve-chamber');
  cylinder(root, 0.36, 0.36, 0.08, yellow, { x: -1.0, y: 0.85, z: 1.6 }, 12, 'valve-wheel');

  // timber jetty with a small gantry crane
  box(root, 2.2, 0.2, 5.0, wood, { x: -7.0, y: 0.5, z: -4.2 }, 'jetty');
  for (const z of [-6.4, -4.2, -2.0]) for (const dx of [-0.9, 0.9]) cylinder(root, 0.12, 0.12, 1.4, wood, { x: -7.0 + dx, y: 0.7, z }, 6, 'jetty-pile');
  for (const dx of [-0.9, 0.9]) bar(root, new THREE.Vector3(-7.0 + dx, 0.6, -4.8), new THREE.Vector3(-7.0 + dx, 3.4, -4.8), 0.07, steel, 5, 'crane-leg');
  box(root, 2.2, 0.14, 0.14, steel, { x: -7.0, y: 3.4, z: -4.8 }, 'crane-beam');
  bar(root, new THREE.Vector3(-7.0, 3.4, -4.8), new THREE.Vector3(-7.0, 1.4, -4.8), 0.02, steel, 3, 'crane-line');
  box(root, 0.3, 0.3, 0.3, yellow, { x: -7.0, y: 1.3, z: -4.8 }, 'crane-hook');
  // lamp and bollards
  cylinder(root, 0.06, 0.08, 3.4, steel, { x: 6.8, y: 1.7, z: 3.6 }, 6, 'lamp-post');
  box(root, 0.45, 0.14, 0.3, lamp, { x: 6.6, y: 3.45, z: 3.6 }, 'lamp-head');
  for (const x of [-7.4, 6.4, 7.6]) cylinder(root, 0.12, 0.12, 0.7, yellow, { x, y: 0.4, z: 0.2 }, 8, 'bollard');
  return root;
}
