// Small helpers shared by the infill models: the buildings that fill plots of one or two cells,
// which the first American Hometown set had nothing for. Our own design; no text, no logos.
import * as THREE from 'three';
import { bar, box, mat, softBox, windowUnit, type WindowStyle } from '../kit';

export type Side = 'front' | 'back' | 'left' | 'right';

/** A group whose +z looks out of one wall of a body, so windows and doors can be hung on any side. */
export function wallFace(root: THREE.Object3D, side: Side, body: { x?: number; z: number; w: number; d: number }): THREE.Group {
  const face = new THREE.Group();
  const x = body.x ?? 0;
  if (side === 'front') face.position.set(x, 0, body.z + body.d / 2 + 0.01);
  if (side === 'back') face.position.set(x, 0, body.z - body.d / 2 - 0.01);
  if (side === 'left') face.position.set(x - body.w / 2 - 0.01, 0, body.z);
  if (side === 'right') face.position.set(x + body.w / 2 + 0.01, 0, body.z);
  face.rotation.y = { front: 0, back: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 }[side];
  root.add(face);
  return face;
}

/** Rows of the same window, one row a floor. Every third one is a room with a light on at night. */
export function windowRows(
  face: THREE.Object3D, xs: readonly number[], ys: readonly number[], w: number, h: number,
  style: WindowStyle, lit: THREE.Material, from = 0,
): void {
  let index = from;
  for (const y of ys) {
    for (const x of xs) {
      windowUnit(face, x, y, w, h, index % 3 === 0 ? { ...style, glass: lit } : style);
      index += 1;
    }
  }
}

/** A flat roof behind a low wall with a coping stone. */
export function parapetRoof(
  root: THREE.Object3D, body: { x?: number; z: number; w: number; d: number }, top: number,
  wall: THREE.Material, coping: THREE.Material, high = 0.6,
): void {
  const x = body.x ?? 0;
  box(root, body.w - 0.3, 0.08, body.d - 0.3, mat('#55524e', { roughness: 0.95 }), { x, y: top + 0.04, z: body.z }, 'roof');
  for (const s of [-1, 1]) {
    box(root, body.w, high, 0.22, wall, { x, y: top + high / 2, z: body.z + s * (body.d / 2 - 0.11) }, 'parapet');
    box(root, 0.22, high, body.d, wall, { x: x + s * (body.w / 2 - 0.11), y: top + high / 2, z: body.z }, 'parapet');
    box(root, body.w + 0.16, 0.12, 0.36, coping, { x, y: top + high + 0.05, z: body.z + s * (body.d / 2 - 0.11) }, 'coping');
    box(root, 0.36, 0.12, body.d + 0.16, coping, { x: x + s * (body.w / 2 - 0.11), y: top + high + 0.05, z: body.z }, 'coping');
  }
}

/** A balcony with a slab, a rail and thin bars, on a wall facing +z. */
export function balcony(face: THREE.Object3D, x: number, y: number, w: number, deep: number, slab: THREE.Material, rail: THREE.Material): void {
  box(face, w, 0.16, deep, slab, { x, y, z: deep / 2 }, 'balcony');
  box(face, w, 0.08, 0.08, rail, { x, y: y + 1.05, z: deep - 0.05 }, 'rail');
  box(face, w - 0.1, 0.62, 0.03, rail, { x, y: y + 0.55, z: deep - 0.05 }, 'balcony-panel');
  for (const s of [-1, 1]) box(face, 0.06, 0.08, deep, rail, { x: x + s * (w / 2 - 0.04), y: y + 1.05, z: deep / 2 }, 'rail');
}

/** A porch lamp beside a door. */
export function wallLamp(face: THREE.Object3D, x: number, y: number): void {
  box(face, 0.18, 0.3, 0.18, mat('#fff4dc', { nightGlow: '#ffcf7a' }), { x, y, z: 0.12 }, 'porch-light');
}

/** An iron stair up the back or side of a building: one landing a floor, with a ladder between. */
export function fireEscape(face: THREE.Object3D, x: number, first: number, floor: number, count: number, iron: THREE.Material): void {
  for (let i = 0; i < count; i += 1) {
    const y = first + floor * i;
    box(face, 2.4, 0.08, 0.8, iron, { x, y, z: 0.42 }, 'landing');
    box(face, 2.4, 0.06, 0.06, iron, { x, y: y + 0.95, z: 0.8 }, 'rail');
    for (const s of [-1, 0, 1]) box(face, 0.05, 0.95, 0.05, iron, { x: x + s * 1.17, y: y + 0.48, z: 0.8 }, 'post');
    if (i < count - 1) bar(face, new THREE.Vector3(x - 1, y, 0.45), new THREE.Vector3(x + 1, y + floor, 0.45), 0.05, iron, 4, 'stair');
  }
}

/** A plain machine on a roof. */
export function roofUnit(root: THREE.Object3D, x: number, y: number, z: number, size = 1): void {
  softBox(root, 1.3 * size, 0.8 * size, size, mat('#b9bec3', { metalness: 0.4, roughness: 0.5 }), { x, y: y + 0.4 * size, z }, 'ac-unit', 0.04);
}
