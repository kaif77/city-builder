// Marquee Theater — American Hometown, landmarks, 2×3 cells (16 × 24 m lot).
// Main-street movie palace: stepped front, tall blade sign of coloured light bands, marquee
// canopy edged with glowing bulbs, lit poster cases, ticket booth, auditorium behind.
// Our own design. No letters on any sign, no logos. +z faces the road.
import * as THREE from 'three';
import { bar, box, cylinder, doorUnit, mat, softBox, textures } from '../kit';

export const VARIANTS = [
  { front: '#efe3c6', trim: '#b8402f', bands: ['#c8302c', '#e0b34a', '#c8302c', '#e0b34a'], bulb: '#ffe9a8', canopy: '#b8402f' },
  { front: '#2b2a2e', trim: '#d4a84a', bands: ['#d4a84a', '#2f6fa8', '#d4a84a', '#2f6fa8'], bulb: '#fff1c4', canopy: '#1f1e22' },
];

export function buildMarqueeTheater(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-marquee-theater';
  const c = VARIANTS[variant % VARIANTS.length];

  const frontMat = mat(c.front, { roughness: 0.6 });
  const trim = mat(c.trim, { roughness: 0.45, metalness: 0.3 });
  const brick = mat('#8a4a36', { map: textures.brick('#8a4a36') });
  const canopy = mat(c.canopy, { roughness: 0.5 });
  const bulb = mat(c.bulb, { nightGlow: c.bulb, roughness: 0.3 });
  const board = mat('#f4efe2', { nightGlow: '#fff6e0', roughness: 0.5 });
  const rule = mat('#2b2f33', { roughness: 0.6 });
  const glass = mat('#3a4652', { roughness: 0.06, metalness: 0.3, nightGlow: '#ffd9a0' });
  const poster = mat('#5a3a6a', { nightGlow: '#c08ad0', roughness: 0.4 });
  const posterB = mat('#2f6a6a', { nightGlow: '#7ad0c8', roughness: 0.4 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const roofTar = mat('#4a4846', { roughness: 0.95 });
  const iron = mat('#24272b', { roughness: 0.5, metalness: 0.5 });
  const brass = mat('#c9a24a', { roughness: 0.3, metalness: 0.8 });
  const velvet = mat('#7b1f2a', { roughness: 0.8 });

  const W = 14;
  const front = 5.6;

  // auditorium: big brick box behind the front
  const aD = 16;
  const aZ = front - 0.8 - aD / 2;
  const aH = 11;
  box(root, W, aH, aD, brick, { y: aH / 2, z: aZ }, 'auditorium');
  box(root, W - 0.3, 0.05, aD - 0.3, roofTar, { y: aH + 0.03, z: aZ }, 'roof');
  for (const z of [aZ - 3, aZ + 2]) box(root, 2.2, 1.2, 1.6, mat('#b9bec3', { metalness: 0.4, roughness: 0.5 }), { x: -2.5, y: aH + 0.6, z }, 'ac-unit');
  // side exit doors and fire escape
  const side = new THREE.Group();
  side.position.set(W / 2 + 0.01, 0, aZ);
  side.rotation.y = Math.PI / 2;
  root.add(side);
  for (const u of [-4, 4]) doorUnit(side, u, 0, 1.6, 2.3, iron, mat('#5d6066'));
  box(root, 0.9, 0.1, 4.0, iron, { x: W / 2 + 0.45, y: 5.0, z: aZ }, 'landing');
  bar(root, new THREE.Vector3(W / 2 + 0.45, 5.0, aZ - 2.0), new THREE.Vector3(W / 2 + 0.45, 0.1, aZ - 6.0), 0.05, iron, 4, 'stair');

  // stepped front facade with vertical pilasters
  const fH = 14;
  box(root, W, fH, 1.0, frontMat, { y: fH / 2, z: front - 0.3 }, 'facade');
  box(root, W - 3, 1.6, 1.0, frontMat, { y: fH + 0.8, z: front - 0.3 }, 'facade');
  box(root, W - 7, 1.4, 1.0, frontMat, { y: fH + 2.3, z: front - 0.3 }, 'facade');
  for (const y of [fH, fH + 1.6, fH + 3.0]) box(root, W - (y - fH) * 2.2 + 0.2, 0.18, 1.1, trim, { y, z: front - 0.3 }, 'coping');
  for (const x of [-6.2, -4.2, 4.2, 6.2]) box(root, 0.5, fH - 5.6, 0.25, trim, { x, y: 5.6 + (fH - 5.6) / 2, z: front + 0.3 }, 'pilaster');
  for (const x of [-2.6, 2.6]) box(root, 1.4, 4.4, 0.08, glass, { x, y: 9.4, z: front + 0.22 }, 'glass');

  // blade sign: tall vertical slab of coloured light bands, bulbs down both edges (no letters)
  const sH = 9;
  const sY = 6.4;
  const sZ = front + 1.2;
  softBox(root, 0.5, sH, 1.8, trim, { y: sY + sH / 2, z: sZ }, 'blade-sign', 0.05);
  c.bands.forEach((col, i) => {
    const band = mat(col, { nightGlow: col, roughness: 0.4 });
    for (const s of [-1, 1]) box(root, 0.06, sH / 4 - 0.4, 1.3, band, { x: s * 0.27, y: sY + (i + 0.5) * (sH / 4), z: sZ }, 'sign-panel');
  });
  for (let y = sY + 0.3; y < sY + sH; y += 0.5) {
    for (const dz of [-0.85, 0.85]) box(root, 0.6, 0.14, 0.14, bulb, { y, z: sZ + dz }, 'bulb');
  }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), bulb);
  star.position.set(0, sY + sH + 0.8, sZ);
  star.name = 'sign-star';
  root.add(star);

  // marquee canopy over the sidewalk: blank boards ruled with lines, bulb edges, lit soffit
  const mW = 11;
  const mD = 3.4;
  const mY = 4.0;
  const mH = 1.5;
  const mz = front + mD / 2;
  box(root, mW, mH, mD, canopy, { y: mY + mH / 2, z: mz }, 'marquee');
  box(root, mW - 0.6, mH - 0.5, 0.06, board, { y: mY + mH / 2, z: mz + mD / 2 + 0.03 }, 'marquee-board');
  for (const s of [-1, 1]) box(root, 0.06, mH - 0.5, mD - 0.6, board, { x: s * (mW / 2 + 0.03), y: mY + mH / 2, z: mz }, 'marquee-board');
  for (const dy of [-0.15, 0.15]) box(root, mW - 1.0, 0.05, 0.08, rule, { y: mY + mH / 2 + dy, z: mz + mD / 2 + 0.07 }, 'rule');
  for (let x = -mW / 2 + 0.2; x <= mW / 2 - 0.1; x += 0.45) {
    for (const y of [mY + 0.08, mY + mH - 0.08]) box(root, 0.14, 0.14, 0.14, bulb, { x, y, z: mz + mD / 2 + 0.1 }, 'bulb');
  }
  for (const s of [-1, 1]) {
    for (let z = front + 0.3; z <= front + mD - 0.1; z += 0.45) box(root, 0.14, 0.14, 0.14, bulb, { x: s * (mW / 2 + 0.1), y: mY + mH - 0.08, z }, 'bulb');
  }
  box(root, mW - 0.4, 0.04, mD - 0.4, bulb, { y: mY - 0.01, z: mz }, 'porch-light');
  box(root, mW + 0.2, 0.25, mD + 0.2, trim, { y: mY + mH + 0.12, z: mz }, 'coping');

  // entrance: glass doors, central ticket booth, lit poster cases
  const f = new THREE.Group();
  f.position.set(0, 0, front + 0.21);
  root.add(f);
  for (const x of [-3.3, -2.1, 2.1, 3.3]) doorUnit(f, x, 0, 1.0, 2.6, glass, brass);
  softBox(root, 1.8, 2.6, 1.6, trim, { y: 1.3, z: front + 1.0 }, 'ticket-booth', 0.08);
  box(root, 1.5, 1.0, 0.05, glass, { y: 1.7, z: front + 1.82 }, 'glass');
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), brass);
  dome.scale.y = 0.6;
  dome.position.set(0, 2.6, front + 1.0);
  dome.name = 'ticket-booth';
  root.add(dome);
  for (const [i, x] of [-6.0, -4.9, 4.9, 6.0].entries()) {
    box(root, 0.9, 1.5, 0.12, brass, { x, y: 1.6, z: front + 0.26 }, 'poster-case');
    box(root, 0.75, 1.3, 0.05, i % 2 ? posterB : poster, { x, y: 1.6, z: front + 0.33 }, 'poster');
  }

  // sidewalk with queue posts and velvet ropes, lamps
  box(root, 15.8, 0.12, 12 - front, concrete, { y: 0.06, z: (front + 12) / 2 }, 'sidewalk');
  const qz = front + 2.6;
  for (const x of [-4.4, -2.4, 2.4, 4.4]) {
    cylinder(root, 0.05, 0.05, 0.95, brass, { x, y: 0.6, z: qz }, 8, 'stanchion');
    cylinder(root, 0.18, 0.18, 0.06, brass, { x, y: 0.15, z: qz }, 10, 'stanchion');
  }
  for (const [a, b] of [[-4.4, -2.4], [2.4, 4.4]]) {
    bar(root, new THREE.Vector3(a, 0.95, qz), new THREE.Vector3((a + b) / 2, 0.75, qz), 0.04, velvet, 4, 'rope');
    bar(root, new THREE.Vector3((a + b) / 2, 0.75, qz), new THREE.Vector3(b, 0.95, qz), 0.04, velvet, 4, 'rope');
  }
  for (const s of [-1, 1]) {
    cylinder(root, 0.07, 0.09, 3.8, iron, { x: s * 7.0, y: 1.9, z: 10.6 }, 8, 'lamp-post');
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), mat('#fff4dc', { nightGlow: '#ffcf7a' }));
    globe.position.set(s * 7.0, 3.95, 10.6);
    globe.name = 'lamp-head';
    root.add(globe);
  }

  return root;
}
