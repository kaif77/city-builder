import * as THREE from 'three';
import exploreData from '../data/explore.json';
import { PEOPLE, crowdSize, createCrowd, stepCrowd } from '../engine/crowd';
import type { TerrainWorld } from '../engine/world';

/** The people of `engine/crowd.ts`, drawn as four instanced shapes: four draw calls for the whole street. */

const LOOKS = exploreData.walk.looks;

export interface CrowdFrame {
  dt: number;
  /** The camera's middle, in cells, and its distance. */
  x: number;
  z: number;
  zoom: number;
  daylight: number;
  /** False with Reduced motion, on Low graphics, and while walking or driving (which has its own people). */
  on: boolean;
  /** Scene position of a point given in cells. */
  place: (x: number, z: number, out: THREE.Vector3) => void;
}

export class CrowdMesh {
  private readonly sim = createCrowd();
  private readonly material = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  private readonly body: THREE.InstancedMesh;
  private readonly head: THREE.InstancedMesh;
  private readonly legs: THREE.InstancedMesh;
  private time = 0;

  constructor(
    private readonly scene: THREE.Scene,
    shadows: boolean,
  ) {
    const make = (geometry: THREE.BufferGeometry, count: number) => {
      const mesh = new THREE.InstancedMesh(geometry, this.material, count);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.castShadow = shadows;
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    };
    this.body = make(new THREE.BoxGeometry(0.56, 0.66, 0.3).translate(0, 1.17, 0), PEOPLE.max);
    this.head = make(new THREE.SphereGeometry(0.16, 8, 6).translate(0, 1.66, 0), PEOPLE.max);
    // A leg hangs from the hip, so turning it swings the foot.
    this.legs = make(new THREE.BoxGeometry(0.2, 0.86, 0.22).translate(0, -0.43, 0), PEOPLE.max * 2);
  }

  /** Returns true when anybody moved. */
  update(world: TerrainWorld, frame: CrowdFrame): boolean {
    const had = this.body.count;
    const count = frame.on ? crowdSize(world.population, frame.zoom, frame.daylight) : 0;
    if (count === 0) {
      this.sim.walkers = [];
      this.body.count = this.head.count = this.legs.count = 0;
      return had > 0;
    }
    this.time += frame.dt;
    const radius = Math.max(PEOPLE.minRadiusCells, (frame.zoom * PEOPLE.radiusPerZoom) / world.cellMeters);
    stepCrowd(this.sim, world, frame.dt, { x: frame.x, z: frame.z, radius, count });
    // A little larger than life from far away, the way the cars are, or nobody would see them.
    const grow = 1 + (PEOPLE.farScale - 1) * Math.min(1, frame.zoom / PEOPLE.maxZoom);
    const at = new THREE.Vector3();
    const hip = new THREE.Vector3();
    const size = new THREE.Vector3().setScalar(grow);
    const face = new THREE.Quaternion();
    const swing = new THREE.Quaternion();
    const sideways = new THREE.Vector3(1, 0, 0);
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    this.sim.walkers.forEach((walker, i) => {
      const look = LOOKS[walker.look % LOOKS.length];
      const step = Math.sin(this.time * walker.speed * PEOPLE.stepsPerMeter * Math.PI + walker.look);
      frame.place(walker.px, walker.pz, at);
      face.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, walker.yaw);
      matrix.compose(at, face, size);
      this.body.setMatrixAt(i, matrix);
      this.head.setMatrixAt(i, matrix);
      this.body.setColorAt(i, color.setHex(look.shirt));
      this.head.setColorAt(i, color.setHex(look.skin));
      for (const leg of [0, 1]) {
        const side = leg === 0 ? -1 : 1;
        hip.set(side * 0.13, 0.86, 0).multiplyScalar(grow).applyQuaternion(face).add(at);
        swing.setFromAxisAngle(sideways, step * side * 0.5).premultiply(face);
        matrix.compose(hip, swing, size);
        this.legs.setMatrixAt(i * 2 + leg, matrix);
        this.legs.setColorAt(i * 2 + leg, color.setHex(look.trousers));
      }
    });
    const people = this.sim.walkers.length;
    this.body.count = this.head.count = people;
    this.legs.count = people * 2;
    for (const mesh of [this.body, this.head, this.legs]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    return people > 0 || had > 0;
  }

  count(): number {
    return this.body.count;
  }

  dispose(): void {
    for (const mesh of [this.body, this.head, this.legs]) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.material.dispose();
  }
}
