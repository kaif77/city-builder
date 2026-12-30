import * as THREE from 'three';
import trafficData from '../data/traffic.json';
import type { VehiclePose } from '../engine/vehicles';
import type { QualityPreset } from './quality';
import { hash01 } from './hash01';
import { easeAngle, vehicleGeometry, vehicleSize } from './vehicleMesh';

/** How the vehicles look: numbers and colours in `traffic.json` → `vehicles.look`. Looks only. */
const LOOK = trafficData.vehicles.look;
const PAINTS = LOOK.paints.map((hex) => new THREE.Color(hex).getHex());
const PRIVATE = new Set(LOOK.privateKinds);
/** The road surface is drawn this much lower than the height the simulation gives. */
const ROAD_DROP = 0.1;
/** Room round a vehicle for its size and its shadow, so neither goes missing at the edge of the picture. */
const EDGE = 30;
/** How far the camera may go (as a share of its distance) or turn (radians) before parked cars are sorted again. */
const STEP = 0.06;

/** The level of detail at a distance: 0 every part, 2 the lightest. */
export function vehicleTier(distance: number, preset: QualityPreset): number {
  const { full, middle } = LOOK.detail[preset];
  return distance < full ? 0 : distance < middle ? 1 : 2;
}

/** A private car has a paint of its own, kept for its whole trip; every other kind wears its livery. */
export function vehiclePaint(kind: string, id: number, livery: number): number {
  return PRIVATE.has(kind) ? PAINTS[Math.floor(hash01(id * 7 + 3) * PAINTS.length)] : livery;
}

/** A car in a car park. It is drawn like one in the streets, but nothing drives it. */
export type ParkedCar = VehiclePose;
const PARKED_KINDS = ['sedan', 'hatchback', 'sedan', 'suv'];

/** The car of one bay: which one it is and which way it faces follow from where it stands. */
export function parkedCar(x: number, y: number, z: number, yaw: number): ParkedCar {
  const id = Math.round((x + 4000) * 4) * 32768 + Math.round((z + 4000) * 4);
  const kind = PARKED_KINDS[Math.floor(hash01(id + 17) * PARKED_KINDS.length)];
  const { length, width, height } = vehicleSize(kind);
  const turned = hash01(id + 71) > 0.6 ? yaw + Math.PI : yaw;
  return { id, kind, x, y: y + ROAD_DROP, z, yaw: turned, length, width, height, color: 0xffffff, grow: 1, braking: false };
}

