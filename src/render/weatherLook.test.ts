import { describe, expect, it } from 'vitest';
import {
  FALL_SPEED,
  PARTICLE_BOX,
  PRECIPITATION_COUNTS,
  particleField,
  weatherLook,
} from './weatherLook';
import { WEATHER_STATES } from '../engine/weather';

/**
 * The weather's look (`seasons-weather.md` §6, §12): rain and snow are drawn in the scene, wet
 * roads follow rain, snow lies on the roofs, and Low graphics / reduced motion keep the tint only.
 */
describe('the weather look (§6, §12)', () => {
  it('draws rain and storm as falling rain on a wet road', () => {
    for (const state of ['rain', 'storm'] as const) {
      const look = weatherLook(state);
      expect(look.particles).toBe('rain');
      expect(look.wet).toBe(true);
      expect(look.snow).toBe(0);
      expect(look.count).toBe(PRECIPITATION_COUNTS[state]);
      expect(look.tintOnly).toBe(false);
    }
  });

  it('draws snow falling and lying on the roofs, on dry roads', () => {
    const look = weatherLook('snow');
    expect(look.particles).toBe('snow');
    expect(look.count).toBe(PRECIPITATION_COUNTS.snow);
    expect(look.snow).toBe(1);
    expect(look.wet).toBe(false);
  });

  it('draws nothing for a dry sky', () => {
    for (const state of ['clear', 'cloudy', 'fog'] as const) {
      expect(weatherLook(state)).toEqual({
        particles: null,
        count: 0,
        wet: false,
        snow: 0,
        tintOnly: false,
      });
    }
  });

  it('covers every weather state', () => {
    for (const state of WEATHER_STATES) expect(() => weatherLook(state)).not.toThrow();
  });

  it('keeps the tint only on Low graphics', () => {
    expect(weatherLook('rain', { preset: 'low' })).toEqual({
      particles: null,
      count: 0,
      wet: false,
      snow: 0,
      tintOnly: true,
    });
    expect(weatherLook('snow', { preset: 'low' }).snow).toBe(0);
  });

  it('keeps the tint only when the player asked for less motion', () => {
    const look = weatherLook('storm', { reducedMotion: true });
    expect(look.particles).toBeNull();
    expect(look.wet).toBe(false);
    expect(look.tintOnly).toBe(true);
  });

  it('draws the scene on Medium and High', () => {
    for (const preset of ['medium', 'high'] as const) {
      expect(weatherLook('rain', { preset }).particles).toBe('rain');
    }
  });

  it('caps the particles', () => {
    expect(weatherLook('storm').count).toBeGreaterThan(weatherLook('rain').count);
    expect(Math.max(...Object.values(PRECIPITATION_COUNTS))).toBeLessThanOrEqual(1600);
  });
});

describe('the particle field', () => {
  it('fills the box with one position and one speed per particle', () => {
    const field = particleField('rain', 120, 7);
    expect(field.positions).toHaveLength(360);
    expect(field.speeds).toHaveLength(120);
    for (let i = 0; i < 120; i += 1) {
      const x = field.positions[i * 3];
      const y = field.positions[i * 3 + 1];
      const z = field.positions[i * 3 + 2];
      expect(Math.abs(x)).toBeLessThanOrEqual(PARTICLE_BOX.spread);
      expect(Math.abs(z)).toBeLessThanOrEqual(PARTICLE_BOX.spread);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(PARTICLE_BOX.height);
    }
  });

  it('gives rain its own speed and snow its own', () => {
    const rain = particleField('rain', 50, 3);
    const snow = particleField('snow', 50, 3);
    for (const speed of rain.speeds) {
      expect(speed).toBeGreaterThan(FALL_SPEED.rain * 0.7);
      expect(speed).toBeLessThan(FALL_SPEED.rain * 1.3);
    }
    for (const speed of snow.speeds) expect(speed).toBeLessThan(FALL_SPEED.snow * 1.5);
    expect(Array.from(snow.speeds)).not.toEqual(Array.from(rain.speeds));
  });

  it('is reproducible from its seed and different for another seed', () => {
    expect(Array.from(particleField('rain', 20, 11).positions)).toEqual(
      Array.from(particleField('rain', 20, 11).positions),
    );
    expect(Array.from(particleField('rain', 20, 11).positions)).not.toEqual(
      Array.from(particleField('rain', 20, 12).positions),
    );
  });

  it('handles an empty field', () => {
    const field = particleField('snow', 0);
    expect(field.positions).toHaveLength(0);
    expect(field.speeds).toHaveLength(0);
  });
});
