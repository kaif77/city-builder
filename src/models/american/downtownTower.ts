// Downtown Apartment Tower — American Hometown, housing, 3×3 cells (24 × 24 m lot), 12 floors.
// Brick tower on a stone base, glass lobby with a canopy, stepped crown and a wooden
// rooftop water tank. Our own design from ordinary US downtown apartment blocks. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  box,
  car,
  cylinder,
  facadeBox,
  facadeTextures,
  mat,
  softBox,
  streetLamp,
  textures,
  tree,
} from '../kit';

export const VARIANTS = [
  { brick: '#8a4b38', stone: '#d8ccb5', trim: '#efe8da', glass: '#58768c', canopy: '#2f3b33', car: '#3f6b45' },
  { brick: '#d8c49c', stone: '#bfb39c', trim: '#5a4a3c', glass: '#4f6f86', canopy: '#7b2f2a', car: '#2f6fa8' },
];

export function buildDowntownTower(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-downtown-tower';
  const c = VARIANTS[variant % VARIANTS.length];

  const tower = facadeTextures(c.brick, c.trim, c.glass, 21 + variant);
  const podium = facadeTextures(c.stone, c.trim, c.glass, 41 + variant, false);
  const crown = facadeTextures(c.brick, c.trim, c.glass, 63 + variant);
  const towerMat = mat(c.brick, { map: tower.map, emissiveMap: tower.glow, nightGlow: '#ffffff', roughness: 0.85 });
  const podiumMat = mat(c.stone, { map: podium.map, emissiveMap: podium.glow, nightGlow: '#ffffff', roughness: 0.8 });
  const crownMat = mat(c.brick, { map: crown.map, emissiveMap: crown.glow, nightGlow: '#ffffff', roughness: 0.85 });
  const stone = mat(c.stone, { roughness: 0.8 });
  const lobbyGlass = mat(c.glass, { roughness: 0.08, metalness: 0.3, nightGlow: '#ffe2a6' });
  const darkMetal = mat('#2b2f33', { roughness: 0.45, metalness: 0.6 });
  const canopy = mat(c.canopy, { roughness: 0.6 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const asphalt = mat('#55585c', { roughness: 0.95 });
  const roofTar = mat('#4a4846', { roughness: 0.95 });
  const tankWood = mat('#8b6a4a', { roughness: 0.9 });
  const planter = mat('#8f877a', { roughness: 0.8 });
  const leafDark = mat('#3c6e2e', { roughness: 0.9 });

  const zc = -1.5;
  // ---- two-storey stone base ----
  const pW = 19;
  const pD = 15;
  const pFront = zc + pD / 2;
  const groundH = 4.4;
  const podiumH = 8.0;
  box(root, pW, groundH, pD, stone, { y: groundH / 2, z: zc }, 'base');
  facadeBox(root, pW, podiumH - groundH, pD, podiumMat, { y: groundH + (podiumH - groundH) / 2, z: zc }, pW / 8, (podiumH - groundH), 'podium');
  box(root, pW + 0.4, 0.4, pD + 0.4, stone, { y: podiumH + 0.2, z: zc }, 'ledge');
  box(root, pW + 0.2, 0.3, pD + 0.2, stone, { y: groundH, z: zc }, 'ledge');

  // glass lobby and shopfront bays between stone piers
  const bays = 5;
  const bayW = pW / bays;
  for (let i = 0; i < bays; i += 1) {
    const x = -pW / 2 + bayW * (i + 0.5);
    box(root, bayW - 0.7, groundH - 1.0, 0.06, lobbyGlass, { x, y: 0.4 + (groundH - 1.0) / 2, z: pFront + 0.04 }, 'glass');
    box(root, bayW - 0.7, 0.1, 0.12, darkMetal, { x, y: 2.9, z: pFront + 0.08 }, 'mullion');
    box(root, 0.08, groundH - 1.0, 0.12, darkMetal, { x, y: 0.4 + (groundH - 1.0) / 2, z: pFront + 0.08 }, 'mullion');
    box(root, 0.7, groundH, 0.3, stone, { x: -pW / 2 + bayW * i + (i === 0 ? 0.35 : 0), y: groundH / 2, z: pFront + 0.1 }, 'pier');
  }
  box(root, 0.7, groundH, 0.3, stone, { x: pW / 2 - 0.35, y: groundH / 2, z: pFront + 0.1 }, 'pier');
  // revolving-door style entrance block and canopy on rods
  box(root, 3.0, 2.8, 0.6, darkMetal, { y: 1.4, z: pFront + 0.35 }, 'door-frame');
  box(root, 2.6, 2.5, 0.05, lobbyGlass, { y: 1.3, z: pFront + 0.68 }, 'glass');
  softBox(root, 6.0, 0.28, 3.0, canopy, { y: 3.4, z: pFront + 1.5 }, 'canopy', 0.06);
  for (const sx of [-1, 1]) {
    bar(root, new THREE.Vector3(sx * 2.7, 3.45, pFront + 2.9), new THREE.Vector3(sx * 2.7, 5.4, pFront + 0.15), 0.035, darkMetal, 4, 'rail');
  }
  for (const sx of [-2, -0.7, 0.7, 2]) box(root, 0.3, 0.08, 0.3, lamp, { x: sx, y: 3.24, z: pFront + 2.2 }, 'lamp-head');

  // ---- brick tower (10 floors above the base) ----
  const tW = 14;
  const tD = 12;
  const floorH = 3.0;
  const towerFloors = 8;
  const tBottom = podiumH + 0.4;
  const tTop = tBottom + floorH * towerFloors;
  facadeBox(root, tW, tTop - tBottom, tD, towerMat, { y: (tBottom + tTop) / 2, z: zc }, tW / 8, floorH, 'tower');
  for (let f = 3; f < towerFloors; f += 3) {
    box(root, tW + 0.3, 0.22, tD + 0.3, stone, { y: tBottom + floorH * f, z: zc }, 'ledge');
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(root, 0.6, tTop - tBottom, 0.6, stone, { x: (sx * tW) / 2, y: (tBottom + tTop) / 2, z: zc + (sz * tD) / 2 }, 'quoin');
    }
  }
  box(root, tW + 0.9, 0.5, tD + 0.9, stone, { y: tTop + 0.25, z: zc }, 'cornice');
  box(root, tW, 0.06, tD, roofTar, { y: tTop + 0.53, z: zc }, 'roof');

  // ---- stepped crown: two more floors, set back ----
  const cW = 9;
  const cD = 7.5;
  const cTop = tTop + 0.5 + floorH * 2;
  facadeBox(root, cW, cTop - tTop - 0.5, cD, crownMat, { y: (tTop + 0.5 + cTop) / 2, z: zc }, cW / 6, floorH, 'crown');
  box(root, cW + 0.7, 0.45, cD + 0.7, stone, { y: cTop + 0.22, z: zc }, 'cornice');
  softBox(root, 4.0, 2.2, 3.5, mat('#b9b3a6', { roughness: 0.8 }), { x: -1.5, y: cTop + 1.55, z: zc - 0.8 }, 'penthouse', 0.05);
  // parapet on the lower roof
  for (const sz of [-1, 1]) box(root, tW, 0.8, 0.25, mat(c.brick, { map: textures.brick(c.brick) }), { y: tTop + 0.9, z: zc + (sz * (tD - 0.25)) / 2 }, 'parapet');
  for (const sx of [-1, 1]) box(root, 0.25, 0.8, tD, mat(c.brick, { map: textures.brick(c.brick) }), { x: (sx * (tW - 0.25)) / 2, y: tTop + 0.9, z: zc }, 'parapet');

  // wooden water tank on steel stilts on the crown roof
  const wx = 2.2;
  const wz = zc + 1.2;
  const wy = cTop + 0.45;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      bar(root, new THREE.Vector3(wx + sx * 1.1, wy, wz + sz * 1.1), new THREE.Vector3(wx + sx * 0.9, wy + 2.4, wz + sz * 0.9), 0.07, darkMetal, 5, 'leg');
    }
  }
  cylinder(root, 1.45, 1.45, 2.8, tankWood, { x: wx, y: wy + 3.8, z: wz }, 14, 'water-tank');
  for (const y of [wy + 2.8, wy + 3.8, wy + 4.8]) cylinder(root, 1.48, 1.48, 0.08, darkMetal, { x: wx, y, z: wz }, 14, 'tank-hoop', true);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.1, 14), tankWood);
  cone.position.set(wx, wy + 5.75, wz);
  cone.castShadow = true;
  cone.name = 'tank-roof';
  root.add(cone);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), mat('#ff3b30', { nightGlow: '#ff3b30' }));
  beacon.position.set(-1.5, cTop + 2.85, zc - 0.8);
  beacon.name = 'beacon';
  root.add(beacon);

  // ---- sidewalk, street trees, lamps, planters, back parking ----
  box(root, 23.8, 0.12, 12 - pFront, concrete, { y: 0.06, z: (pFront + 12) / 2 }, 'sidewalk');
  for (const x of [-8.5, 8.5]) {
    box(root, 1.4, 0.14, 1.4, mat('#6b5a45', { roughness: 1 }), { x, y: 0.07, z: 10.0 }, 'tree-pit');
    tree(root, x, 10.0, 0.9);
  }
  streetLamp(root, -4.5, 11.3, 1);
  streetLamp(root, 4.5, 11.3, -1);
  for (const x of [-4.2, 4.2]) {
    softBox(root, 1.6, 0.7, 1.0, planter, { x, y: 0.47, z: pFront + 1.3 }, 'planter', 0.05);
    for (const dx of [-0.4, 0.4]) {
      const shrub = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), leafDark);
      shrub.position.set(x + dx, 1.0, pFront + 1.3);
      shrub.name = 'planter-shrub';
      root.add(shrub);
    }
  }
  const backZ = zc - pD / 2;
  box(root, 23.8, 0.06, backZ + 12, asphalt, { y: 0.03, z: (backZ - 12) / 2 }, 'parking');
  for (const x of [-6.8, -4.0, 4.0, 6.8]) box(root, 0.1, 0.07, 2.4, mat('#f2efe8'), { x, y: 0.05, z: -10.6 }, 'stripe');
  car(root, c.car, { x: -5.4, y: 0.06, z: -9.6, ry: Math.PI });
  car(root, '#c9ced3', { x: 5.4, y: 0.06, z: -9.6, ry: Math.PI });

  return root;
}
