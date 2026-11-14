// Office Park Building — American Hometown, offices, 3×3 cells (24 × 24 m lot), three floors.
// Low office with ribbon windows and panels, glass entrance canopy, lawn, blank stone sign
// and a parking lot in front. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  blob,
  box,
  car,
  cylinder,
  mat,
  parkingLines,
  softBox,
  streetLamp,
  textures,
  tree,
} from '../kit';

export const VARIANTS = [
  { panel: '#eceae4', glass: '#4f7d9c', fin: '#c9ced3', accent: '#2f6fa8', cars: ['#c8302c', '#e8e4da', '#3c4148', '#2f6fa8'] },
  { panel: '#ddd0b6', glass: '#4f7f6a', fin: '#a89f8c', accent: '#3f6b45', cars: ['#2f6fa8', '#3c4148', '#e0b34a', '#e8e4da'] },
];

export function buildOfficePark(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-office-park';
  const c = VARIANTS[variant % VARIANTS.length];

  const panel = mat(c.panel, { map: textures.concrete(), roughness: 0.7 });
  const glass = mat(c.glass, { roughness: 0.05, metalness: 0.4, nightGlow: '#7f95ad' });
  const glassDark = mat(c.glass, { roughness: 0.05, metalness: 0.4 });
  const fin = mat(c.fin, { roughness: 0.35, metalness: 0.6 });
  const accent = mat(c.accent, { roughness: 0.5 });
  const stone = mat('#cfc8b8', { roughness: 0.75 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const asphalt = mat('#55585c', { roughness: 0.95 });
  const roofTar = mat('#4a4846', { roughness: 0.95 });
  const leafDark = mat('#3c6e2e', { roughness: 0.9 });
  const lamp = mat('#ffffff', { nightGlow: '#fff2d6' });

  const W = 19;
  const D = 10;
  const front = -1.4;
  const zc = front - D / 2;
  const floorH = 3.8;
  const floors = 3;
  const top = floorH * floors + 0.4;

  // stacked bands: panel spandrel, then a ribbon of glass, per floor (alternating floors lit)
  box(root, W, 0.4, D, panel, { y: 0.2, z: zc }, 'base');
  for (let i = 0; i < floors; i += 1) {
    const y0 = 0.4 + floorH * i;
    box(root, W - 0.1, 2.2, D - 0.1, i === 1 ? glassDark : glass, { y: y0 + 1.1, z: zc }, 'glass');
    box(root, W, floorH - 2.2, D, panel, { y: y0 + 2.2 + (floorH - 2.2) / 2, z: zc }, 'panel-band');
  }
  // vertical fins on the front and back
  for (let x = -W / 2 + 0.95; x < W / 2; x += 1.9) {
    for (const s of [-1, 1]) box(root, 0.12, top - 0.4, 0.45, fin, { x, y: 0.4 + (top - 0.4) / 2, z: zc + s * (D / 2 + 0.2) }, 'mullion');
  }
  for (const s of [-1, 1]) {
    box(root, W + 0.3, 0.7, 0.3, panel, { y: top + 0.35, z: zc + s * (D / 2) }, 'parapet');
    box(root, 0.3, 0.7, D + 0.3, panel, { x: s * (W / 2), y: top + 0.35, z: zc }, 'parapet');
  }
  box(root, W - 0.3, 0.05, D - 0.3, roofTar, { y: top + 0.03, z: zc }, 'roof');
  softBox(root, 6, 1.6, 3.2, fin, { x: 3.5, y: top + 0.85, z: zc - 1.2 }, 'rooftop-screen', 0.05);
  for (const x of [-5, -2.2]) box(root, 1.8, 1.0, 1.3, mat('#b9bec3', { metalness: 0.4, roughness: 0.5 }), { x, y: top + 0.55, z: zc - 1.5 }, 'ac-unit');

  // two-storey glass entrance with a flat canopy on slim columns
  const ex = -3.0;
  box(root, 5.0, floorH * 2, 2.0, glass, { x: ex, y: 0.4 + floorH, z: front + 1.0 }, 'entrance');
  for (const dx of [-2.5, -1.25, 0, 1.25, 2.5]) box(root, 0.1, floorH * 2, 0.1, fin, { x: ex + dx, y: 0.4 + floorH, z: front + 2.02 }, 'mullion');
  box(root, 5.2, 0.12, 0.12, fin, { x: ex, y: 0.4 + floorH, z: front + 2.04 }, 'mullion');
  box(root, 7.0, 0.3, 4.4, panel, { x: ex, y: 0.4 + floorH * 2 + 0.15, z: front + 2.2 }, 'canopy');
  box(root, 7.0, 0.08, 4.4, accent, { x: ex, y: 0.4 + floorH * 2 + 0.34, z: front + 2.2 }, 'canopy');
  for (const dx of [-3.2, 3.2]) cylinder(root, 0.12, 0.12, floorH * 2, fin, { x: ex + dx, y: 0.4 + floorH, z: front + 4.1 }, 8, 'post');
  for (const dx of [-1.8, 0, 1.8]) box(root, 0.6, 0.05, 0.6, lamp, { x: ex + dx, y: 0.4 + floorH * 2 - 0.02, z: front + 3.0 }, 'porch-light');

  // lawn strip with trees, a blank stone sign and a path; parking in front
  const lawnEnd = 2.6;
  box(root, 3.0, 0.08, lawnEnd - front - 2.0, concrete, { x: ex, y: 0.04, z: (front + 2 + lawnEnd) / 2 }, 'path');
  softBox(root, 3.2, 1.1, 0.7, stone, { x: 5.5, y: 0.55, z: 1.4 }, 'monument-sign', 0.05);
  box(root, 2.4, 0.4, 0.05, accent, { x: 5.5, y: 0.65, z: 1.77 }, 'sign-panel');
  for (const x of [-9.5, 1.6, 9.5]) tree(root, x, 0.8, 0.8);
  for (let x = -11; x <= 11; x += 1.2) {
    if (Math.abs(x - ex) < 1.8) continue;
    blob(root, 0.38, leafDark, { x, y: 0.35, z: lawnEnd - 0.4 }, 0, 0.85, 'shrub');
  }
  box(root, 23.8, 0.06, 12 - lawnEnd, asphalt, { y: 0.03, z: (lawnEnd + 12) / 2 }, 'parking');
  parkingLines(root, -10.8, 10.8, lawnEnd + 2.5, 4.8);
  const carXs = [-9.45, -4.05, 4.05, 6.75];
  carXs.forEach((x, i) => car(root, c.cars[i], { x, y: 0.06, z: lawnEnd + 2.5, ry: Math.PI }));
  streetLamp(root, -5.4, 10.6, 1);
  streetLamp(root, 5.4, 10.6, -1);
  // bike rack by the path
  for (const dx of [-0.4, 0.4]) {
    bar(root, new THREE.Vector3(ex + 2.4 + dx, 0, lawnEnd - 1.2), new THREE.Vector3(ex + 2.4 + dx, 0.8, lawnEnd - 1.2), 0.03, fin, 4, 'bike-rack');
  }

  return root;
}
