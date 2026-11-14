// Cannery — American Hometown, industry, 3×3 cells (24 × 24 m lot), two floors.
// Brick plant with a sawtooth roof, tall brick chimney, steel water tank on stilts and a
// loading platform. Our own design from ordinary US food plants. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  box,
  cylinder,
  doorUnit,
  facadeBox,
  facadeTextures,
  mat,
  scaleUV,
  smoke,
  softBox,
  streetLamp,
  textures,
  truck,
} from '../kit';

export const VARIANTS = [
  { brick: '#9a4a36', trim: '#e2d8c3', glass: '#56738a', tank: '#c9ced3', truck: '#3f6b45' },
  { brick: '#c9a46a', trim: '#efe6d2', glass: '#4f6f86', tank: '#8e959b', truck: '#c8302c' },
];

/** One sawtooth: vertical glazed face towards -z, slope down towards +z, running along x. */
function tooth(parent: THREE.Object3D, length: number, run: number, rise: number, roof: THREE.Material, glass: THREE.Material, at: THREE.Vector3): void {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(run, 0);
  shape.lineTo(0, rise);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false });
  geometry.translate(0, 0, -length / 2);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, roof);
  mesh.rotation.y = -Math.PI / 2;
  mesh.position.copy(at);
  mesh.castShadow = true;
  mesh.name = 'sawtooth';
  parent.add(mesh);
  box(parent, length - 0.2, rise - 0.25, 0.05, glass, { x: at.x, y: at.y + (rise - 0.25) / 2 + 0.05, z: at.z - 0.03 }, 'glass');
}

