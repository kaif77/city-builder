import * as THREE from 'three';
import data from '../data/animals.json';
import { CAT, GOAT, cityMiddle, clickGoat, findCat, hasBell, straightRoad, tickAnimals, type AnimalEvent, type AnimalSpot, type GoatOut } from '../engine/animals';
import type { TerrainWorld } from '../engine/world';
import { hash01 } from '../render/hash01';
import { pick } from './crew';
import type { FunFrame, FunHost, FunView } from './index';
import { resting, type Stage } from './stage';

/** What the game is told, so it can write the news, pay the prize and open the album (cat-and-goat.md). */
export type AnimalNews =
  | AnimalEvent
  | { kind: 'cat'; place: string; fresh: boolean; bell: boolean }
  | { kind: 'caught'; prize: number };

const FUR = 0xe08a3c;
const STRIPE = 0xb9642a;
const WHITE = 0xfaf6ee;
const DARK = 0x2a2a2a;
const PINK = 0xf2a0a0;
const GOLD = 0xffd24a;
const HIGH = new Set(['roof', 'chimney', 'busShelter', 'shelter']);

interface Shown {
  /** The spot being drawn; it changes only while nothing can be seen. */
  spot: AnimalSpot | null;
  y: number | null;
  /** 0 hidden, 1 there. */
  size: number;
}

/** The city cat and Biscuit the goat: where they are drawn, and what a click on them does. */
export class Animals {
  private readonly cat: Shown = { spot: null, y: null, size: 0 };
  private readonly goat: Shown = { spot: null, y: null, size: 0 };
  private stretchFrom = -99;
  private hopFrom = -99;
  private hopStart: { x: number; y: number; z: number } | null = null;
  private bubble: { text: string; until: number; on: 'cat' | 'goat' } | null = null;
  private owed = 0;
  private strokes = 0;
  private readonly point = new THREE.Vector3();

  constructor(
    private readonly world: TerrainWorld,
    private readonly host: FunHost,
    /** The height of whatever is drawn at this point of the scene. */
    private readonly topAt: (x: number, z: number) => number | null,
    /** Nothing of the screen's bars or cards lies over this point. */
    private readonly open: (x: number, y: number) => boolean,
  ) {}

  /** The clocks: real seconds, only while the game runs, also when nobody looks. */
  tick(view: FunView, calm: boolean): void {
    if (!view.running) return;
    this.owed += view.dt;
    if (this.owed < 0.25) return;
    for (const event of tickAnimals(this.world, this.owed, view.day, calm)) this.host.animal(event);
    this.owed = 0;
  }

  /** Move `shown` towards the wanted spot: small at the old place first, then up at the new one. */
  private follow(shown: Shown, wanted: AnimalSpot | null, visible: boolean, frame: FunFrame): boolean {
    const same = wanted !== null && shown.spot !== null && wanted.kind === shown.spot.kind && wanted.x === shown.spot.x && wanted.z === shown.spot.z;
    const step = frame.dt / data.fadeSeconds;
    shown.size = Math.min(1, Math.max(0, shown.size + (visible && same ? step : -step)));
    if (!same && shown.size === 0) {
      shown.spot = wanted ? { ...wanted } : null;
      shown.y = null;
    }
    return shown.size > 0 && shown.spot !== null;
  }

  private stand(shown: Shown, frame: FunFrame): { x: number; y: number; z: number } | null {
    const { spot } = shown;
    if (!spot || Math.hypot(spot.x - frame.x, spot.z - frame.z) > data.cat.nearCells + frame.zoom / 4) return null;
    frame.place(spot.x, spot.z, this.point);
    const { x, y, z } = this.point;
    if (!HIGH.has(spot.kind)) return { x, y, z };
    if (shown.y === null) {
      // The highest point near the middle: the ridge of a roof, or a chimney. Looked up once for each place.
      let best: { x: number; y: number; z: number } | null = null;
      const reach = spot.kind === 'roof' ? 0 : this.world.cellMeters * 0.35;
      for (const dx of reach ? [-1, -0.5, 0, 0.5, 1] : [0]) for (const dz of reach ? [-1, -0.5, 0, 0.5, 1] : [0]) {
        const top = this.topAt(x + dx * reach, z + dz * reach);
        if (top !== null && (!best || top > best.y + 0.05)) best = { x: x + dx * reach, y: top, z: z + dz * reach };
      }
      shown.y = best?.y ?? y;
      if (best) {
        spot.x += (best.x - x) / this.world.cellMeters;
        spot.z += (best.z - z) / this.world.cellMeters;
        this.moved.set(shown, { x: spot.x, z: spot.z });
      }
      return best ?? { x, y, z };
    }
    return { x, y: shown.y, z };
  }
  private readonly moved = new Map<Shown, { x: number; z: number }>();

