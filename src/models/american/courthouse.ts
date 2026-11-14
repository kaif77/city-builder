// Clock Dome Courthouse — American Hometown, landmarks, 3×3 cells (24 × 24 m lot).
// Two-storey courthouse with a columned portico and a central dome on a drum with four
// clock faces and a lantern, on a green square. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  box,
  clockFace,
  cylinder,
  doorUnit,
  facadeBox,
  facadeTextures,
  flagpole,
  gablePrism,
  mat,
  textures,
  tree,
} from '../kit';

export const VARIANTS = [
  { wall: '#9a4a36', brickWall: true, stone: '#ebe4d4', dome: '#f2f0ea', flag: '#2f6fa8' },
  { wall: '#ddd3be', brickWall: false, stone: '#f2ede2', dome: '#6f9a86', flag: '#7b2f2a' },
];

export function buildCourthouse(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-clock-dome-courthouse';
  const c = VARIANTS[variant % VARIANTS.length];

  const facade = facadeTextures(c.wall, c.stone, '#4f6f86', 171 + variant, c.brickWall);
  const wall = mat(c.wall, { map: facade.map, emissiveMap: facade.glow, nightGlow: '#ffffff', roughness: 0.8 });
  const stone = mat(c.stone, { roughness: 0.65 });
  const dome = mat(c.dome, { roughness: c.brickWall ? 0.5 : 0.45, metalness: c.brickWall ? 0.1 : 0.5 });
  const bronze = mat('#8a6a3a', { roughness: 0.35, metalness: 0.8 });
  const dark = mat('#24272b', { roughness: 0.6 });
  const lawn = mat('#7fae5a', { roughness: 1 });
  const concrete = mat('#d6d1c6', { map: textures.concrete() });
  const roofTar = mat('#4a4846', { roughness: 0.95 });
  const glassLit = mat('#4f6f86', { roughness: 0.1, metalness: 0.3, nightGlow: '#ffe9c4' });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const wood = mat('#7a5236', { roughness: 0.8 });

  box(root, 23.8, 0.06, 23.8, lawn, { y: 0.03 }, 'lawn');

  // main block on a stone base
  const W = 15;
  const D = 11;
  const zc = -3.4;
  const front = zc + D / 2;
  const base = 1.2;
  const H = 8.2;
  box(root, W + 0.4, base, D + 0.4, stone, { y: base / 2, z: zc }, 'base');
  facadeBox(root, W, H, D, wall, { y: base + H / 2, z: zc }, W / 8, H / 2, 'facade');
  box(root, W + 0.3, 0.3, D + 0.3, stone, { y: base + H / 2, z: zc }, 'ledge');
  box(root, W + 0.7, 0.6, D + 0.7, stone, { y: base + H + 0.3, z: zc }, 'cornice');
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) box(root, 0.7, H, 0.7, stone, { x: (sx * W) / 2, y: base + H / 2, z: zc + (sz * D) / 2 }, 'quoin');
  }
  box(root, W - 0.2, 0.05, D - 0.2, roofTar, { y: base + H + 0.62, z: zc }, 'roof');
  for (const s of [-1, 1]) {
    box(root, W + 0.7, 0.6, 0.3, stone, { y: base + H + 0.9, z: zc + s * (D / 2 + 0.2) }, 'parapet');
    box(root, 0.3, 0.6, D + 0.7, stone, { x: s * (W / 2 + 0.2), y: base + H + 0.9, z: zc }, 'parapet');
  }

  // portico: six columns, entablature, pediment, wide steps, bronze doors
  const pD = 2.6;
  const colZ = front + pD - 0.4;
  for (const x of [-4.0, -2.4, -0.8, 0.8, 2.4, 4.0]) {
    box(root, 0.8, 0.3, 0.8, stone, { x, y: base + 0.15, z: colZ }, 'column-base');
    cylinder(root, 0.3, 0.36, H - 1.1, stone, { x, y: base + 0.3 + (H - 1.1) / 2, z: colZ }, 12, 'column');
    box(root, 0.85, 0.35, 0.85, stone, { x, y: base + H - 0.6, z: colZ }, 'column-cap');
  }
  box(root, 9.6, 0.9, pD + 0.4, stone, { y: base + H - 0.0, z: front + pD / 2 - 0.1 }, 'entablature');
  gablePrism(root, 10.2, 2.2, 0.8, stone, { y: base + H + 0.45, z: front + pD - 0.2 }, 'pediment');
  box(root, 9.0, base, pD, stone, { y: base / 2, z: front + pD / 2 }, 'porch-floor');
  for (let i = 0; i < 4; i += 1) {
    const h = base - (i + 1) * 0.24;
    if (h <= 0) break;
    box(root, 9.0 + i * 0.6, h, 0.4, stone, { y: h / 2, z: front + pD + 0.2 + i * 0.4 }, 'step');
  }
  const f = new THREE.Group();
  f.position.set(0, 0, front + 0.01);
  root.add(f);
  doorUnit(f, 0, base, 1.8, 3.4, bronze, stone, glassLit);
  for (const sx of [-1, 1]) box(root, 0.3, 0.4, 0.3, lamp, { x: sx * 1.6, y: base + 2.8, z: front + 0.2 }, 'wall-lamp');

  // central dome on a drum with four clocks, lantern and finial
  const dY = base + H + 0.6;
  cylinder(root, 4.2, 4.4, 1.0, stone, { y: dY + 0.5, z: zc }, 24, 'drum-base');
  cylinder(root, 3.4, 3.4, 3.4, stone, { y: dY + 2.7, z: zc }, 24, 'drum');
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    box(root, 0.3, 3.4, 0.3, mat(c.stone, { roughness: 0.5 }), { x: Math.sin(a) * 3.45, y: dY + 2.7, z: zc + Math.cos(a) * 3.45, ry: a }, 'pilaster');
  }
  for (let i = 0; i < 4; i += 1) {
    const holder = new THREE.Group();
    holder.position.set(0, 0, zc);
    holder.rotation.y = (i * Math.PI) / 2;
    root.add(holder);
    clockFace(holder, 0, dY + 2.8, 3.52, 1.05, bronze);
  }
  box(root, 0.1, 0.1, 0.1, dark, { y: dY + 4.5, z: zc }, 'post');
  cylinder(root, 3.7, 3.7, 0.4, stone, { y: dY + 4.6, z: zc }, 24, 'cornice');
  const domeMesh = new THREE.Mesh(new THREE.SphereGeometry(3.4, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), dome);
  domeMesh.position.set(0, dY + 4.8, zc);
  domeMesh.castShadow = true;
  domeMesh.name = 'dome';
  root.add(domeMesh);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(3.42, 0.05, 4, 16, Math.PI / 2), stone);
    rib.position.set(0, dY + 4.8, zc);
    rib.rotation.set(0, a, Math.PI / 2);
    rib.rotation.order = 'YXZ';
    rib.name = 'dome-rib';
    root.add(rib);
  }
  const lY = dY + 4.8 + 3.3;
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    box(root, 0.16, 1.2, 0.16, stone, { x: Math.sin(a) * 0.75, y: lY + 0.6, z: zc + Math.cos(a) * 0.75 }, 'post');
  }
  cylinder(root, 0.6, 0.6, 1.0, glassLit, { y: lY + 0.6, z: zc }, 12, 'lantern');
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.0, 1.0, 12), dome);
  cap.position.set(0, lY + 1.7, zc);
  cap.name = 'dome';
  root.add(cap);
  bar(root, new THREE.Vector3(0, lY + 2.1, zc), new THREE.Vector3(0, lY + 3.3, zc), 0.05, bronze, 6, 'finial');
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), bronze);
  ball.position.set(0, lY + 3.4, zc);
  ball.name = 'finial';
  root.add(ball);

  // the square: paths, trees, benches, lamps, flagpole
  box(root, 3.0, 0.06, 12 - (front + pD + 1.8), concrete, { y: 0.05, z: (front + pD + 1.8 + 12) / 2 }, 'path');
  box(root, 23.8, 0.06, 1.6, concrete, { y: 0.05, z: 11.2 }, 'sidewalk');
  for (const s of [-1, 1]) {
    box(root, 1.6, 0.06, 18, concrete, { x: s * 10.4, y: 0.05, z: -1.4 }, 'path');
    tree(root, s * 8.6, 7.0, 0.95);
    tree(root, s * 10.0, -9.6, 0.9);
    const bx = s * 3.4;
    box(root, 1.6, 0.06, 0.45, wood, { x: bx, y: 0.5, z: 9.0 }, 'bench');
    box(root, 1.6, 0.38, 0.06, wood, { x: bx, y: 0.76, z: 8.8 }, 'bench');
    for (const dx of [-0.65, 0.65]) box(root, 0.06, 0.45, 0.4, dark, { x: bx + dx, y: 0.25, z: 9.0 }, 'bench-leg');
    cylinder(root, 0.08, 0.1, 3.4, dark, { x: s * 2.0, y: 1.7, z: 10.2 }, 8, 'lamp-post');
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), lamp);
    globe.position.set(s * 2.0, 3.55, 10.2);
    globe.name = 'lamp-head';
    root.add(globe);
  }
  flagpole(root, 6.4, 9.6, 10, c.flag);

  return root;
}
