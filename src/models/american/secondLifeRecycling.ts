// Second Life Recycling Centre — American Hometown, utilities (garbage), 3×2 cells (24 × 16 m lot).
// A sorting hall with a sawtooth roof and roll-up tipping doors, stacks of coloured bales, three
// colour-coded skips, glass bottle banks, a baler, a weighbridge, a small office and a truck.
// Our own design. No text, no logos, no symbols. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  box,
  corrugated,
  cylinder,
  doorUnit,
  mat,
  softBox,
  streetLamp,
  textures,
  truck,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { hall: '#6f8f6a', roof: '#d8d2c4', accent: '#2f7a8a', bale: ['#c8453a', '#d9a43a', '#2f6fa8', '#8a8a86'] },
  { hall: '#4f7a8a', roof: '#c9c4b6', accent: '#c8453a', bale: ['#d9a43a', '#6f8f6a', '#8a8a86', '#7a3f8a'] },
];

export function buildSecondLifeRecycling(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-second-life-recycling';
  const c = VARIANTS[variant % VARIANTS.length];

  const hall = mat(c.hall, { map: corrugated(c.hall), roughness: 0.55, metalness: 0.35 });
  const roofMat = mat(c.roof, { roughness: 0.6, metalness: 0.3 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const asphalt = mat('#55585c', { roughness: 0.95 });
  const steel = mat('#8e959b', { roughness: 0.4, metalness: 0.7 });
  const dark = mat('#2f3338', { roughness: 0.7 });
  const accent = mat(c.accent, { roughness: 0.5 });
  const glass = mat('#56738a', { roughness: 0.12, metalness: 0.25 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const door = mat('#d3d7db', { roughness: 0.5, metalness: 0.4 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const bales = c.bale.map((colour) => mat(colour, { roughness: 0.9 }));
  const win: WindowStyle = { frame: steel, glass, sill: concrete };

  box(root, 23.8, 0.06, 15.8, asphalt, { y: 0.03 }, 'yard');
  box(root, 23.8, 0.1, 2.0, concrete, { y: 0.07, z: 7.0 }, 'sidewalk');

  // sorting hall at the back with a sawtooth roof
  const hx = -3.0;
  const hz = -4.2;
  const W = 14;
  const D = 7;
  const H = 5.0;
  box(root, W + 0.3, 0.3, D + 0.3, concrete, { x: hx, y: 0.15, z: hz }, 'foundation');
  softBox(root, W, H, D, hall, { x: hx, y: H / 2 + 0.3, z: hz }, 'sorting-hall', 0.04);
  box(root, W + 0.3, 0.3, D + 0.3, roofMat, { x: hx, y: H + 0.45, z: hz }, 'cornice');
  for (let k = 0; k < 4; k += 1) {
    const sx = hx - W / 2 + 1.75 + k * 3.5;
    const tooth = box(root, 3.4, 0.14, D - 0.2, roofMat, { x: sx, y: H + 1.0, z: hz, rz: 0.5 }, 'sawtooth');
    tooth.castShadow = true;
    box(root, 0.12, 1.2, D - 0.2, glassLit, { x: sx - 1.6, y: H + 0.95, z: hz }, 'roof-glass');
  }
  // three roll-up tipping doors on the road side
  const f = new THREE.Group();
  f.position.set(hx, 0.3, hz + D / 2 + 0.02);
  root.add(f);
  for (const dx of [-4.2, 0, 4.2]) {
    box(f, 3.2, 3.4, 0.1, door, { x: dx, y: 1.7, z: 0.04 }, 'roll-up-door');
    for (let r = 0; r < 5; r += 1) box(f, 3.2, 0.04, 0.12, steel, { x: dx, y: 0.5 + r * 0.65, z: 0.1 }, 'door-seam');
    box(f, 3.6, 0.3, 0.2, accent, { x: dx, y: 3.55, z: 0.1 }, 'door-lintel');
  }
  windowUnit(f, -6.2, 2.4, 0.8, 1.0, win);
  windowUnit(f, 6.2, 2.4, 0.8, 1.0, win);

  // baler and conveyor at the left side, bale stacks in the yard
  box(root, 2.4, 2.0, 1.8, accent, { x: -10.0, y: 1.3, z: -3.0 }, 'baler');
  box(root, 0.5, 0.6, 1.6, steel, { x: -8.6, y: 1.5, z: -3.0 }, 'baler-ram');
  bar(root, new THREE.Vector3(-10.0, 2.3, -1.0), new THREE.Vector3(-7.2, 4.4, -2.6), 0.18, dark, 5, 'conveyor');
  for (const [x, z, n] of [[-10.0, 0.6, 3], [-7.0, 0.8, 2], [-6.0, 4.2, 2]] as [number, number, number][]) {
    for (let i = 0; i < n; i += 1) for (let j = 0; j <= (n - 1 - i); j += 1) {
      box(root, 1.2, 0.9, 1.0, bales[(i + j + Math.round(x)) & 3 ? (i + j) % 4 : 0], { x: x + (j - (n - 1 - i) / 2) * 1.3, y: 0.5 + i * 0.95, z }, 'bale');
    }
  }

  // three colour-coded skips and glass bottle banks on the right
  for (const [i, sx] of [6.0, 8.4, 10.8].entries()) {
    box(root, 2.0, 1.6, 1.6, bales[i], { x: sx, y: 0.9, z: -3.0 }, 'skip');
    box(root, 2.1, 0.12, 1.7, dark, { x: sx, y: 1.78, z: -3.0 }, 'skip-lip');
    box(root, 2.0, 0.08, 1.7, steel, { x: sx, y: 1.86, z: -3.0 }, 'skip-lid');
  }
  for (const [i, bx] of [7.0, 9.0, 11.0].entries()) {
    cylinder(root, 0.65, 0.65, 1.7, mat(['#3f7a4a', '#8a5a3a', '#9bb7c6'][i], { roughness: 0.4, metalness: 0.2 }), { x: bx, y: 0.95, z: 1.2 }, 12, 'bottle-bank');
    cylinder(root, 0.7, 0.55, 0.3, steel, { x: bx, y: 1.95, z: 1.2 }, 12, 'bottle-bank-cap');
    box(root, 0.5, 0.18, 0.08, dark, { x: bx, y: 1.3, z: 1.85 }, 'bottle-slot');
  }

  // weighbridge, small office and a truck on the apron
  box(root, 6.0, 0.12, 2.6, concrete, { x: -4.0, y: 0.1, z: 5.0 }, 'weighbridge');
  for (const dx of [-2.8, 2.8]) box(root, 0.25, 0.9, 0.25, steel, { x: -4.0 + dx, y: 0.5, z: 3.5 }, 'barrier-post');
  box(root, 2.6, 0.08, 0.1, mat('#d9a43a'), { x: -2.7, y: 1.0, z: 3.5 }, 'barrier-arm');
  softBox(root, 2.6, 2.4, 2.2, mat('#d8d2c4', { roughness: 0.8 }), { x: 6.6, y: 1.5, z: 4.6 }, 'office', 0.04);
  box(root, 3.0, 0.16, 2.6, roofMat, { x: 6.6, y: 2.78, z: 4.6 }, 'roof');
  const of = new THREE.Group();
  of.position.set(6.6, 0.3, 5.72);
  root.add(of);
  doorUnit(of, -0.6, 0, 0.8, 2.0, accent, steel);
  windowUnit(of, 0.7, 1.5, 0.7, 0.8, { ...win, glass: glassLit });
  truck(root, '#d9a43a', { x: -1.2, y: 0.06, z: 1.8, ry: Math.PI / 2 }, '#8a8a86');
  streetLamp(root, 3.0, 6.4, -1);
  box(root, 0.4, 0.05, 0.4, lamp, { x: hx - 7.0, y: 4.4, z: hz + D / 2 + 0.3 }, 'wall-lamp');
  return root;
}
