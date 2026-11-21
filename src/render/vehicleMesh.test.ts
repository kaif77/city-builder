import { describe, expect, it } from 'vitest';
import { bodyGeometry, easeAngle, glassGeometry, lightsGeometry, shapeOf, wheelGeometry } from './vehicleMesh';

describe('vehicle meshes', () => {
  it('sorts every kind into a body shape', () => {
    expect(shapeOf('sedan')).toBe('car');
    expect(shapeOf('bus')).toBe('bus');
    expect(shapeOf('van')).toBe('bus');
    // The decorative tour buses use the bus body (`tourism.md` §6).
    expect(shapeOf('tourBus')).toBe('bus');
    expect(shapeOf('truck')).toBe('cab');
    expect(shapeOf('fire')).toBe('cab');
  });

  it('builds non-empty geometry for each shape, inside the unit box', () => {
    for (const shape of ['car', 'bus', 'cab'] as const) {
      for (const geo of [bodyGeometry(shape), glassGeometry(shape), lightsGeometry(shape)]) {
        expect(geo.attributes.position.count).toBeGreaterThan(0);
        geo.computeBoundingBox();
        expect(geo.boundingBox!.min.y).toBeGreaterThanOrEqual(0);
        expect(geo.boundingBox!.max.y).toBeLessThanOrEqual(1.001);
      }
    }
    expect(wheelGeometry().attributes.position.count).toBeGreaterThan(0);
  });

  it('turns the short way round', () => {
    expect(easeAngle(0, Math.PI / 2, 1)).toBeCloseTo(Math.PI / 2);
    expect(easeAngle(3, -3, 1)).toBeCloseTo(-3 + 2 * Math.PI, 5);
    expect(easeAngle(1, 1, 0.5)).toBe(1);
  });
});