  update(stage: Stage, frame: FunFrame): void {
    const state = this.world.animals;
    // Hidden while paused, except for a photo; never out in a fire or a disaster.
    const out = state.on && frame.calm && (frame.running || frame.photo);
    const click = out && !frame.photo;
    const goat = state.goat;
    if (this.follow(this.goat, this.settled(this.goat, goat), out && goat !== null, frame)) this.drawGoat(stage, frame, goat, click);
    if (this.follow(this.cat, this.settled(this.cat, state.spot), out && !goat?.cat, frame)) {
      const at = this.stand(this.cat, frame);
      if (at) this.drawCat(stage, frame, at, this.cat.size, this.cat.spot!.kind, click);
    }
  }

  /** The wanted spot, moved to the exact point that was found for it on the roof. */
  private settled(shown: Shown, wanted: AnimalSpot | null): AnimalSpot | null {
    const moved = this.moved.get(shown);
    if (!wanted || !moved || !shown.spot) return wanted;
    if (wanted.id !== shown.spot.id || wanted.kind !== shown.spot.kind) {
      this.moved.delete(shown);
      return wanted;
    }
    return { ...wanted, ...moved };
  }

  private say(on: 'cat' | 'goat', key: string, frame: FunFrame): void {
    this.bubble = { text: this.host.t(key, { cat: this.world.animals.name ?? this.host.t('fun.cat.that') }), until: frame.time + 3.5, on };
  }
  private speak(stage: Stage, on: 'cat' | 'goat', frame: FunFrame, x: number, y: number, z: number): void {
    if (this.bubble?.on === on && frame.time < this.bubble.until) stage.say({ text: this.bubble.text, x, y, z });
  }

  private stroke(frame: FunFrame): void {
    const found = findCat(this.world);
    if (!found) return;
    this.strokes += 1;
    this.stretchFrom = frame.time;
    this.host.sound('purr');
    this.say('cat', `fun.cat.purr.${pick(this.strokes * 13, 5)}`, frame);
    this.host.animal({ kind: 'cat', place: found.kind, fresh: found.fresh, bell: found.bell });
  }

