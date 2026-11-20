import { describe, expect, it } from 'vitest';
import { DEFAULT_AUDIO, ambienceForZoom, ambienceToneFor, channelGain, clampVolume, normalizeAudio } from './mixer';

describe('audio volumes (audio.md §2, §19)', () => {
  it('starts at the approved defaults', () => {
    expect(DEFAULT_AUDIO).toEqual({ master: 100, music: 70, effects: 100, ambience: 80, muted: false });
  });

  it('multiplies master by the channel', () => {
    const volumes = { ...DEFAULT_AUDIO };
    expect(channelGain('master', volumes)).toBe(1);
    expect(channelGain('music', volumes)).toBeCloseTo(0.7);
    expect(channelGain('effects', volumes)).toBe(1);
    expect(channelGain('ambience', volumes)).toBeCloseTo(0.8);
    expect(channelGain('music', { ...volumes, master: 50 })).toBeCloseTo(0.35);
  });

  it('a channel at 0 is silent even with the master up', () => {
    expect(channelGain('music', { ...DEFAULT_AUDIO, music: 0 })).toBe(0);
  });

  it('mute silences every channel and keeps the numbers', () => {
    const volumes = { ...DEFAULT_AUDIO, muted: true };
    for (const channel of ['master', 'music', 'effects', 'ambience'] as const) {
      expect(channelGain(channel, volumes)).toBe(0);
    }
    expect(volumes).toMatchObject({ master: 100, music: 70, effects: 100, ambience: 80 });
  });

  it('keeps volumes on 0-100 whole numbers', () => {
    expect(clampVolume(-10)).toBe(0);
    expect(clampVolume(140)).toBe(100);
    expect(clampVolume(42.6)).toBe(43);
    expect(clampVolume(Number.NaN)).toBe(100);
  });

  it('reads stored volumes without trusting them', () => {
    expect(normalizeAudio(null)).toEqual(DEFAULT_AUDIO);
    expect(normalizeAudio({ music: 500, effects: 'loud', muted: 'yes' })).toEqual({
      ...DEFAULT_AUDIO,
      music: 100,
    });
    expect(normalizeAudio({ muted: true, master: 0 })).toEqual({ ...DEFAULT_AUDIO, master: 0, muted: true });
  });

  it('the city air drops to a lower band at night (day-night §6)', () => {
    expect(ambienceToneFor(false)).toBe(700);
    expect(ambienceToneFor(true)).toBe(460);
    expect(ambienceToneFor(true)).toBeLessThan(ambienceToneFor(false));
  });

  it('ambience fades out with zoom', () => {
    expect(ambienceForZoom(200)).toBe(1);
    expect(ambienceForZoom(650)).toBeCloseTo(0.5);
    expect(ambienceForZoom(1100)).toBe(0);
    expect(ambienceForZoom(1400)).toBe(0);
    expect(ambienceForZoom(Number.NaN)).toBe(0);
  });
});
