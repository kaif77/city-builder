// Corner Diner — American Hometown, shops, 2×1 cells (16 × 8 m lot).
// Our own design from ordinary US roadside diners. No text, no logos. +z faces the road.
import * as THREE from 'three';
import { bar, blob, box, cylinder, mat, softBox, textures } from '../kit';

export const PALETTE = {
  steel: '#c9ced3',
  red: '#c8302c',
  skirt: '#2e3236',
  roof: '#8d9298',
  glass: '#86a7b8',
  interior: '#ffe2a6',
  booth: '#2f8f8a',
  counter: '#d8d2c4',
  sign: '#f4efe2',
  neon: '#ff4a3d',
  concrete: '#cbc6bc',
  planter: '#7a5236',
  leaf: '#4f8a3c',
};

const SEGMENTS = 16;

/** Pill-shaped slice of the building: straight middle (length L) with round ends (radius r). */
function pill(
  parent: THREE.Object3D,
  L: number,
  r: number,
  y0: number,
  y1: number,
  material: THREE.Material,
  zc: number,
  name: string,
): void {
  const h = y1 - y0;
  const y = (y0 + y1) / 2;
  box(parent, L, h, r * 2, material, { y, z: zc }, name);
  for (const side of [1, -1]) {
    const geometry = new THREE.CylinderGeometry(r, r, h, SEGMENTS, 1, false, side > 0 ? 0 : Math.PI, Math.PI);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set((side * L) / 2, y, zc);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = name;
    parent.add(mesh);
  }
}

/** Colour versions: stripe/canopy colour and booth colour. */
export const VARIANTS = [
  { stripe: PALETTE.red, booth: PALETTE.booth },
  { stripe: '#1f8a8a', booth: '#c8302c' },
];

