import { describe, expect, it } from 'vitest';
import trafficData from '../data/traffic.json';
import { CARS as PLAYER_CARS } from '../engine/explore';
import { easeAngle, FINISH, VEHICLE_BODIES, vehicleGeometry, vehiclePart, vehicleSize } from './vehicleMesh';

const triangles = (kind: string, tier: number) => vehicleGeometry(kind, tier).getAttribute('position').count / 3;
const finishes = (kind: string, tier: number) => new Set(vehicleGeometry(kind, tier).getAttribute('aFinish').array);

describe('vehicle bodies', () => {
  it('has a body for every kind on the roads, both buses and every car of the player', () => {
    for (const { id } of trafficData.vehicles.kinds) expect(VEHICLE_BODIES).toContain(id);
    for (const id of ['bus', 'tourBus', 'pickup']) expect(VEHICLE_BODIES).toContain(id);
    for (const car of PLAYER_CARS) expect(VEHICLE_BODIES).toContain(car.kind);
  });

  for (const kind of VEHICLE_BODIES) {
    it(`draws the ${kind} on the ground, at its real size, lighter at each level`, () => {
      const { length, width, height } = vehicleSize(kind);
      for (const tier of [0, 1, 2]) {
        const shape = vehicleGeometry(kind, tier);
        shape.computeBoundingBox();
        const { min, max } = shape.boundingBox!;
        if (tier < 2) expect(Math.abs(min.y)).toBeLessThan(0.02);
        expect(max.y).toBeGreaterThan(height * 0.94);
        expect(max.y).toBeLessThan(height + 0.2);
        for (const end of [-min.z, max.z]) expect(Math.abs(end - length / 2)).toBeLessThan(0.06);
        // Only the mirrors reach out over the side.
        for (const side of [-min.x, max.x]) expect(side).toBeLessThan(width / 2 + (tier === 0 ? 0.2 : 0.02));
        for (const name of ['position', 'normal', 'color']) expect([...shape.getAttribute(name).array].every(Number.isFinite)).toBe(true);
        for (const part of [FINISH.paint, FINISH.glass, FINISH.head, FINISH.tail]) expect(finishes(kind, tier).has(part)).toBe(true);
      }
      expect(triangles(kind, 0)).toBeGreaterThan(triangles(kind, 1));
      expect(triangles(kind, 1)).toBeGreaterThan(triangles(kind, 2));
      expect(triangles(kind, 0)).toBeLessThan(1600);
      expect(triangles(kind, 2)).toBeLessThan(260);
    });
  }

  it('faces outwards: no body shows its inside', () => {
    for (const kind of VEHICLE_BODIES) {
      const at = vehicleGeometry(kind, 2).getAttribute('position');
      // The volume of a closed body is positive when its triangles are wound the right way.
      let volume = 0;
      for (let i = 0; i < at.count; i += 3) {
        const [a, b, c] = [i, i + 1, i + 2].map((k) => [at.getX(k), at.getY(k), at.getZ(k)]);
        volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
      }
      expect(volume, kind).toBeGreaterThan(vehicleSize(kind).length);
    }
  });

  it('gives the services their beacons and no one else', () => {
    const lit = VEHICLE_BODIES.filter((kind) => finishes(kind, 0).has(FINISH.beacon)).sort();
    expect(lit).toEqual(['ambulance', 'fire', 'garbage', 'police']);
  });

  it('leaves the top of the tour bus open', () => {
    const { width, height } = vehicleSize('tourBus');
    const at = vehicleGeometry('tourBus', 0).getAttribute('position');
    for (let i = 0; i < at.count; i += 1) {
      if (at.getY(i) > height - 0.02) expect(Math.abs(at.getX(i)) > width / 2 - 0.2 || Math.abs(at.getZ(i)) > 4.9).toBe(true);
    }
  });

  it('is built once and shared, and an unknown kind is a sedan', () => {
    expect(vehicleGeometry('suv', 1)).toBe(vehicleGeometry('suv', 1));
    expect(vehicleGeometry('spaceship', 0)).toBe(vehicleGeometry('sedan', 0));
  });

  it('comes apart by finish for the parked cars', () => {
    const parts = Object.values(FINISH).map((finish) => vehiclePart('sedan', 1, finish)?.getAttribute('position').count ?? 0);
    expect(parts.reduce((sum, count) => sum + count, 0)).toBe(triangles('sedan', 1) * 3);
    expect(vehiclePart('sedan', 1, FINISH.beacon)).toBeNull();
  });

  it('turns the short way round', () => {
    expect(easeAngle(0, Math.PI / 2, 1)).toBeCloseTo(Math.PI / 2);
    expect(easeAngle(3, -3, 1)).toBeCloseTo(-3 + 2 * Math.PI, 5);
    expect(easeAngle(1, 1, 0.5)).toBe(1);
  });
});
