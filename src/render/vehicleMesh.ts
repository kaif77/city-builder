import * as THREE from 'three';
import trafficData from '../data/traffic.json';
import tourismData from '../data/tourism.json';

/**
 * Vehicle art, our own geometry built in code (better look, step 3). Every kind has its own body in
 * real metres: the ground at y 0, the middle at x 0 and z 0, the front at +z. Paint, glass, lamps
 * and wheels are one buffer, so a kind costs one draw; `aFinish` says what each corner is made of.
 */

/** What a part is made of. Only PAINT takes the colour of the single vehicle. */
export const FINISH = { matte: 0, paint: 1, glass: 2, head: 3, tail: 4, chrome: 5, beacon: 6, cargo: 7 } as const;
export type Finish = (typeof FINISH)[keyof typeof FINISH];
type Point = [number, number, number];
/** Four corners seen from outside: bottom left, bottom right, top right, top left. */
type Quad = [Point, Point, Point, Point];
/** One slice through a body: where it is, its underside, its widest line, its top, and its half widths there. */
interface Slice {
  z: number;
  low: number;
  belt: number;
  top: number;
  wide: number;
  roof: number;
}

export interface BodySize {
  length: number;
  width: number;
  height: number;
}

const SIZES = new Map<string, BodySize>([
  ...trafficData.vehicles.kinds.map((kind): [string, BodySize] => [kind.id, kind]),
  ['bus', trafficData.vehicles.bus],
  ['tourBus', tourismData.tourBuses],
  // The player's pickup: drawn as one, inside the box of the truck it drives like.
  ['pickup', { length: 6.6, width: 2.3, height: 2.1 }],
]);
export const VEHICLE_BODIES: readonly string[] = [...SIZES.keys()];

const GLASS = 0x2b3a47;
const DARK = 0x1c1e21;
const CHROME = 0xc4c9ce;
const WHITE = 0xf1efe9;
const RED = 0xb3202a;
const HEAD = 0xfff3d2;
const TAIL = 0xa81c1c;
const CREASE = Math.cos((38 * Math.PI) / 180);

const sub = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Point, b: Point): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

class Shell {
  private readonly at: number[] = [];
  private readonly tint: number[] = [];
  private readonly finish: number[] = [];
  private readonly colour = new THREE.Color();

  tri(a: Point, b: Point, c: Point, finish: Finish, colour: number): void {
    this.at.push(...a, ...b, ...c);
    this.colour.setHex(colour);
    for (let i = 0; i < 3; i += 1) {
      this.tint.push(this.colour.r, this.colour.g, this.colour.b);
      this.finish.push(finish);
    }
  }

  quad([a, b, c, d]: Quad, finish: Finish = FINISH.paint, colour = 0xffffff): void {
    this.tri(a, b, c, finish, colour);
    this.tri(a, c, d, finish, colour);
  }

