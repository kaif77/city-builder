// Cedar Creek Sawmill — American Hometown, industry, 4×3 cells (32 × 24 m lot).
// A long gabled mill shed with an open side, a log deck with stacked logs and a log ramp, a
// debarker, a chip cyclone with a duct, kiln-dried lumber stacks on stickers, a loader and a
// flatbed truck. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  battens,
  box,
  corrugated,
  cylinder,
  doorUnit,
  gableRoof,
  mat,
  smoke,
  textures,
  truck,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { wall: '#8a5a3a', roof: '#6f7a82', lumber: '#d4b078', accent: '#d9a43a' },
  { wall: '#6b7a5a', roof: '#8a6a52', lumber: '#c9a46a', accent: '#c8453a' },
];

export function buildCedarCreekSawmill(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-cedar-creek-sawmill';
  const c = VARIANTS[variant % VARIANTS.length];

  const wall = mat(c.wall, { map: battens(c.wall), roughness: 0.85 });
  const roofMat = mat(c.roof, { map: corrugated(c.roof), roughness: 0.55, metalness: 0.4 });
  const bark = mat('#5a4636', { roughness: 0.95 });
  const lumber = mat(c.lumber, { roughness: 0.9 });
  const sticker = mat('#8a6a42', { roughness: 0.9 });
  const yard = mat('#a58a62', { roughness: 1 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const steel = mat('#8e959b', { roughness: 0.4, metalness: 0.7 });
  const dark = mat('#2f3338', { roughness: 0.7 });
  const accent = mat(c.accent, { roughness: 0.5 });
  const glass = mat('#56738a', { roughness: 0.12, metalness: 0.25 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const door = mat('#d3d7db', { roughness: 0.5, metalness: 0.4 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const win: WindowStyle = { frame: steel, glass, sill: concrete };

  box(root, 31.8, 0.08, 23.8, yard, { y: 0.04 }, 'yard');
  box(root, 31.8, 0.06, 3.6, mat('#55585c', { roughness: 0.95 }), { y: 0.1, z: 10.0 }, 'road');

  // mill shed: closed back and ends, open front bay along the road side
  const mx = 3.0;
  const mz = -4.0;
  const W = 18;
  const D = 8;
  const H = 5.4;
  box(root, W + 0.3, 0.3, D + 0.3, concrete, { x: mx, y: 0.15, z: mz }, 'foundation');
  box(root, W, H, 0.3, wall, { x: mx, y: H / 2 + 0.3, z: mz - D / 2 + 0.15 }, 'mill-wall');
  for (const s of [-1, 1]) box(root, 0.3, H, D, wall, { x: mx + s * (W / 2 - 0.15), y: H / 2 + 0.3, z: mz }, 'mill-wall');
  gableRoof(root, { width: W, depth: D, eaveY: H + 0.3, rise: 1.8, overhang: 0.6, zc: mz, xc: mx, roof: roofMat, ends: wall, trim: concrete });
  for (let k = 0; k < 5; k += 1) cylinder(root, 0.14, 0.14, H, steel, { x: mx - W / 2 + 1.0 + k * 4.0, y: H / 2 + 0.3, z: mz + D / 2 - 0.1 }, 8, 'shed-post');
  // saw line inside: bench, carriage rails, saw blade disc
  box(root, W - 3, 0.7, 1.6, dark, { x: mx, y: 0.65, z: mz }, 'saw-bench');
  for (const dz of [-0.9, 0.9]) box(root, W - 3, 0.08, 0.12, steel, { x: mx, y: 1.05, z: mz + dz }, 'carriage-rail');
  cylinder(root, 1.3, 1.3, 0.08, steel, { x: mx - 2.0, y: 2.0, z: mz, rx: Math.PI / 2 }, 20, 'saw-blade');
  box(root, 1.2, 1.2, 1.0, accent, { x: mx - 2.0, y: 3.0, z: mz }, 'saw-motor');
  for (let k = 0; k < 6; k += 1) box(root, 0.35, 0.14, 1.2, lumber, { x: mx + 3 + k * 0.8, y: 1.15, z: mz + 0.2 }, 'plank');
  // end office wing with door and windows
  const of = new THREE.Group();
  of.position.set(mx + W / 2 + 0.3, 0, mz + 0.5);
  of.rotation.y = Math.PI / 2;
  root.add(of);
  doorUnit(of, 0, 0.3, 1.0, 2.2, door, steel);
  windowUnit(of, 2.2, 2.0, 1.0, 1.1, { ...win, glass: glassLit });

  // debarker and chip cyclone with duct at the left of the shed
  cylinder(root, 0.9, 0.9, 5.0, steel, { x: -8.4, y: 1.5, z: -4.0, rz: Math.PI / 2 }, 14, 'debarker');
  for (const dx of [-2.2, 2.2]) box(root, 0.3, 1.2, 1.8, dark, { x: -8.4 + dx, y: 0.6, z: -4.0 }, 'debarker-leg');
  const cyc = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.8, 12), steel);
  cyc.rotation.x = Math.PI;
  cyc.position.set(-12.6, 2.4, -7.0);
  cyc.castShadow = true;
  cyc.name = 'cyclone-cone';
  root.add(cyc);
  cylinder(root, 1.4, 1.4, 2.4, steel, { x: -12.6, y: 4.8, z: -7.0 }, 12, 'cyclone');
  cylinder(root, 0.4, 0.4, 1.6, steel, { x: -12.6, y: 6.8, z: -7.0 }, 8, 'cyclone-vent');
  bar(root, new THREE.Vector3(-12.6, 5.4, -6.2), new THREE.Vector3(mx - W / 2, 5.4, -6.2), 0.26, steel, 8, 'duct');
  smoke(root, -12.6, 7.8, -7.0, 0.5, 0.5);
  box(root, 1.6, 1.4, 1.6, dark, { x: -12.6, y: 0.7, z: -7.0 }, 'chip-bin');

  // log deck with stacked logs and a ramp to the shed
  for (let layer = 0; layer < 4; layer += 1) {
    for (let k = 0; k < 6 - layer; k += 1) {
      const z = 1.0 + layer * 0.5 - 0.0;
      cylinder(root, 0.32, 0.32, 6.0, bark, { x: -10.2, y: 0.5 + layer * 0.55, z: z + k * 0.0 + 0.7 * (k - (5 - layer) / 2) + 3.0, rz: Math.PI / 2 }, 7, 'log');
    }
  }
  box(root, 6.4, 0.2, 1.2, concrete, { x: -10.2, y: 0.1, z: 3.0 }, 'log-deck');
  bar(root, new THREE.Vector3(-7.0, 0.7, 2.0), new THREE.Vector3(mx - W / 2, 1.1, -3.0), 0.3, dark, 6, 'log-ramp');
  cylinder(root, 0.3, 0.3, 4.0, bark, { x: -4.0, y: 1.05, z: 0.3, rz: Math.PI / 2 - 0.35 }, 7, 'log');

  // kiln-dried lumber stacks on stickers
  for (const [i, sx] of [5.6, 9.8, 14.0].entries()) {
    for (const dx of [-1.6, 0, 1.6]) box(root, 0.16, 0.3, 2.2, sticker, { x: sx + dx, y: 0.18, z: 4.8 }, 'sticker');
    for (let layer = 0; layer < 5 - (i % 2); layer += 1) {
      box(root, 3.6, 0.32, 2.2, layer % 2 ? lumber : mat('#c4a36c', { roughness: 0.9 }), { x: sx, y: 0.5 + layer * 0.4, z: 4.8 }, 'lumber-stack');
      box(root, 3.6, 0.05, 2.3, sticker, { x: sx, y: 0.7 + layer * 0.4, z: 4.8 }, 'sticker');
    }
  }
  truck(root, '#2f6fa8', { x: -2.0, y: 0.06, z: 6.6, ry: Math.PI / 2 }, '#8a6a42');
  // loader
  const lg = new THREE.Group();
  lg.position.set(-14.0, 0.06, 4.0);
  lg.name = 'loader';
  root.add(lg);
  box(lg, 1.8, 1.0, 2.6, accent, { y: 1.0 }, 'loader-body');
  box(lg, 1.4, 1.0, 1.2, dark, { y: 1.9, z: -0.6 }, 'loader-cab');
  bar(lg, new THREE.Vector3(0, 1.4, 1.2), new THREE.Vector3(0, 3.6, 2.6), 0.12, steel, 5, 'loader-arm');
  for (const dx of [-1.0, 1.0]) for (const dz of [-0.8, 0.9]) cylinder(lg, 0.55, 0.55, 0.4, dark, { x: dx, y: 0.55, z: dz, rz: Math.PI / 2 }, 10, 'loader-wheel');
  box(root, 0.4, 0.05, 0.4, lamp, { x: mx - 6, y: 4.6, z: mz + D / 2 + 0.2 }, 'wall-lamp');
  return root;
}