  private drawCat(stage: Stage, frame: FunFrame, at: { x: number; y: number; z: number }, grown: number, kind: string, click: boolean): void {
    const { motion } = frame;
    const size = frame.size * grown * 1.5;
    const since = frame.time - this.stretchFrom;
    const stretching = since < CAT.stretchSeconds;
    const time = stretching ? frame.time : resting(frame.time);
    const breath = motion ? Math.sin(time * 1.8) * 0.02 : 0;
    const river = kind === 'river';
    const cellX = Math.floor(this.cat.spot?.x ?? 0) + 0.5;
    const cellZ = Math.floor(this.cat.spot?.z ?? 0) + 0.5;
    const toWater = Math.atan2((this.cat.spot?.x ?? 0) - cellX, (this.cat.spot?.z ?? 0) - cellZ);
    stage.at(at.x, at.y, at.z, river ? toWater : 0.7, size);
    const tail = motion ? Math.sin(time * 1.3) * 0.25 : 0;
    if (stretching) {
      // Front paws forward, the rest of the cat in the air.
      stage.put('ball', 0, 0.3, -0.05, 0.26, 0.26, 0.62, FUR, 0.45);
      stage.put('box', 0, 0.62, -0.36, 0.06, 0.5, 0.06, FUR, 0, tail);
      for (const side of [-0.09, 0.09]) {
        stage.put('box', side, 0.05, 0.36, 0.07, 0.07, 0.34, side > 0 ? WHITE : FUR);
        stage.put('box', side, 0.19, -0.24, 0.07, 0.38, 0.08, FUR);
      }
      this.head(stage, 0, 0.26, 0.34, true);
    } else if (river) {
      stage.put('ball', 0, 0.26, 0, 0.3, 0.5 + breath, 0.34, FUR);
      stage.put('box', 0, 0.28, -0.16, 0.2, 0.05, 0.05, STRIPE);
      for (const side of [-0.07, 0.07]) stage.put('box', side, 0.1, 0.14, 0.07, 0.2, 0.09, side > 0 ? WHITE : FUR);
      stage.put('box', 0.16, 0.05, -0.22, 0.34, 0.06, 0.06, FUR, 0, 0, false, tail);
      this.head(stage, 0, 0.6, 0.06, true);
    } else {
      stage.put('ball', 0, 0.15, 0, 0.62, 0.3 + breath, 0.44, FUR);
      for (const x of [-0.12, 0.02]) stage.put('box', x, 0.29 + breath / 2, 0, 0.05, 0.03, 0.26, STRIPE);
      stage.put('box', -0.12, 0.06, 0.24, 0.42, 0.07, 0.07, FUR, 0, 0, false, tail * 0.4);
      stage.put('box', 0.2, 0.05, 0.24, 0.14, 0.07, 0.1, WHITE);
      this.head(stage, 0.27, 0.19, 0.1, false);
    }
    if (hasBell(this.world.animals)) stage.put('ball', stretching || river ? 0 : 0.3, river && !stretching ? 0.46 : 0.12, stretching ? 0.44 : 0.2, 0.09, 0.09, 0.09, GOLD);
    if (stretching) {
      const up = motion ? since * 0.12 : 0.2;
      for (const side of [-0.06, 0.06]) stage.put('ball', side, 1 + up, 0, 0.16, 0.16, 0.08, 0xe2574c);
      stage.put('box', 0, 0.94 + up, 0, 0.13, 0.13, 0.07, 0xe2574c, 0, Math.PI / 4);
    }
    if (river) {
      // The fish knows.
      const jump = motion ? Math.max(0, Math.sin(time * 0.9)) : 0.4;
      stage.put('ball', 0.1, jump * 0.5 - 0.25, 1.3, 0.12, 0.14, 0.34, 0x5f9fc8, -0.6 + jump);
    } else if (this.world.weather?.state === 'snow' && !HIGH.has(kind)) {
      for (let i = 0; i < 7; i += 1) stage.put('ball', i % 2 ? 0.08 : -0.08, 0.02, -0.5 - i * 0.3, 0.09, 0.03, 0.11, 0x8a9bb0);
    }
    if (click) stage.clickable(at.x, at.y + 0.3 * size, at.z, () => this.stroke(frame), CAT.reach);
    this.speak(stage, 'cat', frame, at.x, at.y + 1.7 * size, at.z);
  }

  private head(stage: Stage, x: number, y: number, z: number, awake: boolean): void {
    stage.put('ball', x, y, z, 0.26, 0.24, 0.24, FUR);
    for (const side of [-1, 1]) {
      stage.put('box', x + side * 0.08, y + 0.12, z, 0.07, 0.1, 0.04, STRIPE, 0, side * -0.3);
      stage.put('box', x + side * 0.05, y + 0.02, z + 0.12, 0.035, awake ? 0.045 : 0.012, 0.02, DARK);
    }
    stage.put('ball', x, y - 0.04, z + 0.12, 0.1, 0.07, 0.04, WHITE);
    stage.put('ball', x, y - 0.015, z + 0.14, 0.03, 0.025, 0.02, PINK);
  }

