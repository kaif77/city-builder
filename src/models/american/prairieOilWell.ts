// Prairie Oil Well — American Hometown, industry, 3×2 cells (24 × 16 m lot).
// Two pumpjacks nodding over wellheads, a pair of storage tanks with a catwalk, a pump house,
// pipework, a gravel pad with a lease road, a fence and a pickup. Our own design.
// No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  box,
  chainLinkFence,
  cylinder,
  doorUnit,
  gableRoof,
  mat,
  pickup,
  softBox,
  streetLamp,
  textures,
  tree,
} from '../kit';

export const VARIANTS = [
  { jack: '#d9a43a', tank: '#c9c4b6', roof: '#6b4a3a', wall: '#a8432f' },
  { jack: '#c8453a', tank: '#b9c1c6', roof: '#4a4846', wall: '#5a6f8a' },
];

export function buildPrairieOilWell(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-prairie-oil-well';
  const c = VARIANTS[variant % VARIANTS.length];

  const jack = mat(c.jack, { roughness: 0.5, metalness: 0.4 });
  const tank = mat(c.tank, { roughness: 0.55, metalness: 0.4 });
  const roofMat = mat(c.roof, { roughness: 0.8 });
  const wall = mat(c.wall, { roughness: 0.75 });
  const steel = mat('#8e959b', { roughness: 0.4, metalness: 0.7 });
  const dark = mat('#26272a', { roughness: 0.8 });
  const pipe = mat('#4a4f56', { roughness: 0.5, metalness: 0.5 });
  const grass = mat('#a9b36a', { roughness: 1 });
  const gravel = mat('#b9b09a', { roughness: 1 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const door = mat('#2f3b4a', { roughness: 0.6 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const beacon = mat('#ff3b30', { nightGlow: '#ff3b30' });

  box(root, 23.8, 0.08, 15.8, grass, { y: 0.04 }, 'prairie');
  box(root, 20, 0.08, 10, gravel, { x: -1.0, y: 0.1, z: -1.0 }, 'pad');
  box(root, 3.0, 0.08, 5.4, gravel, { x: 6.0, y: 0.1, z: 5.0 }, 'lease-road');

  // two pumpjacks: base, samson post, walking beam with horsehead, crank and counterweight
  for (const [i, px] of [-8.0, -2.0].entries()) {
    const pz = -2.6;
    const ry = i === 0 ? 0 : 0.18;
    const g = new THREE.Group();
    g.position.set(px, 0, pz);
    g.rotation.y = ry;
    g.name = 'pumpjack';
    root.add(g);
    box(g, 4.6, 0.3, 1.4, concrete, { y: 0.15 }, 'jack-base');
    for (const dz of [-0.45, 0.45]) {
      bar(g, new THREE.Vector3(0.4, 0.3, dz), new THREE.Vector3(0.4, 3.4, 0), 0.07, steel, 5, 'samson-post');
      bar(g, new THREE.Vector3(-0.8, 0.3, dz), new THREE.Vector3(0.4, 3.4, 0), 0.07, steel, 5, 'samson-post');
    }
    box(g, 5.2, 0.28, 0.4, jack, { x: 0.4, y: 3.5, z: 0, rz: i === 0 ? 0.12 : -0.1 }, 'walking-beam');
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.35, 10, 1, false, 0, Math.PI), jack);
    head.rotation.set(Math.PI / 2, 0, Math.PI / 2);
    head.position.set(-2.1, 3.45, 0);
    head.castShadow = true;
    head.name = 'horse-head';
    g.add(head);
    bar(g, new THREE.Vector3(-2.6, 3.0, 0), new THREE.Vector3(-2.6, 0.7, 0), 0.04, dark, 4, 'bridle');
    cylinder(g, 0.1, 0.1, 0.9, steel, { x: -2.6, y: 0.5, z: 0 }, 6, 'polished-rod');
    cylinder(g, 0.2, 0.2, 0.2, steel, { x: -2.6, y: 0.4, z: 0 }, 8, 'wellhead');
    box(g, 0.5, 0.9, 0.2, steel, { x: 1.5, y: 0.8, z: 0.55 }, 'gearbox');
    const cw = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.16, 12), jack);
    cw.rotation.x = Math.PI / 2;
    cw.position.set(1.5, 1.2, 0.8);
    cw.castShadow = true;
    cw.name = 'counterweight';
    g.add(cw);
    box(g, 0.1, 1.3, 0.1, steel, { x: 1.5, y: 2.2, z: 0.7 }, 'pitman');
    box(g, 0.8, 0.8, 0.8, dark, { x: 2.6, y: 0.7, z: -0.3 }, 'motor');
  }

  // two storage tanks with a catwalk and a ladder
  for (const [i, tx] of [6.4, 9.6].entries()) {
    cylinder(root, 1.55, 1.6, 4.6, tank, { x: tx, y: 2.4, z: -3.6 }, 18, 'storage-tank');
    cylinder(root, 1.62, 1.62, 0.3, jack, { x: tx, y: 4.6 - i * 0, z: -3.6 }, 18, 'tank-band');
    const lid = new THREE.Mesh(new THREE.ConeGeometry(1.65, 0.5, 18), roofMat);
    lid.position.set(tx, 5.0, -3.6);
    lid.castShadow = true;
    lid.name = 'tank-roof';
    root.add(lid);
    cylinder(root, 1.9, 1.95, 0.35, concrete, { x: tx, y: 0.17, z: -3.6 }, 18, 'tank-ring');
  }
  bar(root, new THREE.Vector3(6.4, 4.7, -3.6), new THREE.Vector3(9.6, 4.7, -3.6), 0.05, steel, 4, 'catwalk');
  for (let y = 0.5; y < 4.4; y += 0.5) bar(root, new THREE.Vector3(8.2 - 0.3, y, -2.2), new THREE.Vector3(8.2 + 0.3, y, -2.2), 0.03, steel, 4, 'ladder-rung');
  box(root, 0.5, 0.5, 0.5, beacon, { x: 9.6, y: 5.5, z: -3.6 }, 'beacon');

  // pipework from the wells to the tanks and a pump house
  bar(root, new THREE.Vector3(-10.6, 0.3, -2.6), new THREE.Vector3(-4.6, 0.3, -2.6), 0.14, pipe, 6, 'flowline');
  bar(root, new THREE.Vector3(-4.6, 0.3, -2.6), new THREE.Vector3(5.0, 0.3, -2.6), 0.14, pipe, 6, 'flowline');
  bar(root, new THREE.Vector3(5.0, 0.3, -2.6), new THREE.Vector3(6.4, 0.3, -3.2), 0.14, pipe, 6, 'flowline');
  box(root, 4.0, 0.3, 3.4, concrete, { x: 1.6, y: 0.15, z: 3.4 }, 'foundation');
  softBox(root, 3.6, 2.6, 3.0, wall, { x: 1.6, y: 1.6, z: 3.4 }, 'pump-house', 0.04);
  gableRoof(root, { width: 3.6, depth: 3.0, eaveY: 2.9, rise: 1.0, overhang: 0.3, zc: 3.4, xc: 1.6, roof: roofMat, ends: wall, trim: concrete });
  const f = new THREE.Group();
  f.position.set(1.6, 0.3, 4.92);
  root.add(f);
  doorUnit(f, -0.8, 0, 0.8, 2.0, door, steel);
  box(root, 0.6, 0.5, 0.06, glassLit, { x: 0.6, y: 1.9, z: 4.94 }, 'pump-window');
  box(root, 0.4, 0.05, 0.4, lamp, { x: 0.5, y: 2.4, z: 5.0 }, 'wall-lamp');
  pickup(root, '#c9c4b6', { x: 6.2, y: 0.06, z: 4.4, ry: Math.PI / 2 });
  streetLamp(root, -4.4, 6.4, 1);
  tree(root, -10.0, 5.6, 0.6);
  chainLinkFence(root, [[-11.4, -6.0, 11.4, -6.0], [-11.4, -6.0, -11.4, 6.0], [11.4, -6.0, 11.4, 6.0]], 1.8);
  return root;
}
