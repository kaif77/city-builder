import type * as THREE from 'three';
import type { i18n as I18n } from 'i18next';
import data from '../data/fun.json';
import type { TerrainWorld } from '../engine/world';
import { isCalm } from './crew';
import type { Act } from './crew';
import { Crews } from './crews';
import questions from './decisions.en.json';
import texts from './en.json';
import { Life, type TripKind } from './life';
import { Stage } from './stage';

/**
 * The fun layer: small figures that change nothing in the city. It is loaded after the game has started, so
 * the first download does not wait for it.
 */
export interface FunHost {
  t: (key: string, vars?: Record<string, unknown>) => string;
  sound: (name: 'poke') => void;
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

export function addFunTexts(i18n: I18n): void {
  if (!i18n.exists('fun.crew.poke.1')) i18n.addResourceBundle('en', 'translation', { ...texts, decision: questions }, true, false);
}

export function createFun(world: TerrainWorld, host: FunHost, scene: THREE.Scene, mount: HTMLElement, shadows: boolean) {
  const stage = new Stage(scene, mount, shadows);
  const crews = new Crews(world, host);
  const life = new Life(world);
  let last: FunFrame | null = null;
  return {
    /** Returns true when the picture changed. */
    update(view: FunView): boolean {
      stage.begin();
      if (view.on && view.zoom <= data.maxZoom) {
        last = { ...view, calm: isCalm(world), size: 1 + (data.farScale - 1) * Math.min(1, view.zoom / data.maxZoom) };
        crews.update(stage, last);
        life.update(stage, last);
      }
      return stage.end(view.camera, view.width, view.height);
    },
    /** A click at this point of the screen: true when it hit one of the figures. */
    click: (x: number, y: number, camera: THREE.Camera, width: number, height: number) => stage.click(x, y, camera, width, height),
    /** Money or approval changed at this tile. */
    float: (text: string, good: boolean, x: number, z: number) => life.float(text, good, x, z),
    dispose: () => stage.dispose(),
    // For browser tests.
    look: () => ({ shapes: stage.shapes(), crews: crews.list(), life: life.list(), spots: last ? stage.spots(last.camera, last.width, last.height) : [] }),
    send: (kind: TripKind) => (last ? life.send(kind, last) : false),
    perform: (id: string, act: Act) => crews.perform(id, act, last?.time ?? 0),
  };
}
