// Elementary School — American Hometown, services (education), 3×3 cells (24 × 24 m lot).
// Long two-storey brick school with a central entrance and bell cupola, a school bus at the
// kerb and a fenced playground behind. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  blob,
  box,
  chainLinkFence,
  cylinder,
  doorUnit,
  facadeBox,
  facadeTextures,
  flagpole,
  gablePrism,
  mat,
  playground,
  schoolBus,
  softBox,
  textures,
  tree,
  windowUnit,
} from '../kit';

export const VARIANTS = [
  { brick: '#9a4a36', stone: '#e2d8c3', trim: '#efe8da', glass: '#56738a', flag: '#2f6fa8', play: '#c8302c' },
  { brick: '#c9a46a', stone: '#efe6d2', trim: '#3f4a3c', glass: '#4f6f86', flag: '#3f7d4a', play: '#2f6fa8' },
];

export function buildElementarySchool(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-elementary-school';
  const c = VARIANTS[variant % VARIANTS.length];

  const facade = facadeTextures(c.brick, c.trim, c.glass, 151 + variant);
  const brickFacade = mat(c.brick, { map: facade.map, emissiveMap: facade.glow, nightGlow: '#ffffff', roughness: 0.85 });
  const brick = mat(c.brick, { map: textures.brick(c.brick) });
  const stone = mat(c.stone, { roughness: 0.75 });
  const trim = mat(c.trim, { roughness: 0.6 });
  const roofTar = mat('#4a4846', { roughness: 0.95 });
  const glass = mat(c.glass, { roughness: 0.12, metalness: 0.25 });
  const glassLit = mat(c.glass, { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const bronze = mat('#9a7a3a', { roughness: 0.35, metalness: 0.7 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const asphalt = mat('#55585c', { roughness: 0.95 });
  const leafDark = mat('#3c6e2e', { roughness: 0.9 });
  const steel = mat('#9aa0a6', { roughness: 0.35, metalness: 0.7 });
  const white = mat('#fbfaf6', { roughness: 0.55 });

  const W = 21;
  const D = 8.4;
  const front = 2.6;
  const zc = front - D / 2;
  const floorH = 3.8;
  const H = floorH * 2 + 0.4;

  // long two-storey brick block
  box(root, W + 0.1, 0.4, D + 0.1, stone, { y: 0.2, z: zc }, 'foundation');
  facadeBox(root, W, H - 0.4, D, brickFacade, { y: 0.4 + (H - 0.4) / 2, z: zc }, W / 12, floorH, 'facade');
  box(root, W + 0.2, 0.25, D + 0.2, stone, { y: 0.4 + floorH, z: zc }, 'ledge');
  box(root, W + 0.5, 0.45, D + 0.5, stone, { y: H + 0.22, z: zc }, 'cornice');
  for (const s of [-1, 1]) {
    box(root, W, 0.7, 0.25, brick, { y: H + 0.8, z: zc + s * (D / 2 - 0.12) }, 'parapet');
    box(root, 0.25, 0.7, D, brick, { x: s * (W / 2 - 0.12), y: H + 0.8, z: zc }, 'parapet');
  }
  box(root, W - 0.4, 0.05, D - 0.4, roofTar, { y: H + 0.47, z: zc }, 'roof');

  // central entrance pavilion: projects forward, taller, with a pediment and bell cupola
  const pW = 5.6;
  const pD = 1.6;
  const pH = H + 1.4;
  softBox(root, pW, pH, D + pD, brick, { y: pH / 2, z: zc + pD / 2 }, 'entrance', 0.04);
  const pf = new THREE.Group();
  pf.position.set(0, 0, front + pD + 0.01);
  root.add(pf);
  box(pf, 3.0, 3.4, 0.3, stone, { y: 1.9, z: 0.1 }, 'entrance-frame');
  doorUnit(pf, -0.55, 0.4, 1.0, 2.5, glassLit, trim);
  doorUnit(pf, 0.55, 0.4, 1.0, 2.5, glassLit, trim);
  for (const dx of [-1.6, 0, 1.6]) windowUnit(pf, dx, 0.4 + floorH + 1.6, 1.0, 2.0, dx === 0 ? { frame: trim, glass: glassLit, sill: stone, muntins: true } : { frame: trim, glass, sill: stone, muntins: true });
  gablePrism(root, pW + 0.4, 1.6, 0.6, stone, { y: pH, z: front + pD - 0.2 }, 'pediment');
  box(root, pW + 0.3, 0.3, D + pD + 0.3, stone, { y: pH, z: zc + pD / 2 }, 'cornice');
  for (let i = 0; i < 3; i += 1) box(root, 4.4 - i * 0.4, 0.4 - i * 0.13, 0.4, concrete, { y: (0.4 - i * 0.13) / 2, z: front + pD + 0.2 + i * 0.4 }, 'step');
  // bell cupola
  const cy = pH + 0.3;
  softBox(root, 1.8, 1.0, 1.8, white, { y: cy + 0.5, z: zc }, 'cupola', 0.04);
  for (const [dx, dz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) box(root, 0.14, 1.2, 0.14, white, { x: dx, y: cy + 1.6, z: zc + dz }, 'post');
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.38, 0.55, 10), bronze);
  bell.position.set(0, cy + 1.6, zc);
  bell.name = 'bell';
  root.add(bell);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.35, 1.2, 4), roofTar);
  cap.rotation.y = Math.PI / 4;
  cap.position.set(0, cy + 2.8, zc);
  cap.name = 'cupola-roof';
  root.add(cap);

  // front: lawn edge shrubs, flagpole, path, kerb with a school bus
  box(root, 3.2, 0.06, 4.0, concrete, { y: 0.03, z: front + pD + 3.2 }, 'path');
  for (let x = -W / 2 + 0.6; x < -pW / 2 - 0.2; x += 1.1) blob(root, 0.4, leafDark, { x, y: 0.4, z: front + 0.55 }, 0, 0.85, 'shrub');
  for (let x = pW / 2 + 0.4; x < W / 2; x += 1.1) blob(root, 0.4, leafDark, { x, y: 0.4, z: front + 0.55 }, 0, 0.85, 'shrub');
  flagpole(root, -6.0, front + 3.2, 9, c.flag);
  box(root, 23.8, 0.12, 12 - (front + pD + 5.2), concrete, { y: 0.06, z: (front + pD + 5.2 + 12) / 2 }, 'sidewalk');
  schoolBus(root, { x: 3.0, y: 0.06, z: 10.6, ry: Math.PI / 2 });
  tree(root, -9.6, 7.4, 0.8);
  for (const dx of [-0.35, 0.35]) {
    bar(root, new THREE.Vector3(8.8 + dx, 0, 7.0), new THREE.Vector3(8.8 + dx, 0.8, 7.0), 0.03, steel, 4, 'bike-rack');
  }

  // back: fenced playground and a hard court with a hoop
  const by0 = zc - D / 2;
  box(root, 23.8, 0.06, by0 + 12, asphalt, { y: 0.03, z: (by0 - 12) / 2 }, 'court');
  playground(root, 5.2, -9.0, c.play);
  chainLinkFence(root, [
    [-11.8, by0 - 0.2, -11.8, -11.8],
    [-11.8, -11.8, 11.8, -11.8],
    [11.8, -11.8, 11.8, by0 - 0.2],
  ], 1.6);
  for (const x of [-9.0, -4.6]) box(root, 0.08, 0.02, 4.5, white, { x, y: 0.07, z: -9.3 }, 'stripe');
  box(root, 4.5, 0.02, 0.08, white, { x: -6.8, y: 0.07, z: -7.05 }, 'stripe');
  cylinder(root, 0.08, 0.08, 3.2, steel, { x: -6.8, y: 1.6, z: -11.3 }, 6, 'hoop-pole');
  box(root, 1.6, 1.1, 0.06, white, { x: -6.8, y: 3.1, z: -11.0 }, 'backboard');
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.025, 4, 12), mat('#c8642c'));
  hoop.rotation.x = Math.PI / 2;
  hoop.position.set(-6.8, 2.75, -10.65);
  hoop.name = 'hoop';
  root.add(hoop);

  return root;
}
