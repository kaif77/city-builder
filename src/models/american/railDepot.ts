// Rail Depot — American Hometown, landmarks, 4×2 cells (32 × 16 m lot).
// Brick station with a bracketed hip roof, ticket bay and gable clock, a long platform
// canopy, a freight shed and a short train. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  battens,
  box,
  car,
  clockFace,
  corrugated,
  cylinder,
  doorUnit,
  gablePrism,
  mat,
  softBox,
  textures,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { wall: '#9a4a36', brickWall: true, trim: '#efe6d4', roof: '#4e5a52', loco: '#2f6fa8' },
  { wall: '#e8cf7a', brickWall: false, trim: '#7a3a2a', roof: '#6a4a3c', loco: '#3f6b45' },
];

/** Hip roof: a truncated pyramid over a W × D rectangle. */
function hipRoof(parent: THREE.Object3D, W: number, D: number, rise: number, material: THREE.Material, at: THREE.Vector3): void {
  const geometry = new THREE.CylinderGeometry(0.2, Math.SQRT1_2, 1, 4, 1);
  geometry.rotateY(Math.PI / 4);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.set(W, rise, D);
  mesh.position.set(at.x, at.y + rise / 2, at.z);
  mesh.castShadow = true;
  mesh.name = 'roof';
  parent.add(mesh);
}

function locomotive(parent: THREE.Object3D, colour: string, x: number, z: number): void {
  const body = mat(colour, { roughness: 0.4, metalness: 0.3 });
  const stripe = mat('#e0b34a', { roughness: 0.4 });
  const dark = mat('#24272b', { roughness: 0.6, metalness: 0.4 });
  const glassMat = mat('#2c3a46', { roughness: 0.1, metalness: 0.3 });
  const head = mat('#fff6d8', { nightGlow: '#fff1c4' });
  const g = new THREE.Group();
  g.name = 'locomotive';
  g.position.set(x, 0, z);
  parent.add(g);
  box(g, 11.4, 0.5, 2.7, dark, { y: 1.15 }, 'loco-frame');
  softBox(g, 8.0, 2.1, 2.0, body, { x: -1.4, y: 2.45 }, 'loco-hood', 0.12);
  softBox(g, 2.8, 2.9, 2.7, body, { x: 4.0, y: 2.85 }, 'loco-cab', 0.12);
  box(g, 2.82, 0.8, 0.05, glassMat, { x: 4.0, y: 3.45, z: 1.36 }, 'truck-glass');
  box(g, 0.05, 0.8, 2.2, glassMat, { x: 5.41, y: 3.45 }, 'truck-glass');
  box(g, 11.42, 0.22, 2.72, stripe, { y: 1.5 }, 'stripe');
  box(g, 0.1, 0.25, 0.4, head, { x: 5.72, y: 2.1 }, 'car-headlight');
  for (const tx of [-3.6, 3.4]) {
    box(g, 3.0, 0.7, 2.2, dark, { x: tx, y: 0.6 }, 'bogie');
    for (const dx of [-1.0, 0, 1.0]) {
      for (const s of [-1, 1]) cylinder(g, 0.45, 0.45, 0.15, dark, { x: tx + dx, y: 0.45, z: s * 0.75, rx: Math.PI / 2 }, 10, 'car-wheel');
    }
  }
  cylinder(g, 0.25, 0.25, 0.5, dark, { x: -2.0, y: 3.7 }, 8, 'vent');
}

function coach(parent: THREE.Object3D, x: number, z: number, trim: THREE.Material): void {
  const body = mat('#c9ced3', { roughness: 0.35, metalness: 0.6 });
  const dark = mat('#24272b', { roughness: 0.6, metalness: 0.4 });
  const glassLit = mat('#2c3a46', { roughness: 0.1, metalness: 0.3, nightGlow: '#ffe2a6' });
  const g = new THREE.Group();
  g.name = 'coach';
  g.position.set(x, 0, z);
  parent.add(g);
  box(g, 10.2, 2.4, 2.8, body, { y: 2.3 }, 'coach-body');
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 10.2, 12, 1, false, 0, Math.PI), body);
  roof.rotation.z = Math.PI / 2;
  roof.scale.set(0.3, 1, 1);
  roof.position.set(0, 3.5, 0);
  roof.name = 'coach-roof';
  g.add(roof);
  for (const s of [-1, 1]) box(g, 8.8, 0.8, 0.05, glassLit, { y: 2.8, z: s * 1.41 }, 'glass');
  box(g, 10.22, 0.18, 2.82, trim, { y: 1.9 }, 'stripe');
  for (const tx of [-3.6, 3.6]) {
    box(g, 2.4, 0.6, 2.2, dark, { x: tx, y: 0.6 }, 'bogie');
    for (const dx of [-0.7, 0.7]) for (const s of [-1, 1]) cylinder(g, 0.42, 0.42, 0.15, dark, { x: tx + dx, y: 0.42, z: s * 0.75, rx: Math.PI / 2 }, 10, 'car-wheel');
  }
}

