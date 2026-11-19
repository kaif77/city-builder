// Ironstone Ore Mine — American Hometown, industry, 3×2 cells (24 × 16 m lot).
// A steel headframe with two winding wheels over a shaft, a brick engine house, an ore hopper
// and bins on legs, a conveyor to a stockpile, a timber-framed adit portal with a mine-cart rail,
// spoil heaps and a fenced yard. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  blob,
  box,
  chainLinkFence,
  cylinder,
  doorUnit,
  mat,
  softBox,
  streetLamp,
  textures,
  truck,
  windowUnit,
} from '../kit';

export const VARIANTS = [
  { frame: '#7a5a3a', wall: '#8a5a46', roof: '#4a4846', ore: '#8a4a32' },
  { frame: '#5a6f8a', wall: '#7a7f86', roof: '#5a4636', ore: '#6a5a4a' },
];

export function buildIronstoneMine(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-ironstone-mine';
  const c = VARIANTS[variant % VARIANTS.length];

  const brick = mat(c.wall, { map: textures.brick(c.wall) });
  const roofMat = mat(c.roof, { roughness: 0.9 });
  const steel = mat('#8e959b', { roughness: 0.4, metalness: 0.7 });
  const dark = mat('#26272a', { roughness: 0.9 });
  const ore = mat(c.ore, { roughness: 1 });
  const dirt = mat('#a58a62', { roughness: 1 });
  const spoil = mat('#8f7f68', { roughness: 1 });
  const gravel = mat('#b9b09a', { roughness: 1 });
  const timber = mat('#6b4a32', { roughness: 0.9 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const door = mat('#5a4636', { roughness: 0.6 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const beacon = mat('#ff3b30', { nightGlow: '#ff3b30' });

  box(root, 23.8, 0.08, 15.8, dirt, { y: 0.04 }, 'yard');
  box(root, 23.8, 0.06, 3.4, gravel, { y: 0.1, z: 6.2 }, 'haul-road');

  // headframe: four legs leaning in, cross braces, two winding wheels, rope and skip
  const hx = 5.0;
  const hz = -3.0;
  const hH = 15;
  for (const [ax, az] of [[-1.6, -1.4], [1.6, -1.4], [1.6, 1.4], [-1.6, 1.4]]) {
    bar(root, new THREE.Vector3(hx + ax * 1.5, 0.06, hz + az * 1.5), new THREE.Vector3(hx + ax * 0.4, hH, hz + az * 0.4), 0.12, steel, 6, 'headframe-leg');
  }
  for (let y = 2.5; y < hH - 1; y += 3.2) {
    const k = 1.5 - (y / hH) * 1.1;
    bar(root, new THREE.Vector3(hx - 1.6 * k, y, hz - 1.4 * k), new THREE.Vector3(hx + 1.6 * k, y + 3.2, hz - 1.4 * k), 0.05, steel, 4, 'headframe-brace');
    bar(root, new THREE.Vector3(hx + 1.6 * k, y, hz + 1.4 * k), new THREE.Vector3(hx - 1.6 * k, y + 3.2, hz + 1.4 * k), 0.05, steel, 4, 'headframe-brace');
  }
  box(root, 2.6, 0.3, 2.2, steel, { x: hx, y: hH + 0.1, z: hz }, 'headframe-top');
  for (const dz of [-0.6, 0.6]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.12, 6, 20), steel);
    wheel.position.set(hx, hH + 1.2, hz + dz);
    wheel.name = 'winding-wheel';
    wheel.castShadow = true;
    root.add(wheel);
    for (let s = 0; s < 4; s += 1) {
      const a = (s / 4) * Math.PI;
      bar(root, new THREE.Vector3(hx + Math.cos(a) * 1.1, hH + 1.2 + Math.sin(a) * 1.1, hz + dz), new THREE.Vector3(hx - Math.cos(a) * 1.1, hH + 1.2 - Math.sin(a) * 1.1, hz + dz), 0.04, steel, 4, 'wheel-spoke');
    }
  }
  bar(root, new THREE.Vector3(hx, hH + 0.1, hz - 0.6), new THREE.Vector3(hx, 3.2, hz - 0.6), 0.03, dark, 3, 'rope');
  bar(root, new THREE.Vector3(hx, hH + 0.1, hz + 0.6), new THREE.Vector3(hx, 6.0, hz + 0.6), 0.03, dark, 3, 'rope');
  box(root, 1.0, 1.2, 0.8, steel, { x: hx, y: 2.8, z: hz - 0.6 }, 'skip');
  box(root, 0.3, 0.3, 0.3, beacon, { x: hx, y: hH + 2.6, z: hz }, 'beacon');
  box(root, 4.0, 0.25, 3.6, concrete, { x: hx, y: 0.13, z: hz }, 'shaft-collar');

  // engine house beside the headframe
  const ex = -2.0;
  const ez = -4.2;
  box(root, 6.2, 0.4, 4.6, concrete, { x: ex, y: 0.2, z: ez }, 'foundation');
  softBox(root, 5.8, 4.4, 4.2, brick, { x: ex, y: 2.6, z: ez }, 'engine-house', 0.04);
  box(root, 6.4, 0.2, 4.8, roofMat, { x: ex, y: 4.9, z: ez, rx: 0.05 }, 'roof');
  cylinder(root, 0.4, 0.5, 5.0, brick, { x: ex - 2.2, y: 7.0, z: ez - 1.2 }, 10, 'chimney');
  const ef = new THREE.Group();
  ef.position.set(ex, 0.4, ez + 2.12);
  root.add(ef);
  doorUnit(ef, -1.4, 0, 1.0, 2.1, door, steel);
  windowUnit(ef, 1.0, 2.6, 1.0, 1.2, { frame: steel, glass: glassLit, sill: concrete });
  windowUnit(ef, -1.4, 3.7, 0.9, 0.8, { frame: steel, glass: glassLit, sill: concrete });

  // ore hopper on legs with a conveyor to the stockpile
  box(root, 2.4, 1.4, 2.4, steel, { x: 9.4, y: 4.1, z: -3.0 }, 'ore-hopper');
  for (const [ax, az] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bar(root, new THREE.Vector3(9.4 + ax, 0.06, -3.0 + az), new THREE.Vector3(9.4 + ax, 3.4, -3.0 + az), 0.08, steel, 5, 'hopper-leg');
  bar(root, new THREE.Vector3(9.4, 1.6, -2.0), new THREE.Vector3(9.4, 0.7, 2.6), 0.28, dark, 6, 'conveyor');
  blob(root, 2.6, ore, { x: 9.4, y: 1.35, z: 3.6 }, 1, 0.5, 'ore-stockpile');
  blob(root, 1.8, ore, { x: 7.6, y: 0.9, z: 4.0 }, 1, 0.5, 'ore-stockpile');

  // adit portal in a spoil heap at the left, with a rail and a mine cart
  blob(root, 3.6, spoil, { x: -8.0, y: 1.8, z: -3.2 }, 1, 0.5, 'spoil-heap');
  box(root, 2.4, 2.6, 0.5, dark, { x: -8.4, y: 1.3, z: -0.4 }, 'adit-opening');
  for (const dx of [-1.4, 1.4]) box(root, 0.3, 2.9, 0.4, timber, { x: -8.4 + dx, y: 1.45, z: -0.3 }, 'portal-post');
  box(root, 3.3, 0.32, 0.45, timber, { x: -8.4, y: 3.0, z: -0.3 }, 'portal-lintel');
  for (const dx of [-0.5, 0.5]) box(root, 0.08, 0.08, 6.0, steel, { x: -8.4 + dx, y: 0.14, z: 2.4 }, 'rail');
  for (let z = -0.2; z < 5.2; z += 0.8) box(root, 1.6, 0.1, 0.18, timber, { x: -8.4, y: 0.08, z }, 'sleeper');
  box(root, 1.2, 0.7, 1.0, steel, { x: -8.4, y: 0.7, z: 3.4 }, 'mine-cart');
  blob(root, 0.55, ore, { x: -8.4, y: 1.1, z: 3.4 }, 0, 0.6, 'cart-ore');
  for (const dx of [-0.5, 0.5]) for (const dz of [-0.35, 0.35]) cylinder(root, 0.18, 0.18, 0.1, dark, { x: -8.4 + dx, y: 0.25, z: 3.4 + dz, rz: Math.PI / 2 }, 8, 'cart-wheel');
  blob(root, 1.9, spoil, { x: -9.8, y: 0.95, z: 1.8 }, 1, 0.5, 'spoil-heap');

  truck(root, '#d9a43a', { x: 0.4, y: 0.06, z: 6.4, ry: Math.PI / 2 }, '#6a5a4a');
  streetLamp(root, -4.0, 7.0, 1);
  chainLinkFence(root, [[-11.4, -7.4, 11.4, -7.4], [-11.4, -7.4, -11.4, 4.6], [11.4, -7.4, 11.4, 4.6]], 1.8);
  box(root, 0.4, 0.05, 0.4, lamp, { x: ex + 2.4, y: 3.4, z: ez + 2.3 }, 'wall-lamp');
  return root;
}