  private drawGoat(stage: Stage, frame: FunFrame, goat: GoatOut | null, click: boolean): void {
    const shown = this.goat;
    const spot = shown.spot!;
    const stand = this.stand(shown, frame);
    if (!stand) return;
    const { motion, time } = frame;
    const size = frame.size * shown.size * 1.25;
    // A hop goes in an arch; with Reduced motion it is simply there.
    const u = motion && this.hopStart ? Math.min(1, (time - this.hopFrom) / GOAT.hopSeconds) : 1;
    const from = this.hopStart ?? stand;
    const at = { x: from.x + (stand.x - from.x) * u, y: from.y + (stand.y - from.y) * u + Math.sin(Math.PI * u) * 5, z: from.z + (stand.z - from.z) * u };
    const run = spot.kind === 'queue' ? straightRoad(this.world, Math.floor(spot.x), Math.floor(spot.z)) : null;
    if (run && u === 1) this.queue(stage, frame, spot, run, shown.size);
    const yaw = u < 1 ? Math.atan2(stand.x - from.x, stand.z - from.z) : run ? (run === 'x' ? Math.PI / 2 : 0) : 0.9;
    stage.at(at.x, at.y, at.z, yaw, size);
    const step = u < 1 ? 0.8 : 0;
    const chew = motion ? Math.sin(resting(time) * 5) * 0.03 : 0;
    stage.put('ball', 0, 0.78, 0, 0.56, 0.56, 1.05, 0xf1ebdf);
    stage.put('ball', 0.12, 0.9, -0.2, 0.36, 0.36, 0.4, 0x9b7a5a);
    for (const [x, z, way] of [[-0.17, 0.3, 1], [0.17, 0.3, 1], [-0.17, -0.3, -1], [0.17, -0.3, -1]]) stage.put('box', x, 0.62, z, 0.11, 0.62, 0.11, 0xd9d0c0, -step * way, 0, true);
    stage.put('box', 0, 1.02, -0.52, 0.1, 0.2, 0.08, 0xf1ebdf, -0.6);
    stage.put('box', 0, 1.05, 0.5, 0.2, 0.42, 0.2, 0xf1ebdf, 0.5);
    stage.put('ball', 0, 1.3, 0.66, 0.28, 0.28, 0.44, 0xf1ebdf);
    stage.put('box', 0, 1.08 + chew, 0.8, 0.07, 0.2, 0.05, 0xcfc5b2);
    for (const side of [-1, 1]) {
      stage.put('box', side * 0.08, 1.5, 0.56, 0.05, 0.26, 0.05, 0x8a7f70, -0.5);
      stage.put('box', side * 0.2, 1.34, 0.56, 0.2, 0.06, 0.1, 0xd9b9a0, 0, side * -0.4);
      stage.put('ball', side * 0.11, 1.35, 0.78, 0.05, 0.06, 0.05, DARK);
    }
    stage.put('box', 0, 0.98, 0.52, 0.26, 0.05, 0.26, 0xc23b3b);
    stage.put('ball', 0, 0.9, 0.66, 0.1, 0.1, 0.1, GOLD);
    if (spot.kind === 'flowers' && u === 1) {
      for (const side of [-1, 1]) stage.put('ball', side * 0.1, 1.2 + chew, 0.92, 0.1, 0.1, 0.08, side > 0 ? 0xf07fb0 : 0xffd24a);
      for (let i = 0; i < 6; i += 1) stage.put('ball', Math.cos(i * 1.1) * 0.9, 0.04, 0.6 + Math.sin(i * 1.7) * 0.8, 0.1, 0.05, 0.1, i % 2 ? 0xf07fb0 : 0xfaf6ee);
    }
    if (click && goat && u === 1) stage.clickable(at.x, at.y + 0.9 * size, at.z, () => this.chase(stand, frame), GOAT.reach);
    this.speak(stage, 'goat', frame, at.x, at.y + 2.3 * size, at.z);
    if (goat?.cat) this.drawCat(stage, frame, { x: at.x, y: at.y + 1.02 * size, z: at.z }, shown.size, 'goat', click && u === 1);
  }

