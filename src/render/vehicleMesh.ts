import * as THREE from 'three';

/**
 * Vehicle art (our own geometry). Every shape lives in a unit box: width -0.5..0.5 on x, height
 * 0..1 on y, length -0.5..0.5 on z with the front at +z, and is scaled per vehicle by the render.
 * Three body shapes cover every kind: a low car with a sloped cabin, a long bus-style box with a
 * window band, and a truck cab with glass only at the front.
 */

export type VehicleShape = 'car' | 'bus' | 'cab';

const BUS_KINDS = new Set(['bus', 'van', 'ambulance', 'hearse', 'tourBus']);
const CAB_KINDS = new Set(['truck', 'fire', 'garbage']);

export function shapeOf(kind: string): VehicleShape {
  if (BUS_KINDS.has(kind)) return 'bus';
  if (CAB_KINDS.has(kind)) return 'cab';
  return 'car';
}

/** A box between two corners; `top` pulls the upper face in (a taper) and shifts it along z. */
function slab(
  x: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  top?: { x: number; z0: number; z1: number },
): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const upper = pos.getY(i) > 0;
    const frontSide = pos.getZ(i) > 0;
    const px = pos.getX(i) * x * (upper && top ? top.x : 1);
    const pz = upper && top ? (frontSide ? top.z1 : top.z0) : frontSide ? z1 : z0;
    pos.setXYZ(i, px, upper ? y1 : y0, pz);
  }
  geo.computeVertexNormals();
  return geo;
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let total = 0;
  let indexTotal = 0;
  for (const part of parts) {
    total += part.attributes.position.count;
    indexTotal += part.index ? part.index.count : 0;
  }
  const position = new Float32Array(total * 3);
  const normal = new Float32Array(total * 3);
  const color = new Float32Array(total * 3);
  const index = new Uint32Array(indexTotal);
  let vertexAt = 0;
  let indexAt = 0;
  for (const part of parts) {
    const count = part.attributes.position.count;
    position.set(part.attributes.position.array as ArrayLike<number>, vertexAt * 3);
    normal.set(part.attributes.normal.array as ArrayLike<number>, vertexAt * 3);
    const tint = part.userData.tint as number[] | undefined;
    for (let i = 0; i < count; i += 1) {
      color.set(tint ?? [1, 1, 1], (vertexAt + i) * 3);
    }
    if (part.index) {
      for (let i = 0; i < part.index.count; i += 1) index[indexAt + i] = part.index.getX(i) + vertexAt;
      indexAt += part.index.count;
    }
    vertexAt += count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(position, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  out.setAttribute('color', new THREE.BufferAttribute(color, 3));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}

function tinted(geo: THREE.BufferGeometry, rgb: [number, number, number]): THREE.BufferGeometry {
  geo.userData.tint = rgb;
  return geo;
}

/** The painted body of a shape (tinted per vehicle by the instance colour). */
export function bodyGeometry(shape: VehicleShape): THREE.BufferGeometry {
  if (shape === 'car') {
    // Low hull with a sloped hood and boot, so the nose is not a flat wall.
    return merge([
      slab(1, 0.22, 0.62, -0.5, 0.5, { x: 0.92, z0: -0.46, z1: 0.4 }),
    ]);
  }
  return merge([slab(1, 0.18, 1, -0.5, 0.5, { x: 0.98, z0: -0.5, z1: 0.5 })]);
}

/** The glass of a shape, a slightly darker blue-grey than the paint. */
export function glassGeometry(shape: VehicleShape): THREE.BufferGeometry {
  if (shape === 'car') {
    // Cabin: a trapezoid whose windscreen leans back and whose rear window leans forward.
    return merge([slab(0.9, 0.6, 1, -0.33, 0.2, { x: 0.78, z0: -0.22, z1: 0.04 })]);
  }
  if (shape === 'bus') {
    // A window band running nearly the whole side, a hair wider than the body so it shows.
    return merge([slab(1.02, 0.55, 0.88, -0.44, 0.502)]);
  }
  // Truck cab: windscreen and side glass only on the front fifth.
  return merge([slab(1.02, 0.58, 0.92, 0.3, 0.502)]);
}

/** Headlights (pale) and tail lights (red) with their own colour; drawn with the body matrix. */
export function lightsGeometry(shape: VehicleShape): THREE.BufferGeometry {
  const y0 = shape === 'car' ? 0.34 : 0.3;
  const y1 = shape === 'car' ? 0.46 : 0.42;
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const x0 = side < 0 ? -0.46 : 0.26;
    const x1 = side < 0 ? -0.26 : 0.46;
    parts.push(tinted(slab(x1 - x0, y0, y1, 0.49, 0.515).translate((x0 + x1) / 2, 0, 0), [1, 0.93, 0.62]));
    parts.push(tinted(slab(x1 - x0, y0, y1, -0.515, -0.49).translate((x0 + x1) / 2, 0, 0), [0.85, 0.1, 0.1]));
  }
  return merge(parts);
}

/** One wheel: a cylinder on the x axis with radius 1 and width 1, scaled per vehicle. */
export function wheelGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 12).rotateZ(Math.PI / 2);
  return merge([tinted(geo, [0.1, 0.1, 0.11])]);
}

/** Shortest-way blend of one angle towards another, so a turn eases instead of snapping. */
export function easeAngle(from: number, to: number, amount: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return from + diff * amount;
}
