// Family Clinic — American Hometown, services (health), 3×2 cells (24 × 16 m lot).
// One-storey clinic with a covered drop-off, glass entrance, a plain cross sign (teal or
// blue, never the red-on-white emblem) and an ambulance bay. Our own design. No text, no logos.
// +z faces the road.
import * as THREE from 'three';
import {
  ambulance,
  blob,
  box,
  car,
  cylinder,
  mat,
  parkingLines,
  shopfront,
  softBox,
  streetLamp,
  textures,
  tree,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { wall: '#f2f0ea', accent: '#1f8a8a', glass: '#5f8fa3', car: '#c8302c' },
  { wall: '#ece4d2', accent: '#2f6fa8', glass: '#5f7f96', car: '#3f6b45' },
];

export function buildFamilyClinic(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-family-clinic';
  const c = VARIANTS[variant % VARIANTS.length];

  const wall = mat(c.wall, { map: textures.concrete(), roughness: 0.7 });
  const accent = mat(c.accent, { roughness: 0.45 });
  const crossGlow = mat(c.accent, { roughness: 0.4, nightGlow: c.accent });
  const glass = mat(c.glass, { roughness: 0.06, metalness: 0.3, nightGlow: '#e8f2ff' });
  const glassDark = mat(c.glass, { roughness: 0.06, metalness: 0.3 });
  const frame = mat('#9aa0a6', { roughness: 0.35, metalness: 0.7 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const asphalt = mat('#55585c', { roughness: 0.95 });
  const roofTar = mat('#4a4846', { roughness: 0.95 });
  const leafDark = mat('#3c6e2e', { roughness: 0.9 });
  const flower = mat('#e0b34a', { roughness: 0.8 });
  const lamp = mat('#ffffff', { nightGlow: '#f2f6ff' });

  const W = 15;
  const D = 8.4;
  const xc = -4.2;
  const front = 0.8;
  const zc = front - D / 2;
  const H = 4.2;

  box(root, 23.8, 0.06, 15.8, asphalt, { y: 0.03 }, 'yard');
  box(root, W + 0.1, 0.3, D + 0.1, concrete, { x: xc, y: 0.15, z: zc }, 'foundation');
  softBox(root, W, H, D, wall, { x: xc, y: H / 2, z: zc }, 'walls', 0.05);
  box(root, W + 0.3, 0.45, D + 0.3, accent, { x: xc, y: H + 0.1, z: zc }, 'band');
  box(root, W - 0.2, 0.05, D - 0.2, roofTar, { x: xc, y: H + 0.34, z: zc }, 'roof');
  box(root, 2.4, 0.9, 1.4, mat('#b9bec3', { metalness: 0.4, roughness: 0.5 }), { x: xc - 3, y: H + 0.8, z: zc - 1.4 }, 'ac-unit');

  // glass entrance and a window band
  const f = new THREE.Group();
  f.position.set(0, 0, front + 0.01);
  root.add(f);
  shopfront(f, { x: xc, w: 4.4, y0: 0.3, h: 3.0, glass, frame, door: frame, kick: accent, doorSide: 0 });
  const win: WindowStyle = { frame, glass: glassDark, sill: frame };
  for (const dx of [-5.6, -3.8, 3.8, 5.6]) windowUnit(f, xc + dx, 2.0, 1.4, 1.5, dx === -3.8 ? { ...win, glass } : win);

  // plain cross sign on a raised panel above the entrance (glows at night)
  box(root, 2.6, 1.6, 0.25, wall, { x: xc, y: H + 1.0, z: front - 0.05 }, 'sign-panel');
  box(root, 1.2, 0.36, 0.08, crossGlow, { x: xc, y: H + 1.0, z: front + 0.11 }, 'cross-sign');
  box(root, 0.36, 1.2, 0.08, crossGlow, { x: xc, y: H + 1.0, z: front + 0.11 }, 'cross-sign');

  // covered drop-off: flat canopy on posts over the drive lane
  const cD = 5.0;
  box(root, 7.0, 0.35, cD, wall, { x: xc, y: 3.6, z: front + cD / 2 }, 'canopy');
  box(root, 7.1, 0.12, cD + 0.1, accent, { x: xc, y: 3.84, z: front + cD / 2 }, 'canopy');
  for (const dx of [-3.2, 3.2]) cylinder(root, 0.16, 0.16, 3.45, frame, { x: xc + dx, y: 1.72, z: front + cD - 0.3 }, 10, 'post');
  for (const dx of [-2, 0, 2]) box(root, 0.6, 0.05, 0.6, lamp, { x: xc + dx, y: 3.41, z: front + 2.4 }, 'porch-light');
  box(root, 7.0, 0.12, 1.4, concrete, { x: xc, y: 0.06, z: front + 0.7 }, 'sidewalk');
  for (let x = xc - 3; x <= xc + 3; x += 1.0) box(root, 0.5, 0.02, 1.6, mat('#f2efe8'), { x, y: 0.07, z: front + cD + 0.6 }, 'crosswalk');

  // ambulance bay on the right: canopy, roll-up door, ambulance
  const bx0 = xc + W / 2;
  const bx1 = 11.3;
  softBox(root, bx1 - bx0, H - 0.2, 5.0, wall, { x: (bx0 + bx1) / 2, y: (H - 0.2) / 2, z: zc - 1.6 }, 'ambulance-bay', 0.05);
  box(root, bx1 - bx0 + 0.2, 0.3, 5.2, accent, { x: (bx0 + bx1) / 2, y: H - 0.1, z: zc - 1.6 }, 'band');
  box(root, 3.0, 2.9, 0.05, mat('#c9ced3', { metalness: 0.5, roughness: 0.4 }), { x: (bx0 + bx1) / 2, y: 1.45, z: zc + 0.92 }, 'roll-up-door');
  box(root, bx1 - bx0 + 0.6, 0.25, 3.8, wall, { x: (bx0 + bx1) / 2, y: 3.4, z: zc + 2.8 }, 'bay-canopy');
  for (const sx of [bx0 + 0.3, bx1 - 0.3]) cylinder(root, 0.12, 0.12, 3.3, frame, { x: sx, y: 1.65, z: zc + 4.5 }, 8, 'post');
  ambulance(root, c.accent, { x: (bx0 + bx1) / 2, y: 0.06, z: zc + 4.7 });

  // parking on the left with cars, planting, trees, lamp
  parkingLines(root, -11.6, -5.0, 5.6, 4.6, 2.75);
  car(root, c.car, { x: -10.2, y: 0.06, z: 5.6, ry: Math.PI });
  car(root, '#e8e4da', { x: -7.5, y: 0.06, z: 5.6, ry: Math.PI });
  for (let x = xc - W / 2 + 0.6; x < xc - 2.6; x += 1.1) blob(root, 0.38, leafDark, { x, y: 0.4, z: front + 0.55 }, 0, 0.85, 'shrub');
  for (let x = xc + 2.6; x < xc + W / 2; x += 1.1) blob(root, 0.38, leafDark, { x, y: 0.4, z: front + 0.55 }, 0, 0.85, 'shrub');
  for (const x of [xc - 6, xc + 6]) blob(root, 0.2, flower, { x, y: 0.6, z: front + 0.8 }, 0, 0.8, 'shrub');
  tree(root, -9.9, -5.6, 0.85);
  streetLamp(root, -4.2, 7.3, 1);

  return root;
}
