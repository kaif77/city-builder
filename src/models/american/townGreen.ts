// Town Green — American Hometown, parks, 3×3 cells (24 × 24 m lot).
// Square lawn with crossing paths, an octagonal bandstand in the middle, shade trees,
// benches, flower beds and lamps. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import { bar, bench, blob, box, cylinder, mat, parkLamp, textures, tree } from '../kit';

export const VARIANTS = [
  { stand: '#f6f4ee', roof: '#5a5f66', trim: '#2f4a6b' },
  { stand: '#e8f0e4', roof: '#3f6b45', trim: '#3f6b45' },
];

export function buildTownGreen(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-town-green';
  const c = VARIANTS[variant % VARIANTS.length];

  const lawn = mat('#7fae5a', { roughness: 1 });
  const path = mat('#d6cbb4', { map: textures.gravel(), roughness: 1 });
  const stand = mat(c.stand, { roughness: 0.55 });
  const roof = mat(c.roof, { map: textures.shingles(c.roof), roughness: 0.9 });
  const trim = mat(c.trim, { roughness: 0.5 });
  const soil = mat('#6b5a45', { roughness: 1 });
  const hedge = mat('#3c6e2e', { roughness: 0.9 });
  const flowers = ['#d9667a', '#e0b34a', '#f4efe2', '#8a6ad0'].map((col) => mat(col, { roughness: 0.8 }));
  const lantern = mat('#fff4dc', { nightGlow: '#ffcf7a' });

  box(root, 23.8, 0.06, 23.8, lawn, { y: 0.03 }, 'lawn');
  box(root, 2.4, 0.06, 23.8, path, { y: 0.07 }, 'path');
  box(root, 23.8, 0.06, 2.4, path, { y: 0.07 }, 'path');
  cylinder(root, 5.0, 5.0, 0.06, path, { y: 0.075 }, 24, 'path');

  // octagonal bandstand: raised floor, posts, railing, roof with a cupola
  const r = 3.2;
  const floorY = 0.9;
  cylinder(root, r, r + 0.2, floorY, stand, { y: floorY / 2 }, 8, 'bandstand-base');
  cylinder(root, r + 0.15, r + 0.15, 0.12, trim, { y: floorY, z: 0 }, 8, 'bandstand-floor');
  const postH = 2.8;
  const corners: THREE.Vector3[] = [];
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const p = new THREE.Vector3(Math.sin(a) * (r - 0.15), 0, Math.cos(a) * (r - 0.15));
    corners.push(p);
    cylinder(root, 0.1, 0.1, postH, stand, { x: p.x, y: floorY + postH / 2, z: p.z }, 8, 'post');
  }
  for (let i = 0; i < 8; i += 1) {
    const a = corners[i];
    const b = corners[(i + 1) % 8];
    const mid = (i * 2 + 1) * (Math.PI / 8) + Math.PI / 8;
    if (Math.abs(Math.sin(mid)) < 0.2 && Math.cos(mid) > 0) continue; // opening towards the road
    bar(root, new THREE.Vector3(a.x, floorY + 0.85, a.z), new THREE.Vector3(b.x, floorY + 0.85, b.z), 0.04, trim, 4, 'rail');
    for (let k = 1; k < 5; k += 1) {
      const t = k / 5;
      box(root, 0.05, 0.8, 0.05, stand, { x: a.x + (b.x - a.x) * t, y: floorY + 0.45, z: a.z + (b.z - a.z) * t }, 'baluster');
    }
  }
  const roofCone = new THREE.Mesh(new THREE.ConeGeometry(r + 0.7, 1.9, 8), roof);
  roofCone.rotation.y = Math.PI / 8;
  roofCone.position.y = floorY + postH + 0.95;
  roofCone.castShadow = true;
  roofCone.name = 'bandstand-roof';
  root.add(roofCone);
  cylinder(root, r + 0.7, r + 0.7, 0.2, trim, { y: floorY + postH + 0.05 }, 8, 'fascia');
  cylinder(root, 0.6, 0.6, 0.6, stand, { y: floorY + postH + 2.0 }, 8, 'cupola');
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.7, 8), roof);
  cap.position.y = floorY + postH + 2.65;
  cap.name = 'bandstand-roof';
  root.add(cap);
  bar(root, new THREE.Vector3(0, floorY + postH + 3.0, 0), new THREE.Vector3(0, floorY + postH + 3.6, 0), 0.03, trim, 4, 'finial');
  box(root, 0.3, 0.3, 0.3, lantern, { y: floorY + postH - 0.3 }, 'porch-light');
  for (let i = 0; i < 3; i += 1) box(root, 2.0, floorY - i * 0.3, 0.35, stand, { y: (floorY - i * 0.3) / 2, z: r + 0.15 + i * 0.35 }, 'step');

  // trees round the edge, benches along the paths, flower rings, hedged corners, lamps
  for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9], [-9.5, 0], [9.5, 0], [0, -9.5]] as [number, number][]) {
    tree(root, x, z, 0.9);
  }
  for (const [x, z, ry] of [
    [-6.5, 1.8, Math.PI], [6.5, 1.8, Math.PI], [-6.5, -1.8, 0], [6.5, -1.8, 0],
    [1.8, -6.5, -Math.PI / 2], [-1.8, -6.5, Math.PI / 2], [1.8, 6.5, -Math.PI / 2], [-1.8, 6.5, Math.PI / 2],
  ] as [number, number, number][]) {
    bench(root, { x, y: 0.06, z, ry });
  }
  for (const [x, z] of [[-4.6, -4.6], [4.6, -4.6], [-4.6, 4.6], [4.6, 4.6]] as [number, number][]) {
    cylinder(root, 1.4, 1.5, 0.25, soil, { x, y: 0.13, z }, 12, 'flower-bed');
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      blob(root, 0.28, flowers[i % 4], { x: x + Math.cos(a) * 0.9, y: 0.45, z: z + Math.sin(a) * 0.9 }, 0, 0.8, 'shrub');
    }
  }
  for (const [x, z] of [[-11, -11], [11, -11], [-11, 11], [11, 11]] as [number, number][]) {
    box(root, 1.4, 0.9, 1.4, hedge, { x: x * 0.95, y: 0.45, z: z * 0.95 }, 'hedge');
  }
  for (const [x, z] of [[-1.8, 10.6], [1.8, -10.6], [10.6, 1.8], [-10.6, -1.8]] as [number, number][]) parkLamp(root, x, z);

  return root;
}
