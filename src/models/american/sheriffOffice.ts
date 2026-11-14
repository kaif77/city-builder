// Sheriff's Office — American Hometown, services (police), 3×2 cells (24 × 16 m lot).
// Low brick office with a flat-roofed entrance, flagpole, radio mast and a fenced vehicle
// yard with patrol cars. Our own design. No text, no logos, no badges. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  blob,
  box,
  chainLinkFence,
  cylinder,
  doorUnit,
  flagpole,
  mat,
  parkingLines,
  patrolCar,
  softBox,
  streetLamp,
  textures,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { brick: '#b8875a', stone: '#e2d8c3', trim: '#2f3b4a', flag: '#2f6fa8', stripe: '#24303c' },
  { brick: '#8d8f93', stone: '#e6e1d6', trim: '#3f4a3c', flag: '#7b2f2a', stripe: '#3f6b45' },
];

export function buildSheriffOffice(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-sheriff-office';
  const c = VARIANTS[variant % VARIANTS.length];

  const brick = mat(c.brick, { map: textures.brick(c.brick) });
  const stone = mat(c.stone, { roughness: 0.75 });
  const trim = mat(c.trim, { roughness: 0.5, metalness: 0.3 });
  const glass = mat('#4f6f86', { roughness: 0.1, metalness: 0.3 });
  const glassLit = mat('#4f6f86', { roughness: 0.1, metalness: 0.3, nightGlow: '#e8f2ff' });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const asphalt = mat('#55585c', { roughness: 0.95 });
  const roofTar = mat('#4a4846', { roughness: 0.95 });
  const steel = mat('#9aa0a6', { roughness: 0.35, metalness: 0.7 });
  const leafDark = mat('#3c6e2e', { roughness: 0.9 });
  const lamp = mat('#ffffff', { nightGlow: '#e8f2ff' });

  const W = 13;
  const D = 8;
  const xc = -4.6;
  const front = 1.8;
  const zc = front - D / 2;
  const H = 4.4;

  box(root, 23.8, 0.06, 15.8, asphalt, { y: 0.03 }, 'yard');
  box(root, W + 0.1, 0.5, D + 0.1, stone, { x: xc, y: 0.25, z: zc }, 'foundation');
  softBox(root, W, H, D, brick, { x: xc, y: H / 2, z: zc }, 'walls', 0.04);
  box(root, W + 0.4, 0.5, D + 0.4, stone, { x: xc, y: H + 0.25, z: zc }, 'cornice');
  box(root, W - 0.3, 0.05, D - 0.3, roofTar, { x: xc, y: H + 0.52, z: zc }, 'roof');
  box(root, 2.0, 1.0, 1.4, mat('#b9bec3', { metalness: 0.4, roughness: 0.5 }), { x: xc + 3.5, y: H + 1.0, z: zc - 1.5 }, 'ac-unit');

  // front: stone entrance block with a flat canopy, window band either side
  const f = new THREE.Group();
  f.position.set(xc, 0, front + 0.01);
  root.add(f);
  const win: WindowStyle = { frame: trim, glass, sill: stone };
  for (const dx of [-4.8, -3.0, 3.0, 4.8]) windowUnit(f, dx, 2.3, 1.4, 1.6, dx === 3.0 ? { ...win, glass: glassLit } : win);
  box(root, 4.0, H + 0.9, 0.8, stone, { x: xc, y: (H + 0.9) / 2, z: front + 0.3 }, 'entrance');
  const ef = new THREE.Group();
  ef.position.set(xc, 0, front + 0.71);
  root.add(ef);
  doorUnit(ef, -0.55, 0.5, 1.0, 2.4, glassLit, trim);
  doorUnit(ef, 0.55, 0.5, 1.0, 2.4, glassLit, trim);
  box(root, 3.0, 0.5, 0.05, trim, { x: xc, y: H - 0.3, z: front + 0.72 }, 'sign-panel');
  softBox(root, 5.6, 0.3, 2.6, trim, { x: xc, y: 3.4, z: front + 1.9 }, 'canopy', 0.05);
  for (const dx of [-2.5, 2.5]) cylinder(root, 0.1, 0.1, 3.3, steel, { x: xc + dx, y: 1.75, z: front + 3.0 }, 8, 'post');
  for (const dx of [-1.2, 1.2]) box(root, 0.5, 0.05, 0.5, lamp, { x: xc + dx, y: 3.24, z: front + 2.0 }, 'porch-light');
  for (let i = 0; i < 2; i += 1) box(root, 5.0 - i * 0.6, 0.5 - i * 0.25, 0.4, concrete, { x: xc, y: (0.5 - i * 0.25) / 2, z: front + 0.9 + i * 0.4 }, 'step');

  // side and back windows
  for (const side of [-1, 1]) {
    const s = new THREE.Group();
    s.position.set(xc + (side * W) / 2 + side * 0.01, 0, zc);
    s.rotation.y = (side * Math.PI) / 2;
    root.add(s);
    for (const u of [-2.2, 2.2]) windowUnit(s, u, 2.3, 1.2, 1.4, win);
  }
  const back = new THREE.Group();
  back.position.set(xc, 0, zc - D / 2 - 0.01);
  back.rotation.y = Math.PI;
  root.add(back);
  doorUnit(back, -3.5, 0.5, 1.0, 2.2, trim, stone);

  // radio mast behind the building
  const mx = xc - 4.0;
  const mz = zc - D / 2 - 0.9;
  const mastH = 16;
  const legs = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  for (const [dx, dz] of legs) bar(root, new THREE.Vector3(mx + dx, 0, mz + dz), new THREE.Vector3(mx + dx * 0.3, mastH, mz + dz * 0.3), 0.05, steel, 4, 'leg');
  for (let y = 2; y < mastH; y += 3) {
    const k = 1 - (y / mastH) * 0.7;
    bar(root, new THREE.Vector3(mx - 0.5 * k, y, mz - 0.5 * k), new THREE.Vector3(mx + 0.5 * k, y + 3, mz + 0.5 * k), 0.025, steel, 3, 'brace');
  }
  cylinder(root, 0.03, 0.03, 3, steel, { x: mx, y: mastH + 1.5, z: mz }, 4, 'antenna');
  const red = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), mat('#ff3b30', { nightGlow: '#ff3b30' }));
  red.position.set(mx, mastH + 3.1, mz);
  red.name = 'beacon';
  root.add(red);

  // fenced vehicle yard on the right with two patrol cars
  const yx0 = 3.6;
  const yx1 = 11.8;
  const yz0 = -7.8;
  const yz1 = 3.6;
  chainLinkFence(root, [
    [yx0, yz1, yx0, yz0],
    [yx0, yz0, yx1, yz0],
    [yx1, yz0, yx1, yz1],
    [yx1, yz1, yx0 + 4.2, yz1],
  ], 2.2);
  patrolCar(root, { x: 6.0, y: 0.06, z: -3.2 }, c.stripe);
  patrolCar(root, { x: 9.2, y: 0.06, z: -3.6 }, c.stripe);
  parkingLines(root, 4.5, 10.5, -3.4, 4.6, 3.0);

  // front: visitor spaces with one patrol car, lawn edge, flagpole, lamp
  patrolCar(root, { x: 5.6, y: 0.06, z: 6.0, ry: Math.PI / 2 }, c.stripe);
  box(root, W + 1, 0.12, 8 - front - 3.4, concrete, { x: xc, y: 0.06, z: (front + 3.4 + 8) / 2 }, 'sidewalk');
  for (let x = xc - W / 2; x < xc - 2.5; x += 1.1) blob(root, 0.4, leafDark, { x, y: 0.4, z: front + 0.5 }, 0, 0.85, 'shrub');
  for (let x = xc + 2.5; x < xc + W / 2; x += 1.1) blob(root, 0.4, leafDark, { x, y: 0.4, z: front + 0.5 }, 0, 0.85, 'shrub');
  flagpole(root, -10.8, 5.6, 8, c.flag);
  streetLamp(root, 1.8, 7.2, -1);

  return root;
}