  /** A piece of a face, a hair in front of it: a window, a door line, a stripe. */
  panel(face: Quad, u0: number, u1: number, v0: number, v1: number, finish: Finish = FINISH.glass, colour = GLASS, out = 0.014): void {
    const normal = cross(sub(face[1], face[0]), sub(face[3], face[0]));
    const size = Math.hypot(...normal) || 1;
    const spot = (u: number, v: number): Point => {
      const p = mix(mix(face[0], face[1], u), mix(face[3], face[2], u), v);
      return [p[0] + (normal[0] / size) * out, p[1] + (normal[1] / size) * out, p[2] + (normal[2] / size) * out];
    };
    this.quad([spot(u0, v0), spot(u1, v0), spot(u1, v1), spot(u0, v1)], finish, colour);
  }

  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, finish: Finish = FINISH.matte, colour = DARK): void {
    const p = (x: number, y: number, z: number): Point => [x, y, z];
    this.quad([p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)], finish, colour);
    this.quad([p(x1, y0, z0), p(x0, y0, z0), p(x0, y1, z0), p(x1, y1, z0)], finish, colour);
    this.quad([p(x1, y0, z1), p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1)], finish, colour);
    this.quad([p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0)], finish, colour);
    this.quad([p(x0, y1, z1), p(x1, y1, z1), p(x1, y1, z0), p(x0, y1, z0)], finish, colour);
  }

  /** The same box on both sides. */
  pair(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, finish: Finish = FINISH.matte, colour = DARK): void {
    this.box(x0, x1, y0, y1, z0, z1, finish, colour);
    this.box(-x1, -x0, y0, y1, z0, z1, finish, colour);
  }

  /** A body through its slices, back to front. Answers with the right and left side faces between two slices. */
  hull(slices: Slice[], finish: Finish = FINISH.paint, colour = 0xffffff): (index: number, upper: boolean) => [Quad, Quad] {
    const rings = slices.map(({ z, low, belt, top, wide, roof }) => {
      const half: Point[] = [
        [wide * 0.95, low, z],
        [wide, belt, z],
        [roof, top - 0.06, z],
        [roof - 0.08, top, z],
      ];
      return [...half, ...half.map(([x, y, at]): Point => [-x, y, at]).reverse()];
    });
    for (let i = 0; i + 1 < rings.length; i += 1) {
      for (let j = 0; j < 7; j += 1) this.quad([rings[i][j], rings[i][j + 1], rings[i + 1][j + 1], rings[i + 1][j]], finish, colour);
    }
    const [back, front] = [rings[0], rings[rings.length - 1]];
    for (let j = 1; j < 7; j += 1) {
      this.tri(front[0], front[j], front[j + 1], finish, colour);
      this.tri(back[0], back[j + 1], back[j], finish, colour);
    }
    return (index, upper) => {
      const [a, b] = [rings[index], rings[index + 1]];
      const j = upper ? 1 : 0;
      return [
        [b[j], a[j], a[j + 1], b[j + 1]],
        [a[7 - j], b[7 - j], b[6 - j], a[6 - j]],
      ];
    };
  }

  /** Four wheels (or more), with rims, in dark arches on the sides of the body. */
  wheels(half: number, axles: number[], radius: number, low: number, tier: number, high = Infinity): void {
    if (tier === 2) return;
    const sides = tier === 0 ? 14 : 8;
    const ring = (x: number, z: number, r: number, floor = -1): Point[] =>
      Array.from({ length: sides }, (_, i) => {
        const angle = (i / sides) * Math.PI * 2;
        return [x, Math.min(high, Math.max(floor, radius + Math.sin(angle) * r)), z + Math.cos(angle) * r];
      });
    for (const z of axles) {
      for (const side of [-1, 1]) {
        const fan = (points: Point[], finish: Finish, colour: number) => {
          for (let i = 1; i + 1 < points.length; i += 1) {
            if (side < 0) this.tri(points[0], points[i], points[i + 1], finish, colour);
            else this.tri(points[0], points[i + 1], points[i], finish, colour);
          }
        };
        if (tier === 0) fan(ring(side * (half + 0.006), z, radius * 1.2, low), FINISH.matte, 0x121315);
        const outer = ring(side * (half + 0.025), z, radius);
        const inner = ring(side * (half - 0.2), z, radius);
        fan(outer, FINISH.matte, DARK);
        fan(ring(side * (half + 0.03), z, radius * 0.62), FINISH.chrome, 0x9fa5ab);
        if (tier === 0) fan(ring(side * (half + 0.034), z, radius * 0.2), FINISH.matte, 0x4b5056);
        for (let i = 0; i < sides; i += 1) {
          const next = (i + 1) % sides;
          if (side < 0) this.quad([inner[i], inner[next], outer[next], outer[i]], FINISH.matte, DARK);
          else this.quad([outer[i], outer[next], inner[next], inner[i]], FINISH.matte, DARK);
        }
      }
    }
  }

  /** Lamps on both ends, a plate, and a dark strip where the bumpers are. */
  ends(half: number, length: number, front: number, back: number, low: number, tier: number, lampHeight = 0.13): void {
    const [nose, tail] = [length / 2, -length / 2];
    this.pair(half - 0.5, half - 0.1, front - lampHeight, front, nose - 0.2, nose, FINISH.head, HEAD);
    this.pair(half - 0.42, half - 0.08, back - lampHeight, back, tail, tail + 0.2, FINISH.tail, TAIL);
    if (tier === 2) return;
    this.box(-half * 0.94, half * 0.94, low, low + 0.14, nose - 0.2, nose + 0.01);
    this.box(-half * 0.94, half * 0.94, low, low + 0.14, tail - 0.01, tail + 0.2);
    if (tier > 0) return;
    this.box(-half + 0.55, half - 0.55, front - lampHeight, front - 0.02, nose - 0.1, nose - 0.004);
    this.box(-0.26, 0.26, low + 0.18, low + 0.3, nose - 0.1, nose + 0.012, FINISH.matte, 0xe6e2d3);
    this.box(-0.26, 0.26, back - lampHeight - 0.02, back - 0.02, tail - 0.012, tail + 0.1, FINISH.matte, 0xe6e2d3);
  }

  beacons(half: number, y: number, z: number): void {
    this.box(-0.12, 0.12, y, y + 0.09, z - 0.13, z + 0.13, FINISH.matte, 0x3a3f45);
    this.box(0.12, half, y, y + 0.13, z - 0.14, z + 0.14, FINISH.beacon, 0xe0322b);
    this.box(-half, -0.12, y, y + 0.13, z - 0.14, z + 0.14, FINISH.beacon, 0x2f6fe0);
  }

  /** Flat facets where the body really has an edge, smooth paint everywhere else. */
  done(): THREE.BufferGeometry {
    const at = this.at;
    const count = at.length / 3;
    const corner = (i: number): Point => [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]];
    const faces: Point[] = [];
    const meeting = new Map<string, number[]>();
    const keys: string[] = [];
    for (let i = 0; i < count; i += 3) {
      faces.push(cross(sub(corner(i + 1), corner(i)), sub(corner(i + 2), corner(i))));
      for (let k = i; k < i + 3; k += 1) {
        const key = `${corner(k).map((value) => Math.round(value * 500)).join()}:${this.finish[k]}`;
        keys.push(key);
        const list = meeting.get(key);
        if (list) list.push(i / 3);
        else meeting.set(key, [i / 3]);
      }
    }
    const normal: number[] = [];
    for (let i = 0; i < count; i += 1) {
      const own = faces[Math.floor(i / 3)];
      const size = Math.hypot(...own) || 1;
      const sum: Point = [0, 0, 0];
      for (const other of meeting.get(keys[i])!) {
        const face = faces[other];
        const alike = (own[0] * face[0] + own[1] * face[1] + own[2] * face[2]) / (size * (Math.hypot(...face) || 1));
        if (alike >= CREASE) for (let k = 0; k < 3; k += 1) sum[k] += face[k];
      }
      const total = Math.hypot(...sum);
      normal.push(...(total > 0 ? sum.map((value) => value / total) : [0, 1, 0]));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.tint, 3));
    geometry.setAttribute('aFinish', new THREE.Float32BufferAttribute(this.finish, 1));
    return geometry;
  }
}

