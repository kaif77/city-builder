// Picnic Grove — American Hometown, parks, 3×2 cells (24 × 16 m lot).
// Grove of trees with picnic tables, an open grill shelter, barbecue grills, a gravel
// path, bins, lamps and a small gravel car park. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import { box, car, cylinder, gableRoof, grill, mat, parkLamp, picnicTable, textures, tree } from '../kit';

export const VARIANTS = [
  { leaf: ['#4f8a3c', '#3c6e2e'], roof: '#7a3a2a', table: '#9b7a52' },
  { leaf: ['#d0782f', '#b8402f'], roof: '#4e5a52', table: '#8a6a4a' },
];

export function buildPicnicGrove(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-picnic-grove';
  const c = VARIANTS[variant % VARIANTS.length];

  const lawn = mat('#7fae5a', { roughness: 1 });
  const gravel = mat('#c7bca4', { map: textures.gravel(), roughness: 1 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const wood = mat('#8b6a4a', { roughness: 0.85 });
  const roof = mat(c.roof, { map: textures.shingles(c.roof), roughness: 0.9 });
  const bin = mat('#3f5b46', { roughness: 0.7 });

  box(root, 23.8, 0.06, 15.8, lawn, { y: 0.03 }, 'lawn');

  // gravel car park along the road and a winding path into the grove
  box(root, 10.0, 0.06, 3.4, gravel, { x: 6.4, y: 0.06, z: 6.1 }, 'car-park');
  car(root, '#2f6fa8', { x: 4.4, y: 0.09, z: 6.1, ry: Math.PI / 2 });
  car(root, '#e8e4da', { x: 9.0, y: 0.09, z: 6.1, ry: Math.PI / 2 });
  for (const [x, z, w, d, ry] of [[0.6, 5.2, 1.6, 4.0, 0.2], [-0.4, 1.8, 1.6, 3.6, -0.3], [1.6, -1.6, 1.6, 4.2, 0.5], [4.2, -3.4, 1.6, 3.0, 1.2]] as [number, number, number, number, number][]) {
    box(root, w, 0.06, d, gravel, { x, y: 0.065, z, ry }, 'path');
  }

  // open grill shelter: slab, six posts, gable roof, tables and a lamp inside
  const sx = 6.6;
  const sz = -3.4;
  const sW = 7.6;
  const sD = 5.0;
  box(root, sW + 0.6, 0.2, sD + 0.6, concrete, { x: sx, y: 0.1, z: sz }, 'shelter-slab');
  for (const dx of [-sW / 2 + 0.2, 0, sW / 2 - 0.2]) {
    for (const dz of [-sD / 2 + 0.2, sD / 2 - 0.2]) box(root, 0.25, 2.6, 0.25, wood, { x: sx + dx, y: 1.5, z: sz + dz }, 'post');
  }
  gableRoof(root, { width: sW, depth: sD, eaveY: 2.8, rise: 1.4, overhang: 0.5, xc: sx, zc: sz, roof, ends: wood, trim: wood, gutters: false });
  picnicTable(root, { x: sx - 1.8, y: 0.2, z: sz }, c.table);
  picnicTable(root, { x: sx + 1.8, y: 0.2, z: sz }, c.table);
  box(root, 0.3, 0.3, 0.3, mat('#fff4dc', { nightGlow: '#ffcf7a' }), { x: sx, y: 2.6, z: sz }, 'porch-light');
  grill(root, sx + sW / 2 + 0.8, sz + 1.2);

  // tables under the trees, grills, bins
  const tables: [number, number, number][] = [[-8.0, 2.4, 0.3], [-4.0, -1.0, -0.4], [-8.6, -4.6, 0.1], [-2.6, 4.2, 0.6]];
  for (const [x, z, ry] of tables) picnicTable(root, { x, y: 0.06, z, ry }, c.table);
  grill(root, -6.2, 0.2);
  grill(root, -6.6, -6.6);
  for (const [x, z] of [[-1.2, -4.4], [3.0, 3.2]] as [number, number][]) cylinder(root, 0.25, 0.25, 0.9, bin, { x, y: 0.45, z }, 10, 'bin');

  // the grove
  for (const [x, z, s] of [[-10.0, -0.8, 1.0], [-5.6, -3.6, 0.95], [-9.4, 5.4, 0.85], [-5.4, 2.4, 0.9], [-1.4, -6.4, 0.85], [2.0, 2.0, 0.75], [-10.0, -6.2, 0.8]] as [number, number, number][]) {
    tree(root, x, z, s, c.leaf[0], c.leaf[1]);
  }
  parkLamp(root, 0.2, 7.2);
  parkLamp(root, -3.2, -3.0);

  return root;
}