export function buildCannery(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-cannery';
  const c = VARIANTS[variant % VARIANTS.length];

  const facade = facadeTextures(c.brick, c.trim, c.glass, 131 + variant);
  const brickFacade = mat(c.brick, { map: facade.map, emissiveMap: facade.glow, nightGlow: '#ffffff', roughness: 0.85 });
  const brick = mat(c.brick, { map: textures.brick(c.brick) });
  const trim = mat(c.trim, { roughness: 0.7 });
  const roof = mat('#5d6066', { roughness: 0.7, metalness: 0.3 });
  const skylight = mat(c.glass, { roughness: 0.1, metalness: 0.3, nightGlow: '#e8f0f8' });
  const tankMat = mat(c.tank, { map: textures.paintedSteel(c.tank), roughness: 0.5, metalness: 0.4 });
  const steel = mat('#7d848a', { roughness: 0.45, metalness: 0.7 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const asphalt = mat('#55585c', { roughness: 0.95 });
  const wood = mat('#b08a5a', { roughness: 0.9 });
  const crate = mat('#c9a46a', { roughness: 0.85 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });

  box(root, 23.8, 0.06, 23.8, asphalt, { y: 0.03 }, 'yard');

  // main block: two brick floors with a window grid
  const W = 16;
  const D = 12;
  const xc = -2.6;
  const front = 1.6;
  const zc = front - D / 2;
  const H = 8.4;
  facadeBox(root, W, H, D, brickFacade, { x: xc, y: H / 2, z: zc }, W / 8, H / 2, 'facade');
  box(root, W + 0.3, 0.35, D + 0.3, trim, { x: xc, y: H + 0.17, z: zc }, 'cornice');
  box(root, W + 0.2, 0.5, D + 0.2, trim, { x: xc, y: 0.25, z: zc }, 'foundation');
  // sawtooth roof: four teeth with north-facing glass
  const teeth = 4;
  const run = D / teeth;
  for (let i = 0; i < teeth; i += 1) {
    tooth(root, W, run, 1.8, roof, skylight, new THREE.Vector3(xc, H + 0.35, zc - D / 2 + i * run));
  }

  // office entrance on the left front, loading platform on the right
  const f = new THREE.Group();
  f.position.set(0, 0, front + 0.01);
  root.add(f);
  doorUnit(f, xc - 5.2, 0.5, 1.4, 2.6, mat('#2e3a2f'), trim, skylight);
  for (let i = 0; i < 3; i += 1) box(root, 2.4, 0.5 - i * 0.16, 0.35, concrete, { x: xc - 5.2, y: (0.5 - i * 0.16) / 2, z: front + 0.2 + i * 0.35 }, 'step');
  box(root, 0.25, 0.25, 0.25, lamp, { x: xc - 6.4, y: 3.0, z: front + 0.15 }, 'wall-lamp');
  const pX0 = xc;
  const pX1 = xc + W / 2;
  box(root, pX1 - pX0, 1.2, 2.6, concrete, { x: (pX0 + pX1) / 2, y: 0.6, z: front + 1.3 }, 'loading-platform');
  box(root, pX1 - pX0 + 0.4, 0.15, 3.0, roof, { x: (pX0 + pX1) / 2, y: 4.6, z: front + 1.5, rx: -0.08 }, 'dock-canopy');
  for (const x of [pX0 + 0.2, pX1 - 0.2]) cylinder(root, 0.08, 0.08, 3.4, steel, { x, y: 2.9, z: front + 2.8 }, 6, 'post');
  for (const x of [pX0 + 1.0, pX0 + 4.0]) box(f, 2.6, 3.0, 0.06, mat('#5d6066', { metalness: 0.4, roughness: 0.5 }), { x: x - xc + 0.4, y: 2.7, z: 0.03 }, 'roll-up-door');
  // pallets of crates on the platform
  for (const [x, z, n] of [[pX0 + 5.2, front + 0.9, 2], [pX0 + 6.4, front + 1.6, 1], [pX0 + 2.6, front + 1.9, 2]] as [number, number, number][]) {
    box(root, 1.0, 0.12, 1.0, wood, { x, y: 1.26, z }, 'pallet');
    for (let k = 0; k < n; k += 1) box(root, 0.9, 0.55, 0.9, crate, { x, y: 1.6 + k * 0.56, z }, 'crate');
  }
  truck(root, c.truck, { x: pX0 + 1.4, y: 0.06, z: front + 6.4 }, '#eceae4');

  // boiler house with a tall brick chimney and steam
  const bx = 7.6;
  const bz = -4.0;
  softBox(root, 3.6, 4.4, 4.6, brick, { x: bx, y: 2.2, z: bz }, 'boiler-house', 0.04);
  box(root, 4.0, 0.2, 5.0, roof, { x: bx, y: 4.5, z: bz }, 'roof');
  const chimney = new THREE.Mesh(scaleUV(new THREE.CylinderGeometry(0.7, 1.05, 22, 14), 4, 10), brick);
  chimney.position.set(bx + 0.4, 11, bz - 1.2);
  chimney.castShadow = true;
  chimney.name = 'chimney';
  root.add(chimney);
  cylinder(root, 0.85, 0.85, 0.5, trim, { x: bx + 0.4, y: 21.9, z: bz - 1.2 }, 14, 'chimney-cap');
  smoke(root, bx + 0.4, 22.6, bz - 1.2, 0.9);
  bar(root, new THREE.Vector3(xc + W / 2, 6.0, bz + 1.0), new THREE.Vector3(bx - 1.8, 3.6, bz + 1.0), 0.18, steel, 8, 'pipe');
  bar(root, new THREE.Vector3(xc + W / 2, 5.2, bz + 1.6), new THREE.Vector3(bx - 1.8, 3.0, bz + 1.6), 0.12, steel, 8, 'pipe');

  // steel water tank on four legs, back-right corner
  const tx = 8.6;
  const tz = -9.0;
  const legH = 9;
  for (const dx of [-1.3, 1.3]) {
    for (const dz of [-1.3, 1.3]) {
      bar(root, new THREE.Vector3(tx + dx * 1.15, 0, tz + dz * 1.15), new THREE.Vector3(tx + dx, legH, tz + dz), 0.12, steel, 6, 'leg');
    }
  }
  for (const s of [-1, 1]) {
    bar(root, new THREE.Vector3(tx - 1.45, 0.5, tz + s * 1.45), new THREE.Vector3(tx + 1.3, legH - 0.5, tz + s * 1.3), 0.04, steel, 4, 'brace');
    bar(root, new THREE.Vector3(tx + s * 1.45, 0.5, tz - 1.45), new THREE.Vector3(tx + s * 1.3, legH - 0.5, tz + 1.3), 0.04, steel, 4, 'brace');
  }
  const tankBody = new THREE.Mesh(scaleUV(new THREE.CylinderGeometry(1.9, 1.9, 2.8, 16, 1, true), 4, 1), tankMat);
  tankBody.position.set(tx, legH + 1.4, tz);
  tankBody.castShadow = true;
  tankBody.name = 'water-tank';
  root.add(tankBody);
  const tankRoof = new THREE.Mesh(new THREE.ConeGeometry(2.05, 1.0, 16), tankMat);
  tankRoof.position.set(tx, legH + 3.3, tz);
  tankRoof.name = 'tank-roof';
  root.add(tankRoof);
  cylinder(root, 1.9, 1.9, 0.1, tankMat, { x: tx, y: legH + 0.05, z: tz }, 16, 'tank-bottom');

  // yard lamp and kerb
  streetLamp(root, -10.8, 10.8, 1);
  box(root, 23.8, 0.12, 2.6, concrete, { y: 0.06, z: 10.7 }, 'sidewalk');

  return root;
}
