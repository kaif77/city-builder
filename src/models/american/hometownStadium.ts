// Hometown Stadium — American Hometown, landmarks, 5×5 cells (40 × 40 m lot).
// Small baseball park: diamond, outfield wall with a blank scoreboard, a roofed grandstand
// behind home plate, dugouts, four light towers and a brick entrance gate.
// Our own design. No text, no logos, no team names. +z faces the road.
import * as THREE from 'three';
import { bar, box, cylinder, mat, scaleUV, softBox, stripes, textures } from '../kit';

export const VARIANTS = [
  { seats: '#2f6a4a', wall: '#2f5a3e', trim: '#efe6d4', pennant: '#c8302c' },
  { seats: '#a8382f', wall: '#2f4a6b', trim: '#efe6d4', pennant: '#2f6fa8' },
];

/** Flat annular sector (a ring slice) from angle a0 to a1, rIn..rOut, height h, laid on the ground. */
function ringSector(
  parent: THREE.Object3D,
  cx: number,
  cz: number,
  rIn: number,
  rOut: number,
  a0: number,
  a1: number,
  y: number,
  h: number,
  material: THREE.Material,
  name: string,
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, rOut, a0, a1, false);
  shape.lineTo(Math.cos(a1) * rIn, Math.sin(a1) * rIn);
  shape.absarc(0, 0, rIn, a1, a0, true);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 16 });
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(cx, y, cz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

export function buildHometownStadium(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-hometown-stadium';
  const c = VARIANTS[variant % VARIANTS.length];

  const grass = mat('#ffffff', { map: stripes('#6fa64a', '#5f9640'), roughness: 1 });
  const lawn = mat('#7fae5a', { roughness: 1 });
  const dirt = mat('#b0754a', { roughness: 1 });
  const white = mat('#f6f4ee', { roughness: 0.6 });
  const seats = mat(c.seats, { roughness: 0.6 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const brick = mat('#9a4a36', { map: textures.brick('#9a4a36') });
  const wallMat = mat(c.wall, { roughness: 0.7 });
  const steel = mat('#8e959b', { roughness: 0.4, metalness: 0.7 });
  const yellow = mat('#e0b34a', { roughness: 0.5 });
  const roof = mat('#5d6066', { roughness: 0.6, metalness: 0.4 });
  const dark = mat('#2b2f33', { roughness: 0.7 });
  const flood = mat('#ffffff', { nightGlow: '#f4f8ff' });
  const scoreGlow = mat('#1f2a24', { nightGlow: '#e0b34a', roughness: 0.5 });
  const trim = mat(c.trim, { roughness: 0.6 });

  box(root, 39.8, 0.06, 39.8, lawn, { y: 0.03 }, 'lawn');

  // field: home plate at (0, hz); fair territory opens towards -z between the foul lines
  const hz = 8.5;
  // in shape space, world -z is +y, so the fair wedge is angles 45°..135°
  const outfield = new THREE.Mesh(scaleUV(new THREE.CircleGeometry(24.5, 28, Math.PI / 4, Math.PI / 2), 6, 6), grass);
  outfield.rotation.x = -Math.PI / 2;
  outfield.position.set(0, 0.07, hz);
  outfield.receiveShadow = true;
  outfield.name = 'outfield';
  root.add(outfield);
  const infieldDirt = new THREE.Mesh(new THREE.CircleGeometry(11, 20, Math.PI / 4, Math.PI / 2), dirt);
  infieldDirt.rotation.x = -Math.PI / 2;
  infieldDirt.position.set(0, 0.09, hz);
  infieldDirt.name = 'infield';
  root.add(infieldDirt);
  const base = 9; // distance between bases in this small park
  const diag = base / Math.SQRT2;
  box(root, base * 0.78, 0.04, base * 0.78, mat('#6fa64a', { roughness: 1 }), { y: 0.11, z: hz - diag, ry: Math.PI / 4 }, 'infield-grass');
  for (const [x, z] of [[diag, hz - diag], [0, hz - diag * 2], [-diag, hz - diag]] as [number, number][]) {
    box(root, 0.45, 0.08, 0.45, white, { x, y: 0.14, z, ry: Math.PI / 4 }, 'base');
  }
  box(root, 0.5, 0.06, 0.5, white, { y: 0.13, z: hz }, 'home-plate');
  cylinder(root, 1.6, 1.9, 0.25, dirt, { y: 0.15, z: hz - diag }, 16, 'mound');
  box(root, 0.6, 0.06, 0.15, white, { y: 0.3, z: hz - diag }, 'rubber');
  for (const s of [-1, 1]) {
    const a = new THREE.Vector3(0, 0.12, hz);
    const b = new THREE.Vector3(s * 17.3, 0.12, hz - 17.3);
    const len = a.distanceTo(b);
    box(root, 0.12, 0.03, len, white, { x: (a.x + b.x) / 2, y: 0.12, z: (a.z + b.z) / 2, ry: s * (Math.PI / 4) * -1 }, 'foul-line');
  }

  // outfield wall (padded) with foul poles, and a blank scoreboard beyond centre field
  ringSector(root, 0, hz, 24.5, 25.0, Math.PI / 4, (Math.PI * 3) / 4, 0, 2.4, wallMat, 'outfield-wall');
  ringSector(root, 0, hz, 24.45, 25.05, Math.PI / 4, (Math.PI * 3) / 4, 2.4, 0.15, yellow, 'wall-cap');
  for (const s of [-1, 1]) {
    cylinder(root, 0.12, 0.12, 12, yellow, { x: s * 17.5, y: 6, z: hz - 17.5 }, 8, 'foul-pole');
  }
  const sbz = hz - 26.6;
  for (const dx of [-3.0, 3.0]) box(root, 0.4, 4.0, 0.4, steel, { x: dx, y: 2.0, z: sbz }, 'post');
  softBox(root, 8.0, 3.6, 0.6, dark, { y: 5.6, z: sbz }, 'scoreboard', 0.05);
  for (let r = 0; r < 3; r += 1) {
    for (let k = 0; k < 9; k += 1) box(root, 0.55, 0.6, 0.05, scoreGlow, { x: -3.4 + k * 0.85, y: 4.6 + r * 0.95, z: sbz + 0.32 }, 'score-panel');
  }
  box(root, 8.4, 0.3, 0.8, trim, { y: 7.55, z: sbz }, 'coping');

  // grandstand behind home plate: stepped seating, back wall, roof on posts, press box
  const g0 = -Math.PI; // shape angles -180°..0° = world +z half behind home
  const g1 = 0;
  const rIn = 5.2;
  const rOut = 10.4;
  ringSector(root, 0, hz, rIn - 0.6, rIn, g0, g1, 0, 1.0, concrete, 'backstop-wall');
  for (let k = 0; k < 5; k += 1) {
    ringSector(root, 0, hz, rIn + k, rOut, g0, g1, 0.6 * k, 0.6, k % 2 ? seats : mat(c.seats, { roughness: 0.5 }), 'grandstand');
  }
  ringSector(root, 0, hz, rOut, rOut + 0.4, g0, g1, 0, 5.2, brick, 'grandstand-wall');
  ringSector(root, 0, hz, rIn + 1.5, rOut + 0.8, g0 + 0.25, g1 - 0.25, 6.6, 0.25, roof, 'grandstand-roof');
  for (let i = 0; i <= 6; i += 1) {
    const a = g0 + 0.3 + ((g1 - g0 - 0.6) * i) / 6;
    const x = Math.cos(a) * (rOut + 0.2);
    const z = hz - Math.sin(a) * (rOut + 0.2);
    cylinder(root, 0.12, 0.12, 6.6, steel, { x, y: 3.3, z }, 6, 'post');
  }
  softBox(root, 4.0, 2.0, 2.0, trim, { y: 7.9, z: hz + rOut - 0.5 }, 'press-box', 0.05);
  box(root, 3.6, 0.8, 0.05, mat('#3a4652', { nightGlow: '#ffe2a6' }), { y: 8.0, z: hz + rOut - 1.52 }, 'glass');
  // backstop net
  for (let i = 0; i <= 4; i += 1) {
    const a = -Math.PI * 0.85 + (Math.PI * 0.7 * i) / 4;
    const x = Math.cos(a) * (rIn - 0.4);
    const z = hz - Math.sin(a) * (rIn - 0.4);
    bar(root, new THREE.Vector3(x, 1.0, z), new THREE.Vector3(x, 5.0, z), 0.05, steel, 4, 'backstop-pole');
  }

  // dugouts along the baselines
  for (const s of [-1, 1]) {
    const x = s * 6.6;
    const z = hz - 3.0;
    box(root, 1.6, 1.2, 5.0, dark, { x, y: 0.6, z, ry: -s * 0.78 }, 'dugout');
    box(root, 1.9, 0.15, 5.3, roof, { x, y: 1.3, z, ry: -s * 0.78 }, 'dugout-roof');
  }

  // four light towers with glowing banks
  for (const [x, z] of [[-18.6, -6], [18.6, -6], [-18.6, 16.5], [18.6, 16.5]] as [number, number][]) {
    cylinder(root, 0.25, 0.4, 22, steel, { x, y: 11, z }, 8, 'light-tower');
    box(root, 3.0, 1.6, 0.4, steel, { x, y: 22.5, z, ry: Math.atan2(-x, hz - 10 - z) }, 'light-bank');
    box(root, 2.7, 1.3, 0.1, flood, { x: x - Math.sign(x) * 0.25, y: 22.5, z, ry: Math.atan2(-x, hz - 10 - z) }, 'floodlight');
  }

  // brick entrance gate with arches and pennants, concession stand
  const ex = -14.2;
  const ez = 17.0;
  box(root, 8.0, 5.0, 2.4, brick, { x: ex, y: 2.5, z: ez }, 'entrance-gate');
  box(root, 8.4, 0.5, 2.8, trim, { x: ex, y: 5.2, z: ez }, 'coping');
  for (const dx of [-2.4, 0, 2.4]) {
    box(root, 1.6, 2.8, 0.1, dark, { x: ex + dx, y: 1.4, z: ez + 1.22 }, 'arch');
    const arch = new THREE.Mesh(new THREE.CircleGeometry(0.8, 10, 0, Math.PI), dark);
    arch.position.set(ex + dx, 2.8, ez + 1.23);
    arch.name = 'arch';
    root.add(arch);
  }
  for (const dx of [-3.6, 0, 3.6]) {
    bar(root, new THREE.Vector3(ex + dx, 5.4, ez), new THREE.Vector3(ex + dx, 7.4, ez), 0.04, steel, 4, 'flagpole');
    box(root, 0.9, 0.5, 0.03, mat(c.pennant, { side: THREE.DoubleSide }), { x: ex + dx + 0.45, y: 7.1, z: ez }, 'flag');
  }
  softBox(root, 4.0, 2.6, 2.4, trim, { x: 14.0, y: 1.3, z: 17.4 }, 'concession-stand', 0.05);
  box(root, 4.4, 0.1, 1.2, mat(c.pennant), { x: 14.0, y: 2.5, z: 18.9, rx: 0.3 }, 'awning');
  box(root, 3.4, 1.0, 0.05, mat('#3a4652', { nightGlow: '#ffe2a6' }), { x: 14.0, y: 1.6, z: 18.62 }, 'glass');
  box(root, 39.8, 0.08, 2.0, concrete, { y: 0.06, z: 19.0 }, 'sidewalk');

  return root;
}
