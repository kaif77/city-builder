// Builders' Yard — American Hometown, services (builders), 3×2 cells (24 × 16 m lot).
// An open timber shed, a site office on blocks, stacked planks and pipes, sand and gravel bays, a small
// tower crane and two trucks behind a low fence. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import { bar, bins, box, corrugated, cylinder, doorUnit, drums, gableRoof, mat, softBox, streetLamp, textures, truck, windowUnit, type WindowStyle } from '../kit';

export const VARIANTS = [{ accent: '#e0983a', shed: '#8a6a48', roof: '#5d7f8c', office: '#e6dcc6' }];

export function buildBuildersYard(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-builders-yard';
  const c = VARIANTS[variant % VARIANTS.length];
  const accent = mat(c.accent, { roughness: 0.5 });
  const wood = mat(c.shed, { roughness: 0.85 });
  const plank = mat('#c99a5e', { roughness: 0.85 });
  const roof = mat(c.roof, { map: corrugated(c.roof), roughness: 0.55, metalness: 0.3 });
  const steel = mat('#8e959b', { roughness: 0.4, metalness: 0.7 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const gravel = mat('#a8a195', { roughness: 1 });
  const sand = mat('#d9bf86', { roughness: 1 });
  const glass = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const win: WindowStyle = { frame: steel, glass, sill: concrete };

  box(root, 23.6, 0.08, 15.6, gravel, { y: 0.04 }, 'yard');
  box(root, 23.8, 0.1, 1.8, concrete, { y: 0.07, z: 7.1 }, 'sidewalk');

  // the open shed at the back, with planks on its racks
  for (const x of [-11, -7.4, -3.8, -0.2]) for (const z of [-7, -3]) box(root, 0.3, 3.6, 0.3, wood, { x, y: 1.85, z }, 'shed-post');
  box(root, 11, 3, 0.14, wood, { x: -5.6, y: 1.6, z: -7.1 }, 'shed-back');
  gableRoof(root, { width: 11.6, depth: 4.4, rise: 1.3, overhang: 0.4, eaveY: 3.65, zc: -5, xc: -5.6, ends: wood, roof, trim: steel });
  for (let bay = 0; bay < 3; bay += 1) {
    for (let row = 0; row < 3; row += 1) {
      box(root, 3, 0.32, 1.9 - row * 0.3, plank, { x: -9.2 + bay * 3.6, y: 0.35 + row * 0.42, z: -5.4 }, 'planks');
    }
  }

  // the site office on blocks
  const ox = 5.4;
  for (const dx of [-2.1, 2.1]) box(root, 0.5, 0.5, 2.6, concrete, { x: ox + dx, y: 0.28, z: -5.4 }, 'block');
  softBox(root, 5.6, 2.7, 3, mat(c.office, { roughness: 0.6 }), { x: ox, y: 1.9, z: -5.4 }, 'office', 0.05);
  box(root, 5.9, 0.2, 3.3, accent, { x: ox, y: 3.35, z: -5.4 }, 'office-roof');
  const front = new THREE.Group();
  front.position.set(ox, 0, -3.88);
  root.add(front);
  doorUnit(front, -1.6, 0.55, 0.95, 2.1, accent, steel);
  windowUnit(front, 0.9, 2.1, 1.8, 1.1, win);
  box(root, 1.3, 0.3, 0.7, concrete, { x: ox - 1.6, y: 0.2, z: -3.5 }, 'step');

  // sand and gravel bays
  for (const [i, heap] of [sand, gravel].entries()) {
    const x = 9.9;
    const z = -1.4 + i * 3.2;
    box(root, 0.25, 1.1, 2.8, concrete, { x: x + 1.5, y: 0.6, z }, 'bay-back');
    for (const dz of [-1.4, 1.4]) box(root, 3, 1.1, 0.2, concrete, { x, y: 0.6, z: z + dz }, 'bay-side');
    cylinder(root, 0.15, 1.2, 1.1, heap, { x, y: 0.62, z }, 10, 'heap');
  }

  // a small tower crane with a hook
  const cx = 1.4;
  box(root, 2, 0.5, 2, concrete, { x: cx, y: 0.3, z: -1 }, 'crane-foot');
  for (const [dx, dz] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) box(root, 0.12, 9.5, 0.12, accent, { x: cx + dx, y: 5.2, z: -1 + dz }, 'crane-mast');
  for (let y = 1; y < 9.6; y += 1.2) box(root, 0.82, 0.08, 0.82, accent, { x: cx, y, z: -1 }, 'crane-ring');
  box(root, 0.9, 0.9, 0.9, mat('#efe6d4', { roughness: 0.5 }), { x: cx, y: 10.1, z: -1 }, 'crane-cab');
  box(root, 9, 0.3, 0.3, accent, { x: cx - 3, y: 10.8, z: -1 }, 'crane-jib');
  box(root, 3, 0.3, 0.3, accent, { x: cx + 2.6, y: 10.8, z: -1 }, 'crane-tail');
  box(root, 0.9, 0.9, 0.7, concrete, { x: cx + 3.7, y: 10.4, z: -1 }, 'crane-weight');
  bar(root, new THREE.Vector3(cx, 12.2, -1), new THREE.Vector3(cx - 7, 10.9, -1), 0.05, steel);
  bar(root, new THREE.Vector3(cx, 12.2, -1), new THREE.Vector3(cx + 3.8, 10.9, -1), 0.05, steel);
  box(root, 0.16, 1.5, 0.16, accent, { x: cx, y: 11.4, z: -1 }, 'crane-top');
  bar(root, new THREE.Vector3(cx - 6, 10.7, -1), new THREE.Vector3(cx - 6, 4.2, -1), 0.03, steel);
  box(root, 2.2, 0.35, 0.5, plank, { x: cx - 6, y: 4, z: -1 }, 'crane-load');

  // pipes, drums and two trucks
  for (const [i, y] of [0.35, 0.35, 0.95].entries()) cylinder(root, 0.3, 0.3, 4, steel, { x: -9, y, z: 0.2 + (i === 2 ? 0.32 : i * 0.65), rz: Math.PI / 2 }, 10, 'pipe');
  drums(root, 5.6, -1.6, c.accent);
  bins(root, { x: 8.4, z: -6.6 });
  truck(root, c.accent, { x: -5.2, z: 3.4, ry: Math.PI / 2 }, '#8a6a48');
  truck(root, '#5d7f8c', { x: 3.6, z: 3.4, ry: Math.PI / 2 }, '#8a6a48');

  // a low fence with an open gate
  for (const z of [-7.7, 6]) for (const y of [0.5, 1]) box(root, z > 0 ? 8.5 : 23.4, 0.1, 0.08, accent, { x: z > 0 ? -7.4 : 0, y, z }, 'fence');
  for (const y of [0.5, 1]) {
    box(root, 6.5, 0.1, 0.08, accent, { x: 8.4, y, z: 6 }, 'fence');
    for (const x of [-11.7, 11.7]) box(root, 0.08, 0.1, 13.7, accent, { x, y, z: -0.85 }, 'fence');
  }
  streetLamp(root, -11, 5.4, 1);
  return root;
}
