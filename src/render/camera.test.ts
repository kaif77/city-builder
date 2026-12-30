import { describe, expect, it } from 'vitest';
import {
  CAMERA_LIMITS,
  applyCameraLimits,
  cameraHeight,
  clampHeight,
  clampTilt,
  capGlide,
  clampTarget,
  clampZoom,
} from './camera';

describe('camera limits', () => {
  it('a flick glides on for at most a part of what the hand moved (29)', () => {
    const { glideFade, glideShare } = CAMERA_LIMITS;
    const flick = capGlide({ x: 30_000, z: 40_000 }, 100);
    expect(Math.hypot(flick.x, flick.z) / glideFade).toBeCloseTo(100 * glideShare);
    expect(flick.z / flick.x).toBeCloseTo(4 / 3);
    expect(capGlide({ x: 3, z: 4 }, 100)).toEqual({ x: 3, z: 4 });
    expect(capGlide({ x: 3, z: 4 }, 0)).toEqual({ x: 0, z: 0 });
  });

  it('clamps zoom to 20..1200 m', () => {
    expect(clampZoom(1)).toBe(CAMERA_LIMITS.minZoom);
    expect(clampZoom(5000)).toBe(CAMERA_LIMITS.maxZoom);
    expect(clampZoom(300)).toBe(300);
  });

  it('clamps tilt to 15..89 degrees', () => {
    expect(clampTilt(0)).toBe(15);
    expect(clampTilt(120)).toBe(89);
    expect(clampTilt(45)).toBe(45);
  });

  it('keeps the target within the map plus 200 m', () => {
    expect(clampTarget(-999, 1000)).toBe(-200);
    expect(clampTarget(5000, 1000)).toBe(1200);
    expect(clampTarget(400, 1000)).toBe(400);
  });

  it('keeps the camera above the terrain', () => {
    expect(clampHeight(1, 10)).toBe(12);
    expect(clampHeight(40, 10)).toBe(40);
  });

  it('applies every limit at once', () => {
    const result = applyCameraLimits(
      { targetX: -5000, targetZ: 5000, zoom: 1, tilt: 200, yaw: Number.NaN },
      1000,
    );
    expect(result.targetX).toBe(-200);
    expect(result.targetZ).toBe(1200);
    expect(result.zoom).toBe(20);
    expect(result.tilt).toBe(89);
    expect(result.yaw).toBe(0);
  });

  it('has a positive camera height', () => {
    expect(cameraHeight({ targetX: 0, targetZ: 0, zoom: 100, tilt: 45, yaw: 0 })).toBeGreaterThan(0);
  });
});
