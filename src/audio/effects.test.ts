import { describe, expect, it } from 'vitest';
import { EFFECTS, EFFECT_THROTTLE_MS, type EffectName } from './effects';

const NAMES = Object.keys(EFFECTS) as EffectName[];

describe('the game sounds (audio.md §2, §12)', () => {
  it('has the six effects the spec names, plus photo mode’s shutter and a finished building', () => {
    expect(NAMES.sort()).toEqual(['built', 'click', 'coins', 'error', 'paint', 'place', 'shutter', 'siren']);
  });

  it('every tone is audible, short and quiet', () => {
    for (const name of NAMES) {
      const { tones } = EFFECTS[name];
      expect(tones.length).toBeGreaterThan(0);
      for (const tone of tones) {
        expect(tone.from).toBeGreaterThan(0);
        expect(tone.from).toBeLessThan(4000);
        expect(tone.length).toBeGreaterThan(0);
        expect(tone.length).toBeLessThan(1);
        expect(tone.at).toBeGreaterThanOrEqual(0);
        expect(tone.gain).toBeGreaterThan(0);
        expect(tone.gain).toBeLessThanOrEqual(0.1);
      }
    }
  });

  it('gives every effect a throttle', () => {
    for (const name of NAMES) expect(EFFECT_THROTTLE_MS[name]).toBeGreaterThan(0);
  });
});
