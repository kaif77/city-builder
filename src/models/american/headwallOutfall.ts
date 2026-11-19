// Mill Creek Outfall — American Hometown, utilities (sewage), 2×2 cells (16 × 16 m lot).
// A concrete headwall with a big outfall pipe and flap gate draining to the river at the back,
// a screening chamber with a walkway, manhole covers, rock riprap, a small control kiosk and a
// guarded edge. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import {
  bar,
  blob,
  box,
  cylinder,
  doorUnit,
  mat,
  softBox,
  textures,
} from '../kit';

export const VARIANTS = [
  { concrete: '#bdbab0', pipe: '#8a7a64', kiosk: '#d8d2c4', roof: '#5a5f66' },
  { concrete: '#adb2b4', pipe: '#6e7a6a', kiosk: '#c9d1c8', roof: '#6b4a3a' },
];

export function buildHeadwallOutfall(variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-headwall-outfall';
  const c = VARIANTS[variant % VARIANTS.length];

  const concrete = mat(c.concrete, { map: textures.concrete(), roughness: 0.9 });
  const pipe = mat(c.pipe, { roughness: 0.6, metalness: 0.3 });
  const steel = mat('#8e959b', { roughness: 0.4, metalness: 0.7 });
  const dark = mat('#26272a', { roughness: 0.8 });
  const water = mat('#4f8fb8', { roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.92 });
  const grass = mat('#79a655', { roughness: 0.95 });
  const rock = mat('#8c8a82', { roughness: 1 });
  const kiosk = mat(c.kiosk, { roughness: 0.8 });
  const roofMat = mat(c.roof, { roughness: 0.8 });
  const door = mat('#5a6f8a', { roughness: 0.6 });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });
  const yellow = mat('#d9a43a', { roughness: 0.5 });
  const glassLit = mat('#56738a', { roughness: 0.12, metalness: 0.25, nightGlow: '#ffe9c4' });

  box(root, 15.8, 0.08, 15.8, grass, { y: 0.04 }, 'bank');
  box(root, 15.8, 0.1, 5.6, water, { y: 0.12, z: -5.1 }, 'river');
  box(root, 15.8, 0.35, 0.5, concrete, { y: 0.25, z: -2.3 }, 'bank-wall');

  // headwall with wing walls and the outfall pipe with a flap gate
  const hz = -2.6;
  softBox(root, 6.4, 3.0, 1.2, concrete, { y: 1.5, z: hz }, 'headwall', 0.05);
  for (const s of [-1, 1]) {
    const wing = box(root, 1.0, 2.2, 3.0, concrete, { x: s * 3.6, y: 1.1, z: hz - 1.2, ry: s * 0.35 }, 'wing-wall');
    wing.castShadow = true;
  }
  box(root, 6.8, 0.25, 1.5, concrete, { y: 3.1, z: hz }, 'headwall-cap');
  cylinder(root, 1.3, 1.3, 2.4, pipe, { y: 1.5, z: hz - 1.6, rx: Math.PI / 2 }, 18, 'outfall-pipe');
  cylinder(root, 1.45, 1.45, 0.3, concrete, { y: 1.5, z: hz - 0.5, rx: Math.PI / 2 }, 18, 'pipe-collar');
  cylinder(root, 1.2, 1.2, 0.14, dark, { y: 1.5, z: hz - 2.85, rx: Math.PI / 2 }, 18, 'flap-gate');
  box(root, 2.0, 0.12, 0.2, steel, { y: 2.8, z: hz - 2.9 }, 'gate-hinge');
  box(root, 2.0, 0.18, 0.7, mat('#9bb7c6', { roughness: 0.3, transparent: true, opacity: 0.8 }), { y: 0.2, z: hz - 4.0 }, 'outflow');

  // screening chamber with a grated walkway and handrail
  box(root, 5.0, 0.8, 3.2, concrete, { x: 0, y: 0.4, z: 1.0 }, 'screening-chamber');
  box(root, 4.4, 0.1, 2.6, mat('#3f4a4a', { roughness: 0.7 }), { y: 0.84, z: 1.0 }, 'chamber-channel');
  for (let i = 0; i < 10; i += 1) box(root, 0.08, 0.1, 2.7, steel, { x: -2.0 + i * 0.44, y: 0.92, z: 1.0 }, 'grating');
  for (const x of [-2.4, 2.4]) {
    for (const z of [-0.4, 2.4]) bar(root, new THREE.Vector3(x, 0.8, z), new THREE.Vector3(x, 1.9, z), 0.04, steel, 4, 'rail-post');
  }
  bar(root, new THREE.Vector3(-2.4, 1.9, -0.4), new THREE.Vector3(2.4, 1.9, -0.4), 0.035, steel, 4, 'rail');
  bar(root, new THREE.Vector3(-2.4, 1.9, 2.4), new THREE.Vector3(2.4, 1.9, 2.4), 0.035, steel, 4, 'rail');
  bar(root, new THREE.Vector3(0, 0.55, -0.5), new THREE.Vector3(0, 0.55, hz + 0.4), 0.34, pipe, 10, 'feed-pipe');

  // manholes along the line to the road, riprap beside the headwall, control kiosk
  for (const z of [3.8, 6.2]) {
    cylinder(root, 0.55, 0.55, 0.08, dark, { x: -1.6, y: 0.1, z }, 12, 'manhole');
    cylinder(root, 0.35, 0.35, 0.09, steel, { x: -1.6, y: 0.11, z }, 8, 'manhole');
  }
  for (const [x, z, r] of [[-6.0, -2.0, 0.7], [-5.0, -1.2, 0.55], [-6.8, -0.6, 0.5], [5.8, -1.9, 0.7], [6.8, -1.1, 0.55], [5.0, -0.8, 0.45], [-3.9, -2.8, 0.5], [3.9, -2.8, 0.5]]) {
    blob(root, r, rock, { x, y: r * 0.7, z }, 1, 0.65, 'riprap');
  }
  const kx = 5.2;
  const kz = 3.6;
  box(root, 3.0, 0.3, 2.6, concrete, { x: kx, y: 0.15, z: kz }, 'foundation');
  softBox(root, 2.6, 2.4, 2.2, kiosk, { x: kx, y: 1.5, z: kz }, 'control-kiosk', 0.04);
  box(root, 3.0, 0.16, 2.6, roofMat, { x: kx, y: 2.78, z: kz }, 'roof');
  const f = new THREE.Group();
  f.position.set(kx, 0.3, kz + 1.12);
  root.add(f);
  doorUnit(f, -0.5, 0, 0.8, 2.0, door, concrete);
  box(root, 0.5, 0.5, 0.06, glassLit, { x: 0.7, y: 1.5, z: 0.04 }, 'kiosk-window');
  box(root, 0.4, 0.05, 0.4, lamp, { x: 0.8, y: 2.3, z: 0.3 }, 'wall-lamp');
  for (const x of [-7.0, -3.8, 3.2, 7.0]) cylinder(root, 0.12, 0.12, 0.7, yellow, { x, y: 0.4, z: 7.0 }, 8, 'bollard');
  return root;
}
