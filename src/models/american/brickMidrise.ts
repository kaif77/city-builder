// Brick Mid-Rise — American Hometown, offices, 2×3 cells (16 × 24 m lot), five floors.
// Brick office over a glass-and-stone ground floor, stone corners and ledges, a side
// fire escape and a rooftop plant room. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  bins,
  box,
  facadeBox,
  facadeTextures,
  mat,
  shopfront,
  softBox,
  streetLamp,
  textures,
  tree,
} from '../kit';

export const VARIANTS = [
  { brick: '#9a4a36', stone: '#e2d8c3', trim: '#efe8da', glass: '#56738a', canopy: '#2f3b33' },
  { brick: '#6e4a36', stone: '#d6c7a6', trim: '#e6dccb', glass: '#4f6f86', canopy: '#7b2f2a' },
];

export function buildBrickMidrise(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-brick-midrise';
  const c = VARIANTS[variant % VARIANTS.length];

  const facade = facadeTextures(c.brick, c.trim, c.glass, 77 + variant);
  const brickFacade = mat(c.brick, { map: facade.map, emissiveMap: facade.glow, nightGlow: '#ffffff', roughness: 0.85 });
  const stone = mat(c.stone, { roughness: 0.75 });
  const glass = mat(c.glass, { roughness: 0.06, metalness: 0.3, nightGlow: '#ffeccc' });
  const frame = mat('#2b2f33', { roughness: 0.45, metalness: 0.5 });
  const canopy = mat(c.canopy, { roughness: 0.6 });
  const iron = mat('#24272b', { roughness: 0.5, metalness: 0.5 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const asphalt = mat('#55585c', { roughness: 0.95 });
  const roofTar = mat('#4a4846', { roughness: 0.95 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });

  const W = 14;
  const D = 16.6;
  const front = 8.4;
  const zc = front - D / 2;
  const groundH = 4.4;
  const floorH = 3.5;
  const upper = 4;
  const top = groundH + floorH * upper;

  // stone ground floor with two shopfronts and the office entrance
  box(root, W, groundH, D, stone, { y: groundH / 2, z: zc }, 'base');
  const f = new THREE.Group();
  f.position.set(0, 0, front + 0.01);
  root.add(f);
  shopfront(f, { x: -4.3, w: 4.4, h: 3.4, glass, frame, door: frame, kick: stone, doorSide: -1 });
  shopfront(f, { x: 4.3, w: 4.4, h: 3.4, glass, frame, door: frame, kick: stone, doorSide: 1 });
  shopfront(f, { x: 0, w: 2.6, h: 3.6, glass, frame, door: frame, kick: stone, doorSide: 0 });
  softBox(root, 3.6, 0.25, 1.8, canopy, { y: 3.9, z: front + 0.9 }, 'canopy', 0.05);
  for (const sx of [-1, 1]) {
    bar(root, new THREE.Vector3(sx * 1.6, 3.95, front + 1.7), new THREE.Vector3(sx * 1.6, 5.0, front + 0.05), 0.03, iron, 4, 'rail');
    box(root, 0.25, 0.25, 0.25, lamp, { x: sx * 2.0, y: 3.2, z: front + 0.15 }, 'wall-lamp');
  }

  // brick office floors with stone ledges and corner quoins
  facadeBox(root, W, top - groundH, D, brickFacade, { y: (groundH + top) / 2, z: zc }, W / 8, floorH, 'facade');
  box(root, W + 0.3, 0.3, D + 0.3, stone, { y: groundH, z: zc }, 'ledge');
  box(root, W + 0.24, 0.2, D + 0.24, stone, { y: groundH + floorH * 2, z: zc }, 'ledge');
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) box(root, 0.55, top - groundH, 0.55, stone, { x: (sx * W) / 2, y: (groundH + top) / 2, z: zc + (sz * D) / 2 }, 'quoin');
  }
  // cornice with brackets and a parapet
  box(root, W + 0.7, 0.45, D + 0.7, stone, { y: top + 0.22, z: zc }, 'cornice');
  for (let x = -W / 2 + 0.5; x <= W / 2 - 0.4; x += 0.9) box(root, 0.18, 0.45, 0.32, stone, { x, y: top - 0.2, z: front + 0.16 }, 'bracket');
  for (const s of [-1, 1]) {
    box(root, W, 0.7, 0.25, mat(c.brick, { map: textures.brick(c.brick) }), { y: top + 0.8, z: zc + s * (D / 2 - 0.12) }, 'parapet');
    box(root, 0.25, 0.7, D, mat(c.brick, { map: textures.brick(c.brick) }), { x: s * (W / 2 - 0.12), y: top + 0.8, z: zc }, 'parapet');
  }
  box(root, W - 0.4, 0.05, D - 0.4, roofTar, { y: top + 0.47, z: zc }, 'roof');
  softBox(root, 4.5, 2.6, 4.0, mat('#b9b3a6', { roughness: 0.8 }), { x: -2.5, y: top + 1.75, z: zc - 3.0 }, 'penthouse', 0.05);
  for (const z of [zc + 1.5, zc + 4.0]) box(root, 1.8, 1.0, 1.3, mat('#b9bec3', { metalness: 0.4, roughness: 0.5 }), { x: 3.4, y: top + 0.95, z }, 'ac-unit');
  box(root, 2.4, 0.4, 1.6, glass, { x: -2.0, y: top + 0.65, z: zc + 4.0 }, 'skylight');

  // fire escape on the right side: a landing per office floor with ladders between
  const fx = W / 2 + 0.45;
  const fz = zc - 2.0;
  for (let i = 0; i < upper; i += 1) {
    const y = groundH + floorH * i + 0.15;
    box(root, 0.9, 0.08, 3.2, iron, { x: fx, y, z: fz }, 'landing');
    bar(root, new THREE.Vector3(fx + 0.4, y + 0.9, fz - 1.6), new THREE.Vector3(fx + 0.4, y + 0.9, fz + 1.6), 0.03, iron, 4, 'rail');
    for (const dz of [-1.6, 1.6]) bar(root, new THREE.Vector3(fx + 0.4, y, fz + dz), new THREE.Vector3(fx + 0.4, y + 0.9, fz + dz), 0.03, iron, 4, 'post');
    if (i < upper - 1) {
      bar(root, new THREE.Vector3(fx, y + 0.05, fz + 1.2), new THREE.Vector3(fx, y + floorH, fz - 1.2), 0.04, iron, 4, 'stair');
    }
  }

  // sidewalk with street trees and a lamp; service yard behind
  box(root, 15.9, 0.12, 12 - front, concrete, { y: 0.06, z: (front + 12) / 2 }, 'sidewalk');
  for (const x of [-5.6, 5.6]) {
    box(root, 1.3, 0.14, 1.3, mat('#6b5a45', { roughness: 1 }), { x, y: 0.07, z: 10.4 }, 'tree-pit');
    tree(root, x, 10.4, 0.75);
  }
  streetLamp(root, 0, 11.2, 1);
  const back = zc - D / 2;
  box(root, 15.9, 0.06, back + 12, asphalt, { y: 0.03, z: (back - 12) / 2 }, 'service-yard');
  softBox(root, 2.2, 1.4, 1.4, mat('#3f5b46', { roughness: 0.7 }), { x: -4.5, y: 0.75, z: back - 1.5 }, 'dumpster', 0.05);
  bins(root, { x: 1.0, z: back - 1.0 });

  return root;
}
