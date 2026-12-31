import * as THREE from 'three';
import balance from '../data/balance.json';
import pollution from '../data/pollution.json';
import { pollutionGrids } from '../engine/utilities';
import type { TerrainWorld } from '../engine/world';

/**
 * The brown haze over smoky ground (pollution.md §6, trial 2026-12-30; numbers in `pollution.json` → `haze`).
 *
 * It draws the game's own air grid and decides no rule. A few see-through sheets hang over the land: how
 * thick they are at a spot comes from the smoke there and stays put, only the wisps in them drift with the
 * wind. Sheets, not clouds, so the haze can never cover more than its limit however much smoke there is.
 */
const { air: AIR, haze: HAZE } = pollution;
const HEAVY = AIR.smogThreshold * AIR.bands[2];

/** `play` is the normal game, `layer` the Air pollution view. */
export type HazeView = 'play' | 'layer';

const startsAt = (view: HazeView) => AIR.smogThreshold * AIR.bands[HAZE[view].fromBand];

/** How much of the ground the haze hides at a spot, 0 to 1, where its wisps are thickest. The shader does the same sum. */
export function hazeCover(air: number, view: HazeView): number {
  const from = startsAt(view);
  const edge = Math.min(1, Math.max(0, (air - from) / (from * 0.5)));
  const deep = Math.min(1, Math.max(0, (air - HEAVY) / (HAZE.fullAt - HEAVY)));
  return HAZE[view].cover * (HAZE.edge * edge + (1 - HAZE.edge) * deep);
}

/** How much of that a spot gets from the wisps: 0 to 1, by the noise there and how deep the smoke is. The shader does the same sum. */
export function wispShare(wisp: number, deep: number): number {
  const from = HAZE.wispFrom - HAZE.wispWiden * deep;
  const t = Math.min(1, Math.max(0, (wisp - from) / HAZE.wispSoft));
  const gap = HAZE.wispGap * deep;
  return gap + (1 - gap) * t * t * (3 - 2 * t);
}

const glsl = (value: number) => value.toFixed(4);

const VERTEX = `attribute float aAir;
attribute float aWas;
uniform float uMix;
varying float vAir;
varying vec3 vAt;
void main() {
  vAir = mix(aWas, aAir, uMix);
  vAt = (modelMatrix * vec4(position, 1.0)).xyz;
  vAt.y = modelMatrix[3].y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAGMENT = `uniform float uTime, uFrom, uCover, uLight, uHalf;
