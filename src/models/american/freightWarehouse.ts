// Freight Warehouse — American Hometown, industry, 3×2 cells (24 × 16 m lot).
// Long corrugated-metal warehouse with three truck docks, a dock canopy, an office
// corner and box trucks backed in. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  box,
  corrugated,
  doorUnit,
  gableRoof,
  mat,
  parkingLines,
  streetLamp,
  textures,
  truck,
  windowUnit,
} from '../kit';

export const VARIANTS = [
  { wall: '#b9bec3', door: '#2f6fa8', trim: '#5d6066', truck1: '#c8302c', truck2: '#e8e4da' },
  { wall: '#cbb994', door: '#b8402f', trim: '#6e5a44', truck1: '#2f6fa8', truck2: '#3f6b45' },
];

export function buildFreightWarehouse(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-freight-warehouse';
  const c = VARIANTS[variant % VARIANTS.length];

  const wall = mat(c.wall, { map: corrugated(c.wall), roughness: 0.5, metalness: 0.5 });
  const roof = mat('#8d9298', { map: corrugated('#8d9298'), roughness: 0.55, metalness: 0.5 });
  const trim = mat(c.trim, { roughness: 0.5, metalness: 0.4 });
  const door = mat(c.door, { map: corrugated(c.door), roughness: 0.5, metalness: 0.3 });
  const seal = mat('#1f2124', { roughness: 0.9 });
  const yellow = mat('#e0b34a', { roughness: 0.5 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const asphalt = mat('#55585c', { roughness: 0.95 });
  const glass = mat('#56738a', { roughness: 0.12, metalness: 0.25 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });

  const W = 22;
  const D = 7.6;
  const front = 0.6;
  const zc = front - D / 2;
  const plinth = 1.2; // dock height
  const wallH = 6.2;
  const eave = plinth + wallH;

  box(root, 23.8, 0.06, 15.8, asphalt, { y: 0.03 }, 'yard');
  box(root, W + 0.2, plinth, D + 0.2, concrete, { y: plinth / 2, z: zc }, 'dock-plinth');
  box(root, W, wallH, D, wall, { y: plinth + wallH / 2, z: zc }, 'walls');
  for (const sx of [-1, 1]) box(root, 0.25, wallH, 0.25, trim, { x: (sx * W) / 2, y: plinth + wallH / 2, z: front }, 'corner-board');
  gableRoof(root, { width: W, depth: D, eaveY: eave, rise: 1.1, overhang: 0.35, zc, roof, ends: wall, trim, gutters: true });
  for (const x of [-6, 0, 6]) {
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.6, 10), trim);
    vent.position.set(x, eave + 1.2, zc - 1.0);
    vent.name = 'vent';
    root.add(vent);
  }

  // three docks: roll-up doors, black seals, bumpers, lights
  const f = new THREE.Group();
  f.position.set(0, 0, front + 0.01);
  root.add(f);
  const dockXs = [-2.5, 2.5, 7.5];
  for (const x of dockXs) {
    box(f, 3.0, 3.2, 0.06, door, { x, y: plinth + 1.6, z: 0.03 }, 'roll-up-door');
    box(f, 3.4, 0.25, 0.4, seal, { x, y: plinth + 3.3, z: 0.2 }, 'dock-seal');
    for (const sx of [-1, 1]) box(f, 0.25, 3.4, 0.4, seal, { x: x + sx * 1.6, y: plinth + 1.7, z: 0.2 }, 'dock-seal');
    for (const sx of [-1, 1]) box(f, 0.3, 0.4, 0.25, seal, { x: x + sx * 1.1, y: plinth - 0.3, z: 0.25 }, 'bumper');
    box(f, 3.2, 0.12, 0.05, yellow, { x, y: plinth + 0.02, z: 0.14 }, 'dock-edge');
    box(f, 0.25, 0.25, 0.25, lamp, { x: x - 1.9, y: plinth + 3.6, z: 0.15 }, 'wall-lamp');
  }
  // dock canopy over the doors
  box(root, 17.6, 0.2, 2.2, roof, { x: 2.5, y: plinth + 4.3, z: front + 1.1, rx: -0.06 }, 'dock-canopy');
  box(root, 17.6, 0.3, 0.08, trim, { x: 2.5, y: plinth + 4.25, z: front + 2.2 }, 'fascia');

  // office corner on the left: windows, a door at ground level with steps and a small hood
  windowUnit(f, -9.6, plinth + 1.6, 1.4, 1.2, { frame: trim, glass: glassLit, sill: trim });
  windowUnit(f, -7.3, plinth + 1.6, 1.4, 1.2, { frame: trim, glass, sill: trim });
  windowUnit(f, -9.6, plinth + 4.4, 1.4, 1.1, { frame: trim, glass, sill: trim });
  windowUnit(f, -7.3, plinth + 4.4, 1.4, 1.1, { frame: trim, glass: glassLit, sill: trim });
  doorUnit(f, -5.5, plinth, 1.0, 2.2, trim, trim, glassLit);
  for (let i = 0; i < 4; i += 1) box(root, 1.6, plinth - i * 0.3, 0.32, concrete, { x: -5.5, y: (plinth - i * 0.3) / 2, z: front + 0.3 + i * 0.32 }, 'step');
  box(root, 2.0, 0.1, 1.2, roof, { x: -5.5, y: plinth + 2.8, z: front + 0.55, rx: 0.12 }, 'door-hood');

  // side door and windows
  const side = new THREE.Group();
  side.position.set(-W / 2 - 0.01, 0, zc);
  side.rotation.y = -Math.PI / 2;
  root.add(side);
  windowUnit(side, -2, plinth + 1.6, 1.2, 1.1, { frame: trim, glass, sill: trim });
  box(side, 3.6, 3.6, 0.06, door, { x: 1.6, y: 1.8, z: 0.03 }, 'roll-up-door');

  // yard: trucks backed into two docks, painted bays, lamp
  truck(root, c.truck1, { x: dockXs[0], y: 0.06, z: front + 3.8 });
  truck(root, c.truck2, { x: dockXs[2], y: 0.06, z: front + 3.8 }, '#d6dade');
  for (const x of dockXs) {
    box(root, 0.12, 0.02, 6.6, mat('#e0b34a'), { x: x - 1.7, y: 0.07, z: front + 4.0 }, 'stripe');
    box(root, 0.12, 0.02, 6.6, mat('#e0b34a'), { x: x + 1.7, y: 0.07, z: front + 4.0 }, 'stripe');
  }
  parkingLines(root, -11.4, -6.0, 6.0, 3.6);
  box(root, 23.8, 0.05, 0.4, concrete, { y: 0.06, z: -7.6 }, 'kerb');
  streetLamp(root, -11.0, 7.3, 1);

  return root;
}
