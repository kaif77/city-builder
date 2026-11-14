// Farm Silos — American Hometown, industry, 2×2 cells (16 × 16 m lot).
// Three ribbed metal silos with domed tops, a tall elevator leg with chutes, an open
// loading shed and a grain truck. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import { bar, box, corrugated, cylinder, mat, scaleUV, softBox, textures, truck } from '../kit';

export const VARIANTS = [
  { silo: '#c9ced3', leg: '#8e959b', shed: '#a8382f', truck: '#c8302c' },
  { silo: '#6f8f6a', leg: '#5d6066', shed: '#8d867c', truck: '#2f6fa8' },
];

export function buildFarmSilos(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-farm-silos';
  const c = VARIANTS[variant % VARIANTS.length];

  const siloMat = mat(c.silo, { map: corrugated(c.silo), roughness: 0.4, metalness: 0.6 });
  const roofMat = mat(c.silo, { roughness: 0.35, metalness: 0.6 });
  const leg = mat(c.leg, { roughness: 0.45, metalness: 0.6 });
  const shed = mat(c.shed, { map: corrugated(c.shed), roughness: 0.6, metalness: 0.3 });
  const shedRoof = mat('#7d8288', { map: corrugated('#7d8288'), roughness: 0.55, metalness: 0.5 });
  const gravel = mat('#a49c8e', { map: textures.gravel(), roughness: 1 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const dark = mat('#2b2f33', { roughness: 0.6 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const wood = mat('#8b6a4a', { roughness: 0.9 });

  box(root, 15.9, 0.06, 15.9, gravel, { y: 0.03 }, 'yard');

  // three silos on concrete pads
  const r = 1.9;
  const h = 10.5;
  const silos: [number, number][] = [
    [-5.2, -4.6],
    [-1.0, -5.4],
    [3.2, -4.6],
  ];
  for (const [x, z] of silos) {
    cylinder(root, r + 0.25, r + 0.25, 0.4, concrete, { x, y: 0.2, z }, 16, 'silo-pad');
    const body = new THREE.Mesh(scaleUV(new THREE.CylinderGeometry(r, r, h, 18, 1, true), 6, 1), siloMat);
    body.position.set(x, 0.4 + h / 2, z);
    body.castShadow = true;
    body.receiveShadow = true;
    body.name = 'silo';
    root.add(body);
    for (const y of [3, 6.5, 10]) cylinder(root, r + 0.04, r + 0.04, 0.12, leg, { x, y: 0.4 + y, z }, 18, 'silo-ring', true);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(r + 0.06, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2), roofMat);
    dome.scale.y = 0.45;
    dome.position.set(x, 0.4 + h, z);
    dome.castShadow = true;
    dome.name = 'silo-dome';
    root.add(dome);
    cylinder(root, 0.35, 0.45, 0.5, roofMat, { x, y: 0.4 + h + 0.95, z }, 10, 'silo-vent');
  }
  // ladder up the front silo
  const [lx, lz] = silos[2];
  const ladderZ = lz + r + 0.12;
  for (const dx of [-0.22, 0.22]) bar(root, new THREE.Vector3(lx + dx, 0.4, ladderZ), new THREE.Vector3(lx + dx, 0.4 + h, ladderZ), 0.03, leg, 4, 'ladder-rail');
  for (let y = 1; y < h; y += 0.6) bar(root, new THREE.Vector3(lx - 0.22, 0.4 + y, ladderZ), new THREE.Vector3(lx + 0.22, 0.4 + y, ladderZ), 0.02, leg, 4, 'ladder-rung');

  // elevator leg: tall tower with a head house, chutes down to each silo, a walkway bridge
  const legX = -1.0;
  const legZ = -1.9;
  const legTop = 15.5;
  box(root, 1.2, legTop, 1.2, leg, { x: legX, y: legTop / 2, z: legZ }, 'elevator-leg');
  softBox(root, 2.4, 1.8, 2.2, shed, { x: legX, y: legTop + 0.9, z: legZ }, 'head-house', 0.05);
  box(root, 2.6, 0.12, 2.4, shedRoof, { x: legX, y: legTop + 1.9, z: legZ }, 'roof');
  for (const [x, z] of silos) {
    bar(root, new THREE.Vector3(legX, legTop - 0.2, legZ), new THREE.Vector3(x, 0.4 + h + 1.1, z), 0.14, leg, 6, 'chute');
  }
  box(root, 9.0, 0.12, 0.9, leg, { x: -1.0, y: 0.4 + h + 1.3, z: -4.9 }, 'walkway');
  for (const z of [-5.35, -4.45]) bar(root, new THREE.Vector3(-5.5, 0.4 + h + 2.3, z), new THREE.Vector3(3.5, 0.4 + h + 2.3, z), 0.03, leg, 4, 'rail');
  // dump pit grate where trucks unload
  box(root, 3.0, 0.04, 4.0, dark, { x: legX, y: 0.07, z: legZ + 2.8 }, 'grate');

  // open loading shed on the right with a grain truck
  const sx0 = 3.8;
  const sx1 = 7.8;
  const sz0 = -1.6;
  const sz1 = 6.2;
  box(root, sx1 - sx0, 4.2, 0.15, shed, { x: (sx0 + sx1) / 2, y: 2.1, z: sz0 }, 'shed-wall');
  box(root, 0.15, 4.2, sz1 - sz0, shed, { x: sx1 - 0.08, y: 2.1, z: (sz0 + sz1) / 2 }, 'shed-wall');
  for (const z of [sz0, (sz0 + sz1) / 2, sz1]) cylinder(root, 0.1, 0.1, 4.2, leg, { x: sx0 + 0.1, y: 2.1, z }, 6, 'post');
  box(root, sx1 - sx0 + 0.4, 0.12, sz1 - sz0 + 0.4, shedRoof, { x: (sx0 + sx1) / 2, y: 4.3, z: (sz0 + sz1) / 2, rz: 0.08 }, 'shed-roof');
  box(root, 0.3, 0.2, 0.3, lamp, { x: sx0 + 0.5, y: 4.05, z: (sz0 + sz1) / 2 }, 'porch-light');
  truck(root, c.truck, { x: legX, y: 0.06, z: legZ + 4.6 }, '#d9b56a');

  // scale house (small office) and a split-rail fence along the road edge
  softBox(root, 2.6, 2.6, 2.2, mat('#efe6d4', { map: textures.clapboard('#efe6d4') }), { x: -6.2, y: 1.3, z: 4.8 }, 'office', 0.05);
  box(root, 3.0, 0.12, 2.6, shedRoof, { x: -6.2, y: 2.68, z: 4.8, rx: 0.08 }, 'roof');
  box(root, 0.9, 0.7, 0.04, mat('#56738a', { nightGlow: '#ffd58a' }), { x: -6.2, y: 1.6, z: 5.92 }, 'glass');
  for (const x of [-7.8, -5.6, -3.6]) cylinder(root, 0.08, 0.08, 1.2, wood, { x, y: 0.6, z: 7.6 }, 6, 'fence-post');
  for (const y of [0.5, 1.0]) bar(root, new THREE.Vector3(-7.8, y, 7.6), new THREE.Vector3(-3.6, y, 7.6), 0.05, wood, 4, 'fence-rail');

  return root;
}
