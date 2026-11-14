// Savings Bank — American Hometown, offices, 2×2 cells (16 × 16 m lot).
// Stone bank hall with four columns, wide steps and a clock in the pediment.
// Our own design from ordinary US small-town banks. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  blob,
  box,
  clockFace,
  cylinder,
  doorUnit,
  gablePrism,
  mat,
  softBox,
  textures,
  tree,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { stone: '#e6dfcf', dark: '#c9c0ac', roof: '#6f7a72' },
  { stone: '#dcc39a', dark: '#c2a77c', roof: '#7a5a48' },
];

export function buildSavingsBank(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-savings-bank';
  const c = VARIANTS[variant % VARIANTS.length];

  const stone = mat(c.stone, { roughness: 0.7 });
  const stoneDark = mat(c.dark, { roughness: 0.75 });
  const roof = mat(c.roof, { roughness: 0.6, metalness: 0.3 });
  const bronze = mat('#7a5a34', { roughness: 0.35, metalness: 0.7 });
  const glass = mat('#4f6f86', { roughness: 0.1, metalness: 0.3 });
  const glassLit = mat('#4f6f86', { roughness: 0.1, metalness: 0.3, nightGlow: '#ffe9c4' });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const leafDark = mat('#3c6e2e', { roughness: 0.9 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const iron = mat('#24272b', { roughness: 0.5, metalness: 0.5 });

  const W = 11.4;
  const D = 10;
  const portico = 2.6;
  const front = 2.2; // wall line behind the columns
  const zc = front - D / 2;
  const podium = 1.0;
  const H = 7.8;

  // raised podium and main hall
  box(root, W + 0.6, podium, D + portico + 0.2, stoneDark, { y: podium / 2, z: zc + portico / 2 }, 'podium');
  softBox(root, W, H, D, stone, { y: podium + H / 2, z: zc }, 'walls', 0.04);
  for (let y = podium + 0.9; y < podium + H; y += 0.9) {
    box(root, W + 0.04, 0.04, D + 0.04, stoneDark, { y, z: zc }, 'belt');
  }
  // portico: four columns with bases and capitals, entablature, pediment with a clock
  const colZ = front + portico - 0.5;
  for (const x of [-3.9, -1.3, 1.3, 3.9]) {
    box(root, 1.0, 0.3, 1.0, stone, { x, y: podium + 0.15, z: colZ }, 'column-base');
    cylinder(root, 0.36, 0.42, H - 1.0, stone, { x, y: podium + 0.3 + (H - 1.0) / 2, z: colZ }, 12, 'column');
    box(root, 1.0, 0.4, 1.0, stone, { x, y: podium + H - 0.5, z: colZ }, 'column-cap');
  }
  box(root, W + 0.4, 1.1, portico + 0.6, stone, { y: podium + H + 0.25, z: front + portico / 2 - 0.1 }, 'entablature');
  box(root, W + 0.6, 0.2, portico + 0.8, stoneDark, { y: podium + H + 0.9, z: front + portico / 2 - 0.1 }, 'cornice');
  gablePrism(root, W + 0.6, 2.2, 0.8, stone, { y: podium + H + 1.0, z: front + portico + 0.0 }, 'pediment');
  clockFace(root, 0, podium + H + 1.75, front + portico + 0.42, 0.6, bronze);
  // shallow roof behind the pediment
  gablePrism(root, W + 0.4, 2.0, D + portico - 0.4, roof, { y: podium + H + 0.9, z: zc + portico / 2 - 0.4 }, 'roof');

  // bronze doors and tall windows
  const f = new THREE.Group();
  f.position.set(0, 0, front + 0.01);
  root.add(f);
  doorUnit(f, 0, podium, 1.8, 3.4, bronze, stoneDark, glassLit);
  const tall: WindowStyle = { frame: bronze, glass, sill: stoneDark, muntins: true };
  for (const x of [-3.4, 3.4]) windowUnit(f, x, podium + 2.6, 1.3, 3.2, { ...tall, glass: glassLit });
  for (const side of [-1, 1]) {
    const s = new THREE.Group();
    s.position.set((side * W) / 2 + side * 0.01, 0, zc);
    s.rotation.y = (side * Math.PI) / 2;
    root.add(s);
    for (const u of [-2.6, 0, 2.6]) windowUnit(s, u, podium + 3.2, 1.2, 4.0, u === 0 ? { ...tall, glass: glassLit } : tall);
  }
  // night deposit box on the side
  box(root, 0.7, 0.9, 0.2, bronze, { x: W / 2 + 0.1, y: podium + 1.3, z: zc - 3.2 }, 'deposit-box');

  // wide front steps between lamp posts
  const stepsZ = front + portico + 0.2;
  for (let i = 0; i < 4; i += 1) {
    const h = podium - i * 0.25;
    box(root, 7.4 + i * 0.4, h, 0.4, stone, { y: h / 2, z: stepsZ + i * 0.4 }, 'step');
  }
  for (const sx of [-1, 1]) {
    cylinder(root, 0.08, 0.1, 3.2, iron, { x: sx * 4.6, y: 1.6, z: stepsZ + 1.2 }, 8, 'lamp-post');
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), lamp);
    globe.position.set(sx * 4.6, 3.4, stepsZ + 1.2);
    globe.name = 'lamp-head';
    root.add(globe);
  }

  // lawn edges, shrubs, a tree; sidewalk to the road
  box(root, 15.9, 0.12, 8 - (stepsZ + 1.6), concrete, { y: 0.06, z: (stepsZ + 1.6 + 8) / 2 }, 'sidewalk');
  for (const x of [-6.6, -5.6, 5.6, 6.6]) blob(root, 0.5, leafDark, { x, y: 0.45, z: front + 1.5 }, 0, 0.85);
  for (let z = zc - 4; z < front; z += 1.4) blob(root, 0.45, leafDark, { x: -7.2, y: 0.4, z }, 0, 0.85);
  tree(root, 6.2, zc - 2.5, 0.85);

  return root;
}
