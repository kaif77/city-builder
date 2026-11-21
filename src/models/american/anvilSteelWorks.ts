// Anvil Steel Works — American Hometown, industry, 4×3 cells (32 × 24 m lot).
// A steel mini-mill: an arc-furnace shed with a glowing charging door, a baghouse filter bank, a
// round cooling tower, a long rolling-mill shed with an overhead crane gantry, a scrap pile, a
// billet and beam yard, and a rail wagon. Distinct from the big Steel Mill. Our own design.
// No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  blob,
  box,
  corrugated,
  cylinder,
  doorUnit,
  mat,
  smoke,
  softBox,
  textures,
  truck,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { shed: '#8a8f94', furnace: '#a8432f', accent: '#d9a43a', beam: '#7a4a36' },
  { shed: '#7a8a82', furnace: '#5f636a', accent: '#c8453a', beam: '#5a6f8a' },
];

export function buildAnvilSteelWorks(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-anvil-steel-works';
  const c = VARIANTS[variant % VARIANTS.length];

  const shed = mat(c.shed, { map: corrugated(c.shed), roughness: 0.55, metalness: 0.4 });
  const furnaceMat = mat(c.furnace, { map: textures.brick(c.furnace) });
  const accent = mat(c.accent, { roughness: 0.5 });
  const beamMat = mat(c.beam, { roughness: 0.6, metalness: 0.5 });
  const steel = mat('#8e959b', { roughness: 0.4, metalness: 0.7 });
  const dark = mat('#2f3338', { roughness: 0.7 });
  const scrap = mat('#4a4846', { roughness: 1 });
  const rust = mat('#8a4a32', { roughness: 1 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const yard = mat('#8f8a7c', { roughness: 1 });
  const glow = mat('#ff8a2f', { nightGlow: '#ff8a2f', roughness: 0.4 });
  const glass = mat('#56738a', { roughness: 0.12, metalness: 0.25 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const door = mat('#5a6f8a', { roughness: 0.6 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const beacon = mat('#ff3b30', { nightGlow: '#ff3b30' });
  const white = mat('#e6e2d8', { roughness: 0.7 });
  const win: WindowStyle = { frame: steel, glass, sill: concrete };

  box(root, 31.8, 0.08, 23.8, yard, { y: 0.04 }, 'yard');
  box(root, 31.8, 0.06, 3.4, mat('#55585c', { roughness: 0.95 }), { y: 0.1, z: 10.1 }, 'road');

  // arc-furnace shed (tall) at the back-left, with a glowing charging door and a roof stack
  const fx = -8.4;
  const fz = -6.4;
  softBox(root, 9, 12, 8, furnaceMat, { x: fx, y: 6, z: fz }, 'furnace-shed', 0.05);
  box(root, 9.5, 0.5, 8.5, concrete, { x: fx, y: 12.25, z: fz }, 'cornice');
  box(root, 3.4, 3.6, 0.2, glow, { x: fx, y: 3.4, z: fz + 4.1 }, 'charging-door');
  box(root, 4.0, 0.3, 0.3, dark, { x: fx, y: 5.4, z: fz + 4.15 }, 'door-lintel');
  for (const dx of [-1.9, 1.9]) box(root, 0.3, 3.8, 0.3, dark, { x: fx + dx, y: 3.4, z: fz + 4.15 }, 'door-jamb');
  const ff = new THREE.Group();
  ff.position.set(fx, 0, fz + 4.02);
  root.add(ff);
  for (const dx of [-3.0, 3.0]) windowUnit(ff, dx, 8.6, 1.0, 1.4, dx > 0 ? { ...win, glass: glassLit } : win);
  box(root, 1.6, 1.0, 1.6, steel, { x: fx + 2.4, y: 13.0, z: fz - 1.4 }, 'roof-vent');
  smoke(root, fx + 2.4, 13.6, fz - 1.4, 0.7, 0.6);

  // baghouse: a bank of filter modules and a duct to the stack
  for (let k = 0; k < 4; k += 1) {
    box(root, 1.6, 4.6, 2.2, mat('#b9bec3', { roughness: 0.5, metalness: 0.5 }), { x: -13.4, y: 2.7, z: -10.0 + k * 2.4 }, 'baghouse-module');
    const hopper = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.1, 4), steel);
    hopper.rotation.set(Math.PI, Math.PI / 4, 0);
    hopper.position.set(-13.4, 0.56, -10.0 + k * 2.4);
    hopper.name = 'baghouse-hopper';
    root.add(hopper);
  }
  bar(root, new THREE.Vector3(-13.4, 5.2, -8.8), new THREE.Vector3(fx - 2.0, 11.2, fz), 0.3, steel, 8, 'duct');
  cylinder(root, 0.6, 0.8, 12, white, { x: -14.2, y: 6, z: -11.0 }, 12, 'stack');
  cylinder(root, 0.66, 0.66, 0.8, accent, { x: -14.2, y: 10.8, z: -11.0 }, 12, 'stack-band');
  box(root, 0.25, 0.25, 0.25, beacon, { x: -14.2, y: 12.2, z: -11.0 }, 'beacon');

  // round cooling tower at the back-centre
  const kx = 0.2;
  const kz = -8.6;
  cylinder(root, 2.5, 3.0, 6.4, concrete, { x: kx, y: 3.2, z: kz }, 20, 'cooling-tower');
  cylinder(root, 2.7, 2.5, 1.2, concrete, { x: kx, y: 7.0, z: kz }, 20, 'cooling-tower');
  smoke(root, kx, 7.6, kz, 0.7, 0.3);
  for (let y = 0.8; y < 3.0; y += 0.5) cylinder(root, 3.05, 3.05, 0.08, steel, { x: kx, y, z: kz }, 20, 'tower-louvre');

  // rolling-mill shed with an overhead crane gantry and rails
  const rx = 4.0;
  const rz = -1.2;
  softBox(root, 18, 6, 6.4, shed, { x: rx + 2.0, y: 3, z: rz }, 'rolling-mill', 0.04);
  box(root, 18.4, 0.4, 6.8, steel, { x: rx + 2.0, y: 6.2, z: rz }, 'cornice');
  for (let k = 0; k < 5; k += 1) box(root, 0.7, 0.4, 6.0, dark, { x: rx - 5.0 + k * 3.5, y: 6.6, z: rz }, 'roof-light');
  const rf = new THREE.Group();
  rf.position.set(rx + 2.0, 0, rz + 3.22);
  root.add(rf);
  for (const dx of [-6.0, -2.0, 2.0, 6.0]) windowUnit(rf, dx, 3.6, 1.2, 1.2, dx === 2.0 ? { ...win, glass: glassLit } : win);
  doorUnit(rf, 7.6, 0.0, 1.0, 2.2, door, steel);
  // crane gantry outside along the front of the yard
  for (const gx of [-5.0, 11.0]) for (const gz of [3.4, 6.6]) box(root, 0.3, 4.0, 0.3, steel, { x: gx, y: 2.0, z: gz }, 'gantry-leg');
  box(root, 0.3, 0.3, 3.4, steel, { x: -5.0, y: 4.1, z: 5.0 }, 'gantry-girder');
  box(root, 0.3, 0.3, 3.4, steel, { x: 11.0, y: 4.1, z: 5.0 }, 'gantry-girder');
  box(root, 16.4, 0.4, 0.4, accent, { x: 3.0, y: 4.35, z: 5.0 }, 'crane-bridge');
  bar(root, new THREE.Vector3(4.0, 4.1, 5.0), new THREE.Vector3(4.0, 2.2, 5.0), 0.03, dark, 3, 'crane-line');
  box(root, 0.4, 0.35, 0.4, accent, { x: 4.0, y: 2.0, z: 5.0 }, 'crane-hook');

  // scrap pile, billet stacks, beams, rail wagon and a truck
  blob(root, 2.6, scrap, { x: -12.6, y: 1.3, z: 3.6 }, 1, 0.5, 'scrap-pile');
  blob(root, 1.7, rust, { x: -10.0, y: 0.85, z: 4.6 }, 1, 0.5, 'scrap-pile');
  for (let layer = 0; layer < 4; layer += 1) {
    for (let k = 0; k < 5 - layer; k += 1) box(root, 3.6, 0.28, 0.28, beamMat, { x: 12.0, y: 0.25 + layer * 0.3, z: 3.4 + k * 0.32 + layer * 0.16 }, 'billet');
  }
  for (let k = 0; k < 6; k += 1) box(root, 0.5, 0.4, 3.4, steel, { x: 8.2 + k * 0.55, y: 0.25, z: 8.0 }, 'beam');
  box(root, 6.0, 0.1, 1.9, dark, { x: -6.0, y: 0.1, z: 8.0 }, 'rail');
  box(root, 5.0, 1.4, 1.8, rust, { x: -6.0, y: 1.0, z: 8.0 }, 'wagon');
  for (const dx of [-1.8, 1.8]) box(root, 1.0, 0.5, 2.0, steel, { x: -6.0 + dx, y: 0.4, z: 8.0 }, 'bogie');
  truck(root, '#2f6fa8', { x: 0.4, y: 0.06, z: 8.0, ry: Math.PI / 2 }, '#8a8a86');
  box(root, 0.4, 0.05, 0.4, lamp, { x: fx + 4.6, y: 4.0, z: fz + 4.3 }, 'wall-lamp');
  return root;
}
