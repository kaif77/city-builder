// Ball Field — American Hometown, parks, 4×4 cells (32 × 32 m lot).
// Sandlot diamond with a chain-link backstop, two small bleachers, players' benches, a low
// outfield fence with foul poles and two light poles. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import { bench, box, chainLinkFence, cylinder, mat, scaleUV, stripes, textures, tree } from '../kit';

export const VARIANTS = [
  { bleacher: '#3f7d4a' },
  { bleacher: '#c9ced3' },
];

export function buildBallField(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-ball-field';
  const c = VARIANTS[variant % VARIANTS.length];

  const lawn = mat('#7fae5a', { roughness: 1 });
  const grass = mat('#ffffff', { map: stripes('#6fa64a', '#5f9640'), roughness: 1 });
  const dirt = mat('#b0754a', { roughness: 1 });
  const white = mat('#f6f4ee', { roughness: 0.6 });
  const bleacher = mat(c.bleacher, { roughness: 0.4, metalness: 0.5 });
  const steel = mat('#8e959b', { roughness: 0.4, metalness: 0.7 });
  const yellow = mat('#e0b34a', { roughness: 0.5 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const flood = mat('#ffffff', { nightGlow: '#f4f8ff' });
  const roof = mat('#5d6066', { roughness: 0.6, metalness: 0.4 });

  box(root, 31.8, 0.06, 31.8, lawn, { y: 0.03 }, 'lawn');

  // diamond: home at (0, hz); fair territory opens towards -z
  const hz = 10.5;
  const fieldR = 21;
  const outfield = new THREE.Mesh(scaleUV(new THREE.CircleGeometry(fieldR, 24, Math.PI / 4, Math.PI / 2), 5, 5), grass);
  outfield.rotation.x = -Math.PI / 2;
  outfield.position.set(0, 0.07, hz);
  outfield.name = 'outfield';
  root.add(outfield);
  const infield = new THREE.Mesh(new THREE.CircleGeometry(9.5, 18, Math.PI / 4, Math.PI / 2), dirt);
  infield.rotation.x = -Math.PI / 2;
  infield.position.set(0, 0.09, hz);
  infield.name = 'infield';
  root.add(infield);
  const base = 8;
  const diag = base / Math.SQRT2;
  box(root, base * 0.75, 0.04, base * 0.75, mat('#6fa64a', { roughness: 1 }), { y: 0.11, z: hz - diag, ry: Math.PI / 4 }, 'infield-grass');
  for (const [x, z] of [[diag, hz - diag], [0, hz - diag * 2], [-diag, hz - diag]] as [number, number][]) {
    box(root, 0.4, 0.08, 0.4, white, { x, y: 0.14, z, ry: Math.PI / 4 }, 'base');
  }
  box(root, 0.45, 0.06, 0.45, white, { y: 0.13, z: hz }, 'home-plate');
  cylinder(root, 1.4, 1.6, 0.2, dirt, { y: 0.12, z: hz - diag }, 14, 'mound');
  const home = new THREE.Mesh(new THREE.CircleGeometry(2.0, 14), dirt);
  home.rotation.x = -Math.PI / 2;
  home.position.set(0, 0.08, hz);
  home.name = 'infield';
  root.add(home);
  for (const s of [-1, 1]) {
    const len = fieldR - 0.4;
    box(root, 0.1, 0.03, len, white, { x: (s * len) / 2 / Math.SQRT2, y: 0.12, z: hz - len / 2 / Math.SQRT2, ry: -s * (Math.PI / 4) }, 'foul-line');
  }

  // low outfield fence on an arc, foul poles
  const segs: [number, number, number, number][] = [];
  const n = 8;
  for (let i = 0; i < n; i += 1) {
    const a0 = Math.PI / 4 + (Math.PI / 2) * (i / n);
    const a1 = Math.PI / 4 + (Math.PI / 2) * ((i + 1) / n);
    segs.push([Math.cos(a0) * fieldR, hz - Math.sin(a0) * fieldR, Math.cos(a1) * fieldR, hz - Math.sin(a1) * fieldR]);
  }
  chainLinkFence(root, segs, 1.4);
  for (const s of [-1, 1]) cylinder(root, 0.1, 0.1, 8, yellow, { x: s * fieldR * Math.SQRT1_2, y: 4, z: hz - fieldR * Math.SQRT1_2 }, 8, 'foul-pole');

  // backstop behind home
  const br = 4.2;
  const back: [number, number, number, number][] = [];
  for (let i = 0; i < 3; i += 1) {
    const a0 = -Math.PI * 0.25 - (Math.PI * 0.5 * i) / 3;
    const a1 = -Math.PI * 0.25 - (Math.PI * 0.5 * (i + 1)) / 3;
    back.push([Math.cos(a0) * br, hz - Math.sin(a0) * br, Math.cos(a1) * br, hz - Math.sin(a1) * br]);
  }
  chainLinkFence(root, back, 4.0);

  // players' benches with small roofs, and bleachers behind them, along each baseline
  for (const s of [-1, 1]) {
    const ry = s * (Math.PI / 4);
    const bx = s * 5.6;
    const bz = hz - 1.4;
    bench(root, { x: bx, y: 0.06, z: bz, ry: ry + Math.PI });
    box(root, 2.4, 0.08, 1.2, roof, { x: bx + s * 0.25, y: 2.2, z: bz + 0.25, ry }, 'bench-roof');
    for (const d of [-1, 1]) cylinder(root, 0.05, 0.05, 2.2, steel, { x: bx + s * 0.25 + d * Math.cos(ry), y: 1.1, z: bz + 0.25 - d * Math.sin(ry) }, 6, 'post');
    const g = new THREE.Group();
    g.name = 'bleachers';
    g.position.set(s * 8.4, 0, hz + 1.6);
    g.rotation.y = ry;
    root.add(g);
    for (let k = 0; k < 4; k += 1) {
      box(g, 5.0, 0.1, 0.5, bleacher, { y: 0.4 + k * 0.4, z: k * 0.5 }, 'bleacher-seat');
      box(g, 5.0, 0.4, 0.04, steel, { y: 0.2 + k * 0.4, z: k * 0.5 - 0.25 }, 'bleacher-riser');
    }
    for (const dx of [-2.4, 2.4]) box(g, 0.08, 1.9, 2.0, steel, { x: dx, y: 0.95, z: 0.75 }, 'bleacher-frame');
  }

  // light poles, path from the road, a shade tree
  for (const s of [-1, 1]) {
    const x = s * 14.6;
    const z = 2.0;
    cylinder(root, 0.18, 0.28, 16, steel, { x, y: 8, z }, 8, 'light-tower');
    box(root, 2.4, 1.2, 0.3, steel, { x, y: 16.4, z, ry: -s * 0.9 }, 'light-bank');
    box(root, 2.2, 1.0, 0.1, flood, { x: x - s * 0.2, y: 16.4, z: z - 0.15, ry: -s * 0.9 }, 'floodlight');
  }
  box(root, 2.0, 0.06, 15.8 - hz - 4.8, concrete, { y: 0.06, z: (hz + 4.8 + 15.8) / 2 }, 'path');
  tree(root, -13.4, 13.0, 0.9);
  tree(root, 13.4, 13.0, 0.85);

  return root;
}