export function buildRailDepot(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-rail-depot';
  const c = VARIANTS[variant % VARIANTS.length];

  const wall = mat(c.wall, { map: c.brickWall ? textures.brick(c.wall) : textures.clapboard(c.wall) });
  const trim = mat(c.trim, { roughness: 0.6 });
  const roof = mat(c.roof, { map: textures.shingles(c.roof), roughness: 0.9 });
  const glass = mat('#56738a', { roughness: 0.12, metalness: 0.25 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe2a6' });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const gravel = mat('#8f877a', { map: textures.gravel(), roughness: 1 });
  const sleeper = mat('#5a4636', { roughness: 0.9 });
  const rail = mat('#9aa0a6', { roughness: 0.3, metalness: 0.9 });
  const wood = mat('#8b6a4a', { roughness: 0.85 });
  const shedWall = mat('#8a3a2a', { map: battens('#8a3a2a'), roughness: 0.9 });
  const tin = mat('#7d8288', { map: corrugated('#7d8288'), roughness: 0.55, metalness: 0.5 });
  const iron = mat('#24272b', { roughness: 0.5, metalness: 0.5 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });

  box(root, 31.8, 0.06, 15.8, mat('#7fae5a', { roughness: 1 }), { y: 0.03 }, 'lawn');

  // track on a gravel bed along the back
  const tz = -6.4;
  box(root, 31.8, 0.3, 3.0, gravel, { y: 0.15, z: tz }, 'ballast');
  for (let x = -15.4; x <= 15.4; x += 1.0) box(root, 0.22, 0.12, 2.5, sleeper, { x, y: 0.36, z: tz }, 'sleeper');
  for (const dz of [-0.72, 0.72]) box(root, 31.8, 0.16, 0.1, rail, { y: 0.5, z: tz + dz }, 'rail');
  locomotive(root, c.loco, 6.0, tz);
  coach(root, -5.9, tz, mat(c.loco, { roughness: 0.4 }));

  // platform with a long canopy on posts with brackets
  const pz0 = -4.9;
  const pz1 = -2.6;
  box(root, 31.0, 0.6, pz1 - pz0, concrete, { y: 0.3, z: (pz0 + pz1) / 2 }, 'platform');
  box(root, 31.0, 0.08, 0.3, mat('#e0b34a'), { y: 0.62, z: pz0 + 0.15 }, 'stripe');
  const cx0 = -14.6;
  const cx1 = 6.0;
  box(root, cx1 - cx0, 0.2, 3.2, tin, { x: (cx0 + cx1) / 2, y: 4.2, z: pz0 + 1.1, rx: 0.08 }, 'platform-canopy');
  for (let x = cx0 + 0.6; x <= cx1 - 0.5; x += 3.4) {
    cylinder(root, 0.1, 0.1, 3.6, iron, { x, y: 2.4, z: pz1 - 0.4 }, 8, 'post');
    box(root, 0.08, 0.7, 1.2, iron, { x, y: 3.8, z: pz1 - 0.9, rx: 0.6 }, 'bracket');
    box(root, 0.3, 0.12, 0.3, lamp, { x, y: 3.95, z: pz0 + 1.0 }, 'porch-light');
  }
  // baggage carts
  for (const x of [-9.0, 2.0]) {
    box(root, 2.0, 0.1, 1.0, wood, { x, y: 1.1, z: pz0 + 1.2 }, 'baggage-cart');
    for (const dx of [-0.8, 0.8]) cylinder(root, 0.22, 0.22, 0.08, iron, { x: x + dx, y: 0.85, z: pz0 + 1.2, rx: Math.PI / 2 }, 8, 'car-wheel');
    box(root, 0.6, 0.5, 0.5, mat('#7a5236'), { x: x - 0.4, y: 1.4, z: pz0 + 1.2 }, 'crate');
  }

  // station building
  const W = 13;
  const D = 5.6;
  const xc = -6.0;
  const zc = pz1 + D / 2;
  const H = 4.4;
  box(root, W + 0.2, 0.6, D + 0.2, concrete, { x: xc, y: 0.3, z: zc }, 'foundation');
  softBox(root, W, H, D, wall, { x: xc, y: 0.6 + H / 2, z: zc }, 'walls', 0.04);
  box(root, W + 0.1, 0.2, D + 0.1, trim, { x: xc, y: 0.6 + 1.0, z: zc }, 'belt');
  hipRoof(root, W + 3.4, D + 3.4, 2.6, roof, new THREE.Vector3(xc, 0.6 + H, zc));
  for (let x = xc - W / 2 + 0.5; x <= xc + W / 2 - 0.4; x += 1.6) {
    for (const s of [-1, 1]) box(root, 0.14, 0.9, 1.2, trim, { x, y: 0.6 + H - 0.35, z: zc + s * (D / 2 + 0.55), rx: -s * 0.6 }, 'bracket');
  }
  // cross gable with a clock over the front door
  gablePrism(root, 4.4, 2.4, 1.6, wall, { x: xc, y: 0.6 + H, z: zc + D / 2 - 0.3 }, 'gable');
  clockFace(root, xc, 0.6 + H + 0.9, zc + D / 2 + 0.52, 0.55, iron);
  for (const s of [-1, 1]) {
    const slope = Math.atan2(2.4, 2.2);
    box(root, 2.9, 0.12, 2.0, roof, { x: xc + s * 1.1, y: 0.6 + H + 1.25, z: zc + D / 2 - 0.3, rz: -s * slope }, 'roof');
  }
  const win: WindowStyle = { frame: trim, glass, sill: trim, muntins: true };
  const winLit: WindowStyle = { ...win, glass: glassLit };
  const f = new THREE.Group();
  f.position.set(0, 0, zc + D / 2 + 0.01);
  root.add(f);
  doorUnit(f, xc, 0.6, 1.6, 2.6, mat('#2e3a2f'), trim, glassLit);
  for (const dx of [-4.6, -2.6, 2.6, 4.6]) windowUnit(f, xc + dx, 0.6 + 2.2, 1.0, 1.9, dx > 0 ? winLit : win);
  // ticket bay facing the platform
  softBox(root, 3.2, 3.2, 1.2, wall, { x: xc + 2.0, y: 0.6 + 1.6, z: pz1 - 0.4 }, 'ticket-bay', 0.04);
  box(root, 3.0, 1.4, 0.05, glassLit, { x: xc + 2.0, y: 0.6 + 2.0, z: pz1 - 1.02 }, 'glass');
  box(root, 3.6, 0.2, 1.6, roof, { x: xc + 2.0, y: 0.6 + 3.3, z: pz1 - 0.4 }, 'roof');
  const back = new THREE.Group();
  back.position.set(0, 0, pz1 - 0.01);
  back.rotation.y = Math.PI;
  root.add(back);
  doorUnit(back, -(xc - 2.6), 0.6, 1.2, 2.5, mat('#2e3a2f'), trim);
  windowUnit(back, -(xc - 5.0), 0.6 + 2.2, 1.0, 1.9, win);
  box(root, 0.8, 1.6, 0.8, wall, { x: xc - 4.0, y: 0.6 + H + 2.0, z: zc - 0.6 }, 'chimney');

  // freight shed with a loading dock on the right
  const fx = 11.6;
  const fz = 0.2;
  box(root, 7.6, 3.6, 5.2, shedWall, { x: fx, y: 1.8, z: fz }, 'freight-shed');
  box(root, 8.2, 0.15, 5.8, tin, { x: fx, y: 3.75, z: fz, rx: 0.06 }, 'roof');
  box(root, 7.6, 1.0, 1.4, wood, { x: fx, y: 0.5, z: fz - 3.3 }, 'loading-dock');
  box(root, 2.6, 2.4, 0.06, wood, { x: fx - 1.6, y: 2.2, z: fz - 2.62 }, 'freight-door');
  box(root, 2.6, 2.4, 0.06, wood, { x: fx + 1.6, y: 1.2, z: fz + 2.62 }, 'freight-door');

  // forecourt: drive, waiting car, benches, lamps
  box(root, 20.0, 0.08, 8 - (zc + D / 2 + 0.6), concrete, { x: -4.0, y: 0.05, z: (zc + D / 2 + 0.6 + 8) / 2 }, 'forecourt');
  car(root, '#e0b34a', { x: -10.2, y: 0.09, z: 6.0, ry: Math.PI / 2 });
  for (const x of [-12.6, 0.6]) {
    cylinder(root, 0.08, 0.1, 3.4, iron, { x, y: 1.7, z: 7.0 }, 8, 'lamp-post');
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), lamp);
    globe.position.set(x, 3.55, 7.0);
    globe.name = 'lamp-head';
    root.add(globe);
  }
  box(root, 1.6, 0.06, 0.45, wood, { x: xc + 3.4, y: 0.5, z: zc + D / 2 + 1.1 }, 'bench');
  box(root, 1.6, 0.38, 0.06, wood, { x: xc + 3.4, y: 0.76, z: zc + D / 2 + 0.9 }, 'bench');

  return root;
}
