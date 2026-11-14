// Skyline Office Tower — American Hometown, offices, 3×3 cells (24 × 24 m lot), 20 floors.
// Glass tower on a two-storey lobby base, stepping back near the top to a crown and spire,
// with a front plaza and fountain. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  box,
  curtainWallTextures,
  cylinder,
  facadeBox,
  mat,
  softBox,
  streetLamp,
  textures,
  tree,
} from '../kit';

export const VARIANTS = [
  { glass: '#4f86b8', mullion: '#c9d3dc', spandrel: '#2c3f52', stone: '#d9d4c8', metal: '#c9ced3' },
  { glass: '#a8875a', mullion: '#5a4a3a', spandrel: '#3a2f26', stone: '#cbbfa8', metal: '#8a6f4a' },
];

export function buildSkylineTower(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-skyline-tower';
  const c = VARIANTS[variant % VARIANTS.length];

  const wallTex = curtainWallTextures(c.glass, c.mullion, c.spandrel, 101 + variant);
  const curtain = mat(c.glass, { map: wallTex.map, emissiveMap: wallTex.glow, nightGlow: '#d6e2ee', roughness: 0.15, metalness: 0.45 });
  const lobbyGlass = mat(c.glass, { roughness: 0.05, metalness: 0.4, nightGlow: '#fff1d6' });
  const stone = mat(c.stone, { roughness: 0.6 });
  const metal = mat(c.metal, { roughness: 0.3, metalness: 0.8 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const water = mat('#5fa8c8', { roughness: 0.05, metalness: 0.2, nightGlow: '#7fc4e8' });
  const roofTar = mat('#4a4846', { roughness: 0.95 });
  const beacon = mat('#ff3b30', { nightGlow: '#ff3b30' });
  const wood = mat('#7a5236', { roughness: 0.8 });

  const zc = -2.5;
  // ---- two-storey lobby base ----
  const bW = 21;
  const bD = 15;
  const bFront = zc + bD / 2;
  const bH = 8.4;
  box(root, bW, bH, bD, lobbyGlass, { y: bH / 2, z: zc }, 'lobby');
  for (let x = -bW / 2; x <= bW / 2 + 0.01; x += bW / 7) {
    box(root, 0.8, bH, 0.8, stone, { x, y: bH / 2, z: bFront }, 'pier');
  }
  box(root, bW + 0.4, 0.4, bD + 0.4, stone, { y: 4.2, z: zc }, 'ledge');
  box(root, bW + 0.8, 0.8, bD + 0.8, stone, { y: bH + 0.4, z: zc }, 'cornice');
  box(root, bW - 0.6, 0.05, bD - 0.6, roofTar, { y: bH + 0.82, z: zc }, 'roof');
  // entrance canopy
  softBox(root, 6.4, 0.35, 3.0, metal, { y: 4.6, z: bFront + 1.5 }, 'canopy', 0.06);
  for (const dx of [-2, 0, 2]) box(root, 0.5, 0.05, 0.5, mat('#ffffff', { nightGlow: '#fff2d6' }), { x: dx, y: 4.4, z: bFront + 2.2 }, 'porch-light');

  // ---- tower: 14 floors of curtain wall ----
  const floorH = 3.6;
  const tW = 15;
  const tD = 12.5;
  const t0 = bH + 0.8;
  const t1 = t0 + floorH * 14;
  facadeBox(root, tW, t1 - t0, tD, curtain, { y: (t0 + t1) / 2, z: zc }, tW / 8, floorH, 'tower');
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) box(root, 0.5, t1 - t0, 0.5, metal, { x: (sx * tW) / 2, y: (t0 + t1) / 2, z: zc + (sz * tD) / 2 }, 'corner-fin');
  }
  box(root, tW + 0.5, 0.6, tD + 0.5, metal, { y: t1 + 0.3, z: zc }, 'ledge');

  // ---- setback: 3 floors ----
  const sW = 11.2;
  const sD = 9.4;
  const s0 = t1 + 0.6;
  const s1 = s0 + floorH * 3;
  facadeBox(root, sW, s1 - s0, sD, curtain, { y: (s0 + s1) / 2, z: zc }, sW / 6, floorH, 'setback');
  box(root, sW + 0.4, 0.5, sD + 0.4, metal, { y: s1 + 0.25, z: zc }, 'ledge');

  // ---- crown: 1 floor, then a spire with a beacon ----
  const cW = 7.2;
  const cD = 6.2;
  const c0 = s1 + 0.5;
  const c1 = c0 + floorH;
  facadeBox(root, cW, c1 - c0, cD, curtain, { y: (c0 + c1) / 2, z: zc }, cW / 4, floorH, 'crown');
  const cap = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(cW, cD) / 2, 3.0, 4), metal);
  cap.rotation.y = Math.PI / 4;
  cap.scale.set(cW / Math.hypot(cW, cD) * 1.42, 1, cD / Math.hypot(cW, cD) * 1.42);
  cap.position.set(0, c1 + 1.5, zc);
  cap.castShadow = true;
  cap.name = 'crown-cap';
  root.add(cap);
  cylinder(root, 0.12, 0.3, 9, metal, { y: c1 + 3 + 4.5, z: zc }, 8, 'spire');
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), beacon);
  light.position.set(0, c1 + 12.2, zc);
  light.name = 'beacon';
  root.add(light);

  // ---- plaza: fountain, planters with trees, benches, lamps ----
  box(root, 23.8, 0.14, 12 - bFront, concrete, { y: 0.07, z: (bFront + 12) / 2 }, 'plaza');
  const fz = bFront + 4.0;
  cylinder(root, 2.2, 2.3, 0.55, stone, { y: 0.4, z: fz }, 20, 'fountain');
  cylinder(root, 1.95, 1.95, 0.05, water, { y: 0.66, z: fz }, 20, 'fountain-water');
  cylinder(root, 0.12, 0.25, 1.6, water, { y: 1.3, z: fz }, 8, 'fountain-jet');
  for (const x of [-8.2, 8.2]) {
    softBox(root, 2.4, 0.7, 2.4, stone, { x, y: 0.45, z: fz }, 'planter', 0.06);
    tree(root, x, fz, 0.8);
    box(root, 1.6, 0.08, 0.5, wood, { x: x * 0.6, y: 0.55, z: fz + 1.8 }, 'bench');
    box(root, 1.6, 0.42, 0.4, stone, { x: x * 0.6, y: 0.3, z: fz + 1.8 }, 'bench');
  }
  streetLamp(root, -4.0, 11.3, 1);
  streetLamp(root, 4.0, 11.3, -1);

  return root;
}
