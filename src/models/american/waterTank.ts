// Hilltop Water Tank — American Hometown, utilities, 1×1 cell (8 × 8 m lot).
// Our own design from ordinary US small-town water towers. No text, no logos.
import * as THREE from 'three';
import { bar, box, cylinder, mat, textures } from '../kit';

export const PALETTE = {
  tank: '#d9dde0',
  band: '#b8402f',
  legs: '#8e959b',
  concrete: '#c4bfb5',
  fence: '#b8bec4',
  post: '#7d848a',
  beacon: '#ff3b30',
};

/** Stretch a geometry's default UVs so a texture repeats su × sv times. */
function scaleUV(geometry: THREE.BufferGeometry, su: number, sv: number): THREE.BufferGeometry {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  return geometry;
}

export const VARIANTS = [{}];

export function buildWaterTank(_variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-water-tank';

  const paint = mat(PALETTE.tank, { map: textures.paintedSteel(PALETTE.tank), roughness: 0.55, metalness: 0.35 });
  const band = mat(PALETTE.band, { roughness: 0.5, metalness: 0.2 });
  const legs = mat(PALETTE.legs, { roughness: 0.5, metalness: 0.5 });
  const concrete = mat(PALETTE.concrete, { map: textures.concrete() });
  const gravel = mat('#a49c8e', { map: textures.gravel(), roughness: 1 });
  const fenceMesh = new THREE.MeshStandardMaterial({
    map: textures.chainLink(),
    color: textures.chainLink() ? '#ffffff' : PALETTE.fence,
    transparent: true,
    opacity: textures.chainLink() ? 1 : 0.35,
    alphaTest: 0.3,
    side: THREE.DoubleSide,
    roughness: 0.6,
    metalness: 0.4,
  });
  const post = mat(PALETTE.post, { roughness: 0.5, metalness: 0.5 });
  const beacon = mat(PALETTE.beacon, { nightGlow: PALETTE.beacon, roughness: 0.3 });
  const warm = mat('#fff4dc', { nightGlow: '#ffcf7a' });

  // ground: gravel patch and footings
  box(root, 7.8, 0.06, 7.8, gravel, { y: 0.03 }, 'gravel');
  const foot = 2.7;
  const top = 2.0;
  const legTop = 14.2;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(root, 0.9, 0.5, 0.9, concrete, { x: sx * foot, y: 0.25, z: sz * foot }, 'footing');
    }
  }

  // legs lean in towards the tank
  const legAt = (sx: number, sz: number, y: number) => {
    const t = (y - 0.5) / (legTop - 0.5);
    const d = foot + (top - foot) * t;
    return new THREE.Vector3(sx * d, y, sz * d);
  };
  const corners: [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (const [sx, sz] of corners) bar(root, legAt(sx, sz, 0.5), legAt(sx, sz, legTop), 0.16, legs, 8, 'leg');

  // horizontal girts and X-bracing on all four sides
  const levels = [0.9, 5.3, 9.7, legTop - 0.1];
  for (let side = 0; side < 4; side += 1) {
    const [ax, az] = corners[side];
    const [bx, bz] = corners[(side + 1) % 4];
    for (let i = 0; i < levels.length; i += 1) {
      if (i > 0 && i < levels.length - 1) bar(root, legAt(ax, az, levels[i]), legAt(bx, bz, levels[i]), 0.07, legs, 6, 'girt');
      if (i < levels.length - 1) {
        bar(root, legAt(ax, az, levels[i]), legAt(bx, bz, levels[i + 1]), 0.045, legs, 5, 'brace');
        bar(root, legAt(bx, bz, levels[i]), legAt(ax, az, levels[i + 1]), 0.045, legs, 5, 'brace');
      }
    }
  }

  // central riser pipe
  cylinder(root, 0.42, 0.42, legTop + 0.6, paint, { y: (legTop + 0.6) / 2 }, 12, 'riser');

  // tank: rounded bottom, body, red band, conical roof
  const r = 3.2;
  const bodyY0 = 15.0;
  const bodyH = 4.4;
  const bottom = new THREE.Mesh(scaleUV(new THREE.CylinderGeometry(r, 0.7, 1.3, 24, 1, true), 6, 1), paint);
  bottom.position.y = bodyY0 - 0.65;
  bottom.castShadow = true;
  bottom.name = 'tank-bottom';
  root.add(bottom);
  const body = new THREE.Mesh(scaleUV(new THREE.CylinderGeometry(r, r, bodyH, 24, 1, true), 8, 2), paint);
  body.position.y = bodyY0 + bodyH / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  body.name = 'tank-body';
  root.add(body);
  cylinder(root, r + 0.03, r + 0.03, 1.0, band, { y: bodyY0 + bodyH / 2 }, 24, 'tank-band', true);
  cylinder(root, r + 0.06, r + 0.06, 0.12, legs, { y: bodyY0 + bodyH }, 24, 'tank-rim', true);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(r + 0.25, 1.6, 24), paint);
  roof.position.y = bodyY0 + bodyH + 0.8;
  roof.castShadow = true;
  roof.name = 'tank-roof';
  root.add(roof);
  const finialY = bodyY0 + bodyH + 1.6;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8), paint);
  finial.position.y = finialY + 0.15;
  finial.name = 'finial';
  root.add(finial);
  cylinder(root, 0.04, 0.04, 0.6, post, { y: finialY + 0.7 }, 5, 'beacon-mast');
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), beacon);
  light.position.y = finialY + 1.05;
  light.name = 'beacon';
  root.add(light);
  // roof hatch and vent
  box(root, 0.6, 0.25, 0.6, legs, { x: 1.3, y: bodyY0 + bodyH + 0.45, z: 1.3, ry: Math.PI / 4 }, 'roof-hatch');

  // catwalk round the tank with a railing
  const walk = new THREE.Mesh(new THREE.RingGeometry(r - 0.05, 3.9, 32, 1), mat(PALETTE.legs, { side: THREE.DoubleSide, roughness: 0.6, metalness: 0.5 }));
  walk.rotation.x = -Math.PI / 2;
  walk.position.y = bodyY0 + 0.05;
  walk.receiveShadow = true;
  walk.castShadow = true;
  walk.name = 'catwalk';
  root.add(walk);
  for (const y of [bodyY0 + 0.55, bodyY0 + 1.05]) {
    const rail = new THREE.Mesh(new THREE.TorusGeometry(3.85, 0.035, 3, 40), legs);
    rail.rotation.x = Math.PI / 2;
    rail.position.y = y;
    rail.name = 'catwalk-rail';
    root.add(rail);
  }
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    box(root, 0.05, 1.05, 0.05, legs, { x: Math.cos(a) * 3.85, y: bodyY0 + 0.55, z: Math.sin(a) * 3.85 }, 'catwalk-post');
  }

  // ladder up the front-right leg to the catwalk
  const a = legAt(1, 1, 0.5);
  const b = legAt(1, 1, bodyY0 + 0.05);
  const out = new THREE.Vector3(1, 0, 1).normalize().multiplyScalar(0.32);
  const across = new THREE.Vector3(1, 0, -1).normalize().multiplyScalar(0.22);
  const railA0 = a.clone().add(out).add(across);
  const railA1 = b.clone().add(out).add(across);
  const railB0 = a.clone().add(out).sub(across);
  const railB1 = b.clone().add(out).sub(across);
  bar(root, railA0, railA1, 0.03, post, 4, 'ladder-rail');
  bar(root, railB0, railB1, 0.03, post, 4, 'ladder-rail');
  const steps = Math.floor((b.y - a.y) / 0.45);
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    bar(root, railA0.clone().lerp(railA1, t), railB0.clone().lerp(railB1, t), 0.022, post, 4, 'ladder-rung');
  }

  // chain-link fence round the base with a gate gap at the front
  const e = 3.85;
  const fenceH = 1.8;
  const panel = (x: number, z: number, length: number, rotY: number) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(length, fenceH), fenceMesh);
    const geometry = mesh.geometry;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (uv.getX(i) * length) / 1.2, (uv.getY(i) * fenceH) / 1.2);
    mesh.position.set(x, fenceH / 2 + 0.05, z);
    mesh.rotation.y = rotY;
    mesh.castShadow = true;
    mesh.name = 'fence';
    root.add(mesh);
  };
  panel(0, -e, 2 * e, 0);
  panel(-e, 0, 2 * e, Math.PI / 2);
  panel(e, 0, 2 * e, Math.PI / 2);
  panel(-e / 2 - 0.6, e, e - 1.2, 0);
  panel(e / 2 + 0.6, e, e - 1.2, 0);
  const posts: [number, number][] = [
    [-e, -e], [0, -e], [e, -e], [-e, 0], [e, 0], [-e, e], [-1.2, e], [1.2, e], [e, e],
  ];
  for (const [x, z] of posts) cylinder(root, 0.05, 0.05, fenceH + 0.15, post, { x, y: (fenceH + 0.15) / 2, z }, 6, 'fence-post');
  bar(root, new THREE.Vector3(-e, fenceH + 0.05, -e), new THREE.Vector3(e, fenceH + 0.05, -e), 0.03, post, 4, 'fence-top');
  bar(root, new THREE.Vector3(-e, fenceH + 0.05, -e), new THREE.Vector3(-e, fenceH + 0.05, e), 0.03, post, 4, 'fence-top');
  bar(root, new THREE.Vector3(e, fenceH + 0.05, -e), new THREE.Vector3(e, fenceH + 0.05, e), 0.03, post, 4, 'fence-top');

  // pump-house door at the riser base and a small lamp by the gate
  box(root, 1.6, 2.2, 1.6, mat('#d4cdbf', { map: textures.brick('#b9a58a') }), { x: -1.6, y: 1.1, z: 1.4 }, 'pump-house');
  box(root, 1.8, 0.14, 1.8, legs, { x: -1.6, y: 2.27, z: 1.4 }, 'pump-house-roof');
  box(root, 0.7, 1.6, 0.04, mat('#5f6a73', { roughness: 0.5, metalness: 0.4 }), { x: -1.6, y: 0.85, z: 2.22 }, 'pump-door');
  box(root, 0.22, 0.18, 0.16, warm, { x: -1.6, y: 1.9, z: 2.26 }, 'pump-light');

  return root;
}