/** The lines of a car: heights of the widest line, bonnet, nose and boot, and where the cabin stands. */
interface CarLines {
  belt: number;
  nose: number;
  boot: number;
  /** Foot of the cabin (back, front) and its roof (back, front), from the middle of the car. */
  foot: [number, number];
  roof: [number, number];
  radius: number;
  low: number;
  /** Side windows, as shares of the side from the front: one pair a window. */
  windows: Array<[number, number]>;
}

const CARS: Record<string, CarLines> = {
  sedan: { belt: 0.9, nose: 0.74, boot: 0.94, foot: [-1.6, 0.95], roof: [-0.95, 0.12], radius: 0.34, low: 0.22, windows: [[0.1, 0.47], [0.52, 0.9]] },
  hatchback: { belt: 0.92, nose: 0.76, boot: 0.94, foot: [-1.84, 0.95], roof: [-1.5, 0.2], radius: 0.33, low: 0.22, windows: [[0.1, 0.45], [0.5, 0.86]] },
  suv: { belt: 1.12, nose: 1, boot: 1.12, foot: [-2.32, 0.95], roof: [-2.05, 0.3], radius: 0.42, low: 0.34, windows: [[0.09, 0.36], [0.4, 0.65], [0.69, 0.92]] },
  sports: { belt: 0.8, nose: 0.67, boot: 0.84, foot: [-1.5, 0.75], roof: [-0.7, -0.1], radius: 0.33, low: 0.16, windows: [[0.12, 0.62]] },
  hearse: { belt: 1.05, nose: 0.9, boot: 1.05, foot: [-2.68, 1.15], roof: [-2.5, 0.45], radius: 0.38, low: 0.26, windows: [[0.08, 0.27], [0.32, 0.94]] },
  pickup: { belt: 1.25, nose: 1.12, boot: 1.25, foot: [-0.85, 1.55], roof: [-0.68, 0.85], radius: 0.46, low: 0.42, windows: [[0.1, 0.48], [0.53, 0.92]] },
};
CARS.police = { ...CARS.sedan, foot: [-1.7, 1.05], roof: [-1.05, 0.2] };

