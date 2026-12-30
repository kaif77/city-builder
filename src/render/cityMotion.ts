import * as THREE from 'three';
import motion from '../data/motion.json';
import pollution from '../data/pollution.json';
import type { MotionSink, MovingPart, SmokeSource, Spinner } from './buildingModels';
import type { MeshData } from './terrainMesh';

/**
 * What moves in the city besides the traffic: chimney smoke, turning rotors and wheels, and the
 * crumble and dust when something is pulled down (play-test 2026-12-27; numbers in `motion.json`).
 *
 * Smoke and dust are points whose path is worked out in the shader from the time alone, so a hundred
 * chimneys cost one draw call and no work per frame. The turning parts are instanced. A demolished
 * building's own triangles are lifted out of the old merged mesh before it is thrown away, then sink.
 */

const AIR = pollution.air;
const DUST_BURSTS = motion.crumble.maxAtOnce;
/** Longer than any animation runs, so a slot that was never used stays invisible. */
const NEVER = -1000;

export interface FootprintBox {
  /** Scene metres. */
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** The ground under it. */
  base: number;
}

/**
 * The triangles of a merged mesh that stand inside a footprint (by their middle point), with heights
 * measured from the ground, or null when there are none.
 */
export function extractFootprint(source: Pick<MeshData, 'positions' | 'normals' | 'colors' | 'indices'>, box: FootprintBox): MeshData | null {
  const { positions, normals, colors, indices } = source;
  const picked: number[] = [];
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const a = indices[i] * 3;
    const b = indices[i + 1] * 3;
    const c = indices[i + 2] * 3;
    const x = (positions[a] + positions[b] + positions[c]) / 3;
    if (x < box.x0 || x > box.x1) continue;
    const z = (positions[a + 2] + positions[b + 2] + positions[c + 2]) / 3;
    if (z < box.z0 || z > box.z1) continue;
    picked.push(a, b, c);
  }
  if (picked.length === 0) return null;
  const midX = (box.x0 + box.x1) / 2;
  const midZ = (box.z0 + box.z1) / 2;
  const out: MeshData = {
    positions: new Float32Array(picked.length * 3),
    normals: new Float32Array(picked.length * 3),
    colors: new Float32Array(picked.length * 3),
    indices: new Uint32Array(picked.length),
  };
  picked.forEach((at, i) => {
    out.positions[i * 3] = positions[at] - midX;
    out.positions[i * 3 + 1] = positions[at + 1] - box.base;
    out.positions[i * 3 + 2] = positions[at + 2] - midZ;
    for (let k = 0; k < 3; k += 1) {
      out.normals[i * 3 + k] = normals[at + k];
      out.colors[i * 3 + k] = colors[at + k];
    }
    out.indices[i] = i;
  });
  return out;
}

/** How tall a crumbling building still is, from 1 (whole) to 0 (gone), `t` going from 0 to 1. */
export function crumbleHeight(t: number): number {
  const at = Math.min(1, Math.max(0, t));
  // It gives way slowly, then falls: the shape of something heavy.
  return 1 - at * at * (0.35 + 0.65 * at);
}

/** The per-puff numbers of a set of plumes: where each starts, how thick it is and when it starts. */
export function smokePoints(sources: readonly SmokeSource[]): { positions: Float32Array; puffs: Float32Array } {
  const perSource = motion.smoke.puffs;
  const used = sources.slice(0, motion.smoke.maxSources);
  const positions = new Float32Array(used.length * perSource * 3);
  const puffs = new Float32Array(used.length * perSource * 3);
  used.forEach((source, s) => {
    // Two chimneys side by side must not puff in step.
    const offset = Math.abs(Math.sin(source.x * 12.9898 + source.z * 78.233)) % 1;
    for (let i = 0; i < perSource; i += 1) {
      const at = (s * perSource + i) * 3;
      positions.set([source.x, source.y, source.z], at);
      puffs.set([(i / perSource + offset) % 1, source.radius, ((i * 7 + s * 3) % 11) / 11], at);
    }
  });
  return { positions, puffs };
}

const COMMON_VERTEX = `
  uniform float uTime;
  uniform float uPixels;
  varying float vAlpha;
  void place(vec3 at, float metres) {
    vec4 seen = modelViewMatrix * vec4(at, 1.0);
    gl_Position = projectionMatrix * seen;
    gl_PointSize = min(metres * uPixels / max(1.0, -seen.z), 160.0);
  }`;

const FRAGMENT = `
  uniform vec3 uColor;
  uniform float uLight;
  varying float vAlpha;
  void main() {
    vec2 from = gl_PointCoord - 0.5;
    float r = length(from) * 2.0;
    if (r > 1.0 || vAlpha < 0.004) discard;
    // A soft ball, a little lighter on top than below.
    gl_FragColor = vec4(uColor * uLight * (1.06 - 0.22 * gl_PointCoord.y), vAlpha * (1.0 - r * r));
    #include <colorspace_fragment>
  }`;