export function buildCornerDiner(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-corner-diner';
  const colours = VARIANTS[variant % VARIANTS.length];

  const steel = mat(PALETTE.steel, { metalness: 0.85, roughness: 0.28 });
  const red = mat(colours.stripe, { roughness: 0.35, metalness: 0.1 });
  const skirt = mat(PALETTE.skirt, { roughness: 0.6 });
  const roofMat = mat(PALETTE.roof, { roughness: 0.8 });
  const glass = mat(PALETTE.glass, {
    roughness: 0.05,
    metalness: 0.1,
    transparent: true,
    opacity: 0.45,
    nightGlow: PALETTE.interior,
  });
  const floor = mat('#ffffff', { map: textures.checker(), roughness: 0.4 });
  const booth = mat(colours.booth, { roughness: 0.5 });
  const counter = mat(PALETTE.counter, { roughness: 0.4 });
  const warm = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const neon = mat(PALETTE.neon, { nightGlow: PALETTE.neon, roughness: 0.4 });
  const signPanel = mat(PALETTE.sign, { roughness: 0.6 });
  const concrete = mat(PALETTE.concrete, { map: textures.concrete() });
  const darkMetal = mat('#3c4148', { roughness: 0.5, metalness: 0.5 });
  const wood = mat(PALETTE.planter, { roughness: 0.8 });
  const leaf = mat(PALETTE.leaf, { roughness: 0.9 });

  const L = 10; // straight middle length
  const r = 2.5; // round-end radius (building depth 5 m)
  const zc = -1.2;
  const front = zc + r;

  // pavement around the front
  box(root, 15.8, 0.12, 4 - front, concrete, { y: 0.06, z: (front + 4) / 2 }, 'pavement');

  // ---- body: layered like a classic diner ----
  pill(root, L, r, 0, 0.6, skirt, zc, 'skirt');
  pill(root, L, r, 0.6, 1.3, steel, zc, 'lower-wall');
  pill(root, L, r + 0.03, 0.95, 1.15, red, zc, 'red-stripe');
  pill(root, L, r - 0.05, 1.3, 2.8, glass, zc, 'window-band');
  pill(root, L, r, 2.8, 3.5, steel, zc, 'upper-wall');
  pill(root, L, r + 0.03, 3.1, 3.24, red, zc, 'red-stripe');
  pill(root, L + 0.3, r + 0.18, 3.5, 3.62, roofMat, zc, 'roof-rim');

  // window mullions along both long sides and round the ends
  for (let x = -L / 2; x <= L / 2 + 0.01; x += 1.25) {
    for (const s of [1, -1]) {
      box(root, 0.08, 1.5, 0.08, steel, { x, y: 2.05, z: zc + s * (r - 0.02) }, 'mullion');
    }
  }
  for (const side of [1, -1]) {
    for (let a = 0.5; a < Math.PI; a += 0.62) {
      const x = (side * L) / 2 + side * Math.sin(a) * (r - 0.02);
      const z = zc + Math.cos(a) * (r - 0.02);
      box(root, 0.08, 1.5, 0.08, steel, { x, y: 2.05, z }, 'mullion');
    }
  }

  // ---- interior seen through the glass ----
  pill(root, L, r - 0.08, 0.6, 0.63, floor, zc, 'checker-floor');
  for (let x = -L / 2 + 0.6; x <= L / 2 - 0.4; x += 1.25) {
    box(root, 0.9, 0.5, 0.35, booth, { x: x - 0.3, y: 0.95, z: front - 0.45 }, 'booth');
    box(root, 0.9, 0.9, 0.12, booth, { x: x - 0.3, y: 1.1, z: front - 0.2 }, 'booth-back');
    box(root, 0.6, 0.05, 0.5, counter, { x: x + 0.35, y: 1.3, z: front - 0.5 }, 'table');
  }
  box(root, L, 1.0, 0.6, counter, { y: 1.1, z: zc - 0.6 }, 'counter');
  box(root, L, 0.06, 0.75, red, { y: 1.63, z: zc - 0.6 }, 'counter-top');
  for (let x = -L / 2 + 0.6; x < L / 2; x += 0.9) {
    cylinder(root, 0.2, 0.2, 0.08, red, { x, y: 1.25, z: zc - 0.05 }, 8, 'stool');
  }
  box(root, L * 0.9, 0.12, 0.4, warm, { y: 3.3, z: zc }, 'ceiling-light');

  // ---- entrance vestibule with a curved canopy ----
  softBox(root, 1.9, 2.9, 1.0, steel, { y: 0.6 + 1.45, z: front + 0.4 }, 'vestibule', 0.06);
  box(root, 1.0, 2.0, 0.04, glass, { y: 0.6 + 1.0, z: front + 0.92 }, 'door-glass');
  box(root, 1.12, 0.08, 0.06, steel, { y: 2.65, z: front + 0.93 }, 'door-frame');
  box(root, 0.08, 0.2, 0.08, darkMetal, { x: 0.35, y: 1.6, z: front + 0.97 }, 'door-handle');
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.4, 14, 1, false, 0, Math.PI), red);
  canopy.rotation.z = Math.PI / 2;
  canopy.rotation.y = 0;
  canopy.position.set(0, 3.2, front + 0.95);
  canopy.scale.set(0.45, 1, 1);
  canopy.castShadow = true;
  canopy.name = 'canopy';
  root.add(canopy);
  box(root, 0.5, 0.3, 0.2, warm, { y: 2.9, z: front + 1.1 }, 'door-light');
  box(root, 2.4, 0.15, 0.6, concrete, { y: 0.07 + 0.12, z: front + 1.25 }, 'step');
  box(root, 2.4, 0.3, 0.6, concrete, { y: 0.15 + 0.12, z: front + 0.95 }, 'step');

  // wall lamps either side
  for (const x of [-3.2, 3.2]) {
    box(root, 0.2, 0.3, 0.2, warm, { x, y: 3.0, z: front + 0.12 }, 'wall-lamp');
  }

  // ---- roof: AC units, vents and an empty sign frame (no text) ----
  for (const x of [-3.4, -1.6]) {
    softBox(root, 1.3, 0.7, 1.0, mat('#b9bec3', { metalness: 0.4, roughness: 0.5 }), { x, y: 3.62 + 0.35, z: zc - 0.8 }, 'ac-unit', 0.05);
    for (let i = -2; i <= 2; i += 1) {
      box(root, 1.1, 0.03, 0.02, darkMetal, { x, y: 3.62 + 0.35 + i * 0.1, z: zc - 0.29 }, 'ac-grille');
    }
  }
  cylinder(root, 0.12, 0.12, 0.8, darkMetal, { x: 4.6, y: 4.0, z: zc - 1.2 }, 8, 'vent');
  cylinder(root, 0.2, 0.2, 0.1, darkMetal, { x: 4.6, y: 4.45, z: zc - 1.2 }, 8, 'vent-cap');

  const signX = 2.4;
  const signY = 4.9;
  const signW = 4.4;
  const signH = 1.4;
  const signZ = zc + 0.6;
  for (const sx of [-1, 1]) {
    bar(
      root,
      new THREE.Vector3(signX + sx * 1.5, 3.62, signZ - 0.05),
      new THREE.Vector3(signX + sx * 1.5, signY - signH / 2, signZ - 0.05),
      0.07,
      darkMetal,
      6,
      'sign-post',
    );
  }
  box(root, signW, signH, 0.12, signPanel, { x: signX, y: signY, z: signZ }, 'sign-panel');
  const t = 0.08;
  box(root, signW + t, t, 0.1, neon, { x: signX, y: signY + signH / 2, z: signZ + 0.08 }, 'neon');
  box(root, signW + t, t, 0.1, neon, { x: signX, y: signY - signH / 2, z: signZ + 0.08 }, 'neon');
  box(root, t, signH, 0.1, neon, { x: signX - signW / 2, y: signY, z: signZ + 0.08 }, 'neon');
  box(root, t, signH, 0.1, neon, { x: signX + signW / 2, y: signY, z: signZ + 0.08 }, 'neon');
  // a simple star shape on the sign (decoration, no words)
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 ? 0.18 : 0.42;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const px = Math.cos(a) * radius;
    const py = Math.sin(a) * radius;
    if (i === 0) star.moveTo(px, py);
    else star.lineTo(px, py);
  }
  const starMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(star, { depth: 0.06, bevelEnabled: false }), neon);
  starMesh.position.set(signX, signY, signZ + 0.07);
  starMesh.name = 'sign-star';
  root.add(starMesh);

  // ---- pavement props ----
  const benchX = -5.2;
  const benchZ = front + 1.0;
  box(root, 1.6, 0.06, 0.45, wood, { x: benchX, y: 0.55, z: benchZ }, 'bench');
  box(root, 1.6, 0.4, 0.06, wood, { x: benchX, y: 0.82, z: benchZ - 0.22 }, 'bench');
  for (const dx of [-0.7, 0.7]) box(root, 0.06, 0.5, 0.4, darkMetal, { x: benchX + dx, y: 0.3, z: benchZ }, 'bench-leg');
  softBox(root, 0.9, 0.6, 0.9, wood, { x: 5.4, y: 0.42, z: front + 1.0 }, 'planter', 0.05);
  blob(root, 0.55, leaf, { x: 5.4, y: 1.0, z: front + 1.0 }, 1, 0.85, 'planter-shrub');
  // street lamp
  const lampX = 7.2;
  const lampZ = 3.4;
  cylinder(root, 0.07, 0.1, 4.2, darkMetal, { x: lampX, y: 2.1, z: lampZ }, 8, 'lamp-post');
  bar(root, new THREE.Vector3(lampX, 4.1, lampZ), new THREE.Vector3(lampX - 0.8, 4.3, lampZ), 0.05, darkMetal, 6, 'lamp-arm');
  box(root, 0.5, 0.14, 0.3, warm, { x: lampX - 0.85, y: 4.22, z: lampZ }, 'lamp-head');

  return root;
}