function drawCar(shell: Shell, kind: string, size: BodySize, tier: number): void {
  const line = CARS[kind];
  const half = size.width / 2 - 0.035;
  const [nose, tail] = [size.length / 2 - 0.02, -size.length / 2 + 0.02];
  const slice = (z: number, top: number, wide = half, low = line.low): Slice => ({ z, low, belt: low + (top - low) * 0.62, top, wide, roof: wide - 0.07 });
  const [back, front] = line.foot;
  const slices = [slice(back, line.belt + 0.01), slice(front, line.belt)];
  if (back - tail > 0.3) slices.unshift(slice(tail + 0.14, line.boot));
  slices.push(slice(nose - 0.45, line.nose + (line.belt - line.nose) * 0.45), slice(nose - 0.1, line.nose + 0.02, half - 0.05));
  if (tier < 2) {
    slices.unshift(slice(tail, line.boot - 0.09, half - 0.1, line.low + 0.05));
    slices.push(slice(nose, line.nose - 0.07, half - 0.14, line.low + 0.05));
  }
  shell.hull(slices);

  // The cabin: painted pillars and roof, with the glass set a hair in front.
  const [wide, narrow] = [half - 0.09, half - 0.25];
  const ring = (y: number, w: number, z0: number, z1: number): Point[] => [[w, y, z1], [w, y, z0], [-w, y, z0], [-w, y, z1]];
  const foot = ring(line.belt - 0.02, wide, back, front);
  const eave = ring(size.height - 0.07, narrow, line.roof[0], line.roof[1]);
  const top = ring(size.height, narrow - 0.12, line.roof[0] + 0.14, line.roof[1] - 0.14);
  const wall = (lower: Point[], upper: Point[], i: number): Quad => [lower[i], lower[(i + 1) % 4], upper[(i + 1) % 4], upper[i]];
  for (let i = 0; i < 4; i += 1) {
    shell.quad(wall(foot, eave, i));
    shell.quad(wall(eave, top, i));
  }
  shell.quad([top[0], top[1], top[2], top[3]]);
  const [right, rear, left, screen] = [0, 1, 2, 3].map((i) => wall(foot, eave, i));
  shell.panel(screen, 0.05, 0.95, 0.1, 0.94);
  shell.panel(rear, 0.07, 0.93, kind === 'pickup' ? 0.3 : 0.16, 0.9);
  for (const [from, to] of tier === 2 ? [[line.windows[0][0], line.windows[line.windows.length - 1][1]]] : line.windows) {
    shell.panel(right, from, to, 0.14, 0.9);
    shell.panel(left, 1 - to, 1 - from, 0.14, 0.9);
  }

  const lamp = kind === 'sports' ? 0.09 : 0.15;
  shell.ends(half, size.length, line.nose - 0.06, line.boot - 0.12, line.low + 0.02, tier, lamp);
  const reach = size.length / 2 - (kind === 'sports' ? 0.78 : 0.82);
  shell.wheels(half, [-reach, reach], line.radius, line.low, tier, line.nose);
  if (tier === 0) {
    const doors = line.windows.length === 1 ? [0.06, 0.66] : [0.05, 0.495, 0.93];
    const side = [slice(front, line.belt), slice(back, line.belt)];
    for (const at of doors) {
      const z = side[0].z + (side[1].z - side[0].z) * at;
      if (Math.abs(z + reach) < line.radius * 1.15) continue;
      shell.pair(half - 0.03, half + 0.004, line.low + 0.1, side[0].belt + 0.06, z - 0.012, z + 0.012);
    }
    shell.pair(half - 0.06, half + 0.1, line.belt + 0.02, line.belt + 0.17, front - 0.42, front - 0.28, FINISH.paint, 0xffffff);
    shell.pair(half - 0.04, half + 0.008, line.low, line.low + 0.09, -reach + line.radius * 1.25, reach - line.radius * 1.25);
  }
  if (kind === 'sports') {
    shell.box(-half + 0.12, half - 0.12, 0.93, 0.97, tail + 0.04, tail + 0.3, FINISH.paint, 0xffffff);
    if (tier < 2) shell.pair(half - 0.3, half - 0.24, 0.72, 0.94, tail + 0.1, tail + 0.22);
  }
  if (kind === 'suv' && tier < 2) shell.pair(narrow - 0.12, narrow - 0.06, size.height - 0.03, size.height + 0.05, line.roof[0] + 0.2, line.roof[1] - 0.2, FINISH.matte, 0x4b5056);
  if (kind === 'hearse' && tier < 2) shell.pair(half - 0.02, half + 0.012, line.belt - 0.2, line.belt - 0.16, tail + 0.3, nose - 0.5, FINISH.chrome, CHROME);
  if (kind === 'pickup') {
    // The open bed: a dark floor set into the long tail, with a rim round it.
    shell.box(-half + 0.16, half - 0.16, line.boot - 0.1, line.boot + 0.012, tail + 0.26, back - 0.1, FINISH.matte, 0x2b2e32);
    shell.pair(half - 0.2, half - 0.08, line.boot - 0.02, line.boot + 0.1, tail + 0.14, back, FINISH.paint, 0xffffff);
    shell.box(-half + 0.1, half - 0.1, line.boot - 0.02, line.boot + 0.1, tail + 0.12, tail + 0.24, FINISH.paint, 0xffffff);
  }
  if (kind === 'police') {
    shell.pair(half - 0.03, half + 0.003, 0.4, 0.8, back + 0.75, front - 0.1, FINISH.matte, WHITE);
    shell.beacons(0.6, size.height, -0.4);
  }
}

