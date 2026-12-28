import * as THREE from 'three';
import { WALK, carDef } from '../engine/explore';
import { vehicleKind } from '../engine/vehicles';
import { bodyGeometry, glassGeometry, lightsGeometry, shapeOf, wheelGeometry } from './vehicleMesh';

/**
 * Meshes for walk and drive mode (`walk-mode.md` §16, `drive-mode.md` §16). Everything is built from
 * boxes and spheres in code, so it is our own art with nothing to license: a four-look character
 * with swinging arms and legs, and the player's car from the same drawn bodies the traffic uses.
 */

export interface Character {
  group: THREE.Group;
  /** Swing the limbs for a walk-cycle phase and a speed in metres per second. */
  animate: (phase: number, speed: number) => void;
  dispose: () => void;
}

const sharedBox = new THREE.BoxGeometry(1, 1, 1);
const sharedHead = new THREE.SphereGeometry(0.5, 10, 8);

/** A person about 1.75 m tall, feet on y = 0, facing +z. `look` indexes the four approved looks. */
export function buildCharacter(look: number, scale = 1): Character {
  const def = WALK.looks[Math.max(0, Math.min(WALK.looks.length - 1, look))];
  const mats = {
    skin: new THREE.MeshStandardMaterial({ color: def.skin, roughness: 0.8 }),
    shirt: new THREE.MeshStandardMaterial({ color: def.shirt, roughness: 0.85 }),
    trousers: new THREE.MeshStandardMaterial({ color: def.trousers, roughness: 0.9 }),
    hair: new THREE.MeshStandardMaterial({ color: def.hair, roughness: 0.9 }),
  };
  const group = new THREE.Group();
  const part = (geo: THREE.BufferGeometry, mat: THREE.Material, sx: number, sy: number, sz: number, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    return mesh;
  };
  const torso = part(sharedBox, mats.shirt, 0.46, 0.6, 0.26, 0, 1.15, 0);
  const head = part(sharedHead, mats.skin, 0.28, 0.3, 0.28, 0, 1.64, 0);
  const hair = part(sharedBox, mats.hair, 0.3, 0.14, 0.3, 0, 1.78, -0.01);
  group.add(torso, head, hair);
  // Legs and arms hang from pivots at the hip and shoulder, so a rotation swings the whole limb.
  const limb = (mat: THREE.Material, x: number, pivotY: number, length: number, width: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, pivotY, 0);
    pivot.add(part(sharedBox, mat, width, length, width, 0, -length / 2, 0));
    group.add(pivot);
    return pivot;
  };
  const legL = limb(mats.trousers, -0.12, 0.85, 0.85, 0.17);
  const legR = limb(mats.trousers, 0.12, 0.85, 0.85, 0.17);
  const armL = limb(mats.shirt, -0.3, 1.42, 0.62, 0.13);
  const armR = limb(mats.shirt, 0.3, 1.42, 0.62, 0.13);
  group.scale.setScalar(scale);
  return {
    group,
    animate: (phase, speed) => {
      const amount = Math.min(1, speed / 3) * 0.7;
      const swing = Math.sin(phase) * amount;
      legL.rotation.x = swing;
      legR.rotation.x = -swing;
      armL.rotation.x = -swing * 0.8;
      armR.rotation.x = swing * 0.8;
      torso.position.y = 1.15 + Math.abs(Math.sin(phase)) * 0.03 * Math.min(1, speed / 3);
    },
    dispose: () => {
      for (const mat of Object.values(mats)) mat.dispose();
    },
  };
}

export interface PlayerCar {
  group: THREE.Group;
  setColour: (colour: number) => void;
  dispose: () => void;
}

/**
 * The player's car: one of the drawn vehicle bodies at its real size, with four wheels and lights.
 * The body's front is +z, its origin on the ground.
 */
export function buildPlayerCar(carId: string, colour: number): PlayerCar {
  const def = carDef(carId);
  const kind = vehicleKind(def.kind) ?? vehicleKind('sedan');
  const length = kind?.length ?? 4.4;
  const width = kind?.width ?? 1.9;
  const height = kind?.height ?? 1.5;
  const shape = shapeOf(def.kind);
  const bodyMat = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.4, metalness: 0.25 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x7f9fb3, roughness: 0.15, metalness: 0.4 });
  const lightMat = new THREE.MeshStandardMaterial({ roughness: 0.4, vertexColors: true, emissive: 0x442200 });
  const wheelMat = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.05, vertexColors: true });
  const geos = [bodyGeometry(shape), glassGeometry(shape), lightsGeometry(shape), wheelGeometry()];
  const group = new THREE.Group();
  const body = new THREE.Group();
  for (const [geo, mat] of [
    [geos[0], bodyMat],
    [geos[1], glassMat],
    [geos[2], lightMat],
  ] as Array<[THREE.BufferGeometry, THREE.Material]>) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    body.add(mesh);
  }
  body.scale.set(width, height, length);
  group.add(body);
  const radius = 0.18 * height + 0.05;
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const wheel = new THREE.Mesh(geos[3], wheelMat);
      wheel.scale.set(0.3, radius, radius);
      wheel.position.set(side * (width / 2 - 0.12), radius - 0.1, end * length * 0.31);
      wheel.castShadow = true;
      group.add(wheel);
    }
  }
  return {
    group,
    setColour: (next) => bodyMat.color.setHex(next),
    dispose: () => {
      for (const geo of geos) geo.dispose();
      bodyMat.dispose();
      glassMat.dispose();
      lightMat.dispose();
      wheelMat.dispose();
    },
  };
}

/** Free the shared character geometry (called when the whole scene is torn down). */
export function disposeCharacterShapes(): void {
  sharedBox.dispose();
  sharedHead.dispose();
}
