// County Landfill — American Hometown, utilities (garbage), 3×3 cells (24 × 24 m lot).
// Fenced landfill: terraced grassy mound with an active tipping face, a compactor, a garbage
// truck, a gate with a weigh shed and scale, methane vents and a floodlight.
// Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  box,
  chainLinkFence,
  cylinder,
  mat,
  softBox,
  streetLamp,
  textures,
  truck,
  windowUnit,
} from '../kit';

export const VARIANTS = [
  { grass: '#7fae5a', grassDark: '#6a9a4a', dirt: '#8a6a4a' },
  { grass: '#b5a46a', grassDark: '#9c8c58', dirt: '#7a5a3c' },
];

/** Square terrace (frustum) with half-widths a (bottom) and b (top). */
function terrace(parent: THREE.Object3D, x: number, z: number, y: number, a: number, b: number, h: number, material: THREE.Material): void {
  const geometry = new THREE.CylinderGeometry(b * Math.SQRT2, a * Math.SQRT2, h, 4, 1);
  geometry.rotateY(Math.PI / 4);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'mound';
  parent.add(mesh);
}

export function buildCountyLandfill(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-county-landfill';
  const c = VARIANTS[variant % VARIANTS.length];

  const grass = mat(c.grass, { roughness: 1 });
  const grassDark = mat(c.grassDark, { roughness: 1 });
  const dirt = mat(c.dirt, { map: textures.gravel(), roughness: 1 });
  const gravel = mat('#a49c8e', { map: textures.gravel(), roughness: 1 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const steel = mat('#8e959b', { roughness: 0.4, metalness: 0.7 });
  const yellow = mat('#e0b34a', { roughness: 0.45, metalness: 0.2 });
  const dark = mat('#2b2f33', { roughness: 0.6 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const flood = mat('#ffffff', { nightGlow: '#fff6e0' });

  box(root, 23.8, 0.06, 23.8, dirt, { y: 0.03 }, 'yard');

  // terraced mound
  const mx = -1.6;
  const mz = -2.6;
  terrace(root, mx, mz, 0, 9.4, 8.2, 2.2, grass);
  terrace(root, mx, mz, 2.2, 7.6, 6.2, 2.0, grassDark);
  terrace(root, mx, mz, 4.2, 5.6, 4.2, 1.8, grass);
  box(root, 8.4, 0.08, 8.4, grass, { x: mx, y: 6.0, z: mz }, 'mound-top');

  // active tipping face on the top level: bare dirt with scattered rubbish
  const fx = mx + 1.2;
  const fz = mz + 1.0;
  box(root, 5.2, 0.3, 4.2, dirt, { x: fx, y: 6.1, z: fz }, 'tipping-face');
  const colours = ['#c8302c', '#2f6fa8', '#e0b34a', '#eceae4', '#3f7d4a', '#5d6066', '#b8653a'];
  for (let i = 0; i < 26; i += 1) {
    const a = i * 2.39996;
    const r = 0.3 + (i % 9) * 0.22;
    const s = 0.18 + ((i * 7) % 5) * 0.06;
    box(root, s * 1.4, s, s, mat(colours[i % colours.length], { roughness: 0.8 }), { x: fx + Math.cos(a) * r * 1.2, y: 6.3 + s / 2, z: fz + Math.sin(a) * r, ry: a }, 'rubbish');
  }

  // compactor on the top level
  const cx = fx - 1.8;
  const cz = fz + 0.8;
  const comp = new THREE.Group();
  comp.name = 'compactor';
  comp.position.set(cx, 6.25, cz);
  comp.rotation.y = 0.5;
  root.add(comp);
  softBox(comp, 1.8, 1.0, 3.0, yellow, { y: 1.2 }, 'compactor-body', 0.08);
  softBox(comp, 1.2, 1.0, 1.2, yellow, { y: 2.2, z: -0.4 }, 'compactor-cab', 0.08);
  box(comp, 1.1, 0.6, 0.05, mat('#2c3a46'), { y: 2.3, z: 0.21 }, 'truck-glass');
  for (const z of [-1.1, 1.1]) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.2, 12), steel);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(0, 0.75, z);
    drum.name = 'compactor-drum';
    comp.add(drum);
  }
  box(comp, 2.6, 0.9, 0.15, yellow, { y: 0.6, z: 2.0 }, 'compactor-blade');
  box(comp, 0.3, 0.12, 0.2, mat('#e07a2a', { nightGlow: '#ff9a3a' }), { y: 2.75, z: -0.4 }, 'light-bar');

  // access ramp from the gate up the first terrace
  box(root, 3.2, 0.25, 8.0, gravel, { x: 7.6, y: 1.25, z: 2.0, rx: Math.atan2(2.2, 8.0) }, 'ramp');

  // methane vents on the terraces
  for (const [x, z, y] of [[mx - 6, mz - 6, 2.2], [mx + 6, mz - 6, 2.2], [mx - 6, mz + 6, 2.2], [mx - 3.6, mz - 3.6, 4.2], [mx + 3.6, mz - 3.6, 4.2]] as [number, number, number][]) {
    cylinder(root, 0.1, 0.1, 1.4, steel, { x, y: y + 0.7, z }, 6, 'methane-vent');
    cylinder(root, 0.22, 0.22, 0.15, steel, { x, y: y + 1.45, z }, 8, 'vent-cap');
  }

  // gate: barrier arm, weigh shed, scale plate; garbage truck on the scale
  const gx = 7.6;
  const gz = 10.4;
  box(root, 3.6, 0.1, 7.0, concrete, { x: gx, y: 0.06, z: gz - 2.2 }, 'scale-plate');
  box(root, 3.4, 0.04, 6.6, steel, { x: gx, y: 0.12, z: gz - 2.2 }, 'scale-plate');
  truck(root, '#3f7d4a', { x: gx, y: 0.14, z: gz - 2.2, ry: Math.PI }, '#3f7d4a');
  softBox(root, 2.4, 2.6, 2.2, mat('#eceae4', { roughness: 0.6 }), { x: gx - 3.4, y: 1.3, z: gz - 0.8 }, 'weigh-shed', 0.05);
  box(root, 2.8, 0.15, 2.6, mat('#7d8288', { roughness: 0.6 }), { x: gx - 3.4, y: 2.67, z: gz - 0.8 }, 'roof');
  const sw = new THREE.Group();
  sw.position.set(gx - 2.19, 0, gz - 0.8);
  sw.rotation.y = Math.PI / 2;
  root.add(sw);
  windowUnit(sw, 0, 1.6, 1.4, 0.9, { frame: dark, glass: glassLit, sill: dark });
  cylinder(root, 0.12, 0.12, 1.1, mat('#c8302c'), { x: gx + 2.2, y: 0.55, z: gz + 0.8 }, 8, 'barrier-post');
  box(root, 3.6, 0.1, 0.1, mat('#f2f0ea'), { x: gx + 0.4, y: 1.0, z: gz + 0.8 }, 'barrier-arm');
  for (const dx of [-1.2, 0, 1.2]) box(root, 0.5, 0.11, 0.11, mat('#c8302c'), { x: gx + dx, y: 1.0, z: gz + 0.8 }, 'barrier-arm');

  // perimeter fence with a gate gap, drainage ditch, floodlight
  chainLinkFence(root, [
    [5.4, 11.8, -11.8, 11.8],
    [-11.8, 11.8, -11.8, -11.8],
    [-11.8, -11.8, 11.8, -11.8],
    [11.8, -11.8, 11.8, 11.8],
  ], 2.0);
  box(root, 0.8, 0.04, 20.0, mat('#4a5a52', { roughness: 0.3 }), { x: 10.6, y: 0.07, z: -1.6 }, 'ditch');
  cylinder(root, 0.12, 0.15, 8, steel, { x: -10.6, y: 4, z: 10.4 }, 8, 'lamp-post');
  box(root, 1.2, 0.5, 0.4, flood, { x: -10.6, y: 8.1, z: 10.1, rx: 0.5 }, 'lamp-head');
  streetLamp(root, 3.6, 11.2, 1);

  return root;
}
