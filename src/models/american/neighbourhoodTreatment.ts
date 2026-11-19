// Neighbourhood Treatment Works — American Hometown, utilities (sewage), 3×2 cells (24 × 16 m lot).
// A compact sewage treatment works: two round clarifier tanks with sweep arms, a frothing
// aeration basin, a small operations building, a blower shed, pipework and a fenced yard.
// Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  blob,
  box,
  chainLinkFence,
  cylinder,
  doorUnit,
  gableRoof,
  mat,
  softBox,
  streetLamp,
  textures,
  windowUnit,
} from '../kit';

export const VARIANTS = [
  { tank: '#c9c4b6', wall: '#d8d2c4', roof: '#5a5f66', pipe: '#8a7a64' },
  { tank: '#bfc4c2', wall: '#c9d1c8', roof: '#6b4a3a', pipe: '#6e7a6a' },
];

export function buildNeighbourhoodTreatment(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-neighbourhood-treatment';
  const c = VARIANTS[variant % VARIANTS.length];

  const concrete = mat(c.tank, { map: textures.concrete(), roughness: 0.9 });
  const wall = mat(c.wall, { roughness: 0.8 });
  const roofMat = mat(c.roof, { roughness: 0.75 });
  const pipe = mat(c.pipe, { roughness: 0.6, metalness: 0.3 });
  const steel = mat('#8e959b', { roughness: 0.4, metalness: 0.7 });
  const water = mat('#6f8a78', { roughness: 0.15, metalness: 0.1 });
  const foam = mat('#e9ecea', { roughness: 1 });
  const grass = mat('#79a655', { roughness: 0.95 });
  const gravel = mat('#b9b09a', { roughness: 1 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const door = mat('#5a6f8a', { roughness: 0.6 });
  const dark = mat('#2f3338', { roughness: 0.7 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });

  box(root, 23.8, 0.08, 15.8, grass, { y: 0.04 }, 'lawn');
  box(root, 23.8, 0.06, 5.0, gravel, { y: 0.1, z: 5.2 }, 'yard');

  // two clarifiers with sweep arms and rim rails
  for (const [i, kx] of [-7.4, 0.6].entries()) {
    const kz = -3.4;
    cylinder(root, 3.4, 3.5, 1.5, concrete, { x: kx, y: 0.75, z: kz }, 22, 'clarifier');
    cylinder(root, 3.0, 3.0, 0.14, water, { x: kx, y: 1.42, z: kz }, 22, 'clarifier-water');
    box(root, 6.8, 0.14, 0.28, steel, { x: kx, y: 1.85, z: kz, ry: i * 0.9 }, 'sweep-arm');
    cylinder(root, 0.3, 0.3, 0.7, steel, { x: kx, y: 1.75, z: kz }, 8, 'sweep-hub');
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.05, 4, 28), steel);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(kx, 1.6, kz);
    rim.name = 'clarifier-rail';
    root.add(rim);
    bar(root, new THREE.Vector3(kx - 3.4, 1.5, kz), new THREE.Vector3(kx + 3.4, 1.5, kz), 0.1, steel, 5, 'walkway');
  }
  // aeration basin on the right, with foam and diffuser dots
  box(root, 6.4, 1.2, 8.0, concrete, { x: 8.6, y: 0.6, z: -3.0 }, 'aeration-basin');
  box(root, 5.6, 0.12, 7.2, water, { x: 8.6, y: 1.14, z: -3.0 }, 'basin-water');
  for (const [x, z] of [[-1.4, -2.4], [0.6, -1.2], [1.6, 1.8], [-0.8, 2.6], [0.2, -0.2], [-1.6, 0.6], [1.0, 3.0]]) blob(root, 0.5, foam, { x: 8.6 + x, y: 1.3, z: -3.0 + z }, 0, 0.35, 'foam');
  // ops building at the front-left, blower shed beside it
  const ox = -5.6;
  const oz = 3.8;
  box(root, 7.0, 0.4, 4.6, concrete, { x: ox, y: 0.2, z: oz }, 'foundation');
  softBox(root, 6.6, 3.2, 4.2, wall, { x: ox, y: 2.0, z: oz }, 'operations-building', 0.05);
  gableRoof(root, { width: 6.6, depth: 4.2, eaveY: 3.6, rise: 1.3, overhang: 0.4, zc: oz, xc: ox, roof: roofMat, ends: wall, trim: concrete });
  const f = new THREE.Group();
  f.position.set(ox, 0.4, oz + 2.12);
  root.add(f);
  doorUnit(f, -1.6, 0, 0.9, 2.1, door, concrete);
  for (const wx of [0.2, 2.0]) windowUnit(f, wx, 1.7, 1.0, 1.1, { frame: concrete, glass: glassLit, sill: concrete });
  softBox(root, 3.0, 2.4, 2.6, wall, { x: 1.2, y: 1.4, z: 3.8 }, 'blower-shed', 0.04);
  box(root, 3.4, 0.18, 3.0, roofMat, { x: 1.2, y: 2.7, z: 3.8 }, 'roof');
  for (let g = 0; g < 4; g += 1) box(root, 1.6, 0.05, 0.06, dark, { x: 1.2, y: 1.2 + g * 0.3, z: 5.12 }, 'louvre');
  // pipes between the units
  bar(root, new THREE.Vector3(-7.4, 0.5, -0.1), new THREE.Vector3(-7.4, 0.5, 1.4), 0.2, pipe, 8, 'pipe');
  bar(root, new THREE.Vector3(-3.8, 0.7, -3.4), new THREE.Vector3(-3.4, 0.7, -3.4), 0.3, pipe, 8, 'pipe');
  bar(root, new THREE.Vector3(4.0, 0.7, -3.4), new THREE.Vector3(5.4, 0.7, -3.4), 0.3, pipe, 8, 'pipe');
  bar(root, new THREE.Vector3(0.6, 0.5, -0.1), new THREE.Vector3(0.6, 0.5, 2.4), 0.2, pipe, 8, 'pipe');
  box(root, 0.4, 0.05, 0.4, lamp, { x: ox + 2.6, y: 2.7, z: oz + 2.3 }, 'wall-lamp');
  streetLamp(root, 6.0, 6.4, -1);
  chainLinkFence(root, [
    [-11.4, -7.4, 11.4, -7.4],
    [-11.4, -7.4, -11.4, 7.4],
    [11.4, -7.4, 11.4, 7.4],
    [-11.4, 7.4, 3.6, 7.4],
    [6.8, 7.4, 11.4, 7.4],
  ], 2.0);
  return root;
}
