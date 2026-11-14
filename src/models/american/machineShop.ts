// Machine Shop — American Hometown, industry, 2×2 cells (16 × 16 m lot).
// Barn-red board shed, gambrel roof facing the road, big sliding door, lean-to and a
// work yard. Our own design from ordinary US rural workshops. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  battens,
  box,
  corrugated,
  cylinder,
  drums,
  gambrelRoof,
  mat,
  pickup,
  textures,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { boards: '#a8382f', trim: '#f4efe2', roof: '#7d8288', truck: '#2f6fa8' },
  { boards: '#8d867c', trim: '#efe6d4', roof: '#5d6066', truck: '#c8302c' },
];

export function buildMachineShop(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-machine-shop';
  const c = VARIANTS[variant % VARIANTS.length];

  const boards = mat(c.boards, { map: battens(c.boards), roughness: 0.9 });
  const trim = mat(c.trim, { roughness: 0.7 });
  const roof = mat(c.roof, { map: corrugated(c.roof), roughness: 0.55, metalness: 0.5 });
  const gravel = mat('#a49c8e', { map: textures.gravel(), roughness: 1 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const steel = mat('#8e959b', { roughness: 0.45, metalness: 0.7 });
  const dark = mat('#2b2f33', { roughness: 0.6 });
  const glass = mat('#56738a', { roughness: 0.15, metalness: 0.2 });
  const glassLit = mat('#56738a', { roughness: 0.15, metalness: 0.2, nightGlow: '#ffd58a' });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const wood = mat('#8b6a4a', { roughness: 0.9 });

  const W = 9;
  const D = 11.5;
  const xc = -2.4;
  const front = 4.0;
  const zc = front - D / 2;
  const wallH = 4.2;

  box(root, 15.9, 0.06, 15.9, gravel, { y: 0.03 }, 'yard');
  box(root, W + 0.3, 0.25, D + 0.3, concrete, { x: xc, y: 0.12, z: zc }, 'foundation');
  box(root, W, wallH, D, boards, { x: xc, y: 0.25 + wallH / 2, z: zc }, 'walls');
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) box(root, 0.2, wallH, 0.2, trim, { x: xc + (sx * W) / 2, y: 0.25 + wallH / 2, z: zc + (sz * D) / 2 }, 'corner-board');
  }
  // gambrel roof with the gable facing the road
  const eave = 0.25 + wallH;
  gambrelRoof(root, D + 0.7, W + 0.9, 4.4, boards, roof, { x: xc, y: eave, z: zc, ry: -Math.PI / 2 });
  // weathervane on the ridge
  bar(root, new THREE.Vector3(xc, eave + 4.4, front - 1.5), new THREE.Vector3(xc, eave + 5.6, front - 1.5), 0.03, dark, 4, 'weathervane');
  box(root, 0.9, 0.12, 0.04, dark, { x: xc, y: eave + 5.4, z: front - 1.5 }, 'weathervane');

  // big sliding door with cross bracing, track, hayloft door, barn lamp
  const f = new THREE.Group();
  f.position.set(xc, 0, front + 0.01);
  root.add(f);
  const dW = 3.8;
  const dH = 3.6;
  box(f, dW, dH, 0.1, boards, { y: 0.25 + dH / 2, z: 0.06 }, 'sliding-door');
  box(f, dW + 0.1, 0.16, 0.14, trim, { y: 0.25 + dH, z: 0.1 }, 'door-frame');
  box(f, dW + 0.1, 0.16, 0.14, trim, { y: 0.33, z: 0.1 }, 'door-frame');
  for (const sx of [-1, 1]) box(f, 0.16, dH, 0.14, trim, { x: (sx * dW) / 2, y: 0.25 + dH / 2, z: 0.1 }, 'door-frame');
  const diag = Math.hypot(dW, dH);
  for (const s of [-1, 1]) box(f, 0.14, diag - 0.2, 0.12, trim, { y: 0.25 + dH / 2, z: 0.12, rz: s * Math.atan2(dW, dH) }, 'bracket');
  box(f, dW * 2 + 0.4, 0.12, 0.12, dark, { x: dW / 2, y: 0.25 + dH + 0.25, z: 0.12 }, 'door-track');
  const loftY = eave + 1.4;
  box(f, 1.5, 1.5, 0.08, boards, { y: loftY, z: 0.08 }, 'hayloft-door');
  for (const s of [-1, 1]) box(f, 0.1, 2.0, 0.1, trim, { y: loftY, z: 0.12, rz: s * Math.PI / 4 }, 'bracket');
  box(f, 1.7, 0.12, 0.12, trim, { y: loftY + 0.78, z: 0.1 }, 'door-frame');
  box(f, 1.7, 0.12, 0.12, trim, { y: loftY - 0.78, z: 0.1 }, 'door-frame');
  bar(f, new THREE.Vector3(0, eave + 0.1, 0.1), new THREE.Vector3(0, eave + 0.3, 0.6), 0.03, dark, 4, 'lamp-arm');
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.22, 10, 1, true), dark);
  shade.position.set(0, eave + 0.2, 0.62);
  shade.name = 'lamp-head';
  f.add(shade);
  box(f, 0.18, 0.08, 0.18, lamp, { y: eave + 0.1, z: 0.62 }, 'lamp-head');

  // side windows (lit inside at night) and a back door
  const win: WindowStyle = { frame: trim, glass, sill: trim, muntins: true };
  for (const side of [-1, 1]) {
    const s = new THREE.Group();
    s.position.set(xc + (side * W) / 2 + side * 0.01, 0, zc);
    s.rotation.y = (side * Math.PI) / 2;
    root.add(s);
    for (const u of [-3.6, -1.2, 1.2, 3.6]) windowUnit(s, u, 2.6, 1.0, 1.0, u === 1.2 ? { ...win, glass: glassLit } : win);
  }

  // lean-to on the right with steel stock and drums
  const lx0 = xc + W / 2;
  const lx1 = 7.6;
  const lz0 = zc - D / 2 + 0.6;
  const lz1 = front - 1.0;
  for (const z of [lz0, (lz0 + lz1) / 2, lz1]) cylinder(root, 0.09, 0.09, 3.0, wood, { x: lx1 - 0.15, y: 1.5, z }, 6, 'post');
  box(root, lx1 - lx0 + 0.3, 0.12, lz1 - lz0 + 0.5, roof, { x: (lx0 + lx1) / 2, y: 3.2, z: (lz0 + lz1) / 2, rz: -0.12 }, 'lean-to-roof');
  for (let i = 0; i < 4; i += 1) {
    box(root, 0.22, 0.22, lz1 - lz0 - 1.0, steel, { x: lx0 + 0.6 + (i % 2) * 0.3, y: 0.4 + Math.floor(i / 2) * 0.24, z: (lz0 + lz1) / 2 }, 'steel-stock');
  }
  box(root, 0.8, 0.12, lz1 - lz0 - 0.6, wood, { x: lx0 + 0.75, y: 0.15, z: (lz0 + lz1) / 2 }, 'pallet');
  drums(root, lx0 + 2.0, lz1 - 1.6);
  drums(root, lx0 + 2.0, lz0 + 0.8, '#c8302c');

  // yard: concrete apron, pickup, workbench, scrap bin
  box(root, dW + 1.6, 0.08, 8 - front, concrete, { x: xc, y: 0.07, z: (front + 8) / 2 }, 'apron');
  pickup(root, c.truck, { x: xc + 4.0, y: 0.06, z: 5.1 });
  box(root, 2.2, 0.1, 0.9, wood, { x: -6.6, y: 0.95, z: front + 1.8 }, 'workbench');
  for (const dx of [-1, 1]) for (const dz of [-0.35, 0.35]) box(root, 0.08, 0.9, 0.08, wood, { x: -6.6 + dx, y: 0.45, z: front + 1.8 + dz }, 'bench-leg');
  box(root, 2.4, 1.0, 1.4, mat('#4f6a7a', { roughness: 0.6, metalness: 0.4 }), { x: -6.2, y: 0.5, z: zc - 3.6 }, 'scrap-bin');

  return root;
}