function puffMaterial(vertexShader: string, color: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixels: { value: 900 },
      uWind: { value: 1 },
      uLight: { value: 1 },
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
  });
}

function geometryOf(data: MeshData): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(data.colors, 3));
  geometry.setIndex(new THREE.BufferAttribute(data.indices, 1));
  return geometry;
}

export interface MotionFrame {
  /** Seconds since the scene started, and since the last frame. */
  time: number;
  dt: number;
  /** The weather's wind (1 is an ordinary day). */
  wind: number;
  /** How bright the day is, 0 to 1, so smoke does not glow at night. */
  light: number;
  /** Screen pixels a metre takes up at one metre away. */
  pixels: number;
  /** The Air pollution view is open: chimneys also send puffs as far as the wind shows. */
  trails?: boolean;
}

export class CityMotion {
  private readonly smoke: THREE.Points;
  private readonly smokeMaterial: THREE.ShaderMaterial;
  private readonly trails: THREE.Points;
  private readonly trailMaterial: THREE.ShaderMaterial;
  private readonly dust: THREE.Points;
  private readonly dustMaterial: THREE.ShaderMaterial;
  /** Falling and turning pieces; the scene lays the same snow on it as on the roofs. */
  readonly solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  private readonly sinks = new Map<string, MotionSink>();
  private readonly falling: { mesh: THREE.Mesh; from: number; lean: number }[] = [];
  private readonly geometries = new Map<MovingPart, THREE.BufferGeometry>();
  private spinners: { mesh: THREE.InstancedMesh; part: MovingPart; list: Spinner[]; angle: number }[] = [];
  private nextBurst = 0;
  private time = 0;
  private dustUntil = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly shadows: boolean,
  ) {
    this.smokeMaterial = puffMaterial(
      `${COMMON_VERTEX}
      attribute vec3 aPuff;
      uniform float uWind;
      void main() {
        float t = fract(uTime / ${motion.smoke.seconds.toFixed(2)} + aPuff.x);
        float age = t * ${motion.smoke.seconds.toFixed(2)};
        vec3 at = position;
        at.y += age * ${motion.smoke.rise.toFixed(2)} * (1.0 - 0.35 * t);
        float blown = age * ${motion.smoke.drift.toFixed(2)} * uWind * (0.35 + 0.65 * t);
        at.x += blown + sin(uTime * 0.7 + aPuff.z * 20.0) * t * 0.8;
        at.z += blown * 0.35 + cos(uTime * 0.6 + aPuff.z * 17.0) * t * 0.8;
        vAlpha = ${motion.smoke.opacity.toFixed(2)} * smoothstep(0.0, 0.12, t) * (1.0 - t) * (0.75 + 0.25 * aPuff.z);
        place(at, max(aPuff.y, 0.45) * ${motion.smoke.size.toFixed(2)} * (1.0 + ${motion.smoke.growth.toFixed(2)} * t));
      }`,
      0xd8d5cf,
    );
    this.smoke = new THREE.Points(new THREE.BufferGeometry(), this.smokeMaterial);
    this.smoke.visible = false;

    // Most go with the wind and some against it, because the smoke itself does (pollution.md).
    const far = motion.trails;
    this.trailMaterial = puffMaterial(
      `${COMMON_VERTEX}
      attribute vec3 aPuff;
      void main() {
        float t = fract(uTime / ${far.seconds.toFixed(2)} + aPuff.x);
        float go = t * (aPuff.z > ${(1 - far.upwindShare).toFixed(2)} ? -${far.upwind.toFixed(1)} : ${far.downwind.toFixed(1)});
        vec2 wind = vec2(${AIR.windX.toFixed(2)}, ${AIR.windZ.toFixed(2)});
        vec3 at = position;
        at.y += ${far.rise.toFixed(1)} * sqrt(t);
        at.xz += wind * go + vec2(-wind.y, wind.x) * sin(aPuff.z * 40.0 + aPuff.x * 9.0) * t * ${far.side.toFixed(1)};
        vAlpha = ${far.opacity.toFixed(2)} * smoothstep(0.0, 0.1, t) * (1.0 - t);
        place(at, ${far.size.toFixed(1)} * (1.0 + ${far.growth.toFixed(1)} * t));
      }`,
      0x8d8276,
    );
    this.trails = new THREE.Points(this.smoke.geometry, this.trailMaterial);
    this.trails.visible = false;

    this.dustMaterial = puffMaterial(
      `${COMMON_VERTEX}
      attribute vec3 aVelocity;
      attribute vec2 aBirth;
      void main() {
        float t = (uTime - aBirth.x) / ${motion.dust.seconds.toFixed(2)};
        float gone = 1.0 - pow(1.0 - clamp(t, 0.0, 1.0), 2.5);
        vAlpha = t < 0.0 || t > 1.0 ? 0.0 : 0.6 * smoothstep(0.0, 0.08, t) * (1.0 - t);
        place(position + aVelocity * gone, vAlpha > 0.0 ? aBirth.y * (0.6 + 0.9 * gone) : 0.0);
      }`,
      0xcbb995,
    );
    const count = DUST_BURSTS * motion.dust.puffs;
    const dust = new THREE.BufferGeometry();
    dust.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    dust.setAttribute('aVelocity', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    dust.setAttribute('aBirth', new THREE.BufferAttribute(new Float32Array(count * 2).fill(NEVER), 2));
    this.dust = new THREE.Points(dust, this.dustMaterial);
    this.dust.visible = false;
    for (const points of [this.smoke, this.trails, this.dust]) {
      points.frustumCulled = false;
      points.renderOrder = 4;
      scene.add(points);
    }
  }

  /** One mesh was rebuilt: take over the chimneys and turning parts it found. */
  setSources(layer: string, sink: MotionSink): void {
    this.sinks.set(layer, sink);
    const all = [...this.sinks.values()];
    const { positions, puffs } = smokePoints(all.flatMap((item) => item.smoke));
    this.smoke.geometry.dispose();
    this.trails.geometry.dispose();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aPuff', new THREE.BufferAttribute(puffs, 3));
    this.smoke.geometry = geometry;
    this.trails.geometry = geometry.clone();
    this.trails.geometry.setDrawRange(0, motion.trails.maxSources * motion.smoke.puffs);
    this.rebuildSpinners(all.flatMap((item) => item.spinners));
  }

  private rebuildSpinners(list: Spinner[]): void {
    const angles = new Map(this.spinners.map((item) => [item.part, item.angle]));
    for (const item of this.spinners) {
      this.scene.remove(item.mesh);
      item.mesh.dispose();
    }
    const byPart = new Map<MovingPart, Spinner[]>();
    for (const spinner of list) {
      const group = byPart.get(spinner.part);
      if (group) group.push(spinner);
      else byPart.set(spinner.part, [spinner]);
    }
    this.spinners = [...byPart].map(([part, group]) => {
      let geometry = this.geometries.get(part);
      if (!geometry) {
        geometry = geometryOf(part.geometry);
        this.geometries.set(part, geometry);
      }
      const mesh = new THREE.InstancedMesh(geometry, this.solid, group.length);
      mesh.castShadow = this.shadows;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      const item = { mesh, part, list: group, angle: angles.get(part) ?? 0 };
      this.poseSpinner(item);
      return item;
    });
  }

  private poseSpinner(item: { mesh: THREE.InstancedMesh; part: MovingPart; list: Spinner[]; angle: number }): void {
    const matrix = new THREE.Matrix4();
    const axis = new THREE.Vector3(item.part.axis === 'x' ? 1 : 0, item.part.axis === 'y' ? 1 : 0, item.part.axis === 'z' ? 1 : 0);
    const turn = new THREE.Quaternion();
    const face = new THREE.Quaternion();
    const at = new THREE.Vector3();
    const size = new THREE.Vector3();
    item.list.forEach((spinner, i) => {
      // Past the cap they hold still: a wind farm of a hundred still costs next to nothing.
      const angle = i < motion.maxSpinners ? item.angle + spinner.x * 0.7 + spinner.z * 0.3 : 0;
      face.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, spinner.yaw).multiply(turn.setFromAxisAngle(axis, angle));
      matrix.compose(at.set(spinner.x, spinner.y, spinner.z), face, size.setScalar(spinner.scale));
      item.mesh.setMatrixAt(i, matrix);
    });
    item.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Something was pulled down: its old shape sinks into the ground in a cloud of dust. */
  crumble(old: THREE.BufferGeometry, box: FootprintBox): void {
    const position = old.getAttribute('position');
    const index = old.getIndex();
    if (position && index && this.falling.length < motion.crumble.maxAtOnce) {
      const piece = extractFootprint(
        {
          positions: position.array as Float32Array,
          normals: old.getAttribute('normal').array as Float32Array,
          colors: old.getAttribute('color').array as Float32Array,
          indices: index.array as Uint32Array,
        },
        box,
      );
      if (piece) {
        const mesh = new THREE.Mesh(geometryOf(piece), this.solid);
        mesh.position.set((box.x0 + box.x1) / 2, box.base, (box.z0 + box.z1) / 2);
        mesh.castShadow = this.shadows;
        mesh.frustumCulled = false;
        this.scene.add(mesh);
        this.falling.push({ mesh, from: this.time, lean: this.nextBurst % 2 === 0 ? motion.crumble.lean : -motion.crumble.lean });
      }
    }
    this.burst(box);
  }

  /** A ring of dust thrown out from the foot of a footprint. */
  private burst(box: FootprintBox): void {
    const { puffs, spread, rise, size, seconds } = motion.dust;
    const position = this.dust.geometry.getAttribute('position') as THREE.BufferAttribute;
    const velocity = this.dust.geometry.getAttribute('aVelocity') as THREE.BufferAttribute;
    const birth = this.dust.geometry.getAttribute('aBirth') as THREE.BufferAttribute;
    const first = (this.nextBurst % DUST_BURSTS) * puffs;
    this.nextBurst += 1;
    const wide = (box.x1 - box.x0) / 2;
    const deep = (box.z1 - box.z0) / 2;
    for (let i = 0; i < puffs; i += 1) {
      const angle = (i / puffs) * Math.PI * 2;
      const reach = 0.45 + ((i * 5) % 7) / 12;
      position.setXYZ(first + i, (box.x0 + box.x1) / 2 + Math.cos(angle) * wide * reach, box.base + 0.6, (box.z0 + box.z1) / 2 + Math.sin(angle) * deep * reach);
      velocity.setXYZ(first + i, Math.cos(angle) * spread * reach, rise * (0.5 + ((i * 3) % 5) / 5), Math.sin(angle) * spread * reach);
      birth.setXY(first + i, this.time + ((i * 3) % 7) * 0.05, size * (0.7 + ((i * 11) % 9) / 14));
    }
    for (const attribute of [position, velocity, birth]) attribute.needsUpdate = true;
    this.dustUntil = this.time + seconds + 0.4;
  }

  /** Step everything; false when nothing on screen changed. */
  update(frame: MotionFrame): boolean {
    this.time = frame.time;
    for (const material of [this.smokeMaterial, this.trailMaterial, this.dustMaterial]) {
      material.uniforms.uTime.value = frame.time;
      material.uniforms.uPixels.value = frame.pixels;
      material.uniforms.uWind.value = frame.wind;
      material.uniforms.uLight.value = 0.22 + 0.78 * frame.light;
    }
    this.smoke.visible = (this.smoke.geometry.getAttribute('position')?.count ?? 0) > 0;
    this.trails.visible = this.smoke.visible && frame.trails === true;
    this.dust.visible = frame.time < this.dustUntil;
    for (const item of this.spinners) {
      item.angle = (item.angle + item.part.speed * (item.part.wind ? frame.wind : 1) * frame.dt) % (Math.PI * 2);
      this.poseSpinner(item);
    }
    for (let i = this.falling.length - 1; i >= 0; i -= 1) {
      const { mesh, from, lean } = this.falling[i];
      const t = (frame.time - from) / motion.crumble.seconds;
      if (t >= 1) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        this.falling.splice(i, 1);
        continue;
      }
      mesh.scale.y = Math.max(0.001, crumbleHeight(t));
      mesh.rotation.z = lean * t;
    }
    return this.smoke.visible || this.dust.visible || this.spinners.length > 0 || this.falling.length > 0;
  }

  /** Reduced motion hides the smoke and dust and drops anything half fallen; the rotors stay, standing still. */
  setVisible(on: boolean): void {
    if (on) return;
    this.smoke.visible = false;
    this.trails.visible = false;
    this.dust.visible = false;
    this.dustUntil = 0;
    for (const { mesh } of this.falling.splice(0)) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
    }
  }

  /** What is moving now (read by the browser tests). */
  counts(): { smoke: number; trails: boolean; spinners: number; spin: number; falling: number; dust: boolean } {
    return {
      smoke: this.smoke.visible ? this.smoke.geometry.getAttribute('position').count / motion.smoke.puffs : 0,
      trails: this.trails.visible,
      spinners: this.spinners.reduce((sum, item) => sum + item.list.length, 0),
      spin: this.spinners[0]?.angle ?? 0,
      falling: this.falling.length,
      dust: this.dust.visible,
    };
  }

  dispose(): void {
    this.smoke.geometry.dispose();
    this.dust.geometry.dispose();
    this.trails.geometry.dispose();
    this.smokeMaterial.dispose();
    this.trailMaterial.dispose();
    this.dustMaterial.dispose();
    this.solid.dispose();
    this.falling.forEach(({ mesh }) => mesh.geometry.dispose());
    this.spinners.forEach(({ mesh }) => mesh.dispose());
    this.geometries.forEach((geometry) => geometry.dispose());
  }
}
