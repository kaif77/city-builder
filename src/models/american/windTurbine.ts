// Wind Turbine — American Hometown, utilities (power), 1×1 cell (8 × 8 m lot).
// Three-blade turbine on a tapered white tower with a nacelle and a red night beacon.
// The blades sweep above neighbouring lots (listed as overhang). The rotor is a named
// group ("rotor") so the game can spin it. Our own design. No text, no logos. +z faces the road.
import * as THREE from 'three';
import { bar, box, chainLinkFence, cylinder, mat, softBox, textures } from '../kit';

export const VARIANTS = [{}];

export function buildWindTurbine(_variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = 'model:us-wind-turbine';

  const white = mat('#f2f2ee', { roughness: 0.45, metalness: 0.1 });
  const grey = mat('#c9ced3', { roughness: 0.4, metalness: 0.4 });
  const concrete = mat('#cbc6bc', { map: textures.concrete() });
  const gravel = mat('#a49c8e', { map: textures.gravel(), roughness: 1 });
  const dark = mat('#2b2f33', { roughness: 0.6 });
  const beacon = mat('#ff3b30', { nightGlow: '#ff3b30' });
  const lamp = mat('#fff4dc', { nightGlow: '#ffcf7a' });

  box(root, 7.8, 0.06, 7.8, gravel, { y: 0.03 }, 'yard');
  cylinder(root, 2.4, 2.6, 0.5, concrete, { y: 0.25 }, 16, 'foundation');

  // tapered tower with a door and a few flange rings
  const towerH = 30;
  cylinder(root, 0.55, 1.05, towerH, white, { y: 0.5 + towerH / 2 }, 16, 'tower');
  for (const y of [10, 20]) cylinder(root, 0.95 - y * 0.017, 0.95 - y * 0.017, 0.15, grey, { y }, 16, 'band', true);
  box(root, 0.8, 2.0, 0.2, grey, { y: 1.5, z: 1.0 }, 'door-panel');
  box(root, 1.6, 0.1, 1.0, grey, { y: 0.55, z: 1.5 }, 'step');
  box(root, 0.2, 0.2, 0.15, lamp, { y: 2.8, z: 1.05 }, 'wall-lamp');

  // nacelle and hub, rotor facing the road (+z)
  const hubY = 0.5 + towerH + 0.9;
  softBox(root, 1.6, 1.6, 4.6, white, { y: hubY, z: -0.6 }, 'nacelle', 0.25);
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), beacon);
  light.position.set(0, hubY + 0.95, -2.2);
  light.name = 'beacon';
  root.add(light);
  const rotor = new THREE.Group();
  rotor.name = 'rotor';
  rotor.position.set(0, hubY, 1.9);
  root.add(rotor);
  const hub = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.6, 14), white);
  hub.rotation.x = Math.PI / 2;
  hub.name = 'rotor-hub';
  rotor.add(hub);
  const bladeLen = 13;
  for (let i = 0; i < 3; i += 1) {
    const blade = new THREE.Group();
    blade.name = 'blade';
    blade.rotation.z = (i * Math.PI * 2) / 3 + 0.3;
    rotor.add(blade);
    // tapered blade: wide near the root, thin at the tip, slightly twisted
    const shape = new THREE.Shape();
    shape.moveTo(-0.35, 0.4);
    shape.lineTo(0.55, 0.9);
    shape.lineTo(0.18, bladeLen);
    shape.lineTo(-0.08, bladeLen);
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false });
    geometry.translate(0, 0, -0.07);
    const mesh = new THREE.Mesh(geometry, white);
    mesh.rotation.y = 0.18;
    mesh.castShadow = true;
    mesh.name = 'blade';
    blade.add(mesh);
    box(blade, 0.3, 0.6, 0.1, mat('#c8302c', { roughness: 0.5 }), { y: bladeLen - 0.4, x: 0.05 }, 'blade');
  }

  // small transformer box and a fence round the pad
  softBox(root, 1.4, 1.5, 1.0, mat('#6f7a72', { roughness: 0.5, metalness: 0.4 }), { x: 2.5, y: 0.8, z: 2.4 }, 'transformer', 0.05);
  bar(root, new THREE.Vector3(1.0, 0.6, 0.6), new THREE.Vector3(2.2, 0.6, 2.0), 0.06, dark, 4, 'cable');
  chainLinkFence(root, [
    [-3.8, 3.8, -3.8, -3.8],
    [-3.8, -3.8, 3.8, -3.8],
    [3.8, -3.8, 3.8, 3.8],
    [3.8, 3.8, 0.8, 3.8],
  ], 1.6);
  box(root, 1.6, 0.06, 2.2, concrete, { x: -0.3, y: 0.05, z: 2.9 }, 'path');

  return root;
}
