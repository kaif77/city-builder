import { describe, expect, it } from 'vitest';
import {
  bodyGeometry,
  easeAngle,
  glassGeometry,
  lightsGeometry,
  shapeOf,
  trimGeometry,
  wheelGeometry,
} from './vehicleMesh';

describe('vehicle meshes', () => {
  it('sorts every kind into a body shape', () => {
    expect(shapeOf('sedan')).toBe('car');
    expect(shapeOf('bus')).toBe('bus');
    expect(shapeOf('van')).toBe('bus');
    // The decorative tour buses get a sightseeing body of their own (`tourism.md` §6).
    expect(shapeOf('tourBus')).toBe('tour');
    expect(shapeOf('truck')).toBe('cab');
    expect(shapeOf('fire')).toBe('cab');
  });

  it('builds non-empty geometry for each shape, inside the unit box', () => {
    for (const shape of ['car', 'bus', 'cab', 'tour'] as const) {
      for (const geo of [bodyGeometry(shape), glassGeometry(shape), lightsGeometry(shape)]) {
        expect(geo.attributes.position.count).toBeGreaterThan(0);
        geo.computeBoundingBox();
        expect(geo.boundingBox!.min.y).toBeGreaterThanOrEqual(0);
        expect(geo.boundingBox!.max.y).toBeLessThanOrEqual(1.001);
      }
    }
    expect(wheelGeometry().attributes.position.count).toBeGreaterThan(0);
  });

  it('builds the tour bus as an open top', () => {
    const pos = bodyGeometry('tour').attributes.position;
    let top = 0;
    for (let i = 0; i < pos.count; i += 1) {
      const y = pos.getY(i);
      top = Math.max(top, y);
      // Above the waist there is only the parapet round the rim: no roof over the deck.
      if (y > 0.9) expect(Math.abs(pos.getX(i)) > 0.42 || Math.abs(pos.getZ(i)) > 0.42).toBe(true);
    }
    expect(top).toBeGreaterThan(0.95);
  });

  it('keeps the tour bus windows on the lower deck', () => {
    const glass = glassGeometry('tour');
    glass.computeBoundingBox();
    expect(glass.boundingBox!.max.y).toBeLessThan(0.5);
  });

  it('gives the tour bus a signboard, a pale rail, seats and a livery band', () => {
    const trim = trimGeometry('tour');
    expect(trim).not.toBeNull();
    const pos = trim!.attributes.position;
    const colors = trim!.attributes.color;
    let front = 0;
    let side = 0;
    let high = 0;
    let seats = 0;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      front = Math.max(front, z);
      side = Math.max(side, Math.abs(x));
      high = Math.max(high, y);
      if (y > 0.56 && y < 0.64 && Math.abs(x) < 0.4 && Math.abs(z) < 0.4) seats += 1;
      // Pale paint of their own (blue well above every livery colour), not the body's colour.
      expect(colors.getZ(i)).toBeGreaterThan(0.6);
    }
    // Proud of the body, so the signboard shows from the front and the band from the side.
    expect(front).toBeGreaterThan(0.5);
    expect(side).toBeGreaterThan(0.5);
    // The rail caps the parapet, and seat rows sit on the open deck.
    expect(high).toBeGreaterThan(0.97);
    expect(seats).toBeGreaterThan(0);
    trim!.computeBoundingBox();
    expect(trim!.boundingBox!.min.y).toBeGreaterThanOrEqual(0);
    expect(trim!.boundingBox!.max.y).toBeLessThanOrEqual(1.001);
    // Only the sightseeing bus carries these parts; the other shapes keep three draw calls.
    expect(trimGeometry('bus')).toBeNull();
    expect(trimGeometry('car')).toBeNull();
    expect(trimGeometry('cab')).toBeNull();
  });

  it('turns the short way round', () => {
    expect(easeAngle(0, Math.PI / 2, 1)).toBeCloseTo(Math.PI / 2);
    expect(easeAngle(3, -3, 1)).toBeCloseTo(-3 + 2 * Math.PI, 5);
    expect(easeAngle(1, 1, 0.5)).toBe(1);
  });
});