  /** A queue of cars that is only there to be seen: the real traffic does not know. */
  private queue(stage: Stage, frame: FunFrame, spot: AnimalSpot, run: 'x' | 'z', grown: number): void {
    const [dx, dz] = run === 'x' ? [1, 0] : [0, 1];
    const metres = this.world.cellMeters;
    for (let i = 0; i < GOAT.queueCars; i += 1) {
      const back = (4.5 + i * 6) / metres;
      const x = spot.x - dx * back;
      const z = spot.z - dz * back;
      if (!this.world.roadCells.has(this.world.cellIndex(Math.floor(x), Math.floor(z)))) return;
      frame.place(x, z, this.point);
      stage.at(this.point.x, this.point.y, this.point.z, run === 'x' ? Math.PI / 2 : 0, grown * Math.min(1.3, frame.size));
      const color = [0x4f7fb5, 0xd9a441, 0x6fa37a][i % 3];
      stage.put('box', 0, 0.6, 0, 1.7, 0.6, 3.9, color);
      stage.put('box', 0, 1.1, -0.2, 1.5, 0.55, 2, 0xdfe8ec);
      stage.put('box', 0, 1.42, -0.2, 1.5, 0.1, 2, color);
      for (const [wx, wz] of [[-0.8, 1.2], [0.8, 1.2], [-0.8, -1.2], [0.8, -1.2]]) stage.put('ball', wx, 0.32, wz, 0.3, 0.64, 0.64, DARK);
    }
  }

  private chase(from: { x: number; y: number; z: number }, frame: FunFrame): void {
    const { goat } = this.world.animals;
    if (!goat) return;
    this.host.sound('bleat');
    const { caught, prize } = clickGoat(this.world, frame.day);
    if (caught) {
      this.host.animal({ kind: 'caught', prize });
      return;
    }
    this.say('goat', `fun.goat.hop.${pick(goat.clicks * 7 + Math.floor(goat.left), 4)}`, frame);
    const next = this.visibleSpot(goat, frame);
    Object.assign(goat, { id: undefined, kind: 'grass' }, next);
    // It lands at once in the rules; only the picture takes the arch.
    this.goat.spot = { ...goat };
    this.goat.y = null;
    this.moved.delete(this.goat);
    this.hopStart = from;
    this.hopFrom = frame.time;
  }

  /** Free ground a few tiles away and well inside the picture, clear of the bars and cards. */
  private visibleSpot(goat: GoatOut, frame: FunFrame): { x: number; z: number } {
    const { world } = this;
    let best = { x: goat.x, z: goat.z };
    let most = -Infinity;
    for (let i = 0; i < 120; i += 1) {
      const angle = i * 2.4;
      const away = GOAT.hopFrom + ((GOAT.hopTo - GOAT.hopFrom) * (i % 8)) / 7;
      const x = Math.floor(goat.x + Math.cos(angle) * away);
      const z = Math.floor(goat.z + Math.sin(angle) * away);
      if (!world.inBounds(x, z) || world.isWater(x, z) || world.occupantAt(x, z)) continue;
      frame.place(x + 0.5, z + 0.5, this.point);
      this.point.project(frame.camera);
      // In front of a building is better than behind one, and the middle of the screen better than its edge.
      const inside = Math.abs(this.point.x) < 0.8 && Math.abs(this.point.y) < 0.6 && [0, 40].every((up) => this.open(((this.point.x + 1) / 2) * frame.width, ((1 - this.point.y) / 2) * frame.height - up));
      const hidden = [1, 2].some((n) => world.occupantAt(x + n, z + n));
      const score = (inside ? 10 : -Math.hypot(this.point.x, this.point.y + 0.15)) - (hidden ? 4 : 0) + hash01(goat.clicks * 91 + i);
      if (score > most) [most, best] = [score, { x: x + 0.5, z: z + 0.5 }];
    }
    return best;
  }

  /** For browser tests. */
  list() {
    const state = this.world.animals;
    return { cat: this.cat.size, goat: this.goat.size, spot: this.cat.spot, goatSpot: this.goat.spot, middle: cityMiddle(this.world), state };
  }
}
