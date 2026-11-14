// Steel Mill — American Hometown, industry, 4×4 cells (32 × 32 m lot). High pollution.
// Big dark mill sheds with a raised roof light, a furnace tower, two smoking stacks, a
// conveyor bridge from an ore pile, tanks, pipes and a rail siding; furnace glow at night.
// Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  box,
  corrugated,
  cylinder,
  gableRoof,
  mat,
  scaleUV,
  smoke,
  streetLamp,
  textures,
} from '../kit';

export const VARIANTS = [
  { wall: '#4f555c', roof: '#3c4148', accent: '#c8642c', tank: '#8e959b' },
  { wall: '#7a4636', roof: '#4a3a33', accent: '#e0b34a', tank: '#9a8f80' },
];

export function buildSteelMill(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-steel-mill';
  const c = VARIANTS[variant % VARIANTS.length];

  const wall = mat(c.wall, { map: corrugated(c.wall), roughness: 0.6, metalness: 0.5 });
  const roof = mat(c.roof, { map: corrugated(c.roof), roughness: 0.6, metalness: 0.5 });
  const accent = mat(c.accent, { roughness: 0.5, metalness: 0.3 });
  const steel = mat('#6f767c', { roughness: 0.45, metalness: 0.7 });
  const tankMat = mat(c.tank, { map: textures.paintedSteel(c.tank), roughness: 0.5, metalness: 0.5 });
  const glowGlass = mat('#3a4652', { roughness: 0.2, nightGlow: '#ffb36b' });
  const furnace = mat('#5a2a1a', { roughness: 0.5, nightGlow: '#ff7a2a' });
  const ground = mat('#6b665e', { map: textures.gravel(), roughness: 1 });
  const ore = mat('#7a3f2c', { roughness: 1 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const sleeper = mat('#5a4636', { roughness: 0.9 });
  const rail = mat('#9aa0a6', { roughness: 0.3, metalness: 0.9 });

  box(root, 31.8, 0.06, 31.8, ground, { y: 0.03 }, 'yard');

  // ---- main mill shed with a raised clerestory roof light ----
  const mW = 22;
  const mD = 12;
  const mx = -4.5;
  const mz = -8.6;
  const mH = 12;
  box(root, mW, mH, mD, wall, { x: mx, y: mH / 2, z: mz }, 'mill-shed');
  gableRoof(root, { width: mW, depth: mD, eaveY: mH, rise: 1.8, overhang: 0.4, xc: mx, zc: mz, roof, ends: wall, trim: accent, gutters: false });
  box(root, mW - 2, 1.6, 2.6, glowGlass, { x: mx, y: mH + 2.4, z: mz }, 'roof-light');
  box(root, mW - 1.6, 0.25, 3.4, roof, { x: mx, y: mH + 3.3, z: mz }, 'roof');
  box(root, mW + 0.1, 0.5, mD + 0.1, accent, { x: mx, y: 0.25, z: mz }, 'band');
  // big doors glowing with furnace light
  const mf = new THREE.Group();
  mf.position.set(mx, 0, mz + mD / 2 + 0.01);
  root.add(mf);
  for (const dx of [-6, 0, 6]) {
    box(mf, 4.2, 6.0, 0.06, furnace, { x: dx, y: 3.0, z: 0.03 }, 'furnace-door');
    box(mf, 4.6, 0.3, 0.3, accent, { x: dx, y: 6.15, z: 0.15 }, 'door-frame');
  }
  box(mf, mW - 1, 1.0, 0.05, glowGlass, { y: 9.2, z: 0.03 }, 'glass');

  // ---- rolling shed in front ----
  const rW = 13;
  const rD = 8;
  const rx = -8.5;
  const rz = 4.4;
  const rH = 8;
  box(root, rW, rH, rD, wall, { x: rx, y: rH / 2, z: rz }, 'rolling-shed');
  gableRoof(root, { width: rW, depth: rD, eaveY: rH, rise: 1.2, overhang: 0.3, xc: rx, zc: rz, roof, ends: wall, trim: accent, gutters: false });
  box(root, 3.6, 4.6, 0.06, furnace, { x: rx + 3, y: 2.3, z: rz + rD / 2 + 0.03 }, 'furnace-door');
  box(root, rW - 1, 0.8, 0.05, glowGlass, { x: rx, y: 6.4, z: rz + rD / 2 + 0.03 }, 'glass');
  // covered link between the sheds
  const gap = rz - rD / 2 - (mz + mD / 2);
  box(root, 4, 5, gap + 0.2, wall, { x: rx + 3, y: 2.5, z: (mz + mD / 2 + rz - rD / 2) / 2 }, 'link');

  // ---- furnace tower with pipes ----
  const fx = 10.5;
  const fz = -9.5;
  const furnaceBody = new THREE.Mesh(scaleUV(new THREE.CylinderGeometry(2.2, 2.9, 20, 16), 4, 6), tankMat);
  furnaceBody.position.set(fx, 10, fz);
  furnaceBody.castShadow = true;
  furnaceBody.name = 'furnace';
  root.add(furnaceBody);
  for (const y of [4, 9, 14, 19]) cylinder(root, 2.95 - y * 0.035, 2.95 - y * 0.035, 0.4, accent, { x: fx, y, z: fz }, 16, 'band', true);
  const top = new THREE.Mesh(new THREE.ConeGeometry(2.3, 2.5, 16), tankMat);
  top.position.set(fx, 21.25, fz);
  top.name = 'furnace-top';
  root.add(top);
  box(root, 2.6, 1.6, 2.6, furnace, { x: fx, y: 0.8, z: fz + 2.4 }, 'furnace-door');
  bar(root, new THREE.Vector3(fx, 21, fz), new THREE.Vector3(fx - 5.0, 15, fz + 1.0), 0.5, steel, 8, 'pipe');
  bar(root, new THREE.Vector3(fx - 5.0, 15, fz + 1.0), new THREE.Vector3(mx + mW / 2, 9, mz + 1.0), 0.5, steel, 8, 'pipe');
  bar(root, new THREE.Vector3(fx - 2.4, 6, fz), new THREE.Vector3(mx + mW / 2, 6, fz), 0.35, steel, 8, 'pipe');

  // ---- two tall stacks with smoke ----
  for (const [sx, sz, h] of [[13.6, -2.4, 32], [13.6, -14.4, 28]] as [number, number, number][]) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.15, h, 12), concrete);
    stack.position.set(sx, h / 2, sz);
    stack.castShadow = true;
    stack.name = 'stack';
    root.add(stack);
    for (const y of [h - 2.5, h - 1.2]) cylinder(root, 0.82, 0.82, 0.5, accent, { x: sx, y, z: sz }, 12, 'band', true);
    smoke(root, sx, h + 0.3, sz, 1.3, -1);
  }

  // ---- ore pile and conveyor bridge up to the furnace ----
  const ox = 9.0;
  const oz = 7.5;
  const pile = new THREE.Mesh(new THREE.ConeGeometry(4.6, 4.0, 12), ore);
  pile.position.set(ox, 2.0, oz);
  pile.castShadow = true;
  pile.receiveShadow = true;
  pile.name = 'ore-pile';
  root.add(pile);
  const a = new THREE.Vector3(ox, 3.6, oz - 2.0);
  const b = new THREE.Vector3(fx, 19.5, fz + 2.2);
  const length = a.distanceTo(b);
  const conveyor = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, length), wall);
  conveyor.position.copy(a).add(b).multiplyScalar(0.5);
  conveyor.lookAt(b);
  conveyor.castShadow = true;
  conveyor.name = 'conveyor';
  root.add(conveyor);
  for (const t of [0.3, 0.62]) {
    const p = a.clone().lerp(b, t);
    for (const dx of [-0.6, 0.6]) bar(root, new THREE.Vector3(p.x + dx, 0, p.z), new THREE.Vector3(p.x + dx, p.y - 0.6, p.z), 0.12, steel, 6, 'leg');
  }

  // ---- gas tanks ----
  for (const [x, z] of [[-1.2, 6.5], [3.4, 6.5]] as [number, number][]) {
    const tank = new THREE.Mesh(scaleUV(new THREE.CylinderGeometry(2.0, 2.0, 5.0, 16), 4, 1), tankMat);
    tank.position.set(x, 2.5, z);
    tank.castShadow = true;
    tank.name = 'gas-tank';
    root.add(tank);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.0, 16, 4, 0, Math.PI * 2, 0, Math.PI / 2), tankMat);
    dome.scale.y = 0.35;
    dome.position.set(x, 5.0, z);
    dome.name = 'gas-tank';
    root.add(dome);
  }
  bar(root, new THREE.Vector3(-1.2, 4.0, 6.5), new THREE.Vector3(3.4, 4.0, 6.5), 0.2, steel, 6, 'pipe');
  bar(root, new THREE.Vector3(-1.2, 4.0, 6.5), new THREE.Vector3(-1.2, 4.0, mz + mD / 2), 0.2, steel, 6, 'pipe');

  // ---- rail siding with an ore car, along the road side ----
  const railZ = 13.2;
  for (const dz of [-0.72, 0.72]) box(root, 31.6, 0.15, 0.1, rail, { y: 0.2, z: railZ + dz }, 'rail');
  for (let x = -15.2; x <= 15.2; x += 1.9) box(root, 0.25, 0.1, 2.3, sleeper, { x, y: 0.08, z: railZ }, 'sleeper');
  box(root, 6.0, 1.8, 2.6, ore, { x: -6.0, y: 1.6, z: railZ }, 'ore-car');
  box(root, 6.2, 0.3, 2.8, steel, { x: -6.0, y: 0.6, z: railZ }, 'ore-car');
  for (const dx of [-2.2, 2.2]) for (const dz of [-0.75, 0.75]) cylinder(root, 0.4, 0.4, 0.15, steel, { x: -6.0 + dx, y: 0.45, z: railZ + dz, rx: Math.PI / 2 }, 10, 'car-wheel');

  // lamps
  streetLamp(root, 0.0, 15.2, 1);
  streetLamp(root, -14.6, -0.5, 1);

  return root;
}
