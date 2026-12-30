import * as THREE from 'three';
import data from '../data/fun.json';
import type { TerrainWorld } from '../engine/world';
import { Animals, type AnimalNews } from './animals';
import { isCalm } from '../engine/calm';
import type { Act } from './crew';
import { Crews } from './crews';
import { Life, type TripKind } from './life';
import { Stage } from './stage';
import { Surprises } from './surprises';

/**
 * The fun layer: small figures that change nothing in the city. It is loaded after the game has started, so
 * the first download does not wait for it.
 */
export interface FunHost {
  t: (key: string, vars?: Record<string, unknown>) => string;
  sound: (name: 'poke' | 'purr' | 'bleat') => void;
  animal: (news: AnimalNews) => void;
}
/** What the scene tells the layer each frame. */
export interface FunView {
  dt: number;
  /** Real seconds since the scene began. */
  time: number;
  /** The camera's middle, in cells. */
  x: number;
  z: number;
  zoom: number;
  minute: number;
  day: number;
  /** False while the game is paused. */
  running: boolean;
  /** Low graphics: fewer at once. */
  low: boolean;
  /** False with Reduced motion: everybody stands still, and only answers a click. */
  motion: boolean;
  /** False while walking or driving. */
  on: boolean;
  /** Photo mode: the cat and the goat can be seen while the game is paused, but not clicked. */
  photo: boolean;
  camera: THREE.Camera;
  width: number;
  height: number;
  /** Scene position of a point given in cells. */
  place: (x: number, z: number, out: THREE.Vector3) => void;
}
export interface FunFrame extends FunView {
  /** No fire and no disaster: jokes are allowed. */
  calm: boolean;
  /** Figures are a little larger than life from far away, like the cars and the people. */
  size: number;
}
export type Fun = ReturnType<typeof createFun>;

export function createFun(world: TerrainWorld, host: FunHost, scene: THREE.Scene, mount: HTMLElement, shadows: boolean) {
  const stage = new Stage(scene, mount, shadows);
  const crews = new Crews(world, host);
  const life = new Life(world);
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  /** The top of whatever stands at this point: only asked for a cat on a roof, once for each place. */
  const topAt = (x: number, z: number): number | null => {
    ray.set(new THREE.Vector3(x, 500, z), down);
    const solid: THREE.Object3D[] = [];
    scene.traverseVisible((item) => {
      const mesh = item as THREE.Mesh;
      if (mesh.isMesh && !stage.owns(mesh) && !Array.isArray(mesh.material) && !mesh.material.transparent) solid.push(mesh);
    });
    return ray.intersectObjects(solid, false)[0]?.point.y ?? null;
  };
  /** Is this point of the map free of bars, cards and warnings? */
  const open = (x: number, y: number): boolean => {
    const box = mount.getBoundingClientRect();
    const hit = document.elementFromPoint?.(box.left + x, box.top + y);
    return !hit || mount.contains(hit);
  };
  const animals = new Animals(world, host, topAt, open);
  const surprises = new Surprises(world, host);
  let last: FunFrame | null = null;
  return {
    /** Returns true when the picture changed. */
    update(view: FunView): boolean {
      stage.begin();
      const calm = isCalm(world);
      animals.tick(view, calm);
      if (view.on && view.zoom <= data.maxZoom) {
        last = { ...view, calm, size: 1 + (data.farScale - 1) * Math.min(1, view.zoom / data.maxZoom) };
        crews.update(stage, last);
        life.update(stage, last);
        animals.update(stage, last);
        surprises.update(stage, last);
      }
      return stage.end(view.camera, view.width, view.height);
    },
    /** A click at this point of the screen: true when it hit one of the figures. */
    click: (x: number, y: number, camera: THREE.Camera, width: number, height: number) => stage.click(x, y, camera, width, height),
    /** Money or approval changed at this tile. */
    float: (text: string, good: boolean, x: number, z: number) => life.float(text, good, x, z),
    dispose: () => stage.dispose(),
    // For browser tests.
    look: () => ({ shapes: stage.shapes(), crews: crews.list(), life: life.list(), animals: animals.list(), surprises: surprises.list(), spots: last ? stage.spots(last.camera, last.width, last.height) : [] }),
    send: (kind: TripKind) => (last ? life.send(kind, last) : false),
    perform: (id: string, act: Act) => crews.perform(id, act, last?.time ?? 0),
  };
}
