// Clapboard Family Home — American Hometown, housing, 2×2 cells (16 × 16 m lot).
// Our own design from ordinary US small-town houses. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  blob,
  box,
  cylinder,
  doorUnit,
  gablePrism,
  mat,
  softBox,
  textures,
  windowUnit,
  type WindowStyle,
} from '../kit';

export const PALETTE = {
  siding: '#f3efe6',
  trim: '#fbfaf6',
  shutter: '#2f4a6b',
  roof: '#4e535b',
  brick: '#9a4a36',
  door: '#7b2f2a',
  porchFloor: '#b98a55',
  glass: '#5f7f96',
  glassLit: '#ffd58a',
  concrete: '#cbc6bc',
  leaf: '#4f8a3c',
  leafDark: '#3c6e2e',
  trunk: '#6b4a32',
  mailbox: '#2f3338',
};

/** Colour versions: siding, shutters, front door. */
export const VARIANTS = [
  { siding: PALETTE.siding, shutter: PALETTE.shutter, door: PALETTE.door },
  { siding: '#f0d98f', shutter: '#3f6b45', door: '#2f4a6b' },
  { siding: '#b7c4a2', shutter: '#efe6cf', door: '#7b2f2a' },
];

export function buildClapboardHome(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-clapboard-home';
  const colours = VARIANTS[variant % VARIANTS.length];

  const siding = mat(colours.siding, { map: textures.clapboard(colours.siding) });
  const trim = mat(PALETTE.trim, { roughness: 0.6 });
  const shutter = mat(colours.shutter, { roughness: 0.7 });
  const roof = mat(PALETTE.roof, { map: textures.shingles(PALETTE.roof), roughness: 0.95 });
  const brick = mat(PALETTE.brick, { map: textures.brick(PALETTE.brick) });
  const door = mat(colours.door, { roughness: 0.6 });
  const wood = mat(PALETTE.porchFloor, { roughness: 0.8 });
  const glass = mat(PALETTE.glass, { roughness: 0.15, metalness: 0.2 });
  const glassLit = mat(PALETTE.glass, { roughness: 0.15, metalness: 0.2, nightGlow: PALETTE.glassLit });
  const concrete = mat(PALETTE.concrete, { map: textures.concrete() });
  const leaf = mat(PALETTE.leaf, { roughness: 0.9 });
  const leafDark = mat(PALETTE.leafDark, { roughness: 0.9 });
  const bark = mat(PALETTE.trunk);
  const metal = mat(PALETTE.mailbox, { roughness: 0.5, metalness: 0.3 });
  const lamp = mat('#fff3d0', { nightGlow: '#ffcf7a' });

  const plain: WindowStyle = { frame: trim, glass, sill: trim, shutter, muntins: true };
  const lit: WindowStyle = { ...plain, glass: glassLit };
  const back: WindowStyle = { frame: trim, glass: glassLit, sill: trim, muntins: true };

  // ---- house body ----
  const W = 9; // width (x)
  const D = 7.5; // depth (z)
  const zc = -1; // body centre
  const base = 0.5; // foundation height
  const wallH = 6; // two floors
  const eave = base + wallH;
  const front = zc + D / 2;

  box(root, W + 0.2, base, D + 0.2, brick, { y: base / 2, z: zc }, 'foundation');
  softBox(root, W, wallH, D, siding, { y: base + wallH / 2, z: zc }, 'walls', 0.05);

  // corner boards and a belt board between the floors
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(root, 0.2, wallH, 0.2, trim, { x: (sx * W) / 2, y: base + wallH / 2, z: zc + (sz * D) / 2 }, 'corner-board');
    }
  }
  box(root, W + 0.06, 0.14, 0.08, trim, { y: base + 3.05, z: front + 0.02 }, 'belt');
  box(root, 0.08, 0.14, D + 0.06, trim, { x: W / 2 + 0.02, y: base + 3.05, z: zc }, 'belt');
  box(root, 0.08, 0.14, D + 0.06, trim, { x: -W / 2 - 0.02, y: base + 3.05, z: zc }, 'belt');

  // ---- windows and door ----
  const frontWall = new THREE.Group();
  frontWall.position.set(0, 0, front + 0.01);
  root.add(frontWall);
  windowUnit(frontWall, -2.8, base + 1.55, 1.1, 1.5, plain);
  windowUnit(frontWall, 2.8, base + 1.55, 1.1, 1.5, lit);
  windowUnit(frontWall, -2.8, base + 4.5, 1.0, 1.35, plain);
  windowUnit(frontWall, 0, base + 4.5, 1.0, 1.35, lit);
  windowUnit(frontWall, 2.8, base + 4.5, 1.0, 1.35, plain);
  doorUnit(frontWall, 0, base + 0.05, 1.0, 2.15, door, trim, glassLit);

  for (const side of [-1, 1]) {
    const wall = new THREE.Group();
    // Every house in the city lights its own mix of these windows (see `variedLights` in the bake).
    wall.userData.variedLights = true;
    wall.position.set((side * W) / 2 + side * 0.01, 0, zc);
    wall.rotation.y = (side * Math.PI) / 2;
    root.add(wall);
    windowUnit(wall, -1.8, base + 1.55, 1.0, 1.45, lit);
    windowUnit(wall, 1.8, base + 1.55, 1.0, 1.45, lit);
    windowUnit(wall, -1.8, base + 4.5, 0.95, 1.3, lit);
    windowUnit(wall, 1.8, base + 4.5, 0.95, 1.3, lit);
  }
  const backWall = new THREE.Group();
  backWall.userData.variedLights = true;
  backWall.position.set(0, 0, zc - D / 2 - 0.01);
  backWall.rotation.y = Math.PI;
  root.add(backWall);
  windowUnit(backWall, -2.4, base + 1.55, 1.0, 1.4, back);
  windowUnit(backWall, 2.4, base + 4.5, 1.0, 1.3, back);

  // ---- roof: ridge along x, gable ends on the sides ----
  const rise = 3;
  const half = D / 2;
  const over = 0.45;
  const slope = Math.atan(rise / half);
  const run = half + over;
  const slabLen = run / Math.cos(slope);
  const ridgeY = eave + rise;
  gablePrism(root, D, rise, W, siding, { y: eave, z: zc, ry: Math.PI / 2 }, 'gable-ends');
  for (const s of [1, -1]) {
    const midRun = run / 2;
    box(
      root,
      W + over * 2,
      0.2,
      slabLen,
      roof,
      { y: ridgeY - midRun * Math.tan(slope) + 0.1, z: zc + s * midRun, rx: s * slope },
      'roof',
    );
    // fascia board and gutter along the eave
    const eaveY = ridgeY - run * Math.tan(slope);
    box(root, W + over * 2, 0.22, 0.06, trim, { y: eaveY, z: zc + s * (run + 0.02) }, 'fascia');
    cylinder(root, 0.08, 0.08, W + over * 2, trim, { y: eaveY - 0.08, z: zc + s * (run + 0.1), rz: Math.PI / 2 }, 6, 'gutter', true);
    // rake boards on the gable edges
    for (const sx of [-1, 1]) {
      box(
        root,
        0.08,
        0.24,
        slabLen,
        trim,
        { x: sx * (W / 2 + over), y: ridgeY - midRun * Math.tan(slope) + 0.02, z: zc + s * midRun, rx: s * slope },
        'rake',
      );
    }
  }
  // downspouts at the front corners
  for (const sx of [-1, 1]) {
    cylinder(root, 0.06, 0.06, eave, trim, { x: sx * (W / 2 + 0.25), y: eave / 2, z: front + 0.3 }, 6, 'downspout');
  }

  // dormer on the front slope
  const dormer = new THREE.Group();
  dormer.name = 'dormer';
  root.add(dormer);
  const dFront = zc + 2.4;
  softBox(dormer, 2.0, 1.6, 2.4, siding, { y: eave + 1.85, z: dFront - 1.2 }, 'dormer-body', 0.04);
  gablePrism(dormer, 2.5, 0.95, 2.7, roof, { y: eave + 2.65, z: dFront - 1.15 }, 'dormer-roof');
  const dWall = new THREE.Group();
  dWall.position.set(0, 0, dFront + 0.01);
  dormer.add(dWall);
  windowUnit(dWall, 0, eave + 1.85, 0.9, 1.0, { frame: trim, glass: glassLit, sill: trim, muntins: true });

  // brick chimney on the right gable end
  const chimX = W / 2 + 0.5;
  box(root, 0.95, ridgeY + 1.1, 1.2, brick, { x: chimX, y: (ridgeY + 1.1) / 2, z: zc - 1.4 }, 'chimney');
  box(root, 1.15, 0.18, 1.4, concrete, { x: chimX, y: ridgeY + 1.2, z: zc - 1.4 }, 'chimney-cap');

  // ---- front porch ----
  const porchD = 2.4;
  const porchZ = front + porchD / 2;
  const floorY = base + 0.05;
  box(root, W + 0.2, 0.15, porchD, wood, { y: floorY - 0.075, z: porchZ }, 'porch-floor');
  box(root, W, floorY - 0.15, porchD - 0.1, mat('#e8e2d4', { roughness: 0.9 }), { y: (floorY - 0.15) / 2, z: porchZ }, 'porch-skirt');
  for (let i = 0; i < 3; i += 1) {
    box(root, 1.6, 0.18, 0.32, wood, { y: floorY - 0.09 - (i + 1) * 0.17 + 0.17, z: front + porchD + 0.16 + i * 0.32 }, 'step');
  }
  const postZ = front + porchD - 0.15;
  const postXs = [-W / 2 + 0.15, -1.0, 1.0, W / 2 - 0.15];
  const postH = 2.7;
  for (const x of postXs) {
    cylinder(root, 0.09, 0.11, postH, trim, { x, y: floorY + postH / 2, z: postZ }, 8, 'porch-post');
  }
  // railings with balusters between the posts (gap in the middle for the steps)
  const rail = (x1: number, z1: number, x2: number, z2: number) => {
    const a = new THREE.Vector3(x1, floorY + 0.9, z1);
    const b = new THREE.Vector3(x2, floorY + 0.9, z2);
    bar(root, a, b, 0.045, trim, 4, 'rail');
    bar(root, a.clone().setY(floorY + 0.12), b.clone().setY(floorY + 0.12), 0.035, trim, 4, 'rail');
    const length = a.distanceTo(b);
    const count = Math.max(2, Math.floor(length / 0.35));
    for (let i = 1; i < count; i += 1) {
      const t = i / count;
      box(root, 0.05, 0.78, 0.05, trim, { x: x1 + (x2 - x1) * t, y: floorY + 0.51, z: z1 + (z2 - z1) * t }, 'baluster');
    }
  };
  rail(postXs[0], postZ, postXs[1], postZ);
  rail(postXs[2], postZ, postXs[3], postZ);
  rail(-W / 2 + 0.15, front + 0.1, -W / 2 + 0.15, postZ);
  rail(W / 2 - 0.15, front + 0.1, W / 2 - 0.15, postZ);
  // porch roof
  box(root, W + 0.5, 0.16, porchD + 0.45, roof, { y: floorY + postH + 0.2, z: porchZ + 0.15, rx: 0.14 }, 'porch-roof');
  box(root, W + 0.5, 0.26, 0.08, trim, { y: floorY + postH + 0.02, z: front + porchD + 0.36 }, 'porch-fascia');
  box(root, 0.2, 0.2, 0.2, lamp, { x: 0.85, y: floorY + 2.2, z: front + 0.12 }, 'porch-light');

  // ---- lot: path, fence, mailbox, plants ----
  const lotFront = 8;
  const stepsEnd = front + porchD + 0.16 + 2 * 0.32 + 0.16;
  box(root, 1.4, 0.06, lotFront - stepsEnd, concrete, { y: 0.03, z: (stepsEnd + lotFront) / 2 }, 'path');
  const fenceZ = lotFront - 0.25;
  for (const side of [-1, 1]) {
    const from = side * 0.95;
    const to = side * 7.8;
    bar(root, new THREE.Vector3(from, 0.75, fenceZ), new THREE.Vector3(to, 0.75, fenceZ), 0.03, trim, 4, 'fence-rail');
    bar(root, new THREE.Vector3(from, 0.35, fenceZ), new THREE.Vector3(to, 0.35, fenceZ), 0.03, trim, 4, 'fence-rail');
    for (let x = from; Math.abs(x) <= 7.8; x += side * 0.42) {
      box(root, 0.09, 0.95, 0.04, trim, { x, y: 0.475, z: fenceZ + 0.04 }, 'picket');
      box(root, 0.07, 0.07, 0.04, trim, { x, y: 0.97, z: fenceZ + 0.04, rz: Math.PI / 4 }, 'picket-tip');
    }
  }
  cylinder(root, 0.05, 0.05, 1.1, wood, { x: 1.45, y: 0.55, z: fenceZ - 0.35 }, 6, 'mailbox-post');
  box(root, 0.32, 0.3, 0.55, metal, { x: 1.45, y: 1.2, z: fenceZ - 0.35 }, 'mailbox');
  box(root, 0.04, 0.18, 0.06, mat('#c8423a'), { x: 1.63, y: 1.32, z: fenceZ - 0.45 }, 'mailbox-flag');

  // foundation shrubs
  for (const x of [-4.0, -3.0, 3.0, 4.0]) blob(root, 0.55, leafDark, { x, y: 0.45, z: front + porchD + 0.5 }, 0, 0.8);
  blob(root, 0.7, leaf, { x: -W / 2 - 0.7, y: 0.5, z: zc + 1.5 }, 0, 0.75);
  blob(root, 0.6, leaf, { x: W / 2 + 0.7, y: 0.45, z: zc + 2.0 }, 0, 0.75);

  // a maple in the front yard
  const tx = -5.7;
  const tz = 4.8;
  cylinder(root, 0.18, 0.26, 3.2, bark, { x: tx, y: 1.6, z: tz }, 7, 'trunk');
  blob(root, 1.9, leaf, { x: tx, y: 4.3, z: tz }, 1, 0.85, 'crown');
  blob(root, 1.4, leafDark, { x: tx + 0.9, y: 3.7, z: tz + 0.5 }, 1, 0.85, 'crown');
  blob(root, 1.3, leaf, { x: tx - 0.8, y: 3.9, z: tz - 0.6 }, 1, 0.85, 'crown');

  return root;
}
