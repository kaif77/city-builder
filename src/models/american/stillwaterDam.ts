// Stillwater Hydro Dam — American Hometown, utilities (power), 5×2 cells (40 × 16 m lot).
// A concrete gravity dam with a walkway crest and railing, five spillway piers with steel gates,
// a powerhouse at one end with penstock pipes, a transformer and a switch pole, reservoir water
// behind and a tailrace below. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  box,
  cylinder,
  doorUnit,
  mat,
  softBox,
  textures,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { concrete: '#c4c1b8', gate: '#c8453a', roof: '#4f5f52', water: '#4f8fb8' },
  { concrete: '#b3b8ba', gate: '#d9a43a', roof: '#5a5f66', water: '#5aa0b0' },
];

export function buildStillwaterDam(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-stillwater-dam';
  const c = VARIANTS[variant % VARIANTS.length];

  const concrete = mat(c.concrete, { map: textures.concrete(), roughness: 0.9 });
  const concreteDark = mat('#8e8d86', { roughness: 0.95 });
  const gate = mat(c.gate, { roughness: 0.5, metalness: 0.4 });
  const steel = mat('#8e959b', { roughness: 0.4, metalness: 0.7 });
  const dark = mat('#2f3338', { roughness: 0.7 });
  const water = mat(c.water, { roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.92 });
  const spill = mat('#e8f0f4', { roughness: 0.3, transparent: true, opacity: 0.85 });
  const grass = mat('#79a655', { roughness: 0.95 });
  const roofMat = mat(c.roof, { roughness: 0.8 });
  const wall = mat('#d8d2c4', { roughness: 0.8 });
  const glass = mat('#56738a', { roughness: 0.12, metalness: 0.25 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const door = mat('#5a6f8a', { roughness: 0.6 });
  const insul = mat('#d9d6d0', { roughness: 0.4 });
  const trafo = mat('#7e8a7a', { roughness: 0.6, metalness: 0.3 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const win: WindowStyle = { frame: steel, glass, sill: concrete };

  box(root, 39.8, 0.08, 15.8, grass, { y: 0.04 }, 'bank');
  box(root, 39.8, 0.3, 5.6, water, { y: 0.2, z: -5.1 }, 'reservoir');
  box(root, 30, 0.2, 5.4, water, { x: -4, y: 0.15, z: 5.2 }, 'tailrace');

  // dam body: sloped downstream face made from stacked, narrowing slabs
  const L = 31;
  const dx = -3.0;
  const layers = [
    { y: 0.9, d: 5.0, z: -1.5 },
    { y: 2.7, d: 4.0, z: -2.0 },
    { y: 4.5, d: 3.0, z: -2.5 },
    { y: 6.1, d: 2.2, z: -2.9 },
  ];
  for (const l of layers) softBox(root, L, 1.8, l.d, concrete, { x: dx, y: l.y, z: l.z }, 'dam-body', 0.04);
  box(root, L + 0.4, 0.35, 2.8, concrete, { x: dx, y: 7.15, z: -2.9 }, 'crest');
  // railing along the crest
  for (let x = dx - L / 2; x <= dx + L / 2; x += 1.6) {
    cylinder(root, 0.04, 0.04, 1.0, steel, { x, y: 7.8, z: -1.7 }, 5, 'rail-post');
    cylinder(root, 0.04, 0.04, 1.0, steel, { x, y: 7.8, z: -4.1 }, 5, 'rail-post');
  }
  bar(root, new THREE.Vector3(dx - L / 2, 8.2, -1.7), new THREE.Vector3(dx + L / 2, 8.2, -1.7), 0.04, steel, 4, 'rail');
  bar(root, new THREE.Vector3(dx - L / 2, 8.2, -4.1), new THREE.Vector3(dx + L / 2, 8.2, -4.1), 0.04, steel, 4, 'rail');

  // five spillway piers and steel gates on the upstream face, spill water on the downstream face
  for (let i = 0; i < 6; i += 1) {
    const px = dx - 12.5 + i * 5;
    box(root, 0.9, 5.2, 3.2, concrete, { x: px, y: 3.2, z: -4.8 }, 'spillway-pier');
  }
  for (let i = 0; i < 5; i += 1) {
    const px = dx - 10 + i * 5;
    box(root, 4.0, 3.0, 0.25, gate, { x: px, y: 3.4, z: -3.3 }, 'spillway-gate');
    for (const gy of [2.4, 3.4, 4.4]) box(root, 4.0, 0.12, 0.3, steel, { x: px, y: gy, z: -3.1 }, 'gate-rib');
    box(root, 0.3, 1.0, 0.3, steel, { x: px, y: 5.5, z: -3.9 }, 'gate-hoist');
    box(root, 3.4, 4.6, 0.12, spill, { x: px, y: 2.5, z: -0.2, rx: -0.55 }, 'spill-water');
  }

  // powerhouse at the right end, with three penstock pipes from the dam face
  const hx = 14.4;
  const hz = 1.2;
  box(root, 8.4, 0.5, 6.6, concreteDark, { x: hx, y: 0.25, z: hz }, 'foundation');
  softBox(root, 8.0, 5.4, 6.2, wall, { x: hx, y: 3.1, z: hz }, 'powerhouse', 0.04);
  box(root, 8.8, 0.35, 7.0, concrete, { x: hx, y: 5.95, z: hz }, 'cornice');
  box(root, 8.2, 0.1, 6.4, roofMat, { x: hx, y: 6.2, z: hz }, 'roof');
  const f = new THREE.Group();
  f.position.set(hx, 0, hz + 3.12);
  root.add(f);
  doorUnit(f, -1.6, 0.5, 1.1, 2.4, door, concrete);
  for (const wx of [0.8, 2.6]) windowUnit(f, wx, 3.2, 1.0, 1.4, { ...win, glass: glassLit });
  windowUnit(f, -1.6, 4.6, 1.2, 0.8, win);
  for (const [i, px] of [-2.4, 0, 2.4].entries()) {
    cylinder(root, 0.8, 0.8, 7.0, steel, { x: hx + px, y: 4.6 - i * 0.1, z: -2.2, rx: Math.PI / 2 + 0.3 }, 14, 'penstock');
    box(root, 0.3, 0.9, 0.3, dark, { x: hx + px, y: 5.4, z: -4.3 }, 'penstock-valve');
  }
  // transformer, insulators, switch pole in front of the powerhouse
  box(root, 2.4, 1.8, 1.8, trafo, { x: hx - 2.8, y: 1.0, z: 6.4 }, 'transformer');
  for (const k of [-0.7, 0, 0.7]) cylinder(root, 0.1, 0.14, 0.9, insul, { x: hx - 2.8 + k, y: 2.4, z: 6.4 }, 8, 'insulator');
  cylinder(root, 0.12, 0.16, 6.5, mat('#6b4a32'), { x: hx + 1.0, y: 3.25, z: 6.4 }, 8, 'switch-pole');
  box(root, 2.2, 0.1, 0.1, mat('#6b4a32'), { x: hx + 1.0, y: 6.2, z: 6.4 }, 'switch-arm');
  for (const k of [-0.9, 0.9]) cylinder(root, 0.07, 0.09, 0.3, insul, { x: hx + 1.0 + k, y: 6.4, z: 6.4 }, 6, 'insulator');
  bar(root, new THREE.Vector3(hx - 2.8, 2.9, 6.4), new THREE.Vector3(hx + 0.1, 6.3, 6.4), 0.02, steel, 3, 'wire');
  // lamps on the crest
  for (const lx of [-14, -4, 6]) {
    cylinder(root, 0.05, 0.07, 2.4, steel, { x: lx, y: 8.6, z: -2.9 }, 6, 'lamp-post');
    box(root, 0.4, 0.14, 0.3, lamp, { x: lx, y: 9.9, z: -2.9 }, 'lamp-head');
  }
  // access road slab at the front-left
  box(root, 12, 0.1, 3.0, mat('#55585c', { roughness: 0.95 }), { x: -13.5, y: 0.1, z: 6.2 }, 'access');
  return root;
}
