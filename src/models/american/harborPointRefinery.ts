// Harbor Point Refinery — American Hometown, industry, 4×3 cells (32 × 24 m lot).
// Three tall distillation columns with platforms, two spherical storage tanks, a row of floating-
// roof tanks, a pipe rack on posts, a flare stack with a flame, a control building and a truck
// loading rack. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  box,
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
  { column: '#c9c4b6', band: '#c8453a', tank: '#e6e2d8', pipe: '#2f6fa8' },
  { column: '#b9c1c6', band: '#d9a43a', tank: '#dde2e4', pipe: '#c8453a' },
];

export function buildHarborPointRefinery(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-harbor-point-refinery';
  const c = VARIANTS[variant % VARIANTS.length];

  const column = mat(c.column, { roughness: 0.45, metalness: 0.5 });
  const band = mat(c.band, { roughness: 0.5 });
  const tank = mat(c.tank, { roughness: 0.5, metalness: 0.4 });
  const pipe = mat(c.pipe, { roughness: 0.45, metalness: 0.5 });
  const steel = mat('#8e959b', { roughness: 0.4, metalness: 0.7 });
  const dark = mat('#2f3338', { roughness: 0.7 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const gravel = mat('#a8a294', { roughness: 1 });
  const asphalt = mat('#55585c', { roughness: 0.95 });
  const wall = mat('#d8d2c4', { roughness: 0.8 });
  const roofMat = mat('#5a5f66', { roughness: 0.8 });
  const glass = mat('#56738a', { roughness: 0.12, metalness: 0.25 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const door = mat('#5a6f8a', { roughness: 0.6 });
  const flame = mat('#ffb347', { nightGlow: '#ff9a2f', roughness: 0.4 });
  const beacon = mat('#ff3b30', { nightGlow: '#ff3b30' });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const win: WindowStyle = { frame: steel, glass, sill: concrete };

  box(root, 31.8, 0.08, 23.8, gravel, { y: 0.04 }, 'site');
  box(root, 31.8, 0.06, 3.6, asphalt, { y: 0.1, z: 10.0 }, 'road');

  // three distillation columns with platforms and ladders
  for (const [i, kx] of [-11.4, -7.2, -3.0].entries()) {
    const h = [17, 21, 15][i];
    const r = [1.3, 1.6, 1.1][i];
    const kz = -7.6;
    box(root, r * 2.6, 0.4, r * 2.6, concrete, { x: kx, y: 0.2, z: kz }, 'column-base');
    cylinder(root, r, r, h, column, { x: kx, y: h / 2 + 0.4, z: kz }, 12, 'column');
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), column);
    dome.position.set(kx, h + 0.4, kz);
    dome.castShadow = true;
    dome.name = 'column-dome';
    root.add(dome);
    for (const y of [h * 0.3, h * 0.55, h * 0.8]) {
      cylinder(root, r + 0.08, r + 0.08, 0.35, band, { x: kx, y, z: kz }, 12, 'column-band');
      box(root, r * 2 + 1.0, 0.1, 0.8, steel, { x: kx, y: y + 0.2, z: kz + r + 0.3 }, 'platform');
    }
    for (let y = 0.8; y < h; y += 1.2) bar(root, new THREE.Vector3(kx + r + 0.1, y, kz + 0.25), new THREE.Vector3(kx + r + 0.1, y, kz - 0.25), 0.03, steel, 3, 'ladder-rung');
  }
  // pipe rack on posts between columns and tanks
  for (let x = -12; x <= 6; x += 3) {
    box(root, 0.25, 3.4, 0.25, steel, { x, y: 1.7, z: -2.6 }, 'rack-post');
    box(root, 0.25, 0.25, 2.2, steel, { x, y: 3.4, z: -2.6 }, 'rack-beam');
  }
  for (const [i, dz] of [-0.7, 0, 0.7].entries()) bar(root, new THREE.Vector3(-12, 3.55 + i * 0.001, -2.6 + dz), new THREE.Vector3(6, 3.55, -2.6 + dz), 0.18, i === 1 ? pipe : steel, 8, 'pipe');
  for (const kx of [-11.4, -7.2, -3.0]) bar(root, new THREE.Vector3(kx, 3.5, -2.6), new THREE.Vector3(kx, 8.0, -6.4), 0.14, steel, 6, 'pipe');

  // two spheres on legs at the right
  for (const [sx, sz] of [[10.4, -7.0], [10.4, -1.2]]) {
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(2.4, 14, 9), tank);
    sphere.position.set(sx, 4.6, sz);
    sphere.castShadow = true;
    sphere.name = 'sphere-tank';
    root.add(sphere);
    cylinder(root, 2.45, 2.45, 0.1, band, { x: sx, y: 4.6, z: sz }, 14, 'sphere-band');
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * Math.PI * 2;
      bar(root, new THREE.Vector3(sx + Math.cos(a) * 1.9, 0.06, sz + Math.sin(a) * 1.9), new THREE.Vector3(sx + Math.cos(a) * 1.7, 3.2, sz + Math.sin(a) * 1.7), 0.06, steel, 4, 'sphere-leg');
    }
  }
  // floating-roof tank row at the left-front
  for (const tx of [-12.0, -7.4, -2.8]) {
    cylinder(root, 2.0, 2.0, 3.4, tank, { x: tx, y: 1.9, z: 1.6 }, 14, 'tank');
    cylinder(root, 2.05, 2.05, 0.2, band, { x: tx, y: 3.6, z: 1.6 }, 14, 'tank-rim');
    cylinder(root, 1.8, 1.8, 0.1, dark, { x: tx, y: 3.4, z: 1.6 }, 14, 'floating-roof');
    cylinder(root, 2.4, 2.5, 0.3, concrete, { x: tx, y: 0.15, z: 1.6 }, 14, 'tank-bund');
    for (let y = 0.6; y < 3.2; y += 0.9) bar(root, new THREE.Vector3(tx + 2.05, y, 1.4), new THREE.Vector3(tx + 2.05, y, 1.8), 0.03, steel, 3, 'ladder-rung');
  }

  // flare stack with a flame at the right-back corner
  const fx = 14.0;
  const fz = -10.4;
  cylinder(root, 0.2, 0.3, 14, steel, { x: fx, y: 7, z: fz }, 8, 'flare-stack');
  for (const [dx, dz] of [[-1.4, 0], [1.4, 0], [0, 1.4]]) bar(root, new THREE.Vector3(fx + dx, 0.06, fz + dz), new THREE.Vector3(fx, 9, fz), 0.03, steel, 3, 'guy');
  const fl = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.8, 8), flame);
  fl.position.set(fx, 14.9, fz);
  fl.name = 'flare-flame';
  root.add(fl);
  box(root, 0.25, 0.25, 0.25, beacon, { x: fx, y: 14.1, z: fz }, 'beacon');

  // control building and truck loading rack at the front-right
  const bx = 8.8;
  const bz = 5.0;
  box(root, 6.2, 0.4, 4.6, concrete, { x: bx, y: 0.2, z: bz }, 'foundation');
  softBox(root, 5.8, 3.2, 4.2, wall, { x: bx, y: 2.0, z: bz }, 'control-building', 0.04);
  box(root, 6.2, 0.2, 4.6, roofMat, { x: bx, y: 3.7, z: bz }, 'roof');
  const f = new THREE.Group();
  f.position.set(bx, 0.4, bz + 2.12);
  root.add(f);
  doorUnit(f, -1.8, 0, 0.9, 2.1, door, steel);
  for (const wx of [0.0, 1.8]) windowUnit(f, wx, 1.7, 1.0, 1.1, { ...win, glass: glassLit });
  box(root, 6.4, 0.15, 3.0, concrete, { x: -2.0, y: 0.12, z: 6.6 }, 'loading-pad');
  for (const dx of [-1.8, 1.8]) box(root, 0.2, 3.2, 0.2, steel, { x: -2.0 + dx, y: 1.6, z: 5.8 }, 'rack-leg');
  box(root, 4.2, 0.2, 1.6, steel, { x: -2.0, y: 3.2, z: 5.8 }, 'loading-rack');
  bar(root, new THREE.Vector3(-2.0, 3.1, 5.8), new THREE.Vector3(-1.4, 2.0, 6.8), 0.07, dark, 5, 'loading-hose');
  truck(root, '#c9c4b6', { x: -2.0, y: 0.06, z: 7.4, ry: Math.PI / 2 }, '#dde2e4');
  streetLamp(root, 5.0, 8.6, -1);
  box(root, 0.4, 0.05, 0.4, lamp, { x: bx + 1.0, y: 2.8, z: bz + 2.3 }, 'wall-lamp');
  return root;
}