varying float vAir;
varying vec3 vAt;
float dice(vec2 p) { p = fract(p * vec2(0.1031, 0.1137)); p += dot(p, p.yx + 33.33); return fract(p.x * p.y * 7.0); }
float cloud(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(dice(i), dice(i + vec2(1, 0)), f.x), mix(dice(i + vec2(0, 1)), dice(i + 1.0), f.x), f.y);
}
void main() {
  float deep = clamp((vAir - ${glsl(HEAVY)}) / ${glsl(HAZE.fullAt - HEAVY)}, 0.0, 1.0);
  float thick = ${glsl(HAZE.edge)} * clamp((vAir - uFrom) / (uFrom * 0.5), 0.0, 1.0) + ${glsl(1 - HAZE.edge)} * deep;
  // Long with the wind and a little bent. Both sheets share one pattern, or the wisps of one would fill the gaps of the other.
  vec2 wind = vec2(${glsl(AIR.windX)}, ${glsl(AIR.windZ)});
  vec2 p = vec2((dot(vAt.xz, wind) - uTime * ${glsl(HAZE.driftMetersPerSecond)}) / ${glsl(HAZE.wispStretch)}, dot(vAt.xz, vec2(-wind.y, wind.x))) / ${glsl(HAZE.wispMeters)};
  p.y += cloud(p * 0.8);
  float wisp = cloud(p) * 0.65 + cloud(p * 2.7 + uTime * 0.02) * 0.35;
  // Wider wisps where there is more smoke, always with gaps between them: one flat sheet looks like dry grass.
  float from = ${glsl(HAZE.wispFrom)} - ${glsl(HAZE.wispWiden)} * deep;
  thick *= mix(${glsl(HAZE.wispGap)} * deep, 1.0, smoothstep(from, from + ${glsl(HAZE.wispSoft)}, wisp));
  // Gone before the edge of the map, or it would stain the sky behind it.
  vec2 edge = uHalf - abs(vAt.xz);
  thick *= smoothstep(0.0, ${glsl(HAZE.wispMeters)}, min(edge.x, edge.y));
  float alpha = 1.0 - pow(1.0 - uCover * thick, ${glsl(1 / HAZE.liftMeters.length)});
  if (alpha < 0.002) discard;
  gl_FragColor = vec4(vec3(${new THREE.Color(HAZE.color).toArray().map(glsl).join(', ')}) * uLight, alpha);
  #include <colorspace_fragment>
}`;

export interface HazeFrame {
  /** Seconds since the scene started. */
  time: number;
  /** Null hides it: the switch is off, or the player walks the streets. */
  view: HazeView | null;
  /** 0 at night to 1 in full day. */
  light: number;
  /** Off with reduced motion and on Low graphics: the haze is there, standing still. */
  moving: boolean;
  /** False while the scene has no time for new work. */
  mayRebuild: boolean;
}

export class SmokeHaze {
  private readonly geometry = new THREE.BufferGeometry();
  private readonly sheets: THREE.Mesh[];
  private readonly material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uMix: { value: 1 }, uFrom: { value: 1 }, uCover: { value: 0 }, uLight: { value: 1 }, uHalf: { value: 0 } },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  private drawn: Float32Array | null = null;
  private looked = -Infinity;
  private changed = -Infinity;
  private worst = 0;
  private last = '';

  constructor(
    private readonly scene: THREE.Scene,
    private readonly world: TerrainWorld,
  ) {
    this.material.uniforms.uHalf.value = (world.size * world.cellMeters) / 2;
    this.sheets = HAZE.liftMeters.map((lift) => {
      const sheet = new THREE.Mesh(this.geometry, this.material);
      sheet.position.y = lift;
      sheet.frustumCulled = false;
      sheet.renderOrder = 3;
      sheet.visible = false;
      scene.add(sheet);
      return sheet;
    });
  }

  /** Take over the air grid. The old one is kept beside it, so rain thins the haze slowly. */
  private take(air: Float32Array, res: number, time: number, moving: boolean): void {
    const { world, geometry } = this;
    const mixed = this.material.uniforms.uMix;
    const before = geometry.getAttribute('aAir')?.array as Float32Array | undefined;
    const was = geometry.getAttribute('aWas')?.array as Float32Array | undefined;
    const shown = before && was ? before.map((value, i) => was[i] + (value - was[i]) * mixed.value) : new Float32Array(air.length);
    this.drawn = air;
    this.changed = time;
    mixed.value = moving && before ? 0 : 1;
    const positions = new Float32Array(air.length * 3);
    const indices: number[] = [];
    const cell = world.size / res;
    const seen = startsAt('layer');
    this.worst = 0;
    for (let z = 0; z < res; z += 1) {
      for (let x = 0; x < res; x += 1) {
        const i = z * res + x;
        this.worst = Math.max(this.worst, air[i]);
        if (x === res - 1 || z === res - 1) continue;
        const four = [i, i + 1, i + res, i + res + 1];
        if (four.some((at) => air[at] > seen || shown[at] > seen)) indices.push(i, i + res, i + 1, i + 1, i + res, i + res + 1);
      }
    }
    // The grid is read at the middle of its cells; the outer ones reach to the edge of the map.
    const along = (at: number) => (at === 0 ? 0 : at === res - 1 ? world.size : (at + 0.5) * cell);
    for (const i of new Set(indices)) {
      const [x, z] = [along(i % res), along(Math.floor(i / res))];
      positions.set([(x - world.size / 2) * world.cellMeters, world.surfaceHeightAt(x, z), (z - world.size / 2) * world.cellMeters], i * 3);
    }
    geometry.dispose();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aAir', new THREE.BufferAttribute(air, 1));
    geometry.setAttribute('aWas', new THREE.BufferAttribute(shown, 1));
    geometry.setIndex(indices);
  }

  /** Step it; true when the picture changed. */
  update({ time, view, light, moving, mayRebuild }: HazeFrame): boolean {
    const wait = this.world.population < balance.performance.spreadNightFrom ? HAZE.lookEverySeconds : HAZE.lookEverySecondsBig;
    if (view && mayRebuild && time - this.looked >= wait) {
      this.looked = time;
      const grids = pollutionGrids(this.world);
      if (grids.air !== this.drawn) this.take(grids.air, grids.res, time, moving);
    }
    const { uTime, uMix, uFrom, uCover, uLight } = this.material.uniforms;
    const on = view !== null && (this.geometry.index?.count ?? 0) > 0;
    for (const sheet of this.sheets) sheet.visible = on;
    if (view) {
      uFrom.value = startsAt(view);
      uCover.value = HAZE[view].cover;
    }
    uLight.value = 0.22 + 0.78 * light;
    uMix.value = moving ? Math.min(1, (time - this.changed) / HAZE.fadeSeconds) : 1;
    if (moving) uTime.value = time;
    const now = `${on && view}${this.changed}${light.toFixed(2)}`;
    const other = now !== this.last;
    this.last = now;
    return other || (on && moving);
  }

  /** What is drawn now, and the worst smoke under it (browser tests). */
  state(): { on: boolean; most: number; air: number; time: number } {
    const { uCover, uTime } = this.material.uniforms;
    return { on: this.sheets[0].visible, most: uCover.value, air: this.worst, time: uTime.value };
  }

  dispose(): void {
    for (const sheet of this.sheets) this.scene.remove(sheet);
    this.geometry.dispose();
    this.material.dispose();
  }
}
