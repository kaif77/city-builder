import type { WeatherId } from '../engine/weather';
import type { QualityPreset } from './quality';

/**
 * What the 3D scene shows for the weather (`seasons-weather.md` §6, §12).
 *
 * The weather itself is the engine's (`src/engine/weather.ts`); this file only answers "what does
 * that look like": what falls out of the sky, how many particles, whether the roads are wet and how
 * much snow lies on the roofs. The scene reads it every frame, so there is one table, no branching
 * in the renderer and a unit test per row.
 *
 * §12: particles are capped, and **Low graphics and reduced motion keep the tint only** — no
 * particles, no wet roads and no roof snow, because those cost a frame and the player asked for
 * less. A cosmetic-only weather still draws (the effects switch only stops the city maths).
 */

export type PrecipitationKind = 'rain' | 'snow';

export interface WeatherLook {
  /** What falls, or null for a dry sky. */
  particles: PrecipitationKind | null;
  /** How many points in the field; 0 while nothing falls. */
  count: number;
  /** Wet asphalt: darker, glossier roads that catch the sun and the lamps. */
  wet: boolean;
  /** 0 = bare roofs, 1 = snow lying on every up-facing surface. */
  snow: number;
  /** Tint only (§12): Low graphics or reduced motion. */
  tintOnly: boolean;
}

/** §12's cap, per falling kind; a storm is the same rain, heavier. */
export const PRECIPITATION_COUNTS: Record<'rain' | 'storm' | 'snow', number> = {
  rain: 1100,
  storm: 1600,
  snow: 900,
};

/** The box the particle field fills, centred on the camera: metres across, metres high. */
export const PARTICLE_BOX = { spread: 520, height: 260 } as const;

/** Metres a second, so rain reads as rain and snow as snow at a normal zoom. */
export const FALL_SPEED: Record<PrecipitationKind, number> = { rain: 55, snow: 7 };

export function weatherLook(
  state: WeatherId,
  options: { preset?: QualityPreset | null; reducedMotion?: boolean } = {},
): WeatherLook {
  const tintOnly = options.preset === 'low' || options.reducedMotion === true;
  if (tintOnly) return { particles: null, count: 0, wet: false, snow: 0, tintOnly: true };
  if (state === 'snow') {
    return { particles: 'snow', count: PRECIPITATION_COUNTS.snow, wet: false, snow: 1, tintOnly: false };
  }
  if (state === 'rain' || state === 'storm') {
    return {
      particles: 'rain',
      count: state === 'storm' ? PRECIPITATION_COUNTS.storm : PRECIPITATION_COUNTS.rain,
      wet: true,
      snow: 0,
      tintOnly: false,
    };
  }
  // Clear, cloudy and fog: the sky is dry and the roads are dry. Fog is the CSS wash alone.
  return { particles: null, count: 0, wet: false, snow: 0, tintOnly: false };
}

export interface ParticleField {
  /** x, y, z per particle, local to the field's centre (the camera's ground point). */
  positions: Float32Array;
  /** Fall speed per particle, so the field does not move as one sheet. */
  speeds: Float32Array;
}

/** The same small deterministic generator the weather roll uses, so a field is reproducible. */
function nextRandom(seed: number): { seed: number; value: number } {
  const next = (seed * 1664525 + 1013904223) % 4294967296;
  return { seed: next, value: next / 4294967296 };
}

/**
 * Fill a box with falling particles. Reproducible from the seed, so a test can read the same field
 * the scene draws; a different seed gives a different sky.
 */
export function particleField(kind: PrecipitationKind, count: number, seed = 1): ParticleField {
  const total = Math.max(0, Math.floor(count));
  const positions = new Float32Array(total * 3);
  const speeds = new Float32Array(total);
  const [low, high] = kind === 'snow' ? [FALL_SPEED.snow * 0.6, FALL_SPEED.snow * 1.4] : [FALL_SPEED.rain * 0.8, FALL_SPEED.rain * 1.2];
  let state = Math.abs(Math.floor(seed)) % 4294967296 || 1;
  const draw = () => {
    const next = nextRandom(state);
    state = next.seed;
    return next.value;
  };
  for (let i = 0; i < total; i += 1) {
    const base = i * 3;
    positions[base] = (draw() - 0.5) * PARTICLE_BOX.spread * 2;
    positions[base + 1] = draw() * PARTICLE_BOX.height;
    positions[base + 2] = (draw() - 0.5) * PARTICLE_BOX.spread * 2;
    speeds[i] = low + draw() * (high - low);
  }
  return { positions, speeds };
}
