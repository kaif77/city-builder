// Gas Power Plant — American Hometown, utilities (power), 3×3 cells (24 × 24 m lot).
// Turbine hall, two exhaust stacks with light plumes, a cooling-fan deck, a fenced
// transformer yard, gas pipes and a power-line tower. Our own design. No text, no logos.
// +z faces the road.
import * as THREE from 'three';
import {
  bar,
  box,
  car,
  chainLinkFence,
  corrugated,
  cylinder,
  doorUnit,
  gableRoof,
  mat,
  smoke,
  softBox,
  streetLamp,
  textures,
  windowUnit,
} from '../kit';

export const VARIANTS = [
  { wall: '#b9bec3', accent: '#2f6fa8', car: '#c8302c' },
  { wall: '#c4c2b8', accent: '#3f7d4a', car: '#2f6fa8' },
];

export function buildGasPowerPlant(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-gas-power-plant';
  const c = VARIANTS[variant % VARIANTS.length];

  const wall = mat(c.wall, { map: corrugated(c.wall), roughness: 0.5, metalness: 0.5 });
  const roof = mat('#7d8288', { map: corrugated('#7d8288'), roughness: 0.55, metalness: 0.5 });
  const accent = mat(c.accent, { roughness: 0.45, metalness: 0.3 });
  const steel = mat('#8e959b', { roughness: 0.4, metalness: 0.7 });
  const dark = mat('#2b2f33', { roughness: 0.6, metalness: 0.3 });
  const yellow = mat('#e0b34a', { roughness: 0.5 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const gravel = mat('#a49c8e', { map: textures.gravel(), roughness: 1 });
  const porcelain = mat('#a8573a', { roughness: 0.4 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const beacon = mat('#ff3b30', { nightGlow: '#ff3b30' });

  box(root, 23.8, 0.06, 23.8, gravel, { y: 0.03 }, 'yard');
  box(root, 23.8, 0.08, 4.0, concrete, { y: 0.05, z: 9.9 }, 'apron');

  // turbine hall with an accent band and low gable roof
  const hW = 12;
  const hD = 8;
  const hx = -4.8;
  const hz = -6.4;
  const hH = 9;
  box(root, hW, hH, hD, wall, { x: hx, y: hH / 2, z: hz }, 'turbine-hall');
  box(root, hW + 0.1, 0.8, hD + 0.1, accent, { x: hx, y: hH - 1.2, z: hz }, 'band');
  gableRoof(root, { width: hW, depth: hD, eaveY: hH, rise: 1.2, overhang: 0.3, xc: hx, zc: hz, roof, ends: wall, trim: accent, gutters: false });
  const hf = new THREE.Group();
  hf.position.set(hx, 0, hz + hD / 2 + 0.01);
  root.add(hf);
  box(hf, 4.0, 5.0, 0.06, mat('#5d6066', { metalness: 0.4, roughness: 0.5 }), { x: -2.5, y: 2.5, z: 0.03 }, 'roll-up-door');
  doorUnit(hf, 2.5, 0, 1.0, 2.2, accent, dark);
  box(hf, hW - 1, 0.8, 0.05, glassLit, { y: 6.4, z: 0.03 }, 'glass');

  // heat-recovery boxes, duct, two stacks with plumes and beacons
  for (const x of [3.6, 8.2]) {
    box(root, 3.4, 11, 6.0, wall, { x, y: 5.5, z: hz }, 'hrsg');
    box(root, 3.5, 0.5, 6.1, accent, { x, y: 10.4, z: hz }, 'band');
    for (let y = 2; y < 10; y += 2.5) box(root, 3.5, 0.08, 0.08, steel, { x, y, z: hz + 3.04 }, 'rail');
    const sz = hz - 4.0;
    cylinder(root, 0.85, 1.0, 22, mat('#d6d9dc', { roughness: 0.5, metalness: 0.4 }), { x, y: 11, z: sz }, 14, 'stack');
    cylinder(root, 1.05, 1.05, 0.6, accent, { x, y: 20.5, z: sz }, 14, 'band', true);
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), beacon);
    light.position.set(x + 0.9, 21.8, sz);
    light.name = 'beacon';
    root.add(light);
    smoke(root, x, 22.4, sz, 0.8, -1);
  }
  box(root, 2.6, 2.4, 2.4, wall, { x: 1.1, y: 5.5, z: hz }, 'duct');

  // cooling-fan deck on legs
  const fx = -4.8;
  const fz = 2.2;
  box(root, 12, 0.4, 4.2, steel, { x: fx, y: 3.2, z: fz }, 'fan-deck');
  for (const dx of [-5.6, -1.9, 1.9, 5.6]) {
    for (const dz of [-1.9, 1.9]) cylinder(root, 0.12, 0.12, 3.0, steel, { x: fx + dx, y: 1.5, z: fz + dz }, 6, 'leg');
  }
  for (const dx of [-4.5, -1.5, 1.5, 4.5]) {
    cylinder(root, 1.35, 1.35, 1.2, wall, { x: fx + dx, y: 4.0, z: fz }, 16, 'fan-shroud', true);
    cylinder(root, 1.2, 1.2, 0.08, dark, { x: fx + dx, y: 4.3, z: fz }, 16, 'fan');
    box(root, 2.2, 0.06, 0.25, steel, { x: fx + dx, y: 4.36, z: fz, ry: dx }, 'fan-blade');
  }

  // fenced transformer yard with two transformers and a gantry
  const tx0 = 3.0;
  const tx1 = 11.6;
  const tz0 = -1.6;
  const tz1 = 6.8;
  chainLinkFence(root, [
    [tx0, tz0, tx1, tz0],
    [tx1, tz0, tx1, tz1],
    [tx1, tz1, tx0 + 2.0, tz1],
    [tx0, tz1, tx0, tz0],
  ], 2.2);
  for (const [x, z] of [[5.4, 1.2], [9.2, 1.2]] as [number, number][]) {
    softBox(root, 2.4, 2.2, 1.8, mat('#6f7a72', { roughness: 0.5, metalness: 0.4 }), { x, y: 1.1, z }, 'transformer', 0.05);
    for (let i = -2; i <= 2; i += 1) box(root, 0.06, 1.6, 2.0, steel, { x: x + i * 0.45, y: 1.0, z }, 'cooling-fin');
    for (const dx of [-0.7, 0, 0.7]) cylinder(root, 0.1, 0.14, 0.9, porcelain, { x: x + dx, y: 2.65, z: z - 0.3 }, 8, 'insulator');
  }
  for (const x of [4.0, 10.6]) bar(root, new THREE.Vector3(x, 0, 4.4), new THREE.Vector3(x, 6.5, 4.4), 0.12, steel, 6, 'gantry');
  bar(root, new THREE.Vector3(4.0, 6.5, 4.4), new THREE.Vector3(10.6, 6.5, 4.4), 0.1, steel, 6, 'gantry');
  for (const x of [5.4, 9.2]) bar(root, new THREE.Vector3(x, 2.9, 0.9), new THREE.Vector3(x, 6.4, 4.4), 0.03, dark, 3, 'cable');

  // lattice power-line tower at the front right, lines heading to the road
  const px = 8.2;
  const pz = 9.8;
  const pH = 15;
  const feet: [number, number][] = [[-1.1, -1.1], [1.1, -1.1], [1.1, 1.1], [-1.1, 1.1]];
  for (const [dx, dz] of feet) bar(root, new THREE.Vector3(px + dx, 0, pz + dz), new THREE.Vector3(px + dx * 0.25, pH, pz + dz * 0.25), 0.07, steel, 4, 'pylon-leg');
  for (let y = 2.5; y < pH - 1; y += 3) {
    const k = 1 - (y / pH) * 0.75;
    for (let i = 0; i < 4; i += 1) {
      const [ax, az] = feet[i];
      const [bx, bz] = feet[(i + 1) % 4];
      const k2 = 1 - ((y + 3) / pH) * 0.75;
      bar(root, new THREE.Vector3(px + ax * k, y, pz + az * k), new THREE.Vector3(px + bx * k2, y + 3, pz + bz * k2), 0.03, steel, 3, 'brace');
    }
  }
  for (const [y, w] of [[pH - 3, 3.2], [pH - 0.5, 2.4]] as [number, number][]) {
    box(root, w * 2, 0.25, 0.3, steel, { x: px, y, z: pz }, 'crossarm');
    for (const s of [-1, 1]) cylinder(root, 0.08, 0.08, 0.6, porcelain, { x: px + s * w, y: y - 0.4, z: pz }, 6, 'insulator');
  }
  for (const s of [-1, 1]) {
    bar(root, new THREE.Vector3(px + s * 3.2, pH - 3.6, pz), new THREE.Vector3(px + s * 3.0, pH - 4.2, 11.9), 0.03, dark, 3, 'cable');
    bar(root, new THREE.Vector3(px + s * 3.2, pH - 3.6, pz), new THREE.Vector3(10.6 - (s + 1) * 3.3, 6.4, 4.4), 0.03, dark, 3, 'cable');
  }

  // gas pipeline on supports from the left edge to the hall, metering skid
  for (const dz of [-0.3, 0.3]) bar(root, new THREE.Vector3(-11.9, 1.2, -0.8 + dz), new THREE.Vector3(hx - 1, 1.2, -0.8 + dz), 0.18, yellow, 8, 'pipe');
  bar(root, new THREE.Vector3(hx - 1, 1.2, -0.8), new THREE.Vector3(hx - 1, 1.2, hz + hD / 2), 0.2, yellow, 8, 'pipe');
  for (let x = -11; x < hx - 1; x += 2.5) box(root, 0.2, 1.0, 1.0, concrete, { x, y: 0.5, z: -0.8 }, 'pipe-support');
  softBox(root, 2.2, 1.4, 1.6, steel, { x: -9.0, y: 0.7, z: 1.4 }, 'metering-skid', 0.05);

  // office cabin, two cars, lamps
  softBox(root, 5.0, 3.0, 3.4, mat('#eceae4', { roughness: 0.6 }), { x: -8.8, y: 1.5, z: 7.0 }, 'office', 0.05);
  box(root, 5.2, 0.15, 3.6, roof, { x: -8.8, y: 3.07, z: 7.0 }, 'roof');
  const of = new THREE.Group();
  of.position.set(-8.8, 0, 8.71);
  root.add(of);
  doorUnit(of, 1.4, 0, 0.9, 2.1, accent, dark);
  windowUnit(of, -1.0, 1.6, 1.6, 1.0, { frame: dark, glass: glassLit, sill: dark });
  car(root, c.car, { x: -3.4, y: 0.06, z: 7.2 });
  car(root, '#e8e4da', { x: -0.6, y: 0.06, z: 7.2 });
  streetLamp(root, -11.0, 11.0, 1);
  streetLamp(root, 1.6, 11.0, -1);

  return root;
}
