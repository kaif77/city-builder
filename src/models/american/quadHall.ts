// Founders' Quad University — American Hometown, services (education), 4×4 cells (32 × 32 m lot).
// A three-storey brick main hall with a clock tower and columned entrance, two lower wings,
// and a front quad with crossing paths, a round fountain, benches, lamps and trees.
// Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bench,
  blob,
  box,
  clockFace,
  cylinder,
  doorUnit,
  flagpole,
  gablePrism,
  mat,
  parkLamp,
  softBox,
  textures,
  tree,
  windowUnit,
  facadeBox,
  facadeTextures,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { brick: '#a2503a', stone: '#e5dcc8', roof: '#4d5a66', accent: '#2f6fa8' },
  { brick: '#7d7f86', stone: '#e0d9c8', roof: '#5b4636', accent: '#3f7d4a' },
];

export function buildQuadHall(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-quad-hall';
  const c = VARIANTS[variant % VARIANTS.length];

  const brick = mat(c.brick, { map: textures.brick(c.brick) });
  const stone = mat(c.stone, { roughness: 0.75 });
  const roofMat = mat(c.roof, { roughness: 0.75, metalness: 0.2 });
  const glass = mat('#56738a', { roughness: 0.12, metalness: 0.25 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const door = mat(c.accent, { roughness: 0.55 });
  const lawn = mat('#7fae58', { roughness: 0.95 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const water = mat('#5f9fc2', { roughness: 0.1, metalness: 0.2 });
  const leaf = mat('#3c6e2e', { roughness: 0.9 });
  const roofTar = mat('#4a4846', { roughness: 0.95 });
  const facade = facadeTextures(c.brick, c.stone, '#56738a', 90 + variant, true);
  const wingMat = mat(c.brick, { map: facade.map, emissiveMap: facade.glow, nightGlow: '#ffffff', roughness: 0.85 });
  const win: WindowStyle = { frame: stone, glass, sill: stone };

  box(root, 31.8, 0.08, 31.8, lawn, { y: 0.04 }, 'lawn');

  // main hall at the back
  const W = 14;
  const D = 8;
  const zc = -9.5;
  const H = 9.6;
  box(root, W + 0.4, 0.6, D + 0.4, stone, { y: 0.3, z: zc }, 'foundation');
  softBox(root, W, H, D, brick, { y: H / 2 + 0.1, z: zc }, 'walls', 0.05);
  box(root, W + 0.6, 0.5, D + 0.6, stone, { y: H + 0.35, z: zc }, 'cornice');
  box(root, W - 0.4, 0.06, D - 0.4, roofTar, { y: H + 0.62, z: zc }, 'roof');
  for (const fy of [4.1, 8.1]) box(root, W + 0.1, 0.18, D + 0.1, stone, { y: fy - 1.9, z: zc }, 'belt');

  const f = new THREE.Group();
  f.position.set(0, 0, zc + D / 2 + 0.02);
  root.add(f);
  for (const row of [1.9, 5.4, 8.0]) {
    for (const dx of [-5.6, -4.0, 4.0, 5.6]) {
      windowUnit(f, dx, row + 0.4, 0.95, row > 7 ? 1.3 : 1.6, (dx + row) % 3 < 1 ? { ...win, glass: glassLit } : win);
    }
  }
  // columned entrance
  for (const dx of [-1.9, -0.65, 0.65, 1.9]) cylinder(root, 0.24, 0.28, 6.0, stone, { x: dx, y: 3.3, z: zc + D / 2 + 1.3 }, 10, 'column');
  box(root, 5.4, 0.5, 2.6, stone, { y: 6.55, z: zc + D / 2 + 0.9 }, 'entablature');
  gablePrism(root, 5.6, 1.4, 0.5, stone, { y: 6.8, z: zc + D / 2 + 2.0 }, 'pediment');
  box(root, 5.2, 0.4, 2.8, stone, { y: 0.2, z: zc + D / 2 + 1.3 }, 'portico-floor');
  const dg = new THREE.Group();
  dg.position.set(0, 0.35, zc + D / 2 + 0.04);
  root.add(dg);
  doorUnit(dg, -0.65, 0, 1.2, 2.8, door, stone, glassLit);
  doorUnit(dg, 0.65, 0, 1.2, 2.8, door, stone, glassLit);
  for (let i = 0; i < 3; i += 1) box(root, 5.6 + i * 0.5, 0.18, 0.5, stone, { y: 0.09 + 0.0, z: zc + D / 2 + 2.9 + i * 0.4 }, 'step');

  // clock tower rising from the roof, with a copper-coloured spire
  const tz = zc + 0.6;
  const tTop = H + 5.2;
  softBox(root, 3.8, tTop - H, 3.8, brick, { y: (H + tTop) / 2, z: tz }, 'tower', 0.05);
  box(root, 4.2, 0.4, 4.2, stone, { y: tTop + 0.2, z: tz }, 'tower-cornice');
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      box(root, 0.5, 0.9, 0.5, stone, { x: s * 1.9, y: tTop + 0.85, z: tz + t * 1.9 }, 'pinnacle');
    }
  }
  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.7, 4.6, 4), roofMat);
  spire.rotation.y = Math.PI / 4;
  spire.position.set(0, tTop + 2.7, tz);
  spire.castShadow = true;
  spire.name = 'spire';
  root.add(spire);
  cylinder(root, 0.05, 0.05, 1.6, mat('#d6d9dc', { metalness: 0.8, roughness: 0.3 }), { y: tTop + 5.8, z: tz }, 6, 'spire-pole');
  clockFace(root, 0, H + 2.6, tz + 1.95, 1.2, stone);

  // two wings with their own windows and low roofs
  for (const side of [-1, 1]) {
    const wx = side * 11.5;
    const wd = 7;
    const ww = 7.6;
    const wh = 6.4;
    const wzc = -8.6;
    box(root, ww + 0.4, 0.5, wd + 0.4, stone, { x: wx, y: 0.25, z: wzc }, 'foundation');
    facadeBox(root, ww, wh, wd, wingMat, { x: wx, y: wh / 2 + 0.1, z: wzc }, ww / 4, 3.2, 'wing');
    box(root, ww + 0.6, 0.4, wd + 0.6, stone, { x: wx, y: wh + 0.3, z: wzc }, 'cornice');
    box(root, ww, 0.06, wd - 0.2, roofTar, { x: wx, y: wh + 0.53, z: wzc }, 'roof');
    // rooftop vent boxes
    box(root, 1.4, 0.8, 1.0, mat('#b9bec3', { metalness: 0.4, roughness: 0.5 }), { x: wx + side * 2, y: wh + 1.0, z: wzc - 1.2 }, 'ac-unit');
  }

  // the quad: crossing paths, round fountain, benches, lamps, trees, flagpole
  box(root, 3.2, 0.1, 17, concrete, { y: 0.1, z: 7.0 }, 'path');
  box(root, 20, 0.1, 2.2, concrete, { y: 0.1, z: 5.5 }, 'path');
  box(root, 2.6, 0.1, 14, concrete, { x: -9.5, y: 0.1, z: 7.8 }, 'path');
  box(root, 2.6, 0.1, 14, concrete, { x: 9.5, y: 0.1, z: 7.8 }, 'path');
  cylinder(root, 3.1, 3.2, 0.7, stone, { y: 0.4, z: 5.5 }, 20, 'fountain-basin');
  cylinder(root, 2.7, 2.7, 0.2, water, { y: 0.72, z: 5.5 }, 20, 'fountain-water');
  cylinder(root, 0.35, 0.5, 1.8, stone, { y: 1.3, z: 5.5 }, 10, 'fountain-column');
  cylinder(root, 1.1, 0.4, 0.3, stone, { y: 2.3, z: 5.5 }, 12, 'fountain-bowl');
  for (const s of [-1, 1]) {
    bench(root, { x: s * 5.2, y: 0.1, z: 3.2, ry: 0 });
    bench(root, { x: s * 6.4, y: 0.1, z: 8.4, ry: s * Math.PI / 2 });
    parkLamp(root, s * 2.6, 2.4, 3.6);
    parkLamp(root, s * 2.6, 10.6, 3.6);
    tree(root, s * 13.2, 3.2, 0.9);
    tree(root, s * 13.4, 12.6, 0.85);
    for (let x = 1.6; x <= 3.4; x += 1.0) blob(root, 0.4, leaf, { x: s * x, y: 0.38, z: zc + D / 2 + 0.8 + 2.5 }, 0, 0.85, 'shrub');
  }
  flagpole(root, -15, 14.5, 9.5, c.accent);
  return root;
}
