// Iron Ridge Coal Plant — American Hometown, utilities (power), 4×3 cells (32 × 24 m lot).
// A tall boiler house and a lower turbine hall in brick and steel cladding, two banded smoke
// stacks with plumes, a coal heap with a conveyor gantry into the boiler house, a coal wagon
// siding, a transformer yard and a lattice pylon. Our own design. No text, no logos.
// +z faces the road.
import * as THREE from 'three';
import {
  bar,
  blob,
  box,
  corrugated,
  cylinder,
  mat,
  smoke,
  softBox,
  textures,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { brick: '#7a5446', clad: '#8e969c', band: '#c8453a', accent: '#d9a43a' },
  { brick: '#5f636a', clad: '#a7a89c', band: '#2f6fa8', accent: '#c8453a' },
];

export function buildIronRidgeCoalPlant(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-iron-ridge-coal-plant';
  const c = VARIANTS[variant % VARIANTS.length];

  const brick = mat(c.brick, { map: textures.brick(c.brick) });
  const clad = mat(c.clad, { map: corrugated(c.clad), roughness: 0.55, metalness: 0.4 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const asphalt = mat('#55585c', { roughness: 0.95 });
  const steel = mat('#8e959b', { roughness: 0.4, metalness: 0.7 });
  const dark = mat('#2f3338', { roughness: 0.7, metalness: 0.2 });
  const coal = mat('#26272a', { roughness: 1 });
  const band = mat(c.band, { roughness: 0.6 });
  const white = mat('#e6e2d8', { roughness: 0.7 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const glass = mat('#56738a', { roughness: 0.12, metalness: 0.25 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const beacon = mat('#ff3b30', { nightGlow: '#ff3b30' });
  const insul = mat('#d9d6d0', { roughness: 0.4 });
  const trafo = mat('#7e8a7a', { roughness: 0.6, metalness: 0.3 });
  const win: WindowStyle = { frame: steel, glass, sill: steel };

  box(root, 31.8, 0.06, 23.8, asphalt, { y: 0.03 }, 'yard');

  // boiler house (tall) and turbine hall (lower) side by side at the back
  const bx = -2.0;
  const bz = -4.2;
  softBox(root, 10, 14, 8, brick, { x: bx, y: 7, z: bz }, 'boiler-house', 0.05);
  box(root, 10.6, 0.5, 8.6, concrete, { x: bx, y: 14.25, z: bz }, 'cornice');
  box(root, 9.6, 0.1, 7.6, dark, { x: bx, y: 14.55, z: bz }, 'roof');
  for (const y of [3.6, 7.6, 11.4]) {
    box(root, 10.1, 0.22, 8.1, concrete, { x: bx, y: y - 1.0, z: bz }, 'belt');
  }
  const bf = new THREE.Group();
  bf.position.set(bx, 0, bz + 4.02);
  root.add(bf);
  for (const [i, y] of [3.0, 6.8, 10.6].entries()) {
    for (const dx of [-3.2, -1.1, 1.1, 3.2]) windowUnit(bf, dx, y, 0.9, 1.4, i === 1 && dx > 0 ? { ...win, glass: glassLit } : win);
  }
  const tx = 11.0;
  softBox(root, 11, 8, 9, clad, { x: tx - 1.4, y: 4, z: bz }, 'turbine-hall', 0.05);
  box(root, 11.4, 0.4, 9.4, steel, { x: tx - 1.4, y: 8.2, z: bz }, 'cornice');
  for (let k = 0; k < 4; k += 1) box(root, 0.9, 0.5, 8.0, dark, { x: tx - 5.4 + k * 2.6, y: 8.65, z: bz }, 'roof-light');
  const tf = new THREE.Group();
  tf.position.set(tx - 1.4, 0, bz + 4.52);
  root.add(tf);
  for (const dx of [-3.6, -1.2, 1.2, 3.6]) windowUnit(tf, dx, 5.4, 1.2, 1.8, dx > 0 ? { ...win, glass: glassLit } : win);
  box(root, 3.6, 3.6, 0.1, steel, { x: tx - 1.4, y: 1.8, z: bz + 4.52 }, 'roll-up-door');

  // two banded smoke stacks behind the boiler house, with plumes
  for (const [i, sx] of [-5.6, 2.2].entries()) {
    const h = 26;
    cylinder(root, 1.1, 1.7, h, white, { x: sx, y: h / 2, z: bz - 5.2 }, 16, 'stack');
    for (const y of [h - 2.2, h - 5.6]) cylinder(root, 1.15 + (h - y) * 0.003, 1.15 + (h - y) * 0.003, 1.2, band, { x: sx, y, z: bz - 5.2 }, 16, 'stack-band');
    cylinder(root, 1.3, 1.1, 0.4, dark, { x: sx, y: h + 0.1, z: bz - 5.2 }, 16, 'stack-rim');
    smoke(root, sx, h + 0.4, bz - 5.2, 1.0 + i * 0.1, 1);
  }
  // flue duct between boiler house and stacks
  box(root, 8.6, 1.4, 1.4, steel, { x: bx - 1.6, y: 12.4, z: bz - 4.4 }, 'flue');

  // coal heap, conveyor gantry into the boiler house, and a wagon siding at the left
  blob(root, 4.6, coal, { x: -11.0, y: 2.3, z: -4.0 }, 1, 0.5, 'coal-pile');
  blob(root, 3.4, coal, { x: -12.4, y: 1.55, z: -1.0 }, 1, 0.45, 'coal-pile');
  box(root, 1.2, 0.18, 12.6, dark, { x: -6.6, y: 4.2, z: -2.6, rx: 0 }, 'conveyor');
  box(root, 1.5, 1.0, 1.5, steel, { x: -6.6, y: 4.9, z: -8.2 }, 'conveyor-hood');
  for (const z of [3.6, -3.0, -9.0]) {
    for (const dx of [-0.6, 0.6]) bar(root, new THREE.Vector3(-6.6 + dx, 0, z), new THREE.Vector3(-6.6 + dx, 4.2, z), 0.07, steel, 5, 'conveyor-leg');
  }
  // rail siding with two coal wagons
  box(root, 25, 0.1, 1.9, dark, { x: -3.0, y: 0.1, z: 9.4 }, 'rail');
  for (const dz of [-0.7, 0.7]) box(root, 25, 0.12, 0.1, steel, { x: -3.0, y: 0.2, z: 9.4 + dz }, 'rail');
  for (const wx of [-9.0, -3.0]) {
    box(root, 5.2, 1.8, 2.0, dark, { x: wx, y: 1.6, z: 9.4 }, 'wagon');
    blob(root, 1.8, coal, { x: wx, y: 2.5, z: 9.4 }, 1, 0.4, 'wagon-coal');
    for (const dx of [-1.8, 1.8]) box(root, 1.0, 0.5, 2.2, steel, { x: wx + dx, y: 0.5, z: 9.4 }, 'bogie');
  }

  // transformer yard on the right with a lattice pylon
  box(root, 6.6, 0.12, 5.0, concrete, { x: 11.4, y: 0.1, z: 6.4 }, 'trafo-pad');
  for (const dx of [-2, 2]) {
    box(root, 2.0, 1.8, 1.8, trafo, { x: 11.4 + dx, y: 1.0, z: 6.4 }, 'transformer');
    for (const k of [-0.6, 0, 0.6]) cylinder(root, 0.1, 0.14, 0.8, insul, { x: 11.4 + dx + k, y: 2.3, z: 6.4 }, 8, 'insulator');
  }
  const px = 12.6;
  const pz = 1.0;
  const pH = 14;
  for (const [ax, az] of [[-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]]) {
    bar(root, new THREE.Vector3(px + ax, 0, pz + az), new THREE.Vector3(px + ax * 0.25, pH, pz + az * 0.25), 0.06, steel, 4, 'pylon-leg');
  }
  for (let y = 1.5; y < pH - 1; y += 3) bar(root, new THREE.Vector3(px - 0.8 * (1 - y / pH), y, pz), new THREE.Vector3(px + 0.8 * (1 - y / pH), y + 3, pz), 0.03, steel, 3, 'pylon-brace');
  box(root, 5.0, 0.15, 0.15, steel, { x: px, y: pH - 1.0, z: pz }, 'pylon-arm');
  box(root, 4.0, 0.15, 0.15, steel, { x: px, y: pH - 3.4, z: pz }, 'pylon-arm');
  for (const dx of [-2.2, 2.2]) cylinder(root, 0.1, 0.12, 0.7, insul, { x: px + dx, y: pH - 1.5, z: pz }, 6, 'insulator');
  box(root, 0.25, 0.25, 0.25, beacon, { x: px, y: pH + 0.2, z: pz }, 'beacon');
  // site lamps
  for (const [x, z] of [[-3, 10.8], [4, 10.8]]) {
    cylinder(root, 0.07, 0.1, 4.2, steel, { x, y: 2.1, z }, 6, 'lamp-post');
    box(root, 0.5, 0.14, 0.3, lamp, { x, y: 4.3, z }, 'lamp-head');
  }
  return root;
}
