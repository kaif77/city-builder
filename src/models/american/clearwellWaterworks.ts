// Clearwell Waterworks — American Hometown, utilities (water), 4×3 cells (32 × 24 m lot).
// A water treatment works: three rectangular filter basins, a round clarifier, a tall clearwell
// storage tank, a chemical building with a pipe gallery, a pump house, pipework and a fenced
// yard. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  box,
  chainLinkFence,
  cylinder,
  doorUnit,
  gableRoof,
  mat,
  softBox,
  streetLamp,
  textures,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { tank: '#d9dde0', band: '#2f6fa8', wall: '#d8d2c4', roof: '#5a6f8a', pipe: '#5c9bc4' },
  { tank: '#e3dccb', band: '#2f8a7a', wall: '#c9d1c8', roof: '#6b4a3a', pipe: '#4f8fb8' },
];

export function buildClearwellWaterworks(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-clearwell-waterworks';
  const c = VARIANTS[variant % VARIANTS.length];

  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const tank = mat(c.tank, { roughness: 0.6, metalness: 0.2 });
  const band = mat(c.band, { roughness: 0.5 });
  const wall = mat(c.wall, { roughness: 0.8 });
  const roofMat = mat(c.roof, { roughness: 0.75 });
  const pipe = mat(c.pipe, { roughness: 0.4, metalness: 0.5 });
  const steel = mat('#8e959b', { roughness: 0.4, metalness: 0.7 });
  const water = mat('#5f9fc2', { roughness: 0.1, metalness: 0.2 });
  const clearWater = mat('#7fb8cf', { roughness: 0.1, metalness: 0.2 });
  const grass = mat('#79a655', { roughness: 0.95 });
  const asphalt = mat('#55585c', { roughness: 0.95 });
  const glass = mat('#56738a', { roughness: 0.12, metalness: 0.25 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const door = mat('#5a6f8a', { roughness: 0.6 });
  const dark = mat('#2f3338', { roughness: 0.7 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const win: WindowStyle = { frame: steel, glass, sill: concrete };

  box(root, 31.8, 0.08, 23.8, grass, { y: 0.04 }, 'lawn');
  box(root, 31.8, 0.06, 4.0, asphalt, { y: 0.1, z: 9.9 }, 'yard-road');

  // three filter basins in a row at the back, each with a walkway beam and pipe gallery
  for (let i = 0; i < 3; i += 1) {
    const x = -10.2 + i * 6.6;
    box(root, 6.0, 1.2, 8.0, concrete, { x, y: 0.7, z: -7.6 }, 'filter-basin');
    box(root, 5.2, 0.12, 7.2, i === 1 ? clearWater : water, { x, y: 1.32, z: -7.6 }, 'basin-water');
    box(root, 0.4, 0.14, 8.0, steel, { x, y: 1.6, z: -7.6 }, 'walkway');
    for (const z of [-10.6, -4.6]) box(root, 0.6, 0.5, 0.6, concrete, { x, y: 1.5, z }, 'weir');
    for (let k = 0; k < 5; k += 1) box(root, 0.05, 0.1, 7.0, steel, { x: x - 2 + k, y: 1.4, z: -7.6 }, 'trough');
  }
  box(root, 20.4, 0.6, 1.0, concrete, { x: -3.6, y: 0.9, z: -2.4 }, 'pipe-gallery');
  for (let i = 0; i < 3; i += 1) cylinder(root, 0.28, 0.28, 2.8, pipe, { x: -10.2 + i * 6.6, y: 0.9, z: -2.9, rx: Math.PI / 2 }, 10, 'pipe');
  bar(root, new THREE.Vector3(-10.2, 0.9, -1.8), new THREE.Vector3(6.4, 0.9, -1.8), 0.3, pipe, 10, 'pipe');

  // round clarifier with a sweep arm, and the tall clearwell storage tank on the right
  const kx = -9.4;
  const kz = 2.0;
  cylinder(root, 4.0, 4.2, 1.6, concrete, { x: kx, y: 0.8, z: kz }, 24, 'clarifier');
  cylinder(root, 3.6, 3.6, 0.14, water, { x: kx, y: 1.5, z: kz }, 24, 'clarifier-water');
  box(root, 8.0, 0.16, 0.3, steel, { x: kx, y: 1.95, z: kz }, 'sweep-arm');
  cylinder(root, 0.35, 0.35, 0.8, steel, { x: kx, y: 1.8, z: kz }, 8, 'sweep-hub');
  const rim = new THREE.Mesh(new THREE.TorusGeometry(4.0, 0.06, 4, 30), steel);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(kx, 1.65, kz);
  rim.name = 'clarifier-rail';
  root.add(rim);

  const sx = 9.6;
  const sz = 1.6;
  cylinder(root, 3.4, 3.5, 9.5, tank, { x: sx, y: 4.75, z: sz }, 24, 'clearwell-tank');
  for (const y of [2.6, 7.4]) cylinder(root, 3.52, 3.52, 0.5, band, { x: sx, y, z: sz }, 24, 'tank-band');
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3.4, 20, 8, 0, Math.PI * 2, 0, Math.PI / 4), tank);
  dome.position.set(sx, 9.5 - 0.3, sz);
  dome.castShadow = true;
  dome.name = 'tank-dome';
  root.add(dome);
  for (let y = 0.5; y < 9.4; y += 0.55) bar(root, new THREE.Vector3(sx + 3.5, y, sz - 0.3), new THREE.Vector3(sx + 3.5, y, sz + 0.3), 0.03, steel, 4, 'ladder-rung');
  bar(root, new THREE.Vector3(sx + 3.52, 0.2, sz - 0.3), new THREE.Vector3(sx + 3.52, 9.4, sz - 0.3), 0.03, steel, 4, 'ladder-rail');
  bar(root, new THREE.Vector3(sx + 3.52, 0.2, sz + 0.3), new THREE.Vector3(sx + 3.52, 9.4, sz + 0.3), 0.03, steel, 4, 'ladder-rail');

  // chemical building and pump house at the front
  const bx = -1.0;
  const bz = 4.6;
  box(root, 7.4, 0.4, 5.4, concrete, { x: bx, y: 0.2, z: bz }, 'foundation');
  softBox(root, 7.0, 3.4, 5.0, wall, { x: bx, y: 2.1, z: bz }, 'chemical-building', 0.05);
  gableRoof(root, { width: 7.0, depth: 5.0, eaveY: 3.8, rise: 1.4, overhang: 0.4, zc: bz, xc: bx, roof: roofMat, ends: wall, trim: concrete });
  const f = new THREE.Group();
  f.position.set(bx, 0.4, bz + 2.52);
  root.add(f);
  doorUnit(f, -1.6, 0, 1.0, 2.3, door, concrete);
  for (const wx of [0.6, 2.4]) windowUnit(f, wx, 1.7, 1.0, 1.2, { ...win, glass: glassLit });
  for (const [i, dx] of [-2.4, 0, 2.4].entries()) {
    cylinder(root, 0.6, 0.6, 1.8, i === 1 ? band : steel, { x: bx + dx, y: 1.3, z: bz - 3.3 }, 12, 'chemical-drum');
  }
  box(root, 3.6, 0.1, 3.2, concrete, { x: bx, y: 0.1, z: bz - 3.3 }, 'bund');
  bar(root, new THREE.Vector3(bx + 3.5, 1.4, bz), new THREE.Vector3(sx - 2.0, 1.0, sz + 2.0), 0.22, pipe, 8, 'pipe');
  // pump kiosk and lamps
  softBox(root, 2.2, 2.4, 2.0, wall, { x: 6.2, y: 1.4, z: 7.2 }, 'pump-kiosk', 0.04);
  box(root, 2.6, 0.18, 2.4, roofMat, { x: 6.2, y: 2.7, z: 7.2 }, 'roof');
  box(root, 0.7, 1.4, 0.06, door, { x: 6.2, y: 0.9, z: 8.22 }, 'kiosk-door');
  box(root, 0.4, 0.05, 0.4, lamp, { x: 5.4, y: 2.2, z: 8.28 }, 'wall-lamp');
  streetLamp(root, -6.0, 8.6, 1);
  chainLinkFence(root, [
    [-15.4, -11.4, 15.4, -11.4],
    [-15.4, -11.4, -15.4, 11.4],
    [15.4, -11.4, 15.4, 11.4],
    [-15.4, 11.4, -10.0, 11.4],
    [-6.0, 11.4, 15.4, 11.4],
  ], 2.0);
  for (const gx of [-10.0, -6.0]) box(root, 0.2, 2.2, 0.2, dark, { x: gx, y: 1.1, z: 11.4 }, 'gate-post');
  return root;
}