/** A tall body with a sloping windscreen: a van, an ambulance or the cab of a truck. */
function drawCab(shell: Shell, half: number, back: number, front: number, low: number, high: number, bonnet: number, tier: number): void {
  const belt = Math.min(high * 0.5, bonnet);
  const at = (z: number, top: number, wide = half): Slice => ({ z, low, belt, top, wide, roof: wide - (top - belt) * 0.07 });
  const [foot, brow] = [front - Math.max(0.12, (high - bonnet) * 0.3), front - Math.max(0.35, (high - bonnet) * 0.85)];
  const slices = [at(back, high), at(brow, high), at(foot, bonnet), at(front - 0.02, bonnet - 0.12, half - 0.06)];
  const side = shell.hull(slices);
  const [a, b] = [slices[2], slices[1]];
  shell.panel(
    [
      [-a.roof + 0.08, a.top, a.z],
      [a.roof - 0.08, a.top, a.z],
      [b.roof - 0.08, b.top, b.z],
      [-b.roof + 0.08, b.top, b.z],
    ],
    0.02, 0.98, 0.06, 0.9,
  );
  // One window in each front door.
  const [right, left] = side(0, true);
  const share = Math.min(0.92, 0.95 / (brow - back));
  shell.panel(right, 0.03, share, 0.26, 0.82);
  shell.panel(left, 1 - share, 0.97, 0.26, 0.82);
  if (tier === 0) {
    shell.pair(half, half + 0.16, belt + (high - belt) * 0.3, belt + (high - belt) * 0.62, brow - 0.02, brow + 0.08);
    const z = brow - share * (brow - back) - 0.06;
    if (z > back + 0.1) shell.pair(half - 0.03, half + 0.005, low + 0.1, high - 0.25, z - 0.012, z + 0.012);
  }
}

function drawVan(shell: Shell, kind: string, size: BodySize, tier: number): void {
  const half = size.width / 2 - 0.035;
  const [tail, nose] = [-size.length / 2 + 0.02, size.length / 2];
  drawCab(shell, half, tail, nose, 0.3, size.height, 1.12, tier);
  shell.ends(half, size.length, 0.92, 1.15, 0.3, tier, 0.18);
  shell.wheels(half, [tail + 1, nose - 0.9], 0.38, 0.3, tier);
  shell.panel([[half - 0.1, 0.4, tail], [-half + 0.1, 0.4, tail], [-half + 0.14, size.height - 0.12, tail], [half - 0.14, size.height - 0.12, tail]], 0.08, 0.92, 0.55, 0.88);
  if (kind === 'ambulance') {
    shell.pair(half - 0.03, half + 0.006, 0.98, 1.2, tail + 0.05, nose - 0.75, FINISH.matte, RED);
    shell.beacons(0.75, size.height, nose - 1.7);
    if (tier < 2) {
      // A plain green first-aid sign on both sides. Never a red cross: that emblem is protected by law.
      shell.pair(half - 0.09, half + 0.002, 1.68, 1.8, -1.35, -0.95, FINISH.matte, 0x2f8a57);
      shell.pair(half - 0.09, half + 0.002, 1.54, 1.94, -1.21, -1.09, FINISH.matte, 0x2f8a57);
    }
  } else if (tier === 0) shell.pair(half - 0.03, half + 0.004, 1.2, 1.23, tail + 0.3, nose - 2, FINISH.matte, 0x3a3f45);
}

