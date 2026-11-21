import { describe, expect, it } from 'vitest';
import { AutoDrop, FPS_DROP_BELOW, FPS_DROP_SECONDS, FpsMeter, stepDownPreset } from './fpsMeter';

/**
 * graphics-settings.md §2 (the FPS counter) and §4 (the auto-drop: under 25 FPS for 10 s, once a
 * session, with a way to turn it off). Pure arithmetic over frame times, so no renderer is needed.
 */
describe('the frame-rate counter and the auto-drop', () => {
  it('counts whole seconds of frames', () => {
    const meter = new FpsMeter(1000);
    expect(meter.tick(0)).toBe(0);
    // 60 frames across one second, at ~16.7 ms apart.
    for (let frame = 1; frame <= 60; frame += 1) meter.tick(frame * 16.7);
    expect(meter.fps).toBeGreaterThan(55);
    expect(meter.fps).toBeLessThan(65);
  });

  it('shows a reading within a quarter second, not 0 for the first second', () => {
    const meter = new FpsMeter(1000);
    meter.tick(0);
    for (let frame = 1; frame <= 20; frame += 1) meter.tick(frame * 16.7);
    expect(meter.fps).toBeGreaterThan(40);
  });

  it('reads a stop in the window as no reading, not as 0 FPS', () => {
    const meter = new FpsMeter(1000);
    meter.tick(0);
    meter.tick(100);
    // A tab that was hidden for ten seconds must not report a stall.
    expect(meter.tick(10_000)).toBe(0);
    expect(meter.tick(10_100)).toBeGreaterThanOrEqual(0);
  });

  it('steps down the ladder and stops at Low', () => {
    expect(stepDownPreset('high')).toBe('medium');
    expect(stepDownPreset('medium')).toBe('low');
    expect(stepDownPreset('low')).toBeNull();
  });

  it('drops one preset after ten seconds under 25 FPS, and only once', () => {
    const drop = new AutoDrop();
    let changed = null;
    // Nine seconds of slow frames: nothing yet.
    for (let second = 0; second < FPS_DROP_SECONDS - 1; second += 1) {
      changed = drop.update(1000, FPS_DROP_BELOW - 5, 'high', true);
      expect(changed).toBeNull();
    }
    changed = drop.update(1000, FPS_DROP_BELOW - 5, 'high', true);
    expect(changed).toBe('medium');
    expect(drop.hasDropped).toBe(true);
    // The next ten slow seconds change nothing: once per session.
    for (let second = 0; second < FPS_DROP_SECONDS + 1; second += 1) {
      expect(drop.update(1000, 10, 'medium', true)).toBeNull();
    }
  });

  it('a healthy frame rate resets the slow streak', () => {
    const drop = new AutoDrop();
    for (let second = 0; second < FPS_DROP_SECONDS - 1; second += 1) drop.update(1000, 20, 'high', true);
    expect(drop.update(1000, 60, 'high', true)).toBeNull();
    expect(drop.update(1000, 20, 'high', true)).toBeNull();
  });

  it('does nothing when the player turned it off, at Low, or without a reading', () => {
    const off = new AutoDrop();
    for (let second = 0; second < FPS_DROP_SECONDS + 2; second += 1) {
      expect(off.update(1000, 5, 'high', false)).toBeNull();
    }
    const low = new AutoDrop();
    for (let second = 0; second < FPS_DROP_SECONDS + 2; second += 1) {
      expect(low.update(1000, 5, 'low', true)).toBeNull();
    }
    const cold = new AutoDrop();
    expect(cold.update(1000, 0, 'high', true)).toBeNull();
  });
});
