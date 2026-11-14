// Fresh Market — American Hometown, shops, 3×3 cells (24 × 24 m lot), one tall floor.
// Wide grocery store with a raised glass entrance and a striped parking lot in front.
// Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  awning,
  bar,
  bins,
  blob,
  box,
  car,
  mat,
  parkingLines,
  shopfront,
  softBox,
  streetLamp,
  textures,
  tree,
} from '../kit';

export const VARIANTS = [
  { accent: '#3f7d4a', panel: '#ece4d2', brick: '#a5543c', car1: '#c8302c', car2: '#2f6fa8', car3: '#e8e4da' },
  { accent: '#b8402f', panel: '#e6e1d6', brick: '#8d8f93', car1: '#3f6b45', car2: '#e0b34a', car3: '#3c4148' },
];

export function buildFreshMarket(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-fresh-market';
  const c = VARIANTS[variant % VARIANTS.length];

  const accent = mat(c.accent, { roughness: 0.5 });
  const accentGlow = mat(c.accent, { roughness: 0.5, nightGlow: '#fff2d6' });
  const panel = mat(c.panel, { map: textures.concrete(), roughness: 0.8 });
  const brick = mat(c.brick, { map: textures.brick(c.brick) });
  const glass = mat('#6f8fa3', { roughness: 0.06, metalness: 0.3, nightGlow: '#ffeccc' });
  const frame = mat('#3c4148', { roughness: 0.4, metalness: 0.5 });
  const white = mat('#f2f0ea', { roughness: 0.5 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const asphalt = mat('#55585c', { roughness: 0.95 });
  const roofTar = mat('#4a4846', { roughness: 0.95 });
  const steel = mat('#c9ced3', { roughness: 0.3, metalness: 0.8 });
  const leafDark = mat('#3c6e2e', { roughness: 0.9 });
  const soil = mat('#6b5a45', { roughness: 1 });
  const awningMat = mat(c.accent, { roughness: 0.7 });

  const W = 22;
  const D = 10.6;
  const front = -0.6;
  const zc = front - D / 2;
  const H = 6.2;

  // walls: brick base band, light panels above, accent band at the top
  softBox(root, W, H, D, panel, { y: H / 2, z: zc }, 'walls', 0.05);
  box(root, W + 0.08, 1.2, D + 0.08, brick, { y: 0.6, z: zc }, 'brick-base');
  box(root, W + 0.12, 0.5, D + 0.12, accent, { y: H - 0.4, z: zc }, 'band');
  for (const s of [-1, 1]) {
    box(root, W + 0.2, 0.6, 0.25, panel, { y: H + 0.3, z: zc + s * (D / 2 - 0.05) }, 'parapet');
    box(root, 0.25, 0.6, D + 0.2, panel, { x: s * (W / 2 - 0.05), y: H + 0.3, z: zc }, 'parapet');
  }
  box(root, W - 0.3, 0.05, D - 0.3, roofTar, { y: H + 0.03, z: zc }, 'roof');
  for (const [x, z] of [[-5, zc - 1.5], [0, zc - 2.5], [5, zc - 1.5], [7.5, zc + 2]] as [number, number][]) {
    softBox(root, 2.0, 1.0, 1.4, mat('#b9bec3', { metalness: 0.4, roughness: 0.5 }), { x, y: H + 0.55, z }, 'ac-unit', 0.05);
  }

  // raised entrance with a big glass front
  const ex = -4.5;
  const eW = 6.4;
  const eH = 8.6;
  softBox(root, eW, eH, 1.6, panel, { x: ex, y: eH / 2, z: front + 0.3 }, 'entrance', 0.05);
  box(root, eW + 0.2, 0.7, 1.8, accent, { x: ex, y: eH - 0.2, z: front + 0.3 }, 'band');
  box(root, eW * 0.7, 1.2, 0.1, accentGlow, { x: ex, y: eH - 1.6, z: front + 1.12 }, 'sign-panel');
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat('#f2f0ea', { nightGlow: '#ffffff' }));
  leaf.rotation.x = Math.PI / 2;
  leaf.scale.set(1, 1.6, 0.4);
  leaf.position.set(ex, eH - 1.6, front + 1.18);
  leaf.name = 'sign-star';
  root.add(leaf);
  const ef = new THREE.Group();
  ef.position.set(0, 0, front + 1.11);
  root.add(ef);
  shopfront(ef, { x: ex, w: eW - 0.8, h: 4.6, glass, frame, door: frame, kick: brick, doorSide: 0 });
  // window band with awnings along the rest of the front
  const wf = new THREE.Group();
  wf.position.set(0, 0, front + 0.01);
  root.add(wf);
  for (const x of [1.6, 6.8]) {
    box(wf, 4.2, 2.2, 0.05, glass, { x, y: 2.5, z: 0.02 }, 'glass');
    box(wf, 4.4, 0.12, 0.14, frame, { x, y: 3.65, z: 0.07 }, 'frame');
    box(wf, 4.4, 0.12, 0.2, white, { x, y: 1.35, z: 0.1 }, 'sill');
    for (const dx of [-1.05, 0, 1.05]) box(wf, 0.07, 2.2, 0.1, frame, { x: x + dx, y: 2.5, z: 0.06 }, 'mullion');
    awning(wf, x, 4.4, 4.1, 1.1, awningMat);
  }
  box(wf, 2.4, 2.8, 0.05, frame, { x: -9.4, y: 1.4, z: 0.02 }, 'door-panel');

  // roll-up loading door on the side
  const side = new THREE.Group();
  side.position.set(W / 2 + 0.01, 0, zc);
  side.rotation.y = Math.PI / 2;
  root.add(side);
  box(side, 3.2, 3.6, 0.05, steel, { x: -1.6, y: 1.8, z: 0.02 }, 'loading-door');
  for (let y = 0.3; y < 3.6; y += 0.3) box(side, 3.2, 0.03, 0.06, frame, { x: -1.6, y, z: 0.04 }, 'muntin');
  box(side, 0.25, 0.25, 0.25, mat('#fff4dc', { nightGlow: '#ffcf7a' }), { x: -1.6, y: 4.0, z: 0.12 }, 'wall-lamp');
  bins(root, { x: W / 2 - 1.2, z: zc - 4.0 });

  // sidewalk with cart corral and benches
  const swEnd = front + 2.4;
  box(root, 23.8, 0.14, swEnd - front, concrete, { y: 0.07, z: (front + swEnd) / 2 }, 'sidewalk');
  box(root, 23.8, 0.06, 12 - swEnd, asphalt, { y: 0.03, z: (swEnd + 12) / 2 }, 'parking');
  box(root, 2.4, 0.03, 2.4, mat('#f2efe8'), { x: ex, y: 0.075, z: swEnd + 1.2 }, 'crosswalk');

  // one row of bays along the sidewalk, cars parked nose in
  const bayLen = 5;
  parkingLines(root, -10.8, 10.8, swEnd + bayLen / 2, bayLen);
  car(root, c.car1, { x: -8.1, y: 0.06, z: swEnd + 2.5, ry: Math.PI });
  car(root, c.car2, { x: 1.35, y: 0.06, z: swEnd + 2.5, ry: Math.PI });
  car(root, c.car3, { x: 6.75, y: 0.06, z: swEnd + 2.5, ry: Math.PI });

  // cart corral on the far side of the aisle
  const ccx = 3.0;
  const ccz = 9.6;
  const corner = (dx: number, dz: number) => new THREE.Vector3(ccx + dx, 0.9, ccz + dz);
  bar(root, corner(-1.6, -0.6), corner(1.6, -0.6), 0.04, steel, 4, 'rail');
  bar(root, corner(-1.6, 0.6), corner(1.6, 0.6), 0.04, steel, 4, 'rail');
  bar(root, corner(1.6, -0.6), corner(1.6, 0.6), 0.04, steel, 4, 'rail');
  for (const [dx, dz] of [[-1.6, -0.6], [1.6, -0.6], [-1.6, 0.6], [1.6, 0.6]]) {
    bar(root, new THREE.Vector3(ccx + dx, 0.06, ccz + dz), corner(dx, dz), 0.04, steel, 4, 'post');
  }
  for (const dx of [-0.9, -0.3, 0.3]) softBox(root, 0.55, 0.7, 0.9, steel, { x: ccx + dx, y: 0.55, z: ccz }, 'cart', 0.03);

  // planted islands with trees and lamps, low hedge along the road
  for (const x of [-9.5, 9.5]) {
    box(root, 4.2, 0.2, 2.2, soil, { x, y: 0.1, z: 10.6 }, 'island');
    tree(root, x, 10.6, 0.8);
  }
  streetLamp(root, -4.8, 10.8, 1);
  streetLamp(root, 6.6, 10.8, -1);
  for (const x of [-11.2, 11.2]) {
    for (let z = swEnd + 0.8; z < 8.6; z += 1.1) blob(root, 0.4, leafDark, { x, y: 0.4, z }, 0, 0.85, 'shrub');
  }

  return root;
}
