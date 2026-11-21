// Rest Hill Cemetery — American Hometown, services (death care), 4×4 cells (32 × 32 m lot).
// A walled burial ground with a stone gate and iron fence, a small chapel with a bell cupola,
// rows of headstones with flowers, a winding gravel path, a few benches and cypress trees.
// Our own design. No text, no names on stones, no religious symbols. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  bench,
  blob,
  box,
  cylinder,
  doorUnit,
  gableRoof,
  mat,
  parkLamp,
  softBox,
  textures,
  tree,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { stone: '#b9b6ae', wall: '#e5dcc8', roof: '#4f5f52', iron: '#2f3338' },
  { stone: '#a7aaaf', wall: '#d4c9b0', roof: '#6b4a3a', iron: '#3a3a3a' },
];

export function buildRestHillCemetery(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-rest-hill-cemetery';
  const c = VARIANTS[variant % VARIANTS.length];

  const stone = mat(c.stone, { roughness: 0.85 });
  const wall = mat(c.wall, { roughness: 0.8 });
  const roofMat = mat(c.roof, { roughness: 0.8 });
  const iron = mat(c.iron, { roughness: 0.5, metalness: 0.6 });
  const lawn = mat('#79a655', { roughness: 0.95 });
  const gravel = mat('#c9bfa6', { roughness: 1 });
  const glass = mat('#56738a', { roughness: 0.12, metalness: 0.25 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const doorMat = mat('#5a4636', { roughness: 0.6 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const cypress = mat('#2f5a2c', { roughness: 0.9 });
  const trunk = mat('#5a4636');
  const flowers = [mat('#e8c34a'), mat('#c9d4e6'), mat('#d67a8c')];

  box(root, 31.8, 0.08, 31.8, lawn, { y: 0.04 }, 'lawn');

  // iron fence on three sides, low stone wall and gate piers at the front
  const edge = 15.2;
  const fenceSide = (x0: number, z0: number, x1: number, z1: number) => {
    const length = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.round(length / 1.6);
    bar(root, new THREE.Vector3(x0, 1.45, z0), new THREE.Vector3(x1, 1.45, z1), 0.04, iron, 4, 'fence-rail');
    bar(root, new THREE.Vector3(x0, 0.35, z0), new THREE.Vector3(x1, 0.35, z1), 0.04, iron, 4, 'fence-rail');
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      box(root, 0.08, 1.7, 0.08, iron, { x: x0 + (x1 - x0) * t, y: 0.85, z: z0 + (z1 - z0) * t }, 'fence-post');
    }
  };
  fenceSide(-edge, -edge, edge, -edge);
  fenceSide(-edge, -edge, -edge, edge);
  fenceSide(edge, -edge, edge, edge);
  fenceSide(-edge, edge, -3, edge);
  fenceSide(3, edge, edge, edge);
  for (const s of [-1, 1]) {
    softBox(root, 1.2, 3.4, 1.2, stone, { x: s * 2.8, y: 1.7, z: edge }, 'gate-pier', 0.04);
    box(root, 1.5, 0.3, 1.5, stone, { x: s * 2.8, y: 3.5, z: edge }, 'pier-cap');
  }
  bar(root, new THREE.Vector3(-2.8, 3.1, edge), new THREE.Vector3(2.8, 3.1, edge), 0.06, iron, 6, 'gate-arch');
  bar(root, new THREE.Vector3(-2.8, 3.4, edge), new THREE.Vector3(0, 4.1, edge), 0.05, iron, 4, 'gate-arch');
  bar(root, new THREE.Vector3(2.8, 3.4, edge), new THREE.Vector3(0, 4.1, edge), 0.05, iron, 4, 'gate-arch');

  // winding gravel path from the gate to the chapel
  for (const [x, z, w, d] of [[0, 12.8, 3, 4.2], [-1.6, 8.2, 3, 4.8], [-3.0, 3.6, 3, 4.4], [-2.0, -1.2, 3, 5.4], [0, -4.6, 3, 3]]) {
    box(root, w, 0.09, d, gravel, { x, y: 0.1, z }, 'path');
  }
  box(root, 14, 0.09, 2.2, gravel, { x: 5, y: 0.1, z: 1.2 }, 'path');

  // chapel at the back
  const cz = -11;
  const cw = 8;
  const cd = 6;
  box(root, cw + 0.4, 0.5, cd + 0.4, stone, { x: 0, y: 0.25, z: cz }, 'foundation');
  softBox(root, cw, 3.8, cd, wall, { x: 0, y: 2.4, z: cz }, 'walls', 0.04);
  gableRoof(root, { width: cw, depth: cd, eaveY: 4.3, rise: 2.4, overhang: 0.5, zc: cz, roof: roofMat, ends: wall, trim: stone });
  softBox(root, 1.5, 1.3, 1.5, wall, { x: 0, y: 7.55, z: cz }, 'cupola', 0.04);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1.1, 4), roofMat);
  cap.rotation.y = Math.PI / 4;
  cap.position.set(0, 8.75, cz);
  cap.castShadow = true;
  cap.name = 'cupola-roof';
  root.add(cap);
  const win: WindowStyle = { frame: stone, glass, sill: stone };
  const cf = new THREE.Group();
  cf.position.set(0, 0, cz + cd / 2 + 0.02);
  root.add(cf);
  doorUnit(cf, 0, 0.5, 1.2, 2.5, doorMat, stone);
  for (const dx of [-2.6, 2.6]) windowUnit(cf, dx, 2.6, 0.8, 1.7, { ...win, glass: glassLit });
  for (const side of [-1, 1]) {
    const s = new THREE.Group();
    s.position.set(side * (cw / 2 + 0.02), 0, cz);
    s.rotation.y = (side * Math.PI) / 2;
    root.add(s);
    for (const u of [-1.6, 1.6]) windowUnit(s, u, 2.6, 0.8, 1.7, win);
  }
  box(root, 2.2, 0.14, 1.4, concrete, { x: 0, y: 0.07, z: cz + cd / 2 + 0.9 }, 'step');

  // headstones in rows (plain, no inscriptions), with the odd bunch of flowers
  let n = 0;
  for (const z of [-4.2, 0.0, 4.2]) {
    for (const x of [-11, -9, -7, 7, 9, 11, 13.2]) {
      if (x === 13.2 && z === 0) continue;
      const tall = 0.9 + ((n * 7) % 4) * 0.12;
      box(root, 0.7, tall, 0.2, stone, { x, y: tall / 2 + 0.05, z, ry: ((n % 3) - 1) * 0.05 }, 'headstone');
      cylinder(root, 0.35, 0.35, 0.2, stone, { x, y: tall + 0.05, z, rx: Math.PI / 2 }, 8, 'headstone-top');
      box(root, 0.8, 0.12, 1.6, stone, { x, y: 0.08, z: z + 1.0 }, 'grave-kerb');
      if (n % 4 === 0) blob(root, 0.18, flowers[n % 3], { x, y: 0.24, z: z + 0.5 }, 0, 0.7, 'flowers');
      n += 1;
    }
  }
  // a larger family monument
  box(root, 2.2, 0.5, 2.2, stone, { x: 9, y: 0.25, z: 10 }, 'monument-base');
  softBox(root, 1.3, 3.0, 1.3, stone, { x: 9, y: 2.0, z: 10 }, 'monument', 0.05);
  box(root, 1.6, 0.25, 1.6, stone, { x: 9, y: 3.6, z: 10 }, 'monument-cap');

  // benches, lamps, cypress and shade trees
  bench(root, { x: 3.2, y: 0.08, z: 8.2, ry: -Math.PI / 2 });
  bench(root, { x: -5.4, y: 0.08, z: -3.0, ry: Math.PI / 2 });
  parkLamp(root, 2.2, 11.4, 3.2);
  parkLamp(root, -4.6, -0.6, 3.2);
  for (const [x, z] of [[-13.4, -13.4], [13.4, -13.4], [-13.4, 3], [13.4, 8], [-13.4, 11], [6, -8]]) {
    cylinder(root, 0.15, 0.2, 1.0, trunk, { x, y: 0.5, z }, 6, 'trunk');
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.1, 5.4, 7), cypress);
    cone.position.set(x, 3.6, z);
    cone.castShadow = true;
    cone.name = 'cypress';
    root.add(cone);
  }
  tree(root, -9.6, 11.2, 0.8);
  tree(root, 10.4, -9.6, 0.8);
  return root;
}
