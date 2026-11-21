// Precinct Headquarters — American Hometown, services (police), 3×3 cells (24 × 24 m lot).
// A three-storey stone-and-brick headquarters with a taller glass entrance tower, a front plaza
// with two flagpoles, a garage wing, a radio mast and a fenced yard of patrol cars. Our own
// design. No text, no logos, no badges. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  box,
  chainLinkFence,
  cylinder,
  facadeBox,
  facadeTextures,
  flagpole,
  mat,
  parkingLines,
  patrolCar,
  softBox,
  streetLamp,
  textures,
  tree,
} from '../kit';

export const VARIANTS = [
  { wall: '#9b8a78', trim: '#e6e1d6', glass: '#4f6f86', stripe: '#24303c', flag: '#2f6fa8' },
  { wall: '#7d8794', trim: '#e9e6dd', glass: '#56738a', stripe: '#3f6b45', flag: '#7b2f2a' },
];

export function buildPrecinctHeadquarters(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-precinct-headquarters';
  const c = VARIANTS[variant % VARIANTS.length];

  const facade = facadeTextures(c.wall, c.trim, c.glass, 52 + variant, true);
  const wallMat = mat(c.wall, { map: facade.map, emissiveMap: facade.glow, nightGlow: '#ffffff', roughness: 0.85 });
  const stone = mat(c.trim, { roughness: 0.75 });
  const dark = mat('#2f3b4a', { roughness: 0.5, metalness: 0.3 });
  const glassLit = mat('#4f6f86', { roughness: 0.1, metalness: 0.3, nightGlow: '#e8f2ff' });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const asphalt = mat('#55585c', { roughness: 0.95 });
  const roofTar = mat('#4a4846', { roughness: 0.95 });
  const steel = mat('#9aa0a6', { roughness: 0.35, metalness: 0.7 });
  const lamp = mat('#ffffff', { nightGlow: '#e8f2ff' });

  box(root, 23.8, 0.06, 23.8, asphalt, { y: 0.03 }, 'yard');
  box(root, 23.8, 0.1, 3.0, concrete, { y: 0.07, z: 10.2 }, 'sidewalk');

  // main block
  const W = 15;
  const D = 8;
  const xc = -3.2;
  const zc = -5.5;
  const floorH = 3.4;
  const top = floorH * 3 + 0.5;
  box(root, W + 0.3, 0.5, D + 0.3, stone, { x: xc, y: 0.25, z: zc }, 'foundation');
  facadeBox(root, W, top - 0.5, D, wallMat, { x: xc, y: (top + 0.5) / 2, z: zc }, W / 4, floorH, 'facade');
  box(root, W + 0.6, 0.45, D + 0.6, stone, { x: xc, y: top + 0.22, z: zc }, 'cornice');
  box(root, W - 0.4, 0.06, D - 0.4, roofTar, { x: xc, y: top + 0.46, z: zc }, 'roof');
  for (const s of [-1, 1]) {
    box(root, W, 0.6, 0.2, stone, { x: xc, y: top + 0.8, z: zc + s * (D / 2 - 0.1) }, 'parapet');
    box(root, 0.2, 0.6, D, stone, { x: xc + s * (W / 2 - 0.1), y: top + 0.8, z: zc }, 'parapet');
  }
  box(root, 2.4, 1.1, 1.8, mat('#b9bec3', { metalness: 0.4, roughness: 0.5 }), { x: xc - 4, y: top + 1.1, z: zc - 1 }, 'ac-unit');

  // entrance tower in the middle: taller, stone-framed glass, canopy, steps
  const ex = xc;
  const ez = zc + D / 2 + 0.7;
  const eh = top + 2.6;
  softBox(root, 5.2, eh, 1.8, stone, { x: ex, y: eh / 2, z: ez }, 'entrance', 0.05);
  box(root, 3.6, 4.2, 0.12, glassLit, { x: ex, y: 2.6, z: ez + 0.92 }, 'entrance-glass');
  for (const dx of [-1.2, 0, 1.2]) box(root, 0.12, 4.2, 0.18, dark, { x: ex + dx, y: 2.6, z: ez + 0.96 }, 'mullion');
  box(root, 3.6, 4.0, 0.12, glassLit, { x: ex, y: 8.0, z: ez + 0.92 }, 'tower-glass');
  for (const dx of [-1.2, 0, 1.2]) box(root, 0.12, 4.0, 0.18, dark, { x: ex + dx, y: 8.0, z: ez + 0.96 }, 'mullion');
  box(root, 5.6, 0.4, 2.2, stone, { x: ex, y: eh + 0.2, z: ez }, 'cornice');
  softBox(root, 6.2, 0.3, 3.0, dark, { x: ex, y: 4.9, z: ez + 1.6 }, 'canopy', 0.04);
  for (const dx of [-2.7, 2.7]) cylinder(root, 0.12, 0.12, 4.7, steel, { x: ex + dx, y: 2.4, z: ez + 2.9 }, 8, 'post');
  for (const dx of [-1.2, 1.2]) box(root, 0.5, 0.05, 0.5, lamp, { x: ex + dx, y: 4.72, z: ez + 1.7 }, 'porch-light');
  for (let i = 0; i < 3; i += 1) box(root, 6.4 + i * 0.6, 0.16 + i * 0, 0.5, concrete, { x: ex, y: 0.08 + 0.0, z: ez + 1.1 + i * 0.5 + 0.9 }, 'step');
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), mat('#2f7dff', { nightGlow: '#2f7dff' }));
  beacon.position.set(ex, eh + 0.75, ez);
  beacon.name = 'beacon';
  root.add(beacon);

  // garage wing on the left: three roll-up doors facing the road
  const gx = -8.4;
  const gz = -1.5;
  softBox(root, 7, 4.4, 5, stone, { x: gx, y: 2.2, z: gz }, 'garage-wing', 0.05);
  box(root, 7.4, 0.35, 5.4, dark, { x: gx, y: 4.55, z: gz }, 'cornice');
  box(root, 6.6, 0.06, 4.6, roofTar, { x: gx, y: 4.76, z: gz }, 'roof');
  for (const dx of [-2.2, 0, 2.2]) {
    box(root, 1.9, 2.8, 0.08, mat('#d3d7db', { roughness: 0.5, metalness: 0.4 }), { x: gx + dx, y: 1.4, z: gz + 2.54 }, 'roll-up-door');
    for (let r = 0; r < 2; r += 1) box(root, 1.9, 0.04, 0.1, steel, { x: gx + dx, y: 1.0 + r * 1.0, z: gz + 2.56 }, 'door-seam');
    box(root, 2.3, 0.2, 0.2, dark, { x: gx + dx, y: 2.9, z: gz + 2.55 }, 'lintel');
  }
  patrolCar(root, { x: gx - 1.0, y: 0.06, z: gz + 5.6, ry: 0 }, c.stripe);

  // radio mast at the back-left
  const mx = -10.0;
  const mz = -10.2;
  const mastH = 17;
  for (const [dx, dz] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
    bar(root, new THREE.Vector3(mx + dx, 0, mz + dz), new THREE.Vector3(mx + dx * 0.3, mastH, mz + dz * 0.3), 0.05, steel, 4, 'leg');
  }
  for (let y = 2; y < mastH; y += 3) {
    const k = 1 - (y / mastH) * 0.7;
    bar(root, new THREE.Vector3(mx - 0.5 * k, y, mz - 0.5 * k), new THREE.Vector3(mx + 0.5 * k, y + 3, mz + 0.5 * k), 0.025, steel, 3, 'brace');
  }
  cylinder(root, 0.03, 0.03, 3, steel, { x: mx, y: mastH + 1.5, z: mz }, 4, 'antenna');
  const red = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), mat('#ff3b30', { nightGlow: '#ff3b30' }));
  red.position.set(mx, mastH + 3.1, mz);
  red.name = 'beacon';
  root.add(red);

  // fenced yard on the right with patrol cars
  const yx0 = 5.0;
  const yx1 = 10.8;
  const yz0 = -11.4;
  const yz1 = 3.0;
  chainLinkFence(root, [
    [yx0, yz1, yx0, yz0],
    [yx0, yz0, yx1, yz0],
    [yx1, yz0, yx1, yz1],
    [yx1, yz1, yx0 + 3.0, yz1],
  ], 2.2);
  patrolCar(root, { x: 7.2, y: 0.06, z: -8.0 }, c.stripe);
  patrolCar(root, { x: 9.8, y: 0.06, z: -4.0 }, c.stripe);
  parkingLines(root, 5.8, 10.8, -4.4, 12.0, 2.5);

  // plaza: two flagpoles, lamp, trees
  flagpole(root, -6.4, 8.2, 8.2, c.flag);
  flagpole(root, 0.2, 8.2, 8.2, '#d8dde2');
  streetLamp(root, 4.0, 9.0, -1);
  tree(root, -9.8, 9.0, 0.7);
  tree(root, 9.6, 8.8, 0.75);
  return root;
}
