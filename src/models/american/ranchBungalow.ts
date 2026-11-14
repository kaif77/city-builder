// Ranch Bungalow — American Hometown, housing, 2×2 cells (16 × 16 m lot), one floor.
// Our own design from ordinary US post-war ranch houses. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  blob,
  box,
  car,
  cylinder,
  doorUnit,
  gableRoof,
  mat,
  softBox,
  textures,
  tree,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const VARIANTS = [
  { brick: '#b07a52', siding: '#efe4cf', shutter: '#5b4636', door: '#3f6b45', car: '#2f6fa8', roof: '#5a5650' },
  { brick: '#8d8f93', siding: '#cfdbe4', shutter: '#2f4a6b', door: '#c8423a', car: '#b8402f', roof: '#3f4348' },
];

export function buildRanchBungalow(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-ranch-bungalow';
  const c = VARIANTS[variant % VARIANTS.length];

  const brick = mat(c.brick, { map: textures.brick(c.brick) });
  const siding = mat(c.siding, { map: textures.clapboard(c.siding) });
  const trim = mat('#f7f4ec', { roughness: 0.6 });
  const roof = mat(c.roof, { map: textures.shingles(c.roof), roughness: 0.95 });
  const shutter = mat(c.shutter, { roughness: 0.7 });
  const door = mat(c.door, { roughness: 0.6 });
  const glass = mat('#5f7f96', { roughness: 0.15, metalness: 0.2 });
  const glassLit = mat('#5f7f96', { roughness: 0.15, metalness: 0.2, nightGlow: '#ffd58a' });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const post = mat('#e9e4d8', { roughness: 0.6 });
  const leafDark = mat('#3c6e2e', { roughness: 0.9 });
  const flower = mat('#d9667a', { roughness: 0.8 });
  const lamp = mat('#fff3d0', { nightGlow: '#ffcf7a' });
  const metal = mat('#2f3338', { roughness: 0.5, metalness: 0.3 });

  const plain: WindowStyle = { frame: trim, glass, sill: trim, shutter, muntins: true };
  const lit: WindowStyle = { ...plain, glass: glassLit };
  const picture: WindowStyle = { frame: trim, glass: glassLit, sill: trim };

  const W = 11;
  const D = 6.5;
  const xc = -2;
  const zc = -1.2;
  const slab = 0.3;
  const wallH = 2.8;
  const eave = slab + wallH;
  const front = zc + D / 2;

  box(root, W + 0.2, slab, D + 0.2, concrete, { x: xc, y: slab / 2, z: zc }, 'foundation');
  softBox(root, W, wallH, D, siding, { x: xc, y: slab + wallH / 2, z: zc }, 'walls', 0.05);
  // brick wainscot across the front and part of the sides
  box(root, W + 0.08, 1.1, 0.1, brick, { x: xc, y: slab + 0.55, z: front + 0.04 }, 'brick-front');
  for (const sx of [-1, 1]) {
    box(root, 0.1, 1.1, D + 0.08, brick, { x: xc + sx * (W / 2 + 0.04), y: slab + 0.55, z: zc }, 'brick-side');
  }
  box(root, W + 0.14, 0.08, 0.16, trim, { x: xc, y: slab + 1.12, z: front + 0.06 }, 'belt');

  // front: wide picture window, door, two windows with shutters
  const f = new THREE.Group();
  f.position.set(0, 0, front + 0.1);
  root.add(f);
  windowUnit(f, xc - 3.2, slab + 1.75, 2.6, 1.35, picture);
  doorUnit(f, xc - 0.7, slab, 0.95, 2.1, door, trim);
  windowUnit(f, xc + 1.8, slab + 1.85, 1.1, 1.1, lit);
  windowUnit(f, xc + 3.8, slab + 1.85, 1.1, 1.1, plain);
  box(root, 1.8, 0.15, 1.1, concrete, { x: xc - 0.7, y: 0.22, z: front + 0.65 }, 'step');
  box(root, 1.6, 0.08, 0.9, roof, { x: xc - 0.7, y: slab + 2.45, z: front + 0.5, rx: 0.15 }, 'door-hood');
  box(root, 0.18, 0.22, 0.18, lamp, { x: xc + 0.05, y: slab + 1.9, z: front + 0.16 }, 'porch-light');

  for (const side of [-1, 1]) {
    const wall = new THREE.Group();
    wall.position.set(xc + side * (W / 2 + 0.06), 0, zc);
    wall.rotation.y = (side * Math.PI) / 2;
    root.add(wall);
    windowUnit(wall, 0, slab + 1.85, 1.0, 1.0, side < 0 ? lit : plain);
  }
  const back = new THREE.Group();
  back.position.set(0, 0, zc - D / 2 - 0.01);
  back.rotation.y = Math.PI;
  root.add(back);
  windowUnit(back, -xc - 3, slab + 1.85, 1.2, 1.0, { frame: trim, glass, sill: trim });
  windowUnit(back, -xc + 2.5, slab + 1.85, 1.2, 1.0, { frame: trim, glass, sill: trim });

  // low, wide gable roof with a short chimney
  const ridge = gableRoof(root, {
    width: W,
    depth: D,
    eaveY: eave,
    rise: 1.6,
    overhang: 0.45,
    xc,
    zc,
    roof,
    ends: siding,
    trim,
  });
  box(root, 0.8, 1.6, 0.8, brick, { x: xc - 3.4, y: ridge + 0.3, z: zc - 0.6 }, 'chimney');
  box(root, 1.0, 0.14, 1.0, concrete, { x: xc - 3.4, y: ridge + 1.15, z: zc - 0.6 }, 'chimney-cap');

  // carport on the right with a parked car
  const cx = xc + W / 2 + 1.7;
  const cw = 3.2;
  const cz0 = zc - 2.6;
  const cz1 = front + 0.9;
  const cH = 2.5;
  for (const z of [cz0 + 0.2, (cz0 + cz1) / 2, cz1 - 0.2]) {
    cylinder(root, 0.07, 0.07, cH, post, { x: cx + cw / 2 - 0.15, y: cH / 2, z }, 8, 'post');
  }
  box(root, cw + 0.4, 0.16, cz1 - cz0 + 0.4, roof, { x: cx, y: cH + 0.08, z: (cz0 + cz1) / 2 }, 'carport-roof');
  box(root, cw + 0.44, 0.24, 0.06, trim, { x: cx, y: cH + 0.06, z: cz1 + 0.22 }, 'fascia');
  box(root, cw, 0.08, 8 - cz0, concrete, { x: cx, y: 0.04, z: (cz0 + 8) / 2 }, 'driveway');
  car(root, c.car, { x: cx, y: 0.08, z: (cz0 + cz1) / 2 + 0.2 });

  // path, mailbox, yard lamp, shrubs, flowers, tree
  box(root, 1.1, 0.06, 8 - front - 1.2, concrete, { x: xc - 0.7, y: 0.03, z: (front + 1.2 + 8) / 2 }, 'path');
  cylinder(root, 0.05, 0.05, 1.1, post, { x: cx - cw / 2 - 0.4, y: 0.55, z: 7.4 }, 6, 'mailbox-post');
  box(root, 0.3, 0.28, 0.5, metal, { x: cx - cw / 2 - 0.4, y: 1.18, z: 7.4 }, 'mailbox');
  cylinder(root, 0.05, 0.06, 1.6, metal, { x: xc - 1.6, y: 0.8, z: 6.6 }, 6, 'lamp-post');
  box(root, 0.26, 0.3, 0.26, lamp, { x: xc - 1.6, y: 1.75, z: 6.6 }, 'lamp-head');
  for (const x of [xc - 4.9, xc - 3.9, xc - 2.2, xc + 1.2, xc + 2.4, xc + 3.6, xc + 4.6]) {
    blob(root, 0.45, leafDark, { x, y: 0.4, z: front + 0.75 }, 0, 0.8);
  }
  for (const x of [xc - 4.4, xc - 3.2, xc + 1.8, xc + 4.1]) {
    blob(root, 0.18, flower, { x, y: 0.5, z: front + 1.15 }, 0, 0.8, 'shrub');
  }
  tree(root, -6.0, 5.0, 0.95);
  // low hedge along the lot front, gap for the path and drive
  bar(root, new THREE.Vector3(-7.5, 0.35, 7.7), new THREE.Vector3(xc - 1.4, 0.35, 7.7), 0.32, leafDark, 6, 'hedge');
  bar(root, new THREE.Vector3(xc + 0.1, 0.35, 7.7), new THREE.Vector3(cx - cw / 2 - 0.8, 0.35, 7.7), 0.32, leafDark, 6, 'hedge');

  return root;
}
