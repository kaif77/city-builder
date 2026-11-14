// Town Hall — American Hometown, services, 2×2 cells (16 × 16 m lot). One per city.
// White clapboard meeting hall with a columned porch, bell cupola with clocks, flagpole
// and a small green. Our own design from ordinary US town halls. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  box,
  clockFace,
  cylinder,
  doorUnit,
  flagpole,
  gablePrism,
  gableRoof,
  mat,
  softBox,
  textures,
  tree,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { siding: '#f4f1e8', shutter: '#2b3a2f', roof: '#4e535b', flag: '#2f6fa8' },
  { siding: '#efe0a8', shutter: '#2f4a6b', roof: '#5a4a44', flag: '#7b2f2a' },
];

export function buildTownHall(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-town-hall';
  const c = VARIANTS[variant % VARIANTS.length];

  const siding = mat(c.siding, { map: textures.clapboard(c.siding) });
  const white = mat('#fbfaf6', { roughness: 0.55 });
  const shutter = mat(c.shutter, { roughness: 0.7 });
  const roof = mat(c.roof, { map: textures.shingles(c.roof), roughness: 0.95 });
  const brick = mat('#9a4a36', { map: textures.brick('#9a4a36') });
  const glass = mat('#56738a', { roughness: 0.15, metalness: 0.2 });
  const glassLit = mat('#56738a', { roughness: 0.15, metalness: 0.2, nightGlow: '#ffd58a' });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const dark = mat('#24272b', { roughness: 0.6 });
  const bronze = mat('#9a7a3a', { roughness: 0.35, metalness: 0.7 });
  const wood = mat('#7a5236', { roughness: 0.8 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });

  const W = 11.6;
  const D = 8.4;
  const front = 1.6;
  const zc = front - D / 2;
  const base = 0.6;
  const wallH = 6.4;
  const eave = base + wallH;

  box(root, W + 0.2, base, D + 0.2, brick, { y: base / 2, z: zc }, 'foundation');
  softBox(root, W, wallH, D, siding, { y: base + wallH / 2, z: zc }, 'walls', 0.04);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) box(root, 0.24, wallH, 0.24, white, { x: (sx * W) / 2, y: base + wallH / 2, z: zc + (sz * D) / 2 }, 'corner-board');
  }
  const ridge = gableRoof(root, { width: W, depth: D, eaveY: eave, rise: 2.8, overhang: 0.45, zc, roof, ends: siding, trim: white });

  // windows: tall with shutters, two floors
  const win: WindowStyle = { frame: white, glass, sill: white, shutter, muntins: true };
  const lit: WindowStyle = { ...win, glass: glassLit };
  const f = new THREE.Group();
  f.position.set(0, 0, front + 0.01);
  root.add(f);
  for (const x of [-4.4, -2.6, 2.6, 4.4]) {
    windowUnit(f, x, base + 1.7, 1.0, 2.0, x > 0 ? lit : win);
    windowUnit(f, x, base + 4.7, 1.0, 1.8, x < 0 ? lit : win);
  }
  for (const side of [-1, 1]) {
    const s = new THREE.Group();
    s.position.set((side * W) / 2 + side * 0.01, 0, zc);
    s.rotation.y = (side * Math.PI) / 2;
    root.add(s);
    const plain: WindowStyle = { frame: white, glass, sill: white, muntins: true };
    for (const u of [-2.4, 0, 2.4]) {
      windowUnit(s, u, base + 1.7, 1.0, 2.0, plain);
      windowUnit(s, u, base + 4.7, 1.0, 1.8, u === 0 ? { ...plain, glass: glassLit } : plain);
    }
  }

  // columned porch with a pediment, double door with a fanlight
  const pW = 5.6;
  const pD = 2.4;
  box(root, pW + 0.6, base, pD, concrete, { y: base / 2, z: front + pD / 2 }, 'porch-floor');
  for (let i = 0; i < 3; i += 1) {
    const h = base - (i + 1) * 0.15;
    box(root, pW + 0.6, h, 0.3, concrete, { y: h / 2, z: front + pD + 0.15 + i * 0.3 }, 'step');
  }
  for (const x of [-2.4, -0.8, 0.8, 2.4]) {
    cylinder(root, 0.17, 0.2, wallH - 0.5, white, { x, y: base + (wallH - 0.5) / 2, z: front + pD - 0.3 }, 10, 'column');
  }
  box(root, pW + 0.4, 0.6, pD + 0.2, white, { y: eave - 0.2, z: front + pD / 2 }, 'entablature');
  gablePrism(root, pW + 0.6, 1.7, pD + 0.4, siding, { y: eave + 0.1, z: front + pD / 2 }, 'pediment');
  const porchRoof = mat(c.roof, { map: textures.shingles(c.roof) });
  const slope = Math.atan2(1.7, (pW + 0.6) / 2);
  const slab = (pW + 0.6) / 2 / Math.cos(slope);
  for (const s of [-1, 1]) {
    box(root, slab + 0.2, 0.14, pD + 0.6, porchRoof, { x: s * ((pW + 0.6) / 4), y: eave + 0.1 + 0.85 + 0.08, z: front + pD / 2, rz: -s * slope }, 'roof');
  }
  const rose = new THREE.Mesh(new THREE.CircleGeometry(0.4, 16), glassLit);
  rose.position.set(0, eave + 0.65, front + pD + 0.21);
  rose.name = 'glass';
  root.add(rose);
  doorUnit(f, 0, base, 1.6, 2.6, mat('#2e3a2f', { roughness: 0.5 }), white);
  const fan = new THREE.Mesh(new THREE.CircleGeometry(0.8, 14, 0, Math.PI), glassLit);
  fan.position.set(0, base + 2.75, front + 0.03);
  fan.name = 'transom';
  root.add(fan);
  box(root, 0.25, 0.3, 0.2, lamp, { x: -1.2, y: base + 2.2, z: front + 0.12 }, 'wall-lamp');
  box(root, 0.25, 0.3, 0.2, lamp, { x: 1.2, y: base + 2.2, z: front + 0.12 }, 'wall-lamp');

  // cupola on the ridge: base with clocks, open belfry with a bell, little dome and vane
  const cy = ridge - 0.6;
  softBox(root, 2.0, 1.6, 2.0, white, { y: cy + 0.8, z: zc }, 'cupola', 0.04);
  for (const s of [-1, 1]) clockFace(root, 0, cy + 0.85, zc + s * 1.01, 0.55, dark);
  for (const [dx, dz] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]]) {
    box(root, 0.16, 1.3, 0.16, white, { x: dx, y: cy + 2.25, z: zc + dz }, 'post');
  }
  box(root, 2.1, 0.2, 2.1, white, { y: cy + 1.65, z: zc }, 'ledge');
  box(root, 2.1, 0.2, 2.1, white, { y: cy + 2.95, z: zc }, 'ledge');
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 0.6, 10), bronze);
  bell.position.set(0, cy + 2.35, zc);
  bell.name = 'bell';
  root.add(bell);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.0, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), roof);
  dome.position.set(0, cy + 3.05, zc);
  dome.scale.y = 0.9;
  dome.name = 'cupola-dome';
  root.add(dome);
  bar(root, new THREE.Vector3(0, cy + 3.9, zc), new THREE.Vector3(0, cy + 4.9, zc), 0.03, dark, 4, 'weathervane');
  box(root, 0.8, 0.1, 0.04, dark, { y: cy + 4.7, z: zc }, 'weathervane');

  // the green: path, benches, lamps, flagpole, trees
  box(root, 2.2, 0.06, 8 - front - pD - 1.0, concrete, { y: 0.03, z: (front + pD + 1.0 + 8) / 2 }, 'path');
  box(root, 15.8, 0.06, 1.6, concrete, { y: 0.03, z: 7.2 }, 'sidewalk');
  for (const sx of [-1, 1]) {
    const bx = sx * 3.6;
    box(root, 1.6, 0.06, 0.45, wood, { x: bx, y: 0.5, z: 5.3 }, 'bench');
    box(root, 1.6, 0.38, 0.06, wood, { x: bx, y: 0.76, z: 5.1 }, 'bench');
    for (const dx of [-0.65, 0.65]) box(root, 0.06, 0.45, 0.4, dark, { x: bx + dx, y: 0.25, z: 5.3 }, 'bench-leg');
    cylinder(root, 0.07, 0.09, 3.2, dark, { x: sx * 1.6, y: 1.6, z: 6.0 }, 8, 'lamp-post');
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), lamp);
    globe.position.set(sx * 1.6, 3.35, 6.0);
    globe.name = 'lamp-head';
    root.add(globe);
  }
  flagpole(root, 5.8, 4.6, 8.5, c.flag);
  tree(root, -6.2, 4.4, 0.85);
  tree(root, 6.3, -5.6, 0.8);

  return root;
}
