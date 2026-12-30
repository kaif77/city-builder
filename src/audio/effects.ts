/**
 * The game's sounds, described as short tone bursts and built at play time by the Web Audio API.
 * Everything here is our own design: no sample files, no downloaded packs (ASSETS.md).
 */
export type EffectName = 'click' | 'place' | 'paint' | 'coins' | 'loss' | 'siren' | 'error' | 'shutter' | 'built' | 'notice' | 'poke' | 'purr' | 'bleat' | 'stepRoad' | 'stepGrass' | 'engineLow' | 'engineMid' | 'engineHigh';

export interface Tone {
  type: OscillatorType;
  /** Hertz at the start. */
  from: number;
  /** Hertz at the end, if it slides. */
  to?: number;
  /** Seconds after the sound starts. */
  at: number;
  /** Seconds the tone lasts. */
  length: number;
  /** Peak gain, 0–1, before the effects channel volume. */
  gain: number;
}

export interface Effect {
  tones: Tone[];
}

/** Soft, short and never louder than the music (audio.md §12: 24 sounds at most at once). */
export const EFFECTS: Record<EffectName, Effect> = {
  click: {
    tones: [{ type: 'sine', from: 760, to: 620, at: 0, length: 0.05, gain: 0.05 }],
  },
  place: {
    tones: [
      { type: 'triangle', from: 300, to: 470, at: 0, length: 0.1, gain: 0.09 },
      { type: 'sine', from: 620, to: 640, at: 0.05, length: 0.08, gain: 0.04 },
    ],
  },
  paint: {
    tones: [{ type: 'square', from: 190, to: 170, at: 0, length: 0.035, gain: 0.03 }],
  },
  coins: {
    tones: [
      { type: 'sine', from: 1046, at: 0, length: 0.12, gain: 0.06 },
      { type: 'sine', from: 1318, at: 0.09, length: 0.12, gain: 0.06 },
      { type: 'sine', from: 1568, at: 0.18, length: 0.2, gain: 0.05 },
    ],
  },
  // The day cost more than it brought in: two low, soft, falling notes. Sad, not an alarm.
  loss: {
    tones: [
      { type: 'sine', from: 330, to: 311, at: 0, length: 0.2, gain: 0.055 },
      { type: 'sine', from: 262, to: 233, at: 0.18, length: 0.34, gain: 0.05 },
    ],
  },
  siren: {
    tones: [
      { type: 'sawtooth', from: 620, to: 880, at: 0, length: 0.35, gain: 0.05 },
      { type: 'sawtooth', from: 880, to: 620, at: 0.35, length: 0.35, gain: 0.05 },
      { type: 'sawtooth', from: 620, to: 880, at: 0.7, length: 0.35, gain: 0.05 },
    ],
  },
  error: {
    tones: [
      { type: 'sine', from: 220, to: 180, at: 0, length: 0.09, gain: 0.06 },
      { type: 'sine', from: 190, to: 150, at: 0.1, length: 0.12, gain: 0.05 },
    ],
  },
  // A finished building (audio.md §2, "construction"): a short rising pair, softer than a placement.
  built: {
    tones: [
      { type: 'triangle', from: 392, to: 440, at: 0, length: 0.14, gain: 0.06 },
      { type: 'sine', from: 587, to: 659, at: 0.12, length: 0.2, gain: 0.045 },
    ],
  },
  // Something serious is new on a building (building-signs.md §6): two soft falling notes.
  notice: {
    tones: [
      { type: 'sine', from: 660, at: 0, length: 0.14, gain: 0.05 },
      { type: 'sine', from: 494, at: 0.13, length: 0.22, gain: 0.045 },
    ],
  },
  // Walk mode's footsteps, one tick per stride and a softer one on grass (walk-mode.md §6, "per surface").
  // A small figure is clicked: a short, silly squeak.
  poke: {
    tones: [
      { type: 'triangle', from: 520, to: 880, at: 0, length: 0.07, gain: 0.05 },
      { type: 'triangle', from: 880, to: 700, at: 0.08, length: 0.08, gain: 0.04 },
    ],
  },
  // The city cat: three low rumbles. The goat: one long wobble.
  purr: {
    tones: [0, 0.16, 0.32].map((at) => ({ type: 'sawtooth', from: 58, to: 46, at, length: 0.13, gain: 0.035 })),
  },
  bleat: {
    tones: [0, 0.08, 0.16, 0.24].map((at) => ({ type: 'sawtooth', from: 430 - at * 200, to: 380 - at * 200, at, length: 0.07, gain: 0.03 })),
  },
  stepRoad: {
    tones: [{ type: 'square', from: 180, to: 120, at: 0, length: 0.04, gain: 0.025 }],
  },
  stepGrass: {
    tones: [{ type: 'triangle', from: 110, to: 85, at: 0, length: 0.06, gain: 0.02 }],
  },
  // Drive mode's engine: a low hum pulsed every fraction of a second, higher as the car goes faster.
  engineLow: {
    tones: [{ type: 'sawtooth', from: 62, to: 66, at: 0, length: 0.16, gain: 0.022 }],
  },
  engineMid: {
    tones: [{ type: 'sawtooth', from: 98, to: 106, at: 0, length: 0.16, gain: 0.024 }],
  },
  engineHigh: {
    tones: [{ type: 'sawtooth', from: 150, to: 164, at: 0, length: 0.16, gain: 0.026 }],
  },
  // Photo mode's shutter: a short click with a soft tick behind it.
  shutter: {
    tones: [
      { type: 'square', from: 1400, to: 380, at: 0, length: 0.05, gain: 0.04 },
      { type: 'triangle', from: 220, to: 170, at: 0.03, length: 0.06, gain: 0.03 },
    ],
  },
};

/** The same effect may not retrigger faster than this (ms), so a drag cannot stack sounds. */
export const EFFECT_THROTTLE_MS: Record<EffectName, number> = {
  click: 40,
  place: 60,
  paint: 90,
  coins: 500,
  loss: 500,
  siren: 4000,
  error: 250,
  shutter: 200,
  built: 900,
  notice: 5000,
  poke: 150,
  purr: 400,
  bleat: 300,
  stepRoad: 120,
  stepGrass: 120,
  engineLow: 100,
  engineMid: 100,
  engineHigh: 100,
};
