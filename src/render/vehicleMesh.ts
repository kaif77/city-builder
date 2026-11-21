import * as THREE from 'three';

/**
 * Vehicle art (our own geometry). Every shape lives in a unit box: width -0.5..0.5 on x, height
 * 0..1 on y, length -0.5..0.5 on z with the front at +z, and is scaled per vehicle by the render.
 * Four body shapes cover every kind: a low car with a sloped cabin, a long bus-style box with a
 * window band, a truck cab with glass only at the front, and the open-top sightseeing bus whose
 * signboard and livery band come from `trimGeometry`.
 */

export type VehicleShape = 'car' | 'bus' | 'cab' | 'tour';

const BUS_KINDS = new Set(['bus', 'van', 'ambulance', 'hearse']);
const CAB_KINDS = new Set(['truck', 'fire', 'garbage']);

export function shapeOf(kind: string): VehicleShape {
  // The decorative landmarks buses (`tourism.md` §6) get a sightseeing body of their own.
  if (kind === 'tourBus') return 'tour';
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
  if (shape === 'tour') {
    // Sightseeing bus: a waist-high lower deck, then a parapet round the top deck and no roof, so
    // the open top reads from the ordinary build camera. The pale rail on that parapet and the
    // seats on its floor are in `trimGeometry`.
    const parts = [slab(1, 0.16, 0.55, -0.5, 0.5)];
    for (const side of [-1, 1]) {
      parts.push(slab(0.06, 0.55, 0.98, -0.5, 0.5).translate(side * 0.47, 0, 0));
    }
    parts.push(slab(0.88, 0.55, 0.98, 0.44, 0.5));
    parts.push(slab(0.88, 0.55, 0.98, -0.5, -0.44));
    return merge(parts);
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
  if (shape === 'tour') {
    // Lower-deck windows and the driver's windscreen, under the livery band; the top deck is open.
    return merge([slab(1.02, 0.25, 0.42, -0.44, 0.502)]);
  }
  // Truck cab: windscreen and side glass only on the front fifth.
  return merge([slab(1.02, 0.58, 0.92, 0.3, 0.502)]);
}

/**
 * The sightseeing bus's own parts, painted in their own colours rather than the livery: a cream
 * destination signboard on the top deck's front, a pale rail capping the parapet, seat rows on the
 * open deck, and a pale band round the waist of the lower deck. Null for every other shape, so only
 * the tour bus carries (and draws) these.
 */
export function trimGeometry(shape: VehicleShape): THREE.BufferGeometry | null {
  if (shape !== 'tour') return null;
  const sign: [number, number, number] = [0.97, 0.94, 0.86];
  const rail: [number, number, number] = [0.98, 0.97, 0.94];
  const seat: [number, number, number] = [0.84, 0.82, 0.78];
  const parts = [
    // The destination board on the front of the top deck, proud of its wall so it catches the light.
    tinted(slab(0.76, 0.84, 0.99, 0.505, 0.535), sign),
    // The pale rail over the parapet: from above it draws the open deck's outline.
    tinted(slab(0.09, 0.97, 1, -0.5, 0.5).translate(-0.47, 0, 0), rail),
    tinted(slab(0.09, 0.97, 1, -0.5, 0.5).translate(0.47, 0, 0), rail),
    tinted(slab(0.94, 0.97, 1, 0.44, 0.5), rail),
    tinted(slab(0.94, 0.97, 1, -0.5, -0.44), rail),
  ];
  for (const z of [-0.3, 0, 0.3]) parts.push(tinted(slab(0.74, 0.55, 0.63, z - 0.055, z + 0.055), seat));
  for (const side of [-1, 1]) {
    parts.push(tinted(slab(0.014, 0.44, 0.52, -0.48, 0.48).translate(side * 0.506, 0, 0), rail));
  }
  parts.push(tinted(slab(1.0, 0.44, 0.52, 0.505, 0.515), rail));
  return merge(parts);
}

/** Headlights (pale) and tail lights (red) with their own colour; drawn with the body matrix. */
export function lightsGeometry(shape: VehicleShape): THREE.BufferGeometry {
  const y0 = shape === 'car' ? 0.34 : shape === 'tour' ? 0.2 : 0.3;
  const y1 = shape === 'car' ? 0.46 : shape === 'tour' ? 0.3 : 0.42;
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