function drawTruck(shell: Shell, kind: string, size: BodySize, tier: number): void {
  const half = size.width / 2 - 0.035;
  const [tail, nose] = [-size.length / 2, size.length / 2];
  const cab = kind === 'fire' ? 2.5 : 1.95;
  const back = nose - cab;
  const high = kind === 'fire' ? 2.55 : kind === 'truck' ? 2.4 : size.height - 0.15;
  drawCab(shell, half, back, nose, 0.42, high, 1.3, tier);
  shell.box(-half + 0.3, half - 0.3, 0.45, 0.8, tail + 0.05, back + 0.2);
  shell.ends(half, size.length, 0.95, 0.95, 0.42, tier, 0.18);
  shell.wheels(half, kind === 'fire' ? [tail + 1.5, nose - 1.3] : [tail + 1, tail + 2.05, nose - 1.05], 0.48, 0.42, tier);
  const body = (z0: number, z1: number, low: number, top: number, finish: Finish, colour: number): void => {
    const at = (z: number): Slice => ({ z, low, belt: low + (top - low) * 0.5, top, wide: half, roof: half });
    shell.hull([at(z0), at(z1)], finish, colour);
  };
  if (kind === 'truck') {
    body(tail + 0.02, back - 0.12, 0.8, size.height, FINISH.cargo, 0xe9e7e0);
    if (tier === 0) {
      shell.pair(half - 0.03, half + 0.006, 0.8, 0.9, tail + 0.04, back - 0.14, FINISH.matte, 0x6c7278);
      shell.box(-0.015, 0.015, 0.9, size.height - 0.1, tail - 0.004, tail + 0.05, FINISH.matte, 0x6c7278);
    }
  } else if (kind === 'garbage') {
    // A round-shouldered hopper with ribs, and the loader hanging over the back.
    const at = (z: number, top: number, low = 0.8): Slice => ({ z, low, belt: low + (top - low) * 0.6, top, wide: half, roof: half - 0.22 });
    shell.hull([at(tail + 0.02, 2, 0.6), at(tail + 0.7, size.height, 0.6), at(back - 0.12, size.height)], FINISH.cargo, 0x5f8a5a);
    if (tier < 2) {
      for (let z = tail + 1.2; z < back - 0.3; z += 0.75) shell.pair(half - 0.05, half + 0.02, 0.85, 1.95, z, z + 0.09, FINISH.cargo, 0x4d7449);
      shell.box(-half + 0.3, half - 0.3, 0.85, 1.75, tail - 0.004, tail + 0.1);
      shell.box(-0.3, 0.3, high, high + 0.1, back + 0.5, back + 0.7, FINISH.beacon, 0xe79a2c);
    }
  } else {
    body(tail + 0.02, back + 0.02, 0.6, 2.45, FINISH.paint, 0xffffff);
    shell.pair(half - 0.03, half + 0.006, 1.2, 1.36, tail + 0.05, nose - 0.75, FINISH.matte, WHITE);
    shell.beacons(0.9, high, back + 1.35);
    if (tier < 2) {
      for (let z = tail + 0.3; z < back - 0.7; z += 1.15) {
        if (Math.abs(z + 0.5 - (tail + 1.5)) > 0.62) shell.pair(half - 0.03, half + 0.008, 0.66, 1.12, z, z + 1, FINISH.chrome, 0xaab0b6);
        shell.pair(half - 0.03, half + 0.008, 1.46, 2.25, z, z + 1, FINISH.chrome, 0xaab0b6);
      }
    }
    // The ladder on the roof.
    const top = size.height - 0.12;
    shell.pair(0.32, 0.42, top - 0.12, top, tail + 0.2, back + 0.9, FINISH.chrome, CHROME);
    if (tier < 2) for (let z = tail + 0.4; z < back + 0.8; z += tier === 0 ? 0.42 : 0.84) shell.box(-0.34, 0.34, top - 0.09, top - 0.03, z, z + 0.07, FINISH.chrome, CHROME);
    shell.box(-0.5, 0.5, 2.4, top - 0.12, tail + 0.4, tail + 0.7, FINISH.matte, 0x3a3f45);
  }
}

