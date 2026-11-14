// Main Street Office — American Hometown, offices, 2×2 cells (16 × 16 m lot), two floors.
// Brick office with a stone-framed entrance, cornice and pediment; small back car park.
// Our own design from ordinary US small-town offices. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  blob,
  box,
  car,
  doorUnit,
  flagpole,
  gablePrism,
  mat,
  parkingLines,
  softBox,
  streetLamp,
  textures,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { wall: '#9a4a36', brickWall: true, stone: '#e2d8c3', frame: '#2f3b33', flag: '#2f6fa8', car: '#3c4148' },
  { wall: '#b9b3a6', brickWall: false, stone: '#efe8da', frame: '#3c4148', flag: '#3f7d4a', car: '#7b2f2a' },
];

export function buildMainStreetOffice(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-main-street-office';
  const c = VARIANTS[variant % VARIANTS.length];

  const wall = mat(c.wall, { map: c.brickWall ? textures.brick(c.wall) : textures.concrete(), roughness: 0.85 });
  const stone = mat(c.stone, { roughness: 0.75 });
  const frame = mat(c.frame, { roughness: 0.5 });
  const glass = mat('#56738a', { roughness: 0.12, metalness: 0.25 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const bronze = mat('#7a5a34', { roughness: 0.35, metalness: 0.7 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const asphalt = mat('#55585c', { roughness: 0.95 });
  const roofTar = mat('#4a4846', { roughness: 0.95 });
  const leafDark = mat('#3c6e2e', { roughness: 0.9 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });

  const W = 13;
  const D = 8.6;
  const front = 4.4;
  const zc = front - D / 2;
  const base = 0.5;
  const floorH = 3.6;
  const top = base + floorH * 2;

  box(root, W + 0.1, base, D + 0.1, stone, { y: base / 2, z: zc }, 'foundation');
  softBox(root, W, top - base, D, wall, { y: (base + top) / 2, z: zc }, 'walls', 0.04);
  box(root, W + 0.12, 0.25, D + 0.12, stone, { y: base + floorH, z: zc }, 'ledge');
  for (const sx of [-1, 1]) box(root, 0.5, top - base, 0.5, stone, { x: (sx * W) / 2, y: (base + top) / 2, z: front }, 'quoin');

  // front: stone-framed entrance in the middle, tall windows either side, five above
  const f = new THREE.Group();
  f.position.set(0, 0, front + 0.01);
  root.add(f);
  const tall: WindowStyle = { frame, glass, sill: stone, muntins: true };
  const tallLit: WindowStyle = { ...tall, glass: glassLit };
  for (const [i, x] of [-4.6, -2.6, 2.6, 4.6].entries()) {
    windowUnit(f, x, base + 1.75, 1.3, 2.3, i === 2 ? tallLit : tall);
    box(f, 1.6, 0.28, 0.12, stone, { x, y: base + 3.05, z: 0.06 }, 'lintel');
  }
  for (const [i, x] of [-4.8, -2.4, 0, 2.4, 4.8].entries()) {
    windowUnit(f, x, base + floorH + 1.7, 1.1, 1.9, i === 1 || i === 3 ? tallLit : tall);
    box(f, 1.4, 0.26, 0.12, stone, { x, y: base + floorH + 2.82, z: 0.06 }, 'lintel');
  }
  box(root, 2.6, floorH - 0.2, 0.4, stone, { y: base + (floorH - 0.2) / 2, z: front + 0.18 }, 'entrance');
  doorUnit(f, 0, base, 1.5, 2.6, bronze, frame, glassLit);
  for (const sx of [-1, 1]) box(root, 0.3, 0.3, 0.3, lamp, { x: sx * 1.6, y: base + 2.4, z: front + 0.45 }, 'wall-lamp');
  for (let i = 0; i < 3; i += 1) {
    const h = base - i * 0.16;
    box(root, 3.0 + i * 0.4, h, 0.4, stone, { y: h / 2, z: front + 0.6 + i * 0.4 }, 'step');
  }

  // cornice with brackets, parapet and a small pediment over the door
  box(root, W + 0.5, 0.4, D + 0.5, stone, { y: top + 0.2, z: zc }, 'cornice');
  for (let x = -W / 2 + 0.4; x <= W / 2 - 0.3; x += 0.8) box(root, 0.16, 0.42, 0.3, stone, { x, y: top - 0.2, z: front + 0.15 }, 'bracket');
  for (const s of [-1, 1]) {
    box(root, W, 0.7, 0.25, wall, { y: top + 0.75, z: zc + s * (D / 2 - 0.12) }, 'parapet');
    box(root, 0.25, 0.7, D, wall, { x: s * (W / 2 - 0.12), y: top + 0.75, z: zc }, 'parapet');
  }
  gablePrism(root, 4.2, 1.3, 0.5, stone, { y: top + 0.4, z: front - 0.05 }, 'pediment');
  box(root, W - 0.4, 0.05, D - 0.4, roofTar, { y: top + 0.42, z: zc }, 'roof');
  box(root, 1.6, 1.0, 1.2, mat('#b9bec3', { metalness: 0.4, roughness: 0.5 }), { x: 3.5, y: top + 0.9, z: zc - 1.5 }, 'ac-unit');

  // side windows
  for (const side of [-1, 1]) {
    const s = new THREE.Group();
    s.position.set((side * W) / 2 + side * 0.01, 0, zc);
    s.rotation.y = (side * Math.PI) / 2;
    root.add(s);
    for (const u of [-2, 2]) {
      windowUnit(s, u, base + 1.75, 1.1, 2.0, tall);
      windowUnit(s, u, base + floorH + 1.7, 1.0, 1.8, u > 0 ? tallLit : tall);
    }
  }

  // sidewalk, planters, flagpole, lamp; small car park behind
  box(root, 15.9, 0.12, 8 - front, concrete, { y: 0.06, z: (front + 8) / 2 }, 'sidewalk');
  for (const sx of [-1, 1]) {
    box(root, 2.4, 0.5, 0.9, stone, { x: sx * 4.6, y: 0.37, z: front + 1.0 }, 'planter');
    for (const dx of [-0.6, 0.6]) blob(root, 0.42, leafDark, { x: sx * 4.6 + dx, y: 0.85, z: front + 1.0 }, 0, 0.85, 'shrub');
  }
  flagpole(root, -7.0, 6.6, 7.5, c.flag);
  streetLamp(root, 6.8, 7.2, -1);
  const back = zc - D / 2;
  box(root, 15.9, 0.06, back + 8, asphalt, { y: 0.03, z: (back - 8) / 2 }, 'parking');
  parkingLines(root, -6.75, 6.75, (back - 8) / 2, 3.2);
  car(root, c.car, { x: -5.4, y: 0.06, z: (back - 8) / 2, ry: Math.PI / 2 });

  return root;
}
