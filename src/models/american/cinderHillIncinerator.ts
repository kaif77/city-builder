// Cinder Hill Waste-to-Energy Plant — American Hometown, utilities (garbage), 3×3 cells (24 × 24 m lot).
// A tipping hall with a ramp and bay doors, a taller boiler house, a flue-gas treatment train,
// one tall stack with a steam plume, a turbine shed, a weighbridge, a transformer and trucks.
// Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  box,
  corrugated,
  cylinder,
  mat,
  smoke,
  softBox,
  streetLamp,
  textures,
  truck,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { hall: '#8a8f94', boiler: '#a8432f', band: '#d9a43a', stack: '#e6e2d8' },
  { hall: '#7a8a82', boiler: '#5f636a', band: '#c8453a', stack: '#ddd8cc' },
];

export function buildCinderHillIncinerator(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-cinder-hill-incinerator';
  const c = VARIANTS[variant % VARIANTS.length];

  const hall = mat(c.hall, { map: corrugated(c.hall), roughness: 0.55, metalness: 0.35 });
  const boilerMat = mat(c.boiler, { map: textures.brick(c.boiler) });
  const stackMat = mat(c.stack, { roughness: 0.7 });
  const band = mat(c.band, { roughness: 0.5 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const asphalt = mat('#55585c', { roughness: 0.95 });
  const steel = mat('#8e959b', { roughness: 0.4, metalness: 0.7 });
  const dark = mat('#2f3338', { roughness: 0.7 });
  const door = mat('#d3d7db', { roughness: 0.5, metalness: 0.4 });
  const glass = mat('#56738a', { roughness: 0.12, metalness: 0.25 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const trafo = mat('#7e8a7a', { roughness: 0.6, metalness: 0.3 });
  const insul = mat('#d9d6d0', { roughness: 0.4 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const beacon = mat('#ff3b30', { nightGlow: '#ff3b30' });
  const win: WindowStyle = { frame: steel, glass, sill: concrete };

  box(root, 23.8, 0.06, 23.8, asphalt, { y: 0.03 }, 'yard');
  box(root, 23.8, 0.1, 2.4, concrete, { y: 0.07, z: 10.6 }, 'sidewalk');

  // tipping hall at the front-left with a ramp and bay doors
  const tx = -5.4;
  const tz = 1.6;
  softBox(root, 11, 8, 9, hall, { x: tx, y: 4, z: tz }, 'tipping-hall', 0.05);
  box(root, 11.5, 0.4, 9.5, concrete, { x: tx, y: 8.2, z: tz }, 'cornice');
  box(root, 10.4, 0.12, 8.4, dark, { x: tx, y: 8.46, z: tz }, 'roof');
  const f = new THREE.Group();
  f.position.set(tx, 0, tz + 4.52);
  root.add(f);
  for (const dx of [-3.0, 0.0, 3.0]) {
    box(f, 2.8, 4.4, 0.1, door, { x: dx, y: 2.3, z: 0.04 }, 'bay-door');
    for (let r = 0; r < 5; r += 1) box(f, 2.8, 0.04, 0.12, steel, { x: dx, y: 0.6 + r * 0.8, z: 0.1 }, 'door-seam');
    box(f, 3.2, 0.3, 0.2, band, { x: dx, y: 4.7, z: 0.1 }, 'door-lintel');
  }
  windowUnit(f, -4.6, 6.4, 1.0, 0.9, { ...win, glass: glassLit });
  windowUnit(f, 4.6, 6.4, 1.0, 0.9, win);
  const ramp = box(root, 9.4, 0.2, 4.6, concrete, { x: tx, y: 0.5, z: tz + 6.9, rx: -0.12 }, 'ramp');
  ramp.castShadow = true;

  // boiler house behind and to the right, taller, brick, with a band
  const bx = 3.4;
  const bz = -4.4;
  softBox(root, 9, 14, 8, boilerMat, { x: bx, y: 7, z: bz }, 'boiler-house', 0.05);
  box(root, 9.5, 0.5, 8.5, concrete, { x: bx, y: 14.25, z: bz }, 'cornice');
  for (const y of [4.0, 8.4, 12.2]) box(root, 9.1, 0.2, 8.1, concrete, { x: bx, y: y - 0.8, z: bz }, 'belt');
  const bf = new THREE.Group();
  bf.position.set(bx, 0, bz + 4.02);
  root.add(bf);
  for (const y of [3.2, 7.2, 11.0]) for (const dx of [-2.8, 0, 2.8]) windowUnit(bf, dx, y, 0.9, 1.3, y === 7.2 ? { ...win, glass: glassLit } : win);

  // flue-gas train: three vessels in a row and a duct to the stack
  for (const [i, vz] of [-0.6, 2.6, 5.8].entries()) {
    cylinder(root, 1.1, 1.1, 5.4, hall, { x: 10.0, y: 2.9, z: vz - 6.0 }, 14, 'flue-vessel');
    cylinder(root, 1.15, 1.15, 0.4, band, { x: 10.0, y: 5.6 - i * 0, z: vz - 6.0 }, 14, 'vessel-band');
  }
  box(root, 1.0, 1.0, 12.2, steel, { x: 10.0, y: 6.3, z: -3.4 }, 'duct');
  // stack
  const sx = 8.4;
  const sz = -10.0;
  cylinder(root, 1.0, 1.6, 24, stackMat, { x: sx, y: 12, z: sz }, 16, 'stack');
  for (const y of [21.6, 18.2]) cylinder(root, 1.12, 1.12, 1.0, band, { x: sx, y, z: sz }, 16, 'stack-band');
  box(root, 0.3, 0.3, 0.3, beacon, { x: sx, y: 24.4, z: sz }, 'beacon');
  smoke(root, sx, 24.4, sz, 0.8, 0.5);

  // turbine shed beside the hall, transformer, weighbridge, trucks
  softBox(root, 6, 5, 6, hall, { x: -8.4, y: 2.5, z: -7.6 }, 'turbine-shed', 0.05);
  box(root, 6.4, 0.3, 6.4, concrete, { x: -8.4, y: 5.15, z: -7.6 }, 'cornice');
  box(root, 2.4, 1.8, 1.8, trafo, { x: 1.0, y: 1.0, z: 9.0 + 0.0 }, 'transformer');
  for (const k of [-0.7, 0, 0.7]) cylinder(root, 0.1, 0.14, 0.9, insul, { x: 1.0 + k, y: 2.4, z: 9.0 }, 8, 'insulator');
  box(root, 5.0, 0.12, 2.6, concrete, { x: 5.6, y: 0.1, z: 7.4 }, 'weighbridge');
  for (const dx of [-2.4, 2.4]) bar(root, new THREE.Vector3(5.6 + dx, 0.12, 6.0), new THREE.Vector3(5.6 + dx, 1.0, 6.0), 0.1, steel, 5, 'barrier-post');
  truck(root, '#a8432f', { x: tx - 2.5, y: 0.06, z: 8.2, ry: 0.0 }, '#8a8a86');
  truck(root, '#2f6fa8', { x: 7.6, y: 0.06, z: 8.4, ry: Math.PI }, '#8a8a86');
  streetLamp(root, -10.8, 9.4, 1);
  box(root, 0.4, 0.05, 0.4, lamp, { x: tx + 5.2, y: 5.5, z: tz + 4.8 }, 'wall-lamp');
  return root;
}