function drawBus(shell: Shell, size: BodySize, tier: number): void {
  const half = size.width / 2 - 0.035;
  const [tail, nose] = [-size.length / 2, size.length / 2];
  const top = size.height - 0.14;
  const at = (z: number, inset = 0): Slice => ({ z, low: 0.32, belt: 1.25, top: top - inset, wide: half - inset, roof: half - 0.05 - inset });
  const side = shell.hull(tier === 2 ? [at(tail + 0.02), at(nose - 0.02)] : [at(tail + 0.02, 0.1), at(tail + 0.2), at(nose - 0.2), at(nose - 0.02, 0.1)]);
  const [right, left] = side(tier === 2 ? 0 : 1, true);
  const count = tier === 2 ? 1 : 7;
  for (let i = 0; i < count; i += 1) {
    const [from, to] = [0.015 + (i / count) * 0.97, 0.015 + ((i + 1) / count) * 0.97 - (count > 1 ? 0.012 : 0)];
    shell.panel(right, from, to, 0.08, 0.72);
    shell.panel(left, from, to, 0.08, 0.72);
  }
  const face = (z: number, dir: number): Quad => [[-dir * (half - 0.12), 0.4, z], [dir * (half - 0.12), 0.4, z], [dir * (half - 0.16), top - 0.12, z], [-dir * (half - 0.16), top - 0.12, z]];
  shell.panel(face(nose - 0.02, 1), 0.03, 0.97, 0.3, 0.82);
  shell.panel(face(nose - 0.02, 1), 0.12, 0.88, 0.86, 0.98, FINISH.head, 0xf0b24a);
  shell.panel(face(tail + 0.02, -1), 0.1, 0.9, 0.5, 0.85);
  shell.ends(half, size.length, 0.82, 0.95, 0.32, tier, 0.18);
  shell.wheels(half, [tail + 2.6, nose - 2.3], 0.48, 0.32, tier);
  // The pale band under the windows, and the cooler on the roof.
  shell.pair(half - 0.03, half + 0.004, 1.02, 1.14, tail + 0.24, nose - 0.24, FINISH.matte, WHITE);
  shell.box(-0.7, 0.7, top - 0.02, size.height, tail + 1.6, tail + 4, FINISH.matte, 0xd5d8da);
  if (tier === 0) {
    // Two doors on the kerb side.
    for (const z of [nose - 1.35, 0.2]) {
      shell.box(-half - 0.012, -half + 0.03, 0.42, 2.3, z - 0.5, z + 0.5, FINISH.glass, GLASS);
      shell.box(-half - 0.018, -half + 0.03, 0.42, 2.3, z - 0.02, z + 0.02);
    }
    shell.pair(half, half + 0.18, 1.7, 2.15, nose - 0.12, nose - 0.02);
  }
}

