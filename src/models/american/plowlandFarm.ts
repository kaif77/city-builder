// Plowland Farm Fields — American Hometown, industry, 3×2 cells (24 × 16 m lot).
// A patchwork of crop fields (furrowed soil, green rows and golden wheat), a hedgerow and a
// field gate, a small barn with a silo, a windmill water pump, a tractor, round hay bales and
// a scarecrow. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  blob,
  box,
  cylinder,
  gambrelRoof,
  mat,
  softBox,
  textures,
  tree,
} from '../kit';

export const VARIANTS = [
  { barn: '#a8432f', crop: '#5f9a3a', wheat: '#d9b95a', soil: '#8a6a46' },
  { barn: '#5a7a5f', crop: '#79a655', wheat: '#e0c46a', soil: '#7a5f40' },
];

export function buildPlowlandFarm(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-plowland-farm';
  const c = VARIANTS[variant % VARIANTS.length];

  const grass = mat('#7fae58', { roughness: 0.95 });
  const soil = mat(c.soil, { roughness: 1 });
  const furrow = mat('#5f4a30', { roughness: 1 });
  const crop = mat(c.crop, { roughness: 0.95 });
  const wheat = mat(c.wheat, { roughness: 1 });
  const barn = mat(c.barn, { map: textures.clapboard(c.barn), roughness: 0.85 });
  const trim = mat('#f2ead8', { roughness: 0.7 });
  const roofMat = mat('#5b5f66', { roughness: 0.75, metalness: 0.2 });
  const silo = mat('#c9c4b6', { roughness: 0.6, metalness: 0.3 });
  const steel = mat('#8e959b', { roughness: 0.4, metalness: 0.7 });
  const dark = mat('#2f3338', { roughness: 0.7 });
  const tractor = mat('#2f7a4a', { roughness: 0.5 });
  const hay = mat('#d9b95a', { roughness: 1 });
  const fence = mat('#9b7a52', { roughness: 0.85 });
  const hedge = mat('#3c6e2e', { roughness: 0.9 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const track = mat('#b9a47a', { roughness: 1 });

  box(root, 23.8, 0.08, 15.8, grass, { y: 0.04 }, 'meadow');
  box(root, 23.8, 0.06, 2.2, track, { y: 0.1, z: 6.8 }, 'farm-track');

  // four fields: furrowed soil, green rows, wheat, and ploughed
  const fields: [number, number, number, number, number][] = [[-8.4, -4.2, 6.4, 5.2, 0], [-1.0, -4.2, 6.8, 5.2, 1], [-8.4, 1.6, 6.4, 3.4, 2], [-1.0, 1.6, 6.8, 3.4, 0]];
  for (const [fx, fz, fw, fd, kind] of fields) {
    box(root, fw, 0.12, fd, soil, { x: fx, y: 0.12, z: fz }, 'field');
    const rows = Math.floor(fd / 0.7);
    for (let r = 0; r < rows; r += 1) {
      const z = fz - fd / 2 + 0.45 + r * 0.7;
      if (kind === 0) {
        box(root, fw - 0.4, 0.14, 0.3, crop, { x: fx, y: 0.22, z }, 'crop-row');
      } else if (kind === 1) {
        box(root, fw - 0.4, 0.34, 0.32, wheat, { x: fx, y: 0.3, z }, 'wheat-row');
      } else {
        box(root, fw - 0.4, 0.1, 0.22, furrow, { x: fx, y: 0.19, z }, 'furrow');
      }
    }
  }
  // field gate and hedgerow along the road side
  for (let x = -11.0; x <= 11.0; x += 1.1) {
    if (x > 2.0 && x < 3.6) continue;
    blob(root, 0.42, hedge, { x, y: 0.42, z: 4.8 }, 0, 0.85, 'hedge');
  }
  for (const gx of [2.0, 3.6]) box(root, 0.16, 1.2, 0.16, fence, { x: gx, y: 0.6, z: 4.8 }, 'gate-post');
  box(root, 1.5, 0.08, 0.06, fence, { x: 2.8, y: 1.0, z: 4.8 }, 'rail');
  box(root, 1.5, 0.08, 0.06, fence, { x: 2.8, y: 0.6, z: 4.8 }, 'rail');

  // barn and silo at the back-right
  const bx = 8.4;
  const bz = -4.6;
  softBox(root, 6.2, 3.0, 5.0, barn, { x: bx, y: 1.5, z: bz }, 'barn', 0.04);
  gambrelRoof(root, 6.8, 5.6, 3.2, barn, roofMat, { x: bx, y: 3.0, z: bz });
  box(root, 2.2, 2.4, 0.1, trim, { x: bx, y: 1.2, z: bz + 2.55 }, 'barn-door');
  box(root, 0.16, 2.4, 0.12, barn, { x: bx, y: 1.2, z: bz + 2.6 }, 'door-brace');
  box(root, 0.9, 0.7, 0.06, glassLit, { x: bx, y: 3.6, z: bz + 2.55 }, 'hayloft-glass');
  cylinder(root, 1.05, 1.05, 8.0, silo, { x: bx - 4.4, y: 4.0, z: bz - 0.6 }, 16, 'silo');
  for (const y of [1.5, 3.2, 4.9, 6.6]) cylinder(root, 1.1, 1.1, 0.12, steel, { x: bx - 4.4, y, z: bz - 0.6 }, 16, 'silo-ring');
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.05, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), roofMat);
  dome.position.set(bx - 4.4, 8.0, bz - 0.6);
  dome.castShadow = true;
  dome.name = 'silo-dome';
  root.add(dome);

  // windmill water pump on a lattice tower
  const wx = -10.2;
  const wz = 3.4;
  for (const [ax, az] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) bar(root, new THREE.Vector3(wx + ax * 1.6, 0.06, wz + az * 1.6), new THREE.Vector3(wx + ax * 0.5, 6.4, wz + az * 0.5), 0.05, steel, 4, 'windmill-leg');
  for (const y of [1.6, 3.2, 4.8]) bar(root, new THREE.Vector3(wx - 0.7 * (1 - y / 8), y, wz - 0.7 * (1 - y / 8)), new THREE.Vector3(wx + 0.7 * (1 - y / 8), y, wz - 0.7 * (1 - y / 8)), 0.03, steel, 3, 'windmill-brace');
  const wheel = new THREE.Group();
  wheel.position.set(wx, 6.9, wz + 0.4);
  wheel.name = 'windmill-wheel';
  root.add(wheel);
  for (let b = 0; b < 12; b += 1) {
    const a = (b / 12) * Math.PI * 2;
    box(wheel, 0.28, 0.7, 0.04, steel, { x: Math.cos(a) * 0.85, y: Math.sin(a) * 0.85, rz: a + Math.PI / 2 }, 'blade');
  }
  box(wheel, 0.3, 0.3, 0.3, dark, {}, 'hub');
  box(root, 0.08, 0.6, 1.5, steel, { x: wx, y: 6.9, z: wz - 0.4 }, 'tail-vane');
  cylinder(root, 0.4, 0.45, 0.7, steel, { x: wx, y: 0.4, z: wz + 1.2 }, 8, 'trough');

  // tractor, hay rolls, scarecrow, shade trees
  const tg = new THREE.Group();
  tg.position.set(-3.6, 0.06, 5.9);
  tg.name = 'tractor';
  root.add(tg);
  box(tg, 1.4, 0.8, 2.4, tractor, { y: 1.0, z: 0.3 }, 'tractor-body');
  box(tg, 1.3, 1.1, 1.1, dark, { y: 1.9, z: -0.6 }, 'tractor-cab');
  box(tg, 1.1, 0.9, 0.05, glassLit, { y: 1.9, z: -0.05 }, 'tractor-glass');
  for (const dx of [-0.9, 0.9]) {
    cylinder(tg, 0.7, 0.7, 0.35, dark, { x: dx, y: 0.7, z: -0.7, rz: Math.PI / 2 }, 12, 'tractor-wheel');
    cylinder(tg, 0.42, 0.42, 0.3, dark, { x: dx * 0.9, y: 0.42, z: 1.2, rz: Math.PI / 2 }, 10, 'tractor-wheel');
  }
  cylinder(tg, 0.06, 0.06, 0.8, steel, { x: 0, y: 1.7, z: 1.4 }, 5, 'exhaust');
  for (const [hx, hz] of [[4.6, 5.0], [6.2, 5.6]]) cylinder(root, 0.65, 0.65, 0.9, hay, { x: hx, y: 0.65, z: hz, rx: Math.PI / 2 }, 12, 'hay-roll');
  box(root, 0.1, 2.0, 0.1, fence, { x: -4.4, y: 1.1, z: -1.8 }, 'scarecrow-post');
  box(root, 1.3, 0.1, 0.1, fence, { x: -4.4, y: 1.6, z: -1.8 }, 'scarecrow-arm');
  blob(root, 0.26, hay, { x: -4.4, y: 2.15, z: -1.8 }, 0, 1, 'scarecrow-head');
  tree(root, 9.8, 5.6, 0.7);
  tree(root, -9.8, -6.4, 0.7);
  return root;
}
