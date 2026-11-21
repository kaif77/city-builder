// Central Fire Command — American Hometown, services (fire), 3×3 cells (24 × 24 m lot).
// A three-storey red-brick headquarters with three engine doors, a stone cornice, a hose-drying
// tower, a steel drill tower with stair rungs, and two engines on the apron. Our own design.
// No text, no logos, no badges. +z faces the road.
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
  streetLamp,
  textures,
  tree,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { brick: '#a8432f', stone: '#e2d8c3', door: '#c8302c', flag: '#2f6fa8' },
  { brick: '#7a4a36', stone: '#d6c7a6', door: '#b8402f', flag: '#3f7d4a' },
];

export function buildFireCommand(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-fire-command';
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
  const steel = mat('#9aa0a6', { roughness: 0.35, metalness: 0.7 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const win: WindowStyle = { frame: stone, glass, sill: stone, muntins: true };

  box(root, 23.8, 0.06, 23.8, concrete, { y: 0.03 }, 'apron');

  const W = 14;
  const D = 9;
  const xc = -2.5;
  const zc = -7;
  const front = zc + D / 2;
  const groundH = 4.8;
  const top = 11.4;
  softBox(root, W, top, D, brick, { x: xc, y: top / 2, z: zc }, 'walls', 0.04);
  box(root, W + 0.2, 0.4, D + 0.2, stone, { x: xc, y: 0.2, z: zc }, 'foundation');
  box(root, W + 0.2, 0.3, D + 0.2, stone, { x: xc, y: groundH, z: zc }, 'ledge');
  box(root, W + 0.6, 0.45, D + 0.6, stone, { x: xc, y: top + 0.22, z: zc }, 'cornice');
  for (const s of [-1, 1]) {
    box(root, W, 0.7, 0.25, brick, { x: xc, y: top + 0.8, z: zc + s * (D / 2 - 0.12) }, 'parapet');
    box(root, 0.25, 0.7, D, brick, { x: xc + s * (W / 2 - 0.12), y: top + 0.8, z: zc }, 'parapet');
  }
  box(root, W - 0.4, 0.05, D - 0.4, roofTar, { x: xc, y: top + 0.47, z: zc }, 'roof');

  // three engine doors (centre one open on a dark bay)
  const f = new THREE.Group();
  f.position.set(xc, 0, front + 0.01);
  root.add(f);
  for (const [i, dx] of [-4.7, 0, 4.7].entries()) {
    box(f, 4.0, 0.45, 0.3, stone, { x: dx, y: 4.2, z: 0.12 }, 'lintel');
    for (const s of [-1, 1]) box(f, 0.28, 3.9, 0.3, stone, { x: dx + s * 2.1, y: 1.95, z: 0.12 }, 'pier');
    if (i === 1) {
      box(f, 3.8, 3.9, 0.05, interior, { x: dx, y: 1.95, z: -0.4 }, 'open-bay');
      box(f, 3.8, 0.5, 0.15, doorMat, { x: dx, y: 3.65, z: -0.1 }, 'engine-door');
    } else {
      box(f, 3.8, 3.9, 0.08, doorMat, { x: dx, y: 1.95, z: 0.04 }, 'engine-door');
      for (let r = 0; r < 3; r += 1) box(f, 3.6, 0.05, 0.1, mat('#8a1f1c'), { x: dx, y: 0.9 + r * 1.1, z: 0.08 }, 'muntin');
      box(f, 3.0, 0.5, 0.05, glassLit, { x: dx, y: 3.1, z: 0.1 }, 'glass');
    }
  }
  // two floors of windows above
  for (const row of [6.3, 9.3]) {
    for (const [i, dx] of [-6, -3.6, -1.2, 1.2, 3.6, 6].entries()) {
      windowUnit(f, dx, row, 0.95, 1.6, (i + row) % 3 < 1 ? { ...win, glass: glassLit } : win);
    }
  }
  box(root, 4.4, 0.7, 0.08, stone, { x: xc, y: 7.65, z: front + 0.08 }, 'sign-panel');
  for (const dx of [-4.7, 0, 4.7]) box(root, 0.25, 0.3, 0.25, lamp, { x: xc + dx, y: 4.9, z: front + 0.3 }, 'wall-lamp');
  // side door
  const side = new THREE.Group();
  side.position.set(xc - W / 2 - 0.01, 0, zc);
  side.rotation.y = -Math.PI / 2;
  root.add(side);
  doorUnit(side, 0, 0.4, 1.0, 2.2, doorMat, stone, glassLit);

  // hose-drying tower on the left rear corner
  const hx = xc - W / 2 + 1.6;
  const hz = zc - D / 2 + 1.6;
  softBox(root, 3.0, 16, 3.0, brick, { x: hx, y: 8, z: hz }, 'hose-tower', 0.04);
  box(root, 3.4, 0.3, 3.4, stone, { x: hx, y: 16, z: hz }, 'cornice');
  const cone = new THREE.Mesh(new THREE.ConeGeometry(2.4, 2.2, 4), mat('#5a5f66', { roughness: 0.6, metalness: 0.4 }));
  cone.rotation.y = Math.PI / 4;
  cone.position.set(hx, 17.25, hz);
  cone.castShadow = true;
  cone.name = 'tower-roof';
  root.add(cone);
  const hw = new THREE.Group();
  hw.position.set(hx - 1.51, 0, hz);
  hw.rotation.y = -Math.PI / 2;
  root.add(hw);
  for (const y of [13, 15]) windowUnit(hw, 0, y, 0.7, 1.0, win);

  // steel drill tower with platforms and stair rungs, right rear
  const dx0 = 8.2;
  const dz0 = -8.2;
  const dH = 11;
  for (const [ax, az] of [[-1.2, -1.2], [1.2, -1.2], [1.2, 1.2], [-1.2, 1.2]]) {
    bar(root, new THREE.Vector3(dx0 + ax, 0, dz0 + az), new THREE.Vector3(dx0 + ax * 0.75, dH, dz0 + az * 0.75), 0.09, steel, 6, 'tower-leg');
  }
  for (const y of [3.6, 7.2, dH]) {
    box(root, 2.9 - y * 0.025, 0.12, 2.9 - y * 0.025, dark, { x: dx0, y, z: dz0 }, 'tower-platform');
    for (const [ax, az] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      box(root, ax === 0 ? 2.6 : 0.05, 0.9, az === 0 ? 2.6 : 0.05, steel, { x: dx0 + ax * 1.3, y: y + 0.5, z: dz0 + az * 1.3 }, 'tower-rail');
    }
  }
  for (let y = 0.4; y < dH; y += 0.55) bar(root, new THREE.Vector3(dx0 - 0.4, y, dz0 + 1.25), new THREE.Vector3(dx0 + 0.4, y, dz0 + 1.25), 0.03, steel, 4, 'ladder-rung');
  box(root, 0.6, 1.0, 0.6, doorMat, { x: dx0, y: dH + 0.6, z: dz0 }, 'drill-hut');

  // engines on the apron, flag, hydrant, lamps
  fireEngine(root, { x: xc - 4.4, y: 0.06, z: front + 4.2 });
  fireEngine(root, { x: xc + 5.2, y: 0.06, z: front + 3.4, ry: 0.15 });
  flagpole(root, 9.4, 8.8, 9, c.flag);
  const hydrant = mat('#e0b34a', { roughness: 0.4 });
  cylinder(root, 0.16, 0.2, 0.7, hydrant, { x: 5.0, y: 0.35, z: 10.8 }, 8, 'hydrant');
  streetLamp(root, -10.6, 10.6, 1);
  tree(root, 10.6, -1.4, 0.7);
  return root;
}
