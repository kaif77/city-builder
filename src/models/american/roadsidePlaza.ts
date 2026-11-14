// Roadside Plaza — American Hometown, shops, 4×2 cells (32 × 16 m lot).
// Five small shops under one flat roof with a covered walkway and a shared parking row.
// Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import { bins, blob, box, car, cylinder, doorUnit, mat, parkingLines, shopfront, softBox, streetLamp, textures, tree } from '../kit';

export const VARIANTS = [
  { shops: ['#c8302c', '#e0b34a', '#3f7d4a', '#2f6fa8', '#b8653a'], wall: '#e9dfca', trim: '#f4efe2', cars: ['#2f6fa8', '#e8e4da', '#3f6b45'] },
  { shops: ['#2f6fa8', '#1f8a8a', '#6a5a8f', '#3f6b45', '#5d6066'], wall: '#d9dde0', trim: '#f2f0ea', cars: ['#c8302c', '#3c4148', '#e0b34a'] },
];

export function buildRoadsidePlaza(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-roadside-plaza';
  const c = VARIANTS[variant % VARIANTS.length];

  const wall = mat(c.wall, { map: textures.brick(c.wall), roughness: 0.85 });
  const trim = mat(c.trim, { roughness: 0.6 });
  const glass = mat('#6f8fa3', { roughness: 0.06, metalness: 0.3, nightGlow: '#ffeccc' });
  const frame = mat('#3c4148', { roughness: 0.4, metalness: 0.5 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const asphalt = mat('#55585c', { roughness: 0.95 });
  const roofTar = mat('#4a4846', { roughness: 0.95 });
  const steel = mat('#c9ced3', { roughness: 0.3, metalness: 0.8 });
  const soil = mat('#6b5a45', { roughness: 1 });
  const leafDark = mat('#3c6e2e', { roughness: 0.9 });
  const downLight = mat('#ffffff', { nightGlow: '#fff2d6' });

  const W = 30;
  const front = 0.4;
  const back = -7.0;
  const D = front - back;
  const zc = (front + back) / 2;
  const H = 4.6;
  const bays = 5;
  const bayW = W / bays;

  softBox(root, W, H, D, wall, { y: H / 2, z: zc }, 'walls', 0.05);
  box(root, W - 0.3, 0.05, D - 0.3, roofTar, { y: H + 0.03, z: zc }, 'roof');
  for (const s of [-1, 1]) box(root, 0.25, 0.6, D, wall, { x: s * (W / 2 - 0.12), y: H + 0.3, z: zc }, 'parapet');
  box(root, W, 0.6, 0.25, wall, { y: H + 0.3, z: back + 0.12 }, 'parapet');
  for (const x of [-9, 0, 9]) box(root, 1.8, 0.9, 1.3, mat('#b9bec3', { metalness: 0.4, roughness: 0.5 }), { x, y: H + 0.5, z: zc - 1.5 }, 'ac-unit');

  // five shops: own colour, raised false front of varied height, shopfront, blank sign
  const fronts = new THREE.Group();
  fronts.position.set(0, 0, front + 0.01);
  root.add(fronts);
  const heights = [1.5, 0.9, 2.1, 0.9, 1.4];
  for (let i = 0; i < bays; i += 1) {
    const x = -W / 2 + bayW * (i + 0.5);
    const colour = mat(c.shops[i], { roughness: 0.6 });
    const glowSign = mat(c.shops[i], { roughness: 0.5, nightGlow: '#fff2d6' });
    box(root, bayW - 0.3, heights[i] + 0.6, 0.35, wall, { x, y: H + (heights[i] + 0.6) / 2, z: front - 0.05 }, 'false-front');
    box(root, bayW - 0.1, 0.18, 0.5, trim, { x, y: H + heights[i] + 0.65, z: front - 0.05 }, 'coping');
    box(root, bayW - 1.2, heights[i] * 0.55, 0.08, glowSign, { x, y: H + 0.3 + heights[i] * 0.45, z: front + 0.16 }, 'sign-panel');
    shopfront(fronts, { x, w: bayW - 0.7, h: 3.0, glass, frame, door: frame, kick: colour, doorSide: i % 2 ? -1 : 1 });
    box(root, 0.3, H, 0.3, trim, { x: -W / 2 + bayW * i, y: H / 2, z: front + 0.05 }, 'pier');
  }
  box(root, 0.3, H, 0.3, trim, { x: W / 2, y: H / 2, z: front + 0.05 }, 'pier');

  // covered walkway on slim posts, with down-lights
  const walkD = 2.2;
  box(root, W, 0.22, walkD, trim, { y: 3.5, z: front + walkD / 2 }, 'walkway-roof');
  box(root, W, 0.45, 0.12, trim, { y: 3.5, z: front + walkD }, 'fascia');
  for (let i = 0; i <= bays; i += 1) {
    cylinder(root, 0.1, 0.12, 3.4, steel, { x: -W / 2 + 0.3 + (W - 0.6) * (i / bays), y: 1.7 + 0.12, z: front + walkD - 0.25 }, 6, 'post');
  }
  for (let i = 0; i < bays; i += 1) box(root, 0.6, 0.05, 0.6, downLight, { x: -W / 2 + bayW * (i + 0.5), y: 3.37, z: front + 1.0 }, 'porch-light');
  box(root, 31.8, 0.14, walkD + 0.3, concrete, { y: 0.07, z: front + (walkD + 0.3) / 2 }, 'sidewalk');

  // parking row in front
  const pz0 = front + walkD + 0.3;
  box(root, 31.8, 0.06, 8 - pz0, asphalt, { y: 0.03, z: (pz0 + 8) / 2 }, 'parking');
  parkingLines(root, -12.15, 12.15, pz0 + 2.5, 4.8);
  car(root, c.cars[0], { x: -10.8, y: 0.06, z: pz0 + 2.5, ry: Math.PI });
  car(root, c.cars[1], { x: -2.7, y: 0.06, z: pz0 + 2.5, ry: Math.PI });
  car(root, c.cars[2], { x: 8.1, y: 0.06, z: pz0 + 2.5, ry: Math.PI });

  // blank pylon sign with one panel per shop (no text)
  const px = 14.3;
  const pz = 6.6;
  cylinder(root, 0.16, 0.2, 5.0, steel, { x: px, y: 2.5, z: pz }, 10, 'pylon-leg');
  box(root, 2.0, 3.4, 0.5, mat(c.trim, { roughness: 0.5 }), { x: px, y: 6.4, z: pz }, 'pylon');
  for (let i = 0; i < bays; i += 1) {
    const panel = mat(c.shops[i], { roughness: 0.4, nightGlow: '#fff2d6' });
    box(root, 1.6, 0.5, 0.56, panel, { x: px, y: 5.0 + i * 0.6, z: pz }, 'sign-panel');
  }
  box(root, 2.4, 0.2, 1.2, soil, { x: px, y: 0.1, z: pz }, 'planter');
  for (const dx of [-0.7, 0.7]) blob(root, 0.38, leafDark, { x: px + dx, y: 0.45, z: pz }, 0, 0.85, 'shrub');

  // end islands with trees, a lamp, back service doors and bins
  for (const x of [-14.4, 14.4]) box(root, 2.4, 0.2, 3.0, soil, { x, y: 0.1, z: pz0 + 1.6 }, 'island');
  tree(root, -13.9, pz0 + 1.6, 0.75);
  streetLamp(root, 0.6, 7.4, 1);
  const backFace = new THREE.Group();
  backFace.position.set(0, 0, back - 0.01);
  backFace.rotation.y = Math.PI;
  root.add(backFace);
  for (let i = 0; i < bays; i += 1) doorUnit(backFace, -(-W / 2 + bayW * (i + 0.5)), 0, 1.0, 2.2, steel, frame);
  bins(root, { x: -8, z: back - 0.5 });
  bins(root, { x: 6, z: back - 0.5 });

  return root;
}
