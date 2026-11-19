// Mercy Ridge Hospital — American Hometown, services (health), 4×3 cells (32 × 24 m lot).
// A four-storey pale-brick ward block with a glass entrance atrium and drive-up canopy, a lower
// treatment wing with an ambulance bay, a rooftop helipad and plant room, and a visitor car park.
// Accent colour is blue; never a red cross (protected emblem). Our own design. No text, no logos.
// +z faces the road.
import * as THREE from 'three';
import {
  ambulance,
  box,
  car,
  cylinder,
  facadeBox,
  facadeTextures,
  flagpole,
  mat,
  parkingLines,
  softBox,
  streetLamp,
  textures,
  tree,
} from '../kit';

export const VARIANTS = [
  { wall: '#d9cdb6', trim: '#f2efe6', glass: '#5a7a93', accent: '#2f6fa8' },
  { wall: '#c4c8cc', trim: '#eef0f1', glass: '#4f6f86', accent: '#2f8a7a' },
];

export function buildCountyHospital(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-county-hospital';
  const c = VARIANTS[variant % VARIANTS.length];

  const facade = facadeTextures(c.wall, c.trim, c.glass, 31 + variant, true);
  const wallMat = mat(c.wall, { map: facade.map, emissiveMap: facade.glow, nightGlow: '#ffffff', roughness: 0.85 });
  const wall = mat(c.wall, { roughness: 0.8 });
  const trim = mat(c.trim, { roughness: 0.7 });
  const accent = mat(c.accent, { roughness: 0.5 });
  const glassLit = mat('#4f6f86', { roughness: 0.1, metalness: 0.3, nightGlow: '#e8f2ff' });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const asphalt = mat('#55585c', { roughness: 0.95 });
  const roofTar = mat('#4a4846', { roughness: 0.95 });
  const steel = mat('#9aa0a6', { roughness: 0.35, metalness: 0.7 });
  const lamp = mat('#ffffff', { nightGlow: '#e8f2ff' });
  const white = mat('#f2f0ea', { roughness: 0.6 });
  const pad = mat('#6b7076', { roughness: 0.9 });

  box(root, 31.8, 0.06, 23.8, asphalt, { y: 0.03 }, 'yard');
  box(root, 31.8, 0.1, 2.6, concrete, { y: 0.07, z: 10.6 }, 'sidewalk');

  // ward block (four floors of windows from the facade texture)
  const W = 20;
  const D = 9;
  const xc = -4;
  const zc = -6.5;
  const floorH = 3.2;
  const top = floorH * 4 + 0.6;
  box(root, W + 0.3, 0.6, D + 0.3, trim, { x: xc, y: 0.3, z: zc }, 'foundation');
  facadeBox(root, W, top - 0.6, D, wallMat, { x: xc, y: (top + 0.6) / 2, z: zc }, W / 5, floorH, 'facade');
  box(root, W + 0.6, 0.4, D + 0.6, trim, { x: xc, y: top + 0.2, z: zc }, 'cornice');
  box(root, W - 0.4, 0.06, D - 0.4, roofTar, { x: xc, y: top + 0.43, z: zc }, 'roof');
  // roof plant room, vents and helipad
  softBox(root, 5, 2.4, 4, wall, { x: xc - 6, y: top + 1.6, z: zc - 1.5 }, 'plant-room', 0.05);
  for (const dx of [-1.2, 0, 1.2]) cylinder(root, 0.35, 0.4, 0.9, steel, { x: xc - 6 + dx, y: top + 3.2, z: zc - 1.5 }, 8, 'vent');
  cylinder(root, 3.2, 3.2, 0.2, pad, { x: xc + 5.5, y: top + 0.6, z: zc }, 24, 'helipad');
  const mark = mat('#f4efe2', { nightGlow: '#fff6e0' });
  box(root, 0.35, 0.05, 3.0, mark, { x: xc + 4.6, y: top + 0.73, z: zc }, 'helipad-mark');
  box(root, 0.35, 0.05, 3.0, mark, { x: xc + 6.4, y: top + 0.73, z: zc }, 'helipad-mark');
  box(root, 1.8, 0.05, 0.35, mark, { x: xc + 5.5, y: top + 0.73, z: zc }, 'helipad-mark');
  const rim = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.07, 4, 28), mat('#f0c040', { nightGlow: '#f0c040' }));
  rim.rotation.x = Math.PI / 2;
  rim.position.set(xc + 5.5, top + 0.74, zc);
  rim.name = 'helipad-light';
  root.add(rim);

  // glass atrium entrance with a deep drive-up canopy
  const ax = xc + 0.0;
  const az = zc + D / 2 + 1.5;
  softBox(root, 6.4, 6.4, 3.0, wall, { x: ax, y: 3.3, z: az }, 'atrium-frame', 0.05);
  box(root, 5.4, 4.6, 0.12, glassLit, { x: ax, y: 2.9, z: az + 1.52 }, 'atrium-glass');
  for (const dx of [-2.7, -0.9, 0.9, 2.7]) box(root, 0.15, 4.6, 0.2, trim, { x: ax + dx, y: 2.9, z: az + 1.58 }, 'mullion');
  box(root, 6.4, 0.5, 0.3, accent, { x: ax, y: 6.4, z: az + 1.5 }, 'sign-panel');
  softBox(root, 8.4, 0.35, 5.0, accent, { x: ax, y: 4.4, z: az + 3.3 }, 'canopy', 0.05);
  for (const dx of [-3.8, 3.8]) cylinder(root, 0.15, 0.15, 4.2, steel, { x: ax + dx, y: 2.2, z: az + 5.3 }, 8, 'post');
  for (const dx of [-2, 2]) box(root, 0.5, 0.05, 0.5, lamp, { x: ax + dx, y: 4.2, z: az + 3.3 }, 'porch-light');

  // treatment wing with ambulance bay on the right
  const bx = 10.0;
  const bz = -2.5;
  softBox(root, 9.0, 5.4, 11, wall, { x: bx, y: 2.7, z: bz }, 'treatment-wing', 0.05);
  box(root, 9.4, 0.4, 11.4, trim, { x: bx, y: 5.6, z: bz }, 'cornice');
  box(root, 8.6, 0.06, 10.6, roofTar, { x: bx, y: 5.83, z: bz }, 'roof');
  const bay = new THREE.Group();
  bay.position.set(bx, 0, bz + 5.5 + 0.02);
  root.add(bay);
  box(bay, 3.2, 3.0, 0.1, mat('#2a2622', { nightGlow: '#7a5a34' }), { x: -1.8, y: 1.5, z: 0.02 }, 'ambulance-bay');
  box(bay, 3.6, 0.3, 0.3, accent, { x: -1.8, y: 3.15, z: 0.1 }, 'bay-lintel');
  for (let r = 0; r < 4; r += 1) box(bay, 3.2, 0.05, 0.05, trim, { x: -1.8, y: 0.6 + r * 0.7, z: 0.1 }, 'roll-up-door');
  for (const dx of [0.9, 2.7]) {
    box(bay, 1.2, 1.5, 0.08, glassLit, { x: dx, y: 2.3, z: 0.03 }, 'ward-window');
    box(bay, 1.4, 0.12, 0.2, trim, { x: dx, y: 1.5, z: 0.1 }, 'sill');
  }
  ambulance(root, c.accent, { x: bx - 1.8, y: 0.07, z: bz + 5.5 + 3.8 });
  ambulance(root, c.accent, { x: bx + 2.6, y: 0.07, z: bz + 5.5 + 5.0, ry: 0.12 });
  box(root, 3.2, 0.08, 7.5, white, { x: bx - 1.8, y: 0.09, z: bz + 5.5 + 3.9 }, 'ambulance-lane');

  // visitor car park on the left, with a few cars
  parkingLines(root, -14.0, -10.5, 6.4, 4.6, 2.9);
  car(root, '#3f5b8a', { x: -13.0, y: 0.06, z: 7.9, ry: Math.PI / 2 });
  car(root, '#a8b0b8', { x: -11.2, y: 0.06, z: 7.9, ry: Math.PI / 2 });

  // lamps, trees, flag
  streetLamp(root, -3.0, 9.6, -1);
  streetLamp(root, 6.5, 9.6, 1);
  tree(root, -14.0, -2.0, 0.85);
  tree(root, 14.2, 9.4, 0.7);
  flagpole(root, 3.6, 8.6, 7.6, c.accent);
  return root;
}
