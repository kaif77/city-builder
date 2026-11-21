// Painted Pony Carousel — American Hometown, parks, 2×2 cells (16 × 16 m lot).
// A twelve-sided open pavilion with a striped cone roof, a rotating-look deck with eight painted
// ponies on brass poles, a ticket booth, a low fence, benches, lamps and bunting posts.
// Our own design. No text, no brands. +z faces the road.
import * as THREE from 'three';
import {
  bench,
  blob,
  box,
  cylinder,
  mat,
  parkLamp,
  softBox,
  textures,
  tree,
} from '../kit';

export const VARIANTS = [
  { a: '#c8453a', b: '#f2ead8', trim: '#d9a43a', pony: ['#f2ead8', '#8a5a3a', '#3f6fa8', '#c8453a'] },
  { a: '#2f7a8a', b: '#f2ead8', trim: '#c8453a', pony: ['#f2ead8', '#b9824f', '#7a3f8a', '#3f8a5a'] },
];

export function buildPaintedPonyCarousel(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-painted-pony-carousel';
  const c = VARIANTS[variant % VARIANTS.length];

  const stripeA = mat(c.a, { roughness: 0.6 });
  const stripeB = mat(c.b, { roughness: 0.6 });
  const roofA = mat(c.a, { roughness: 0.6, side: THREE.DoubleSide });
  const roofB = mat(c.b, { roughness: 0.6, side: THREE.DoubleSide });
  const trim = mat(c.trim, { roughness: 0.35, metalness: 0.6 });
  const brass = mat('#d4a84a', { roughness: 0.3, metalness: 0.7 });
  const wood = mat('#9b7a52', { roughness: 0.8 });
  const lawn = mat('#7fae58', { roughness: 0.95 });
  const paving = mat('#d6cfc0', { map: textures.concrete() });
  const fenceMat = mat('#f2ead8', { roughness: 0.6 });
  const glow = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const mirror = mat('#c9d4e6', { roughness: 0.2, metalness: 0.5, nightGlow: '#fff0c8' });
  const leaf = mat('#3c6e2e', { roughness: 0.9 });

  box(root, 15.8, 0.08, 15.8, lawn, { y: 0.04 }, 'lawn');
  cylinder(root, 6.6, 6.8, 0.14, paving, { y: 0.12 }, 24, 'plaza');

  // pavilion: round deck, twelve posts, ring beam, striped cone roof
  const R = 4.6;
  const cz = -0.8;
  cylinder(root, R + 0.4, R + 0.5, 0.4, wood, { y: 0.3, z: cz }, 24, 'deck');
  cylinder(root, R, R, 0.08, mat('#6b4a32', { roughness: 0.7 }), { y: 0.54, z: cz }, 24, 'deck-top');
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    cylinder(root, 0.1, 0.1, 4.4, brass, { x: Math.cos(a) * (R - 0.1), y: 2.7, z: cz + Math.sin(a) * (R - 0.1) }, 8, 'post');
  }
  cylinder(root, R + 0.2, R + 0.2, 0.3, stripeB, { y: 5.0, z: cz }, 24, 'ring-beam');
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R + 0.2, 0.08, 6, 36), trim);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 4.85, cz);
  ring.name = 'ring-trim';
  root.add(ring);
  for (let i = 0; i < 12; i += 1) {
    const slice = new THREE.Mesh(
      new THREE.ConeGeometry(R + 0.9, 3.2, 2, 1, true, (i / 12) * Math.PI * 2, (Math.PI * 2) / 12),
      i % 2 ? roofA : roofB,
    );
    slice.position.set(0, 6.8, cz);
    slice.castShadow = true;
    slice.name = 'roof';
    root.add(slice);
  }
  cylinder(root, 0.05, 0.05, 1.2, brass, { y: 8.9, z: cz }, 6, 'finial-pole');
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), mat('#d4a84a', { nightGlow: '#ffcf7a', metalness: 0.7, roughness: 0.3 }));
  ball.position.set(0, 9.6, cz);
  ball.name = 'finial';
  root.add(ball);
  for (let i = 0; i < 12; i += 1) {
    const a = ((i + 0.5) / 12) * Math.PI * 2;
    box(root, 0.3, 0.12, 0.3, glow, { x: Math.cos(a) * (R + 0.2), y: 4.68, z: cz + Math.sin(a) * (R + 0.2) }, 'bulb');
  }

  // centre column with mirrored panels and eight painted ponies on poles
  cylinder(root, 0.8, 0.9, 4.4, stripeB, { y: 2.8, z: cz }, 12, 'centre-column');
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    box(root, 0.5, 2.8, 0.08, mirror, { x: Math.cos(a) * 0.88, y: 2.9, z: cz + Math.sin(a) * 0.88, ry: -a + Math.PI / 2 }, 'mirror');
  }
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 ? 2.4 : 3.5;
    const px = Math.cos(a) * r;
    const pz = cz + Math.sin(a) * r;
    const lift = i % 2 ? 0.5 : 0;
    const body = mat(c.pony[i % c.pony.length], { roughness: 0.55 });
    const pony = new THREE.Group();
    pony.position.set(px, 1.5 + lift, pz);
    pony.rotation.y = -a;
    pony.name = 'pony';
    root.add(pony);
    box(pony, 1.3, 0.5, 0.4, body, { y: 0, z: 0 }, 'pony-body');
    box(pony, 0.35, 0.6, 0.3, body, { x: 0.7, y: 0.4 }, 'pony-neck');
    box(pony, 0.45, 0.28, 0.28, body, { x: 1.0, y: 0.6 }, 'pony-head');
    box(pony, 0.18, 0.5, 0.12, trim, { x: -0.7, y: -0.05, z: 0 }, 'pony-tail');
    for (const lx of [-0.4, 0.4]) for (const lz of [-0.12, 0.12]) box(pony, 0.1, 0.45, 0.1, body, { x: lx, y: -0.45, z: lz }, 'pony-leg');
    box(pony, 0.5, 0.1, 0.5, trim, { y: 0.3 }, 'pony-saddle');
    cylinder(root, 0.04, 0.04, 4.0, brass, { x: px, y: 2.6 + lift / 2, z: pz }, 6, 'pole');
  }

  // ticket booth, fence, benches, lamps, trees
  const bx = 5.6;
  const bz = 4.6;
  softBox(root, 1.8, 2.4, 1.6, stripeB, { x: bx, y: 1.2, z: bz }, 'booth', 0.05);
  box(root, 2.2, 0.15, 2.0, stripeA, { x: bx, y: 2.55, z: bz }, 'booth-roof');
  box(root, 1.0, 0.7, 0.05, mat('#56738a', { roughness: 0.1, nightGlow: '#ffe9c4' }), { x: bx, y: 1.5, z: bz + 0.82 }, 'booth-window');
  for (let x = -7.2; x <= 7.2; x += 1.2) {
    if (Math.abs(x) < 1.2) continue;
    box(root, 0.1, 0.9, 0.1, fenceMat, { x, y: 0.5, z: 7.4 }, 'picket');
  }
  box(root, 6.0, 0.08, 0.06, fenceMat, { x: -4.3, y: 0.8, z: 7.4 }, 'fence-rail');
  box(root, 6.0, 0.08, 0.06, fenceMat, { x: 4.3, y: 0.8, z: 7.4 }, 'fence-rail');
  bench(root, { x: -5.2, y: 0.1, z: 4.2, ry: 0 });
  bench(root, { x: 5.4, y: 0.1, z: -4.8, ry: Math.PI });
  parkLamp(root, -3.0, 6.4, 3.2);
  parkLamp(root, 3.0, 6.4, 3.2);
  for (const [x, z] of [[-6.0, -6.0], [5.8, -6.0], [-5.8, 3.2]]) tree(root, x, z, 0.75);
  for (let x = -7.0; x <= -4.6; x += 1.0) blob(root, 0.36, leaf, { x, y: 0.35, z: 6.6 }, 0, 0.85, 'shrub');
  return root;
}
