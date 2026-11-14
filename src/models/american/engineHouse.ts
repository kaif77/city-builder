// Engine House No. 1 — American Hometown, services (fire), 3×2 cells (24 × 16 m lot).
// Red-brick fire station with two engine doors (one open, engine pulling out), a hose
// tower, cornice and siren. Our own design. No text, no logos, no badges. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  box,
  cylinder,
  doorUnit,
  fireEngine,
  flagpole,
  mat,
  softBox,
  textures,
  tree,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { brick: '#a8432f', stone: '#e2d8c3', door: '#c8302c', flag: '#2f6fa8' },
  { brick: '#7a4a36', stone: '#d6c7a6', door: '#b8402f', flag: '#3f7d4a' },
];

export function buildEngineHouse(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-engine-house';
  const c = VARIANTS[variant % VARIANTS.length];

  const brick = mat(c.brick, { map: textures.brick(c.brick) });
  const stone = mat(c.stone, { roughness: 0.75 });
  const doorMat = mat(c.door, { roughness: 0.5 });
  const glass = mat('#56738a', { roughness: 0.12, metalness: 0.25 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });
  const interior = mat('#2a2622', { roughness: 0.9, nightGlow: '#7a5a34' });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const roofTar = mat('#4a4846', { roughness: 0.95 });
  const dark = mat('#24272b', { roughness: 0.5, metalness: 0.4 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const hydrant = mat('#e0b34a', { roughness: 0.4 });

  const W = 14;
  const D = 9.6;
  const xc = -2.6;
  const front = 2.4;
  const zc = front - D / 2;
  const groundH = 5.0;
  const upperH = 3.6;
  const top = groundH + upperH;

  softBox(root, W, top, D, brick, { x: xc, y: top / 2, z: zc }, 'walls', 0.04);
  box(root, W + 0.2, 0.4, D + 0.2, stone, { x: xc, y: 0.2, z: zc }, 'foundation');
  box(root, W + 0.2, 0.3, D + 0.2, stone, { x: xc, y: groundH, z: zc }, 'ledge');

  // two big engine doors: left closed (red panels with windows), right open with the engine
  const f = new THREE.Group();
  f.position.set(xc, 0, front + 0.01);
  root.add(f);
  const doorW = 4.2;
  const doorH = 4.2;
  const doorXs = [-3.2, 3.2];
  for (const [i, dx] of doorXs.entries()) {
    box(f, doorW + 0.5, 0.45, 0.3, stone, { x: dx, y: doorH + 0.22, z: 0.12 }, 'lintel');
    for (const s of [-1, 1]) box(f, 0.3, doorH, 0.3, stone, { x: dx + (s * (doorW + 0.3)) / 2, y: doorH / 2, z: 0.12 }, 'pier');
    if (i === 0) {
      box(f, doorW, doorH, 0.08, doorMat, { x: dx, y: doorH / 2, z: 0.04 }, 'engine-door');
      for (let r = 0; r < 4; r += 1) box(f, doorW - 0.2, 0.05, 0.1, mat('#8a1f1c'), { x: dx, y: 0.9 + r * 1.0, z: 0.08 }, 'muntin');
      box(f, doorW - 0.6, 0.6, 0.05, glassLit, { x: dx, y: 3.0, z: 0.1 }, 'glass');
    } else {
      box(f, doorW, doorH, 0.05, interior, { x: dx, y: doorH / 2, z: -0.4 }, 'open-bay');
      box(f, doorW, 0.5, 0.15, doorMat, { x: dx, y: doorH - 0.25, z: -0.1 }, 'engine-door');
    }
  }
  fireEngine(root, { x: xc + doorXs[1], y: 0.06, z: front + 1.9 });

  // upper floor windows with stone lintels, cornice, blank name panel, parapet
  const win: WindowStyle = { frame: stone, glass, sill: stone, muntins: true };
  for (const [i, dx] of [-5.2, -3.2, -1.2, 1.2, 3.2, 5.2].entries()) {
    windowUnit(f, dx, groundH + 1.8, 0.95, 1.8, i % 3 === 1 ? { ...win, glass: glassLit } : win);
    box(f, 1.25, 0.24, 0.12, stone, { x: dx, y: groundH + 2.85, z: 0.06 }, 'lintel');
  }
  box(root, W + 0.5, 0.45, D + 0.5, stone, { x: xc, y: top + 0.22, z: zc }, 'cornice');
  for (const s of [-1, 1]) {
    box(root, W, 0.8, 0.25, brick, { x: xc, y: top + 0.85, z: zc + s * (D / 2 - 0.12) }, 'parapet');
    box(root, 0.25, 0.8, D, brick, { x: xc + s * (W / 2 - 0.12), y: top + 0.85, z: zc }, 'parapet');
  }
  box(root, 5.0, 1.4, 0.35, brick, { x: xc, y: top + 1.2, z: front - 0.1 }, 'parapet');
  box(root, 4.0, 0.8, 0.08, stone, { x: xc, y: top + 1.1, z: front + 0.1 }, 'sign-panel');
  box(root, 5.3, 0.2, 0.5, stone, { x: xc, y: top + 1.95, z: front - 0.1 }, 'coping');
  box(root, W - 0.4, 0.05, D - 0.4, roofTar, { x: xc, y: top + 0.47, z: zc }, 'roof');
  // siren on a short pole
  cylinder(root, 0.06, 0.06, 2.2, dark, { x: xc - 4.5, y: top + 1.5, z: zc - 1.5 }, 6, 'siren-pole');
  cylinder(root, 0.35, 0.35, 0.5, mat('#c9ced3', { metalness: 0.7, roughness: 0.3 }), { x: xc - 4.5, y: top + 2.8, z: zc - 1.5, rz: Math.PI / 2 }, 10, 'siren');

  // hose-drying tower at the back right
  const tx = xc + W / 2 - 1.5;
  const tz = zc - D / 2 + 1.5;
  const tH = 15;
  softBox(root, 3.2, tH, 3.2, brick, { x: tx, y: tH / 2, z: tz }, 'hose-tower', 0.04);
  box(root, 3.5, 0.3, 3.5, stone, { x: tx, y: tH, z: tz }, 'cornice');
  const towerRoof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.2, 4), mat('#5a5f66', { roughness: 0.6, metalness: 0.4 }));
  towerRoof.rotation.y = Math.PI / 4;
  towerRoof.position.set(tx, tH + 1.25, tz);
  towerRoof.castShadow = true;
  towerRoof.name = 'tower-roof';
  root.add(towerRoof);
  const tw = new THREE.Group();
  tw.position.set(tx, 0, tz + 1.61);
  root.add(tw);
  for (const y of [top + 1.6, top + 4.0]) windowUnit(tw, 0, y, 0.7, 1.4, win);

  // side door, apron, lawn with flagpole, hydrant, lamps
  const side = new THREE.Group();
  side.position.set(xc - W / 2 - 0.01, 0, zc);
  side.rotation.y = -Math.PI / 2;
  root.add(side);
  doorUnit(side, 1.5, 0.4, 1.0, 2.2, doorMat, stone, glassLit);
  windowUnit(side, -1.5, 2.4, 1.0, 1.6, win);
  box(root, W - 1, 0.1, 8 - front, concrete, { x: xc, y: 0.05, z: (front + 8) / 2 }, 'apron');
  for (const dx of doorXs) box(root, 0.25, 0.3, 0.25, lamp, { x: xc + dx, y: doorH + 0.75, z: front + 0.3 }, 'wall-lamp');
  flagpole(root, 8.4, 4.6, 8, c.flag);
  cylinder(root, 0.16, 0.2, 0.7, hydrant, { x: 9.6, y: 0.35, z: 7.2 }, 8, 'hydrant');
  cylinder(root, 0.22, 0.22, 0.12, hydrant, { x: 9.6, y: 0.74, z: 7.2 }, 8, 'hydrant');
  bar(root, new THREE.Vector3(9.35, 0.45, 7.2), new THREE.Vector3(9.85, 0.45, 7.2), 0.07, hydrant, 6, 'hydrant');
  tree(root, 9.2, -4.6, 0.85);

  return root;
}
