// Timberline Forestry Plot — American Hometown, industry, 3×2 cells (24 × 16 m lot).
// A managed woodland: planted rows of tall conifers and a block of young seedlings, a logging
// track, a loading deck with stacked logs, a log truck, a ranger cabin and a small fire lookout
// tower. Our own design. No text, no logos. +z faces the road.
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
  { leaf: '#2f5a2c', leaf2: '#3c6e2e', cabin: '#8a5a3a', roof: '#4f5f52' },
  { leaf: '#3a6a45', leaf2: '#587a3a', cabin: '#6b4a32', roof: '#5a4636' },
];

export function buildTimberlinePlot(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-timberline-plot';
  const c = VARIANTS[variant % VARIANTS.length];

  const leafA = mat(c.leaf, { roughness: 0.9 });
  const leafB = mat(c.leaf2, { roughness: 0.9 });
  const bark = mat('#5a4636', { roughness: 0.95 });
  const logEnd = mat('#c9a76a', { roughness: 0.9 });
  const floor = mat('#6f7a45', { roughness: 1 });
  const track = mat('#a58a62', { roughness: 1 });
  const cabinMat = mat(c.cabin, { map: textures.clapboard(c.cabin), roughness: 0.85 });
  const roofMat = mat(c.roof, { roughness: 0.8 });
  const trim = mat('#e5dcc8', { roughness: 0.7 });
  const steel = mat('#8e959b', { roughness: 0.4, metalness: 0.7 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const door = mat('#5a3f2c', { roughness: 0.6 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const beacon = mat('#ff3b30', { nightGlow: '#ff3b30' });
  const dark = mat('#2f3338', { roughness: 0.7 });

  box(root, 23.8, 0.08, 15.8, floor, { y: 0.04 }, 'forest-floor');
  box(root, 23.8, 0.06, 3.0, track, { y: 0.1, z: 6.0 }, 'logging-track');
  box(root, 3.0, 0.06, 8.0, track, { x: -3.0, y: 0.1, z: 1.0 }, 'logging-track');

  const conifer = (x: number, z: number, s: number, mA: THREE.Material) => {
    cylinder(root, 0.12 * s, 0.18 * s, 1.2 * s, bark, { x, y: 0.6 * s, z }, 5, 'trunk');
    for (const [r, h, y] of [[1.15, 2.2, 1.9], [0.85, 1.9, 3.2], [0.55, 1.6, 4.3]] as [number, number, number][]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r * s, h * s, 7), mA);
      cone.position.set(x, y * s, z);
      cone.castShadow = true;
      cone.name = 'conifer';
      root.add(cone);
    }
  };
  // planted rows at the back and right
  for (let row = 0; row < 3; row += 1) {
    for (let k = 0; k < 8; k += 1) conifer(-10.2 + k * 2.4 + (row % 2) * 1.0, -6.6 + row * 2.2, 1.1 - (k % 3) * 0.08, (k + row) % 2 ? leafA : leafB);
  }
  for (let row = 0; row < 2; row += 1) for (let k = 0; k < 3; k += 1) conifer(8.2 + row * 2.4, -0.8 + k * 2.4, 0.9, (k + row) % 2 ? leafA : leafB);
  // seedlings
  for (let i = 0; i < 12; i += 1) {
    const sx = -10 + (i % 6) * 1.1;
    const sz = 0.4 + Math.floor(i / 6) * 1.1;
    cylinder(root, 0.03, 0.04, 0.3, bark, { x: sx, y: 0.17, z: sz }, 4, 'seedling');
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 5), leafB);
    cone.position.set(sx, 0.6, sz);
    cone.name = 'seedling';
    root.add(cone);
  }

  // log deck: stacked logs on bunks, with a log truck beside it
  for (const [i, lx] of [-3.6, -1.8].entries()) {
    for (const dz of [-1.2, 1.2]) box(root, 0.3, 0.5, 0.3, bark, { x: lx, y: 0.3, z: 3.0 + dz * 0 + (i ? 0 : 0) + dz }, 'bunk');
  }
  for (let layer = 0; layer < 3; layer += 1) {
    for (let k = 0; k < 4 - layer; k += 1) {
      const z = 3.0 - 1.0 + layer * 0.5 + k * 0.65;
      cylinder(root, 0.3, 0.3, 4.6, bark, { x: -2.7, y: 0.75 + layer * 0.5, z: z - 0.5, rz: Math.PI / 2 }, 7, 'log');
      cylinder(root, 0.28, 0.28, 0.05, logEnd, { x: -0.38, y: 0.75 + layer * 0.5, z: z - 0.5, rz: Math.PI / 2 }, 7, 'log-end');
    }
  }
  const t = new THREE.Group();
  t.position.set(5.0, 0.06, 4.6);
  t.rotation.y = Math.PI / 2;
  t.name = 'log-truck';
  root.add(t);
  box(t, 2.2, 1.3, 2.0, mat('#c8453a', { roughness: 0.5 }), { z: 3.0, y: 1.2 }, 'truck-cab');
  box(t, 2.2, 0.35, 6.5, dark, { z: -1.0, y: 0.7 }, 'truck-chassis');
  for (const z of [3.0, -2.0, -3.4]) for (const dx of [-1.0, 1.0]) cylinder(t, 0.42, 0.42, 0.3, dark, { x: dx, y: 0.42, z, rz: Math.PI / 2 }, 10, 'truck-wheel');
  for (let k = 0; k < 4; k += 1) cylinder(t, 0.3, 0.3, 4.6, bark, { x: -0.7 + k * 0.5, y: 1.2 + (k % 2) * 0.35, z: -1.4, rx: Math.PI / 2 }, 7, 'log');
  for (const z of [-3.2, 0.8]) bar(t, new THREE.Vector3(-1.0, 1.0, z), new THREE.Vector3(-1.0, 2.0, z), 0.05, steel, 4, 'stake');

  // ranger cabin and fire lookout tower
  const W = 4.2;
  const D = 3.4;
  const px = -8.6;
  const pz = 4.4;
  softBox(root, W, 2.6, D, cabinMat, { x: px, y: 1.5, z: pz }, 'cabin', 0.04);
  gableRoof(root, { width: W, depth: D, eaveY: 2.8, rise: 1.2, overhang: 0.35, zc: pz, xc: px, roof: roofMat, ends: cabinMat, trim });
  const cf = new THREE.Group();
  cf.position.set(px, 0.2, pz + D / 2 + 0.02);
  root.add(cf);
  doorUnit(cf, -0.9, 0, 0.9, 2.0, door, trim);
  windowUnit(cf, 0.9, 1.4, 0.9, 0.9, { frame: trim, glass: glassLit, sill: trim });
  box(root, 0.4, 0.05, 0.4, lamp, { x: px - 0.2, y: 2.4, z: pz + D / 2 + 0.3 }, 'wall-lamp');
  const lx = 10.2;
  const lz = 5.6;
  for (const [ax, az] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) bar(root, new THREE.Vector3(lx + ax * 1.3, 0.06, lz + az * 1.3), new THREE.Vector3(lx + ax * 0.7, 7.4, lz + az * 0.7), 0.08, steel, 5, 'tower-leg');
  for (const y of [2.0, 4.0, 6.0]) box(root, 1.9 - y * 0.08, 0.1, 1.9 - y * 0.08, steel, { x: lx, y, z: lz }, 'tower-landing');
  softBox(root, 1.8, 1.2, 1.8, cabinMat, { x: lx, y: 8.1, z: lz }, 'lookout-cab', 0.03);
  box(root, 2.2, 0.15, 2.2, roofMat, { x: lx, y: 8.8, z: lz }, 'lookout-roof');
  box(root, 1.5, 0.6, 0.05, glassLit, { x: lx, y: 8.2, z: lz + 0.92 }, 'lookout-glass');
  box(root, 0.25, 0.25, 0.25, beacon, { x: lx, y: 9.1, z: lz }, 'beacon');
  return root;
}