/** One material for every vehicle: `aFinish` tells paint, glass, metal and lamps apart (see FINISH). */
export function vehicleMaterial(night: { value: number }): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = night;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFinish;\nattribute float aBrake;\nvarying float vFinish;\nvarying float vBrake;')
      .replace('#include <color_vertex>', 'vColor = color;\nif (abs(aFinish - 1.0) < 0.5) vColor *= instanceColor;\nvFinish = aFinish;\nvBrake = aBrake;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight;\nvarying float vFinish;\nvarying float vBrake;')
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        bool isPaint = abs(vFinish - 1.0) < 0.5;
        bool isGlass = abs(vFinish - 2.0) < 0.5;
        bool isMetal = abs(vFinish - 5.0) < 0.5;
        if (isPaint) roughnessFactor = 0.32;
        if (isGlass) roughnessFactor = 0.12;
        if (isMetal) { roughnessFactor = 0.3; metalnessFactor = 0.35; }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // The sky in the glass and the paint: more of it the flatter you look along them.
        float glance = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        float up = clamp((vec4(normal, 0.0) * viewMatrix).y * 0.5 + 0.5, 0.0, 1.0);
        vec3 sky = vec3(0.55, 0.68, 0.8) * (1.0 - uNight);
        if (isGlass) totalEmissiveRadiance += sky * (0.1 * up + 0.45 * glance);
        if (isPaint) totalEmissiveRadiance += sky * 0.16 * glance;
        if (abs(vFinish - 3.0) < 0.5) totalEmissiveRadiance += vColor * mix(0.12, 1.5, uNight);
        if (abs(vFinish - 4.0) < 0.5) totalEmissiveRadiance += vec3(1.0, 0.05, 0.03) * (0.5 * uNight + 1.1 * vBrake);
        if (abs(vFinish - 6.0) < 0.5) totalEmissiveRadiance += vColor * mix(0.25, 0.9, uNight);`,
      );
  };
  material.customProgramCacheKey = () => 'vehicle';
  return material;
}

/** The shared body with this mesh's own brake lamps; the big buffers are not copied. */
function withBrakes(kind: string, tier: number, room: number): THREE.BufferGeometry {
  const whole = vehicleGeometry(kind, tier);
  const geometry = new THREE.BufferGeometry();
  for (const name of Object.keys(whole.attributes)) geometry.setAttribute(name, whole.getAttribute(name));
  geometry.setAttribute('aBrake', new THREE.InstancedBufferAttribute(new Float32Array(room), 1).setUsage(THREE.DynamicDrawUsage));
  return geometry;
}

function instanced(kind: string, tier: number, room: number, material: THREE.Material): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(withBrakes(kind, tier, room), material, room);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(room * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  return mesh;
}

/** A single vehicle that is not part of the traffic: the player's car. */
export function singleVehicle(kind: string, colour: number, night: { value: number }): { mesh: THREE.InstancedMesh; setColour: (colour: number) => void; dispose: () => void } {
  const material = vehicleMaterial(night);
  const mesh = instanced(kind, 0, 1, material);
  mesh.setMatrixAt(0, new THREE.Matrix4());
  mesh.position.y = -ROAD_DROP;
  mesh.castShadow = true;
  const setColour = (next: number) => {
    mesh.setColorAt(0, new THREE.Color(next));
    mesh.instanceColor!.needsUpdate = true;
  };
  setColour(colour);
  return {
    mesh,
    setColour,
    dispose: () => {
      mesh.geometry.dispose();
      mesh.dispose();
      material.dispose();
    },
  };
}

/** The vehicles on the roads: one instanced mesh for each kind and level of detail that is in view. */
export class VehicleFleet {
  private readonly meshes = new Map<string, THREE.InstancedMesh>();
  private readonly material: THREE.MeshStandardMaterial;
  private readonly yaws = new Map<number, number>();
  private readonly frustum = new THREE.Frustum();
  private readonly ball = new THREE.Sphere(new THREE.Vector3(), EDGE);
  private readonly turn = new THREE.Quaternion();
  private readonly size = new THREE.Vector3();
  private readonly matrix = new THREE.Matrix4();
  private readonly colour = new THREE.Color();

  constructor(
    private readonly scene: THREE.Object3D,
    night: { value: number },
    private readonly shadows: boolean,
    private readonly preset: QualityPreset,
    private room: number,
  ) {
    this.material = vehicleMaterial(night);
  }

  /** `spare` widens the picture for vehicles that are not sorted again on every frame; `reach` is as far as they are drawn. */
  draw(poses: readonly VehiclePose[], camera: THREE.Camera, dt: number, spare = 0, reach = Infinity): void {
    this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const mesh of this.meshes.values()) mesh.count = 0;
    const ease = 1 - Math.exp(-Math.min(dt, 0.1) * 10);
    if (this.yaws.size > 4 * this.room) this.yaws.clear();
    for (const pose of poses) {
      // Turn gradually towards the road direction so corners are not a hard snap.
      const before = this.yaws.get(pose.id);
      const yaw = before === undefined ? pose.yaw : easeAngle(before, pose.yaw, ease);
      this.yaws.set(pose.id, yaw);
      this.ball.center.set(pose.x, pose.y, pose.z);
      const far = camera.position.distanceTo(this.ball.center);
      this.ball.radius = EDGE + (spare > 0 ? spare + far * STEP * 1.3 : 0);
      if (far > reach || !this.frustum.intersectsSphere(this.ball)) continue;
      const mesh = this.meshFor(pose.kind, vehicleTier(far, this.preset));
      const index = mesh.count;
      if (index >= this.room) continue;
      mesh.count = index + 1;
      // Grow in / shrink out (never exactly zero, which would make the matrix singular).
      const grow = Math.max(0.001, pose.grow);
      const drawn = vehicleSize(pose.kind);
      this.size.set((pose.width / drawn.width) * grow, (pose.height / drawn.height) * grow, (pose.length / drawn.length) * grow);
      this.ball.center.y -= ROAD_DROP;
      this.turn.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
      mesh.setMatrixAt(index, this.matrix.compose(this.ball.center, this.turn, this.size));
      mesh.setColorAt(index, this.colour.setHex(vehiclePaint(pose.kind, pose.id, pose.color)));
      mesh.geometry.getAttribute('aBrake').setX(index, pose.braking ? 1 : 0);
    }
    for (const mesh of this.meshes.values()) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
      mesh.geometry.getAttribute('aBrake').needsUpdate = true;
    }
  }

  /** Make room for this many of one kind. */
  reserve(count: number): void {
    if (count <= this.room) return;
    this.clear();
    this.room = Math.ceil(count * 1.5);
  }

  /** What was drawn last, for the tests and the developer panel. */
  counts(): { vehicles: number; vehiclesFull: number; vehicleTriangles: number } {
    let vehicles = 0;
    let vehiclesFull = 0;
    let vehicleTriangles = 0;
    for (const [key, mesh] of this.meshes) {
      vehicles += mesh.count;
      if (key.endsWith(':0')) vehiclesFull += mesh.count;
      vehicleTriangles += (mesh.count * mesh.geometry.getAttribute('position').count) / 3;
    }
    return { vehicles, vehiclesFull, vehicleTriangles };
  }

  dispose(): void {
    this.clear();
    this.material.dispose();
  }

  private clear(): void {
    for (const mesh of this.meshes.values()) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.meshes.clear();
  }

  private meshFor(kind: string, tier: number): THREE.InstancedMesh {
    const key = `${kind}:${tier}`;
    let mesh = this.meshes.get(key);
    if (!mesh) {
      mesh = instanced(kind, tier, this.room, this.material);
      mesh.count = 0;
      mesh.castShadow = this.shadows;
      this.meshes.set(key, mesh);
      this.scene.add(mesh);
    }
    return mesh;
  }
}

/** The cars in the car parks. They stand still, so they are only sorted again when the camera has moved some way. */
export class ParkedCars {
  private readonly fleet: VehicleFleet;
  private cars: readonly ParkedCar[] = [];
  private dirty = true;
  private readonly seenAt = new THREE.Vector3();
  private readonly seenTurn = new THREE.Quaternion();
  private readonly seenLens = new THREE.Matrix4();

  constructor(scene: THREE.Object3D, night: { value: number }, shadows: boolean, private readonly preset: QualityPreset) {
    this.fleet = new VehicleFleet(scene, night, shadows, preset, 64);
  }

  set(cars: readonly ParkedCar[]): void {
    this.cars = cars;
    this.fleet.reserve(cars.length);
    this.dirty = true;
  }

  /** True when the picture changed. `distance` is how far the camera is from what it looks at. */
  update(camera: THREE.PerspectiveCamera, distance: number): boolean {
    const step = Math.max(distance, 20) * STEP;
    const same = camera.position.distanceTo(this.seenAt) < step && camera.quaternion.angleTo(this.seenTurn) < STEP && camera.projectionMatrix.equals(this.seenLens);
    if (!this.dirty && same) return false;
    this.dirty = false;
    this.seenAt.copy(camera.position);
    this.seenTurn.copy(camera.quaternion);
    this.seenLens.copy(camera.projectionMatrix);
    camera.updateMatrixWorld();
    this.fleet.draw(this.cars, camera, 1, step, LOOK.detail[this.preset].parked);
    return true;
  }

  counts(): { parked: number } {
    return { parked: this.fleet.counts().vehicles };
  }

  dispose(): void {
    this.fleet.dispose();
  }
}
