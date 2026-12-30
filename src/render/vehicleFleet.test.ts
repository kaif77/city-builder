import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import trafficData from '../data/traffic.json';
import type { VehiclePose } from '../engine/vehicles';
import { buildPlayerCar } from './exploreMesh';
import { parkedCar, ParkedCars, VehicleFleet, vehiclePaint, vehicleTier } from './vehicleFleet';

const pose = (id: number, extra: Partial<VehiclePose> = {}): VehiclePose => ({
  id, kind: 'sedan', x: 0, y: 0.15, z: 0, yaw: 0, length: 4.4, width: 1.9, height: 1.5, color: 0x123456, grow: 1, braking: false, ...extra,
});
const setUp = (preset: 'high' | 'low' = 'high', room = 50) => {
  const scene = new THREE.Scene();
  const fleet = new VehicleFleet(scene, { value: 0 }, true, preset, room);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 5000);
  camera.position.set(0, 40, 40);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  return { scene, fleet, camera };
};
const shown = (scene: THREE.Scene) => scene.children.filter((mesh) => mesh.visible) as THREE.InstancedMesh[];

describe('the vehicles on the roads', () => {
  it('draws one mesh for each kind in view, each vehicle where it is and at its size', () => {
    const { scene, fleet, camera } = setUp();
    fleet.draw([pose(1), pose(2, { x: 10 }), pose(3, { kind: 'bus', length: 11, width: 2.5, height: 3.1 })], camera, 0.016);
    expect(shown(scene).map((mesh) => mesh.count).sort()).toEqual([1, 2]);
    const cars = shown(scene).find((mesh) => mesh.count === 2)!;
    const matrix = new THREE.Matrix4();
    cars.getMatrixAt(1, matrix);
    expect(matrix.elements[12]).toBeCloseTo(10);
    expect(new THREE.Vector3().setFromMatrixScale(matrix).toArray().map((value) => +value.toFixed(3))).toEqual([1, 1, 1]);
    expect(fleet.counts()).toMatchObject({ vehicles: 3, vehiclesFull: 3 });
  });

  it('leaves out what is behind the camera, and takes away vehicles that are gone', () => {
    const { scene, fleet, camera } = setUp();
    fleet.draw([pose(1), pose(2, { z: 400 })], camera, 0.016);
    expect(fleet.counts().vehicles).toBe(1);
    fleet.draw([], camera, 0.016);
    expect(shown(scene)).toEqual([]);
  });

  it('lights the brake lamps of a braking vehicle only', () => {
    const { scene, fleet, camera } = setUp();
    fleet.draw([pose(1), pose(2, { braking: true })], camera, 0.016);
    const lamps = shown(scene)[0].geometry.getAttribute('aBrake');
    expect([lamps.getX(0), lamps.getX(1)]).toEqual([0, 1]);
    fleet.draw([pose(1), pose(2)], camera, 0.016);
    expect(lamps.getX(1)).toBe(0);
  });

  it('never draws more than it has room for', () => {
    const { fleet, camera } = setUp('high', 3);
    fleet.draw([1, 2, 3, 4, 5].map((id) => pose(id)), camera, 0.016);
    expect(fleet.counts().vehicles).toBe(3);
  });

  it('drops small parts with the distance, sooner on lower graphics', () => {
    for (const preset of ['high', 'medium', 'low'] as const) {
      const { full, middle } = trafficData.vehicles.look.detail[preset];
      expect([0, full, middle, 9000].map((at) => vehicleTier(at, preset))).toEqual([0, 1, 2, 2]);
    }
    const [high, low] = (['high', 'low'] as const).map((preset) => {
      const { fleet, camera } = setUp(preset);
      fleet.draw([pose(1)], camera, 0.016);
      return fleet.counts().vehicleTriangles;
    });
    expect(low).toBeLessThan(high);
  });

  it('paints private cars in many colours and keeps the livery of the others', () => {
    const paints = new Set(Array.from({ length: 40 }, (_, id) => vehiclePaint('suv', id, 1)));
    expect(paints.size).toBeGreaterThan(8);
    expect(vehiclePaint('suv', 7, 1)).toBe(vehiclePaint('suv', 7, 2));
    for (const kind of ['bus', 'fire', 'police', 'tourBus', 'truck']) expect(vehiclePaint(kind, 7, 0xabcdef)).toBe(0xabcdef);
  });
});

describe("the player's car", () => {
  it('is drawn in the chosen colour, changes colour, and every car has its own body', () => {
    const sizes = ['hatchback', 'sedan', 'suv', 'sports', 'van', 'pickup'].map((id) => {
      const car = buildPlayerCar(id, 0xff0000);
      const mesh = car.group.children[0] as THREE.InstancedMesh;
      const colour = new THREE.Color();
      mesh.getColorAt(0, colour);
      expect(colour.getHex()).toBe(0xff0000);
      car.setColour(0x00ff00);
      mesh.getColorAt(0, colour);
      expect(colour.getHex()).toBe(0x00ff00);
      const count = mesh.geometry.getAttribute('position').count;
      car.dispose();
      return count;
    });
    expect(new Set(sizes).size).toBeGreaterThan(4);
  });
});

describe('the car parks', () => {
  it('has the same car in a bay every time, and different cars in different bays', () => {
    expect(parkedCar(10, 0, 20, 0)).toEqual(parkedCar(10, 0, 20, 0));
    const cars = Array.from({ length: 60 }, (_, i) => parkedCar(i * 2.7, 0, 20, 0));
    expect(new Set(cars.map((car) => car.kind)).size).toBe(3);
    expect(new Set(cars.map((car) => car.yaw)).size).toBe(2);
    expect(new Set(cars.map((car) => car.id)).size).toBe(60);
  });

  it('draws the cars again only when the camera has moved some way or the city changed', () => {
    const scene = new THREE.Scene();
    const { camera } = setUp();
    const parked = new ParkedCars(scene, { value: 0 }, false, 'high');
    parked.set(Array.from({ length: 200 }, (_, i) => parkedCar((i % 10) * 3, 0, Math.floor(i / 10) * 6 - 60, 0)));
    expect(parked.update(camera, 60)).toBe(true);
    const all = parked.counts().parked;
    expect(all).toBeGreaterThan(50);
    camera.position.x += 1;
    expect(parked.update(camera, 60)).toBe(false);
    camera.position.x += 10;
    expect(parked.update(camera, 60)).toBe(true);
    parked.set([]);
    expect(parked.update(camera, 60)).toBe(true);
    expect(parked.counts().parked).toBe(0);
  });

  it('is empty from far up', () => {
    const { camera } = setUp();
    const parked = new ParkedCars(new THREE.Scene(), { value: 0 }, false, 'low');
    parked.set([parkedCar(0, 0, 0, 0)]);
    camera.position.set(0, trafficData.vehicles.look.detail.low.parked + 50, 1);
    camera.lookAt(0, 0, 0);
    parked.update(camera, 400);
    expect(parked.counts().parked).toBe(0);
  });
});
