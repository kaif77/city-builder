// Sewage Plant — American Hometown, utilities (sewage), 3×3 cells (24 × 24 m lot).
// Two round settling tanks with turning bridges, aeration basins, a domed digester, a brick
// pump house, walkways, and an outfall pipe to the back edge (the plant must sit by water).
// Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  blob,
  box,
  cylinder,
  doorUnit,
  gableRoof,
  mat,
  scaleUV,
  softBox,
  streetLamp,
  textures,
  windowUnit,
} from '../kit';

export const VARIANTS = [
  { rail: '#3f7d4a', water: '#5f7a6a', digester: '#8e959b' },
  { rail: '#2f6fa8', water: '#5a7380', digester: '#a89f8c' },
];

export function buildSewagePlant(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-sewage-plant';
  const c = VARIANTS[variant % VARIANTS.length];

  const concrete = mat('#c4bfb5', { map: textures.concrete(), roughness: 0.85 });
  const water = mat(c.water, { roughness: 0.15, metalness: 0.2 });
  const rail = mat(c.rail, { roughness: 0.5, metalness: 0.3 });
  const steel = mat('#8e959b', { roughness: 0.4, metalness: 0.7 });
  const foam = mat('#eef0ea', { roughness: 0.9 });
  const grass = mat('#8cb862', { roughness: 1 });
  const brick = mat('#9a4a36', { map: textures.brick('#9a4a36') });
  const roof = mat('#4e535b', { map: textures.shingles('#4e535b') });
  const digesterMat = mat(c.digester, { map: textures.paintedSteel(c.digester), roughness: 0.5, metalness: 0.4 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });

  box(root, 23.8, 0.06, 23.8, grass, { y: 0.03 }, 'yard');

  // two round settling tanks with a turning bridge each (named "bridge" so it can rotate)
  const tanks: [number, number, number][] = [[-5.8, -6.4, 0.6], [5.6, -6.4, 2.1]];
  for (const [x, z, angle] of tanks) {
    const r = 4.6;
    const wall = new THREE.Mesh(scaleUV(new THREE.CylinderGeometry(r, r, 1.8, 28, 1, true), 8, 1), concrete);
    wall.position.set(x, 0.9, z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    wall.material.side = THREE.DoubleSide;
    wall.name = 'settling-tank';
    root.add(wall);
    cylinder(root, r + 0.15, r + 0.15, 0.15, concrete, { x, y: 1.85, z }, 28, 'tank-rim', true);
    cylinder(root, r - 0.05, r - 0.05, 0.05, water, { x, y: 1.5, z }, 28, 'water');
    cylinder(root, 0.5, 0.6, 2.4, concrete, { x, y: 1.2, z }, 10, 'centre-column');
    const bridge = new THREE.Group();
    bridge.name = 'bridge';
    bridge.position.set(x, 2.3, z);
    bridge.rotation.y = angle;
    root.add(bridge);
    box(bridge, r, 0.2, 0.9, steel, { x: r / 2 }, 'walkway');
    for (const dz of [-0.45, 0.45]) bar(bridge, new THREE.Vector3(0, 0.9, dz), new THREE.Vector3(r, 0.9, dz), 0.03, rail, 4, 'rail');
    box(bridge, 0.6, 0.6, 1.0, rail, { x: r - 0.2, y: 0.35 }, 'bridge-drive');
    box(bridge, 0.08, 1.2, 0.8, steel, { x: r * 0.6, y: -0.6 }, 'scraper');
  }
  bar(root, new THREE.Vector3(-1.2, 1.4, -6.4), new THREE.Vector3(1.0, 1.4, -6.4), 0.3, steel, 8, 'pipe');

  // aeration basins with foam lines, walkway between
  const bx = -5.2;
  for (const z of [3.0, 7.6]) {
    box(root, 11.0, 1.4, 4.0, concrete, { x: bx, y: 0.7, z }, 'aeration-basin');
    box(root, 10.4, 0.05, 3.4, water, { x: bx, y: 1.36, z }, 'water');
    for (let dx = -4.4; dx <= 4.4; dx += 2.2) {
      for (const dz of [-0.9, 0.9]) blob(root, 0.4, foam, { x: bx + dx, y: 1.4, z: z + dz }, 0, 0.3, 'foam');
    }
  }
  box(root, 11.0, 0.15, 0.7, steel, { x: bx, y: 1.5, z: 5.3 }, 'walkway');
  for (const dz of [-0.35, 0.35]) bar(root, new THREE.Vector3(bx - 5.5, 2.4, 5.3 + dz), new THREE.Vector3(bx + 5.5, 2.4, 5.3 + dz), 0.03, rail, 4, 'rail');
  for (let x = bx - 5.5; x <= bx + 5.5; x += 2.75) {
    for (const dz of [-0.35, 0.35]) bar(root, new THREE.Vector3(x, 1.5, 5.3 + dz), new THREE.Vector3(x, 2.4, 5.3 + dz), 0.025, rail, 4, 'post');
  }

  // domed digester with a stair, and gas pipe
  const dx = 6.6;
  const dz = 3.6;
  const digester = new THREE.Mesh(scaleUV(new THREE.CylinderGeometry(2.6, 2.6, 5.0, 20), 6, 1), digesterMat);
  digester.position.set(dx, 2.5, dz);
  digester.castShadow = true;
  digester.name = 'digester';
  root.add(digester);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.62, 20, 6, 0, Math.PI * 2, 0, Math.PI / 2), digesterMat);
  dome.scale.y = 0.45;
  dome.position.set(dx, 5.0, dz);
  dome.name = 'digester';
  root.add(dome);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 0.9 - 0.4;
    box(root, 1.0, 0.1, 0.5, steel, { x: dx + Math.cos(a) * 2.9, y: 0.6 + i * 0.75, z: dz + Math.sin(a) * 2.9, ry: -a }, 'stair');
  }
  bar(root, new THREE.Vector3(dx, 6.0, dz), new THREE.Vector3(dx, 7.0, dz), 0.12, steel, 6, 'vent');
  bar(root, new THREE.Vector3(dx - 2.6, 1.0, dz), new THREE.Vector3(bx + 5.5, 1.0, 3.0), 0.2, steel, 8, 'pipe');

  // brick pump house near the road
  const px = 6.4;
  const pz = 9.4;
  softBox(root, 5.0, 3.4, 3.6, brick, { x: px, y: 1.7, z: pz }, 'pump-house', 0.04);
  gableRoof(root, { width: 5.0, depth: 3.6, eaveY: 3.4, rise: 1.2, overhang: 0.3, xc: px, zc: pz, roof, ends: brick, trim: mat('#efe8da') });
  const pf = new THREE.Group();
  pf.position.set(px, 0, pz + 1.81);
  root.add(pf);
  doorUnit(pf, -1.2, 0, 1.0, 2.2, mat('#3f4a3c'), mat('#efe8da'));
  windowUnit(pf, 1.0, 1.7, 1.2, 1.0, { frame: mat('#efe8da'), glass: glassLit, sill: mat('#efe8da') });
  box(root, 0.25, 0.25, 0.2, lamp, { x: px - 0.3, y: 2.6, z: pz + 1.9 }, 'wall-lamp');

  // outfall pipe to the back edge with a concrete headwall
  bar(root, new THREE.Vector3(5.6 + 4.6, 0.8, -6.4), new THREE.Vector3(10.6, 0.8, -11.0), 0.35, steel, 8, 'outfall-pipe');
  box(root, 2.4, 1.6, 0.6, concrete, { x: 10.6, y: 0.8, z: -11.5 }, 'outfall-headwall');

  // paths and lamps
  box(root, 2.0, 0.06, 12.0, concrete, { x: 1.2, y: 0.05, z: 4.5 }, 'path');
  box(root, 23.8, 0.06, 1.6, concrete, { y: 0.05, z: 11.2 }, 'sidewalk');
  streetLamp(root, -11.0, 11.0, 1);
  streetLamp(root, 2.6, -0.8, 1);

  return root;
}