/** The sightseeing bus: open on top, with a pale rail round the upper deck, seats and a signboard. */
function drawTourBus(shell: Shell, size: BodySize, tier: number): void {
  const half = size.width / 2 - 0.035;
  const [tail, nose] = [-size.length / 2, size.length / 2];
  const deck = size.height * 0.58;
  const rail = size.height - 0.05;
  const at = (z: number, inset = 0): Slice => ({ z, low: 0.32, belt: 1.05, top: deck, wide: half - inset, roof: half - inset });
  const side = shell.hull(tier === 2 ? [at(tail + 0.02), at(nose - 0.02)] : [at(tail + 0.02, 0.09), at(tail + 0.18), at(nose - 0.18), at(nose - 0.02, 0.09)]);
  const [right, left] = side(tier === 2 ? 0 : 1, true);
  const count = tier === 2 ? 1 : 6;
  for (let i = 0; i < count; i += 1) {
    const [from, to] = [0.02 + (i / count) * 0.96, 0.02 + ((i + 1) / count) * 0.96 - (count > 1 ? 0.012 : 0)];
    shell.panel(right, from, to, 0.02, 0.78);
    shell.panel(left, from, to, 0.02, 0.78);
  }
  shell.panel([[-half + 0.12, 0.9, nose - 0.02], [half - 0.12, 0.9, nose - 0.02], [half - 0.12, deck - 0.08, nose - 0.02], [-half + 0.12, deck - 0.08, nose - 0.02]], 0.02, 0.98, 0.05, 0.95);
  // The parapet, its rail, the seats and the board.
  shell.pair(half - 0.08, half, deck - 0.05, rail, tail + 0.1, nose - 0.1, FINISH.paint, 0xffffff);
  shell.box(-half + 0.05, half - 0.05, deck - 0.05, rail, nose - 0.16, nose - 0.08, FINISH.paint, 0xffffff);
  shell.box(-half + 0.05, half - 0.05, deck - 0.05, rail, tail + 0.08, tail + 0.16, FINISH.paint, 0xffffff);
  shell.pair(half - 0.11, half + 0.02, rail, size.height, tail + 0.06, nose - 0.06, FINISH.matte, 0xf6f3ea);
  shell.box(-half, half, rail, size.height, nose - 0.18, nose - 0.06, FINISH.matte, 0xf6f3ea);
  shell.box(-half, half, rail, size.height, tail + 0.06, tail + 0.18, FINISH.matte, 0xf6f3ea);
  shell.box(-half * 0.75, half * 0.75, rail - 0.36, rail - 0.06, nose - 0.1, nose - 0.02, FINISH.matte, 0xf4eedb);
  shell.pair(half - 0.03, half + 0.006, 0.8, 0.95, tail + 0.2, nose - 0.2, FINISH.matte, 0xf6f3ea);
  if (tier < 2) {
    for (let z = tail + 0.8; z < nose - 0.8; z += 0.95) {
      shell.pair(0.2, half - 0.15, deck, deck + 0.3, z, z + 0.42, FINISH.matte, 0xd8d3c8);
      shell.pair(0.2, half - 0.15, deck + 0.3, deck + 0.68, z, z + 0.1, FINISH.matte, 0xd8d3c8);
    }
  }
  shell.ends(half, size.length, 0.75, 0.8, 0.32, tier, 0.16);
  shell.wheels(half, [tail + size.length * 0.22, nose - size.length * 0.2], 0.46, 0.32, tier);
}

const VANS = new Set(['van', 'ambulance']);
const TRUCKS = new Set(['truck', 'fire', 'garbage']);
const made = new Map<string, THREE.BufferGeometry>();

/** The real size a kind is drawn at. An unknown kind is drawn as a sedan. */
export function vehicleSize(kind: string): BodySize {
  return SIZES.get(kind) ?? SIZES.get('sedan')!;
}

/** A kind's body: tier 0 with every part, 1 simpler, 2 for far away. Built once and shared, so never dispose it. */
export function vehicleGeometry(kind: string, tier = 0): THREE.BufferGeometry {
  const known = SIZES.has(kind) ? kind : 'sedan';
  const key = `${known}:${tier}`;
  let geometry = made.get(key);
  if (!geometry) {
    const shell = new Shell();
    const size = vehicleSize(known);
    if (known === 'bus') drawBus(shell, size, tier);
    else if (known === 'tourBus') drawTourBus(shell, size, tier);
    else if (TRUCKS.has(known)) drawTruck(shell, known, size, tier);
    else if (VANS.has(known)) drawVan(shell, known, size, tier);
    else drawCar(shell, known, size, tier);
    geometry = shell.done();
    made.set(key, geometry);
  }
  return geometry;
}

/** Only the parts of one finish, for the parked cars of the building models, which have materials of their own. */
export function vehiclePart(kind: string, tier: number, finish: Finish): THREE.BufferGeometry | null {
  const whole = vehicleGeometry(kind, tier);
  const part = new THREE.BufferGeometry();
  const kinds = whole.getAttribute('aFinish');
  for (const name of ['position', 'normal']) {
    const from = whole.getAttribute(name);
    const kept: number[] = [];
    for (let i = 0; i < kinds.count; i += 1) if (kinds.getX(i) === finish) kept.push(from.getX(i), from.getY(i), from.getZ(i));
    if (kept.length === 0) return null;
    part.setAttribute(name, new THREE.Float32BufferAttribute(kept, 3));
  }
  return part;
}

/** Shortest-way blend of one angle towards another, so a turn eases instead of snapping. */
export function easeAngle(from: number, to: number, amount: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return from + diff * amount;
}
