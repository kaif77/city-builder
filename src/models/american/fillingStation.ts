// Filling Station — American Hometown, shops, 2×2 cells (16 × 16 m lot).
// Canopy over two pump islands, a small glass-front shop and a blank price pylon.
// Our own design. No text, no logos, no fuel brand. +z faces the road.
import * as THREE from 'three';
import { bar, bins, blob, box, car, cylinder, mat, shopfront, softBox, streetLamp, textures } from '../kit';

export const VARIANTS = [
  { band: '#2f6fa8', stripe: '#f4efe2', wall: '#e9e4d8', car: '#c8302c' },
  { band: '#c8302c', stripe: '#f4efe2', wall: '#efe6d4', car: '#2f6fa8' },
];

export function buildFillingStation(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-filling-station';
  const c = VARIANTS[variant % VARIANTS.length];

  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const band = mat(c.band, { roughness: 0.4, metalness: 0.2 });
  const stripe = mat(c.stripe, { roughness: 0.5 });
  const white = mat('#f2f0ea', { roughness: 0.5 });
  const steel = mat('#c9ced3', { roughness: 0.3, metalness: 0.8 });
  const dark = mat('#2b2f33', { roughness: 0.5, metalness: 0.4 });
  const wall = mat(c.wall, { map: textures.brick(c.wall), roughness: 0.8 });
  const glass = mat('#6f8fa3', { roughness: 0.06, metalness: 0.3, nightGlow: '#ffe9c4' });
  const screen = mat('#203040', { roughness: 0.2, nightGlow: '#9fd3ff' });
  const underLight = mat('#ffffff', { nightGlow: '#fff6e0' });
  const panelGlow = mat(c.stripe, { nightGlow: '#fff6e0', roughness: 0.4 });
  const yellow = mat('#e0b34a', { roughness: 0.5 });
  const roofTar = mat('#4a4846', { roughness: 0.95 });
  const leaf = mat('#4f8a3c', { roughness: 0.9 });
  const soil = mat('#6b5a45', { roughness: 1 });

  // apron with a kerb round the edge
  box(root, 15.9, 0.12, 15.9, concrete, { y: 0.06 }, 'apron');
  box(root, 15.9, 0.2, 0.25, white, { y: 0.1, z: -7.82 }, 'kerb');
  for (const sx of [-1, 1]) box(root, 0.25, 0.2, 12.5, white, { x: sx * 7.82, y: 0.1, z: -1.6 }, 'kerb');

  // ---- shop at the back ----
  const sW = 9;
  const sD = 5.4;
  const sx0 = -2.6;
  const sz0 = -4.9;
  const sFront = sz0 + sD / 2;
  const sH = 3.8;
  softBox(root, sW, sH, sD, wall, { x: sx0, y: 0.12 + sH / 2, z: sz0 }, 'walls', 0.04);
  for (const s of [-1, 1]) {
    box(root, sW + 0.2, 0.7, 0.25, band, { x: sx0, y: 0.12 + sH + 0.3, z: sz0 + s * (sD / 2 - 0.02) }, 'parapet');
    box(root, 0.25, 0.7, sD + 0.2, band, { x: sx0 + s * (sW / 2 - 0.02), y: 0.12 + sH + 0.3, z: sz0 }, 'parapet');
  }
  box(root, sW + 0.24, 0.12, 0.3, stripe, { x: sx0, y: 0.12 + sH + 0.05, z: sz0 + sD / 2 }, 'coping');
  box(root, sW - 0.3, 0.05, sD - 0.3, roofTar, { x: sx0, y: 0.12 + sH + 0.03, z: sz0 }, 'roof');
  softBox(root, 1.3, 0.8, 1.0, mat('#b9bec3', { metalness: 0.4, roughness: 0.5 }), { x: sx0 + 2.5, y: 0.12 + sH + 0.45, z: sz0 - 0.8 }, 'ac-unit', 0.05);
  const front = new THREE.Group();
  front.position.set(0, 0, sFront + 0.01);
  root.add(front);
  shopfront(front, { x: sx0 - 0.6, w: 6.4, y0: 0.12, h: 2.9, glass, frame: steel, door: dark, kick: band, doorSide: 1 });
  // restroom doors on the side, ice chest, bins
  const side = new THREE.Group();
  side.position.set(sx0 + sW / 2 + 0.01, 0, sz0);
  side.rotation.y = Math.PI / 2;
  root.add(side);
  for (const u of [-1.0, 1.0]) {
    box(side, 0.9, 2.1, 0.05, band, { x: u, y: 0.12 + 1.05, z: 0.02 }, 'door-panel');
    box(side, 1.06, 0.08, 0.1, steel, { x: u, y: 0.12 + 2.14, z: 0.04 }, 'door-frame');
  }
  softBox(root, 1.6, 1.1, 0.8, white, { x: sx0 + 3.4, y: 0.12 + 0.55, z: sFront + 0.6 }, 'ice-chest', 0.06);
  box(root, 1.5, 0.06, 0.05, band, { x: sx0 + 3.4, y: 0.12 + 0.8, z: sFront + 1.01 }, 'ice-chest');
  bins(root, { x: sx0 - 4.0, z: sFront + 0.7 });

  // ---- canopy over two pump islands ----
  const cx = 1.6;
  const cz = 3.0;
  const cW = 11;
  const cD = 7.0;
  const cY = 5.2;
  box(root, cW, 0.25, cD, white, { x: cx, y: cY - 0.12, z: cz }, 'canopy-soffit');
  box(root, cW + 0.1, 0.75, 0.15, band, { x: cx, y: cY + 0.3, z: cz + cD / 2 }, 'canopy-band');
  box(root, cW + 0.1, 0.75, 0.15, band, { x: cx, y: cY + 0.3, z: cz - cD / 2 }, 'canopy-band');
  for (const sx of [-1, 1]) box(root, 0.15, 0.75, cD, band, { x: cx + (sx * cW) / 2, y: cY + 0.3, z: cz }, 'canopy-band');
  box(root, cW + 0.12, 0.12, 0.17, stripe, { x: cx, y: cY + 0.55, z: cz + cD / 2 }, 'canopy-stripe');
  box(root, cW, 0.1, cD, roofTar, { x: cx, y: cY + 0.62, z: cz }, 'canopy-roof');
  for (const lx of [-3.2, 0, 3.2]) {
    for (const lz of [-1.6, 1.6]) box(root, 1.2, 0.05, 0.6, underLight, { x: cx + lx, y: cY - 0.26, z: cz + lz }, 'canopy-light');
  }

  for (const iz of [cz - 1.6, cz + 1.6]) {
    // island kerb, columns, two pumps, bollards
    box(root, 5.2, 0.22, 1.1, white, { x: cx, y: 0.23, z: iz }, 'island');
    box(root, 5.2, 0.06, 1.14, yellow, { x: cx, y: 0.36, z: iz }, 'island');
    for (const px of [-2.2, 2.2]) {
      softBox(root, 0.45, cY - 0.35, 0.45, steel, { x: cx + px, y: 0.34 + (cY - 0.35) / 2, z: iz }, 'canopy-post', 0.05);
    }
    for (const px of [-0.85, 0.85]) {
      const x = cx + px;
      softBox(root, 0.75, 1.75, 0.55, white, { x, y: 0.34 + 0.875, z: iz }, 'pump', 0.06);
      box(root, 0.8, 0.35, 0.6, band, { x, y: 0.34 + 1.55, z: iz }, 'pump-top');
      for (const s of [-1, 1]) {
        box(root, 0.45, 0.32, 0.02, screen, { x, y: 0.34 + 1.15, z: iz + s * 0.285 }, 'pump-screen');
        box(root, 0.12, 0.3, 0.08, dark, { x: x + 0.24, y: 0.34 + 0.75, z: iz + s * 0.3 }, 'nozzle');
        bar(root, new THREE.Vector3(x + 0.24, 0.34 + 0.6, iz + s * 0.31), new THREE.Vector3(x + 0.34, 0.34 + 1.3, iz + s * 0.31), 0.025, dark, 4, 'hose');
      }
    }
    for (const ex of [-2.85, 2.85]) cylinder(root, 0.12, 0.12, 0.9, yellow, { x: cx + ex, y: 0.34 + 0.45, z: iz }, 8, 'bollard');
  }
  car(root, c.car, { x: cx + 0.2, y: 0.12, z: cz, ry: Math.PI / 2 });

  // ---- blank price pylon (no numbers), air pump, planting strip, lamp ----
  const px = -6.3;
  const pz = 6.4;
  for (const dx of [-0.5, 0.5]) box(root, 0.18, 2.2, 0.18, steel, { x: px + dx, y: 1.1, z: pz }, 'pylon-leg');
  softBox(root, 1.7, 3.0, 0.45, band, { x: px, y: 3.6, z: pz }, 'pylon', 0.05);
  for (let i = 0; i < 3; i += 1) {
    box(root, 1.3, 0.55, 0.04, panelGlow, { x: px, y: 2.8 + i * 0.75, z: pz + 0.24 }, 'sign-panel');
    box(root, 1.3, 0.55, 0.04, panelGlow, { x: px, y: 2.8 + i * 0.75, z: pz - 0.24 }, 'sign-panel');
  }
  box(root, 1.9, 0.12, 0.6, stripe, { x: px, y: 5.15, z: pz }, 'coping');
  box(root, 2.6, 0.25, 1.4, soil, { x: px, y: 0.25, z: pz }, 'planter');
  for (const dx of [-0.8, 0.8]) blob(root, 0.4, leaf, { x: px + dx, y: 0.6, z: pz }, 0, 0.85, 'shrub');
  softBox(root, 0.6, 1.3, 0.45, band, { x: -7.1, y: 0.12 + 0.65, z: 0.4 }, 'air-pump', 0.05);
  bar(root, new THREE.Vector3(-6.85, 0.9, 0.4), new THREE.Vector3(-6.4, 0.3, 0.9), 0.03, dark, 4, 'hose');
  box(root, 0.8, 0.25, 9.0, soil, { x: 7.3, y: 0.25, z: -2.5 }, 'planter');
  for (let z = -6.5; z <= 1.5; z += 1.3) blob(root, 0.45, leaf, { x: 7.3, y: 0.62, z }, 0, 0.85, 'shrub');
  streetLamp(root, 6.8, 6.6, -1);

  return root;
}
