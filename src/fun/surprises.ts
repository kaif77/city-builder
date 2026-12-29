import * as THREE from 'three';
import data from '../data/surprises.json';
import { cityMiddle, straightRoad } from '../engine/animals';
import { bigNow, coneSize, doorOpen, garyDays, garyRing, pigeonLoot, statueMood, statueOf } from '../engine/surprises';
import type { TerrainWorld } from '../engine/world';
import { drawnHeight } from '../render/cityModels';
import { pick } from './crew';
import type { FunFrame, FunHost } from './index';
import { SKINS, drawPerson, type Hat, type Pose } from './person';
import { resting, type Stage } from './stage';

const ORANGE = 0xf0762c;
const WHITE = 0xfaf6ee;
const DARK = 0x2a2a2a;
const GREY = 0x8d97a5;
const SOUP = 0x7fae4a;
const VISITORS: Hat[] = ['dino', 'pirate', 'gold', 'helmet', 'pink'];
/** The top of the statue's hat, in metres above the tile. */
const HAT_TOP = 3.95;
/** A road lies a little above the ground beside it. */
const ROAD_TOP = 0.22;

/** The running jokes as they stand on the map: Gary, the pothole, the cone, the pigeon, the door and the day everything meets. */
export class Surprises {
  private readonly point = new THREE.Vector3();
  private bubble: { text: string; until: number; at: string } | null = null;
  private pokes = 0;
  private tiny: { id: string; boxes: Array<[number, number, number, number, number, number]> } | null = null;
  private seen: string[] = [];

  constructor(
    private readonly world: TerrainWorld,
    private readonly host: FunHost,
  ) {}

  private put(frame: FunFrame, x: number, z: number): THREE.Vector3 | null {
    if (Math.hypot(x - frame.x, z - frame.z) > data.nearCells + frame.zoom / 4) return null;
    frame.place(x, z, this.point);
    return this.point.clone();
  }

  /** Something that answers when it is clicked. */
  private answer(stage: Stage, frame: FunFrame, at: THREE.Vector3, id: string, up: number, key: string, lines: number, reach = 3): void {
    this.seen.push(id);
    if (!frame.photo) stage.clickable(at.x, at.y + up / 2, at.z, () => {
      this.pokes += 1;
      this.host.sound('poke');
      this.bubble = { at: id, until: frame.time + 4, text: this.host.t(lines ? `${key}.${pick(this.pokes * 17, lines)}` : key, { day: garyDays(this.world.surprises, frame.day) }) };
    }, reach);
    if (this.bubble?.at === id && frame.time < this.bubble.until) stage.say({ text: this.bubble.text, x: at.x, y: at.y + up + 0.8, z: at.z });
  }

  update(stage: Stage, frame: FunFrame): void {
    this.seen = [];
    const state = this.world.surprises;
    const big = frame.calm && bigNow(this.world, frame.day);
    this.statue(stage, frame, state.on && frame.calm && !big);
    if (!state.on || !frame.calm) return;
    if (big) this.big(stage, frame);
    else this.gary(stage, frame);
    this.pothole(stage, frame);
    this.door(stage, frame);
    this.tinyCity(stage, frame);
  }

  /** Flowers for a happy city, a pigeon for a sad one. The cone goes on the hat, and the pigeon on the cone. */
  private statue(stage: Stage, frame: FunFrame, jokes: boolean): void {
    const statue = statueOf(this.world);
    const at = statue && this.put(frame, statue.x + 0.5, statue.z + 0.5);
    if (!at) return;
    const mood = statueMood(this.world);
    stage.at(at.x, at.y, at.z);
    if (mood === 'polished') for (let i = 0; i < 10; i += 1) {
      const a = i * 0.63;
      stage.put('box', Math.cos(a) * 2.6, 0.2, Math.sin(a) * 2.6, 0.06, 0.4, 0.06, 0x4d8a4a);
      stage.put('ball', Math.cos(a) * 2.6, 0.45, Math.sin(a) * 2.6, 0.32, 0.26, 0.32, [0xf07fb0, WHITE, 0xffd24a][i % 3]);
    }
    const size = jokes ? coneSize(this.world.surprises) * 0.45 + 0.35 : 0;
    const cone = jokes && coneSize(this.world.surprises) > 0;
    if (cone) this.cone(stage, 0, HAT_TOP, 0, size);
    const loot = jokes ? pigeonLoot(this.world.surprises) : 0;
    if (mood === 'pigeon') this.pigeon(stage, frame, at, 0, HAT_TOP + (cone ? size * 1.45 : 0), 0, loot);
    else if (loot) this.pigeon(stage, frame, at, -2.4, 0, 2.7, loot);
  }

  private cone(stage: Stage, x: number, y: number, z: number, size: number): void {
    stage.put('box', x, y + 0.04 * size, z, size, 0.08 * size, size, ORANGE);
    for (let i = 0; i < 5; i += 1) stage.put('ball', x, y + (0.2 + i * 0.28) * size, z, (0.72 - i * 0.14) * size, 0.42 * size, (0.72 - i * 0.14) * size, i % 2 ? WHITE : ORANGE);
  }

  /** One pigeon, with whatever it stole last: a sandwich, a hat, a picnic table. */
  private pigeon(stage: Stage, frame: FunFrame, at: THREE.Vector3, x: number, y: number, z: number, loot: number, cone = false): void {
    const nod = frame.motion ? Math.max(0, Math.sin(resting(frame.time) * 3)) * 0.06 : 0;
    stage.at(at.x + x, at.y + y, at.z + z, 0.3, 1.2);
    stage.put('ball', 0, 0.3, 0, 0.34, 0.34, 0.56, GREY);
    stage.put('box', 0, 0.3, -0.34, 0.2, 0.05, 0.26, 0x6b7482, 0.3);
    stage.put('ball', 0, 0.42, 0.18, 0.22, 0.26, 0.2, 0x5f8f86);
    stage.put('ball', 0, 0.6 - nod, 0.22 + nod, 0.2, 0.2, 0.2, GREY);
    stage.put('box', 0, 0.58 - nod, 0.36 + nod, 0.05, 0.05, 0.12, ORANGE);
    for (const side of [-1, 1]) {
      stage.put('ball', side * 0.08, 0.63 - nod, 0.27 + nod, 0.05, 0.05, 0.05, DARK);
      stage.put('box', side * 0.08, 0.07, 0, 0.04, 0.16, 0.04, ORANGE);
    }
    if (cone) this.cone(stage, 0, 0.68, 0.2, 0.5);
    else if (loot >= 2) {
      stage.put('box', 0, 0.71 - nod, 0.22, 0.34, 0.03, 0.34, DARK);
      stage.put('box', 0, 0.81 - nod, 0.22, 0.2, 0.18, 0.2, DARK);
    }
    if (loot === 1) stage.put('box', 0, 0.56, 0.48, 0.26, 0.1, 0.2, 0xf2dfb0);
    if (loot >= 3) {
      stage.put('box', 1.5, 0.75, 0, 1.6, 0.08, 0.8, 0xa4713a);
      for (const side of [-1, 1]) {
        stage.put('box', 1.5, 0.42, side * 0.75, 1.6, 0.06, 0.28, 0xa4713a);
        stage.put('box', 1.5 + side * 0.55, 0.37, 0, 0.1, 0.74, 1.4, 0x8a5a3a);
      }
    }
    stage.at(at.x, at.y, at.z);
  }

  private car(stage: Stage, at: THREE.Vector3, yaw: number, size: number): void {
    stage.at(at.x, at.y, at.z, yaw, size);
    stage.put('box', 0, 0.62, 0, 1.7, 0.6, 3.7, 0x7cc4b8);
    stage.put('box', 0, 1.12, -0.25, 1.45, 0.5, 1.7, 0xdfeef0);
    stage.put('box', 0, 1.42, -0.25, 1.5, 0.1, 1.8, WHITE);
    // His whole house is on the roof by now.
    stage.put('box', -0.2, 1.62, -0.4, 0.8, 0.3, 0.9, 0x9a5a3a);
    stage.put('box', 0.4, 1.58, 0, 0.35, 0.22, 0.6, 0xd9a441);
    for (const [x, z] of [[-0.8, 1.15], [0.8, 1.15], [-0.8, -1.15], [0.8, -1.15]]) stage.put('ball', x, 0.32, z, 0.3, 0.64, 0.64, DARK);
    for (const side of [-0.55, 0.55]) stage.put('ball', side, 0.68, 1.85, 0.3, 0.24, 0.1, 0xfff2b0);
  }

  private gary(stage: Stage, frame: FunFrame): void {
    const ring = garyRing(this.world);
    const state = this.world.surprises;
    if (!ring || !state.gary) return;
    const way = state.big === null ? 1 : -1;
    const angle = frame.motion ? (-way * frame.time * data.gary.speed) / (ring.radius * this.world.cellMeters) : 0.6;
    const at = this.put(frame, ring.x + Math.cos(angle) * ring.radius, ring.z + Math.sin(angle) * ring.radius);
    if (!at) return;
    at.y += ROAD_TOP;
    this.car(stage, at, -angle + (way > 0 ? Math.PI : 0), Math.min(1.3, frame.size));
    // The arm out of the window.
    stage.put('box', 0.95, 1.25 + (frame.motion ? Math.sin(frame.time * 6) * 0.1 : 0), 0.1, 0.5, 0.1, 0.1, SKINS[1], 0, 0.7);
    this.answer(stage, frame, at, 'gary', 1.8, 'surprises.gary.poke', 4, 4);
  }

  private pothole(stage: Stage, frame: FunFrame): void {
    const hole = this.world.surprises.pothole;
    if (!hole || !straightRoad(this.world, hole.x, hole.z)) return;
    const at = this.put(frame, hole.x + 0.5, hole.z + 0.5);
    if (!at) return;
    at.y += ROAD_TOP;
    stage.at(at.x, at.y, at.z);
    if (!hole.open) {
      stage.put('box', 0, 0.05, 0, 2, 0.06, 1.8, 0x34373b);
      return;
    }
    stage.put('ball', 0, 0.03, 0, 1.9, 0.12, 1.5, 0x1d1f22);
    stage.put('ball', 0.1, 0.07, 0, 1.3, 0.08, 0.9, 0x5d7f95);
    for (let i = 0; i < 5; i += 1) stage.put('box', Math.cos(i * 1.3) * 1.2, 0.08, Math.sin(i * 1.3) * 0.95, 0.24, 0.14, 0.2, 0x55595e, 0, i);
    this.cone(stage, -1.5, 0, 1.1, 0.5);
    this.answer(stage, frame, at, 'pothole', 1, 'surprises.pothole.poke', 3);
  }

  private door(stage: Stage, frame: FunFrame): void {
    const { door } = this.world.surprises;
    const at = door && this.put(frame, door.x + 0.5, door.z + 0.5);
    if (!at || !door) return;
    const open = doorOpen(this.world.surprises, frame.day);
    const { size } = frame;
    stage.at(at.x, at.y, at.z, 0.78, size);
    stage.put('box', 0, 1.15, -0.25, 1.7, 2.5, 0.5, 0x8a8577);
    stage.put('box', 0, 1.05, 0.02, 1.1, 2.1, 0.1, open ? 0xffe9a8 : 0x3f6f8a);
    if (open) stage.put('box', -0.75, 1.05, 0.45, 0.1, 2.1, 0.95, 0x3f6f8a);
    else stage.put('ball', 0.38, 1.05, 0.1, 0.12, 0.12, 0.1, 0xffd24a);
    stage.put('box', 0, 0.05, 0.5, 1.1, 0.06, 0.6, 0xb5533c);
    if (open) this.person(stage, frame, at, 1.2, 1.9, 0.9, 'wave', VISITORS[(door.times - 1) % VISITORS.length], 3);
    this.answer(stage, frame, at, 'door', 2.4 * size, 'surprises.door.poke', 3);
  }

  private person(stage: Stage, frame: FunFrame, at: THREE.Vector3, dx: number, dz: number, yaw: number, pose: Pose, hat: Hat, seed: number, shirt = [0x4f7fb5, 0xc85a4a, 0x6fa37a, 0xd9a441, 0x9a6fb0][seed % 5]): void {
    drawPerson(stage, at.x + dx * frame.size, at.y, at.z + dz * frame.size, yaw, frame.size, frame.motion ? frame.time + seed : 0, pose, { skin: SKINS[seed % SKINS.length], shirt, trousers: 0x3f4a5a, hat });
  }

  /** In one garden stands a model of the whole city. Only somebody who looks closely will ever see it. */
  private tinyCity(stage: Stage, frame: FunFrame): void {
    if (frame.zoom > data.tiny.maxZoom || this.world.population < data.tiny.residents) return;
    if (!this.tiny || !this.world.buildingById(this.tiny.id)) {
      const middle = cityMiddle(this.world);
      const homes = this.world.buildings.filter((item) => item.typeId === 'homes' && item.state === 'built' && item.floors <= 3);
      if (homes.length === 0) return;
      const home = homes.reduce((best, item) => (Math.hypot(item.x0 - middle.x, item.z0 - middle.z) < Math.hypot(best.x0 - middle.x, best.z0 - middle.z) ? item : best));
      const near = [...this.world.buildings].sort((a, b) => Math.hypot(a.x0 - middle.x, a.z0 - middle.z) - Math.hypot(b.x0 - middle.x, b.z0 - middle.z)).slice(0, data.tiny.buildings);
      const wide = Math.max(4, ...near.map((item) => Math.max(Math.abs(item.x0 - middle.x), Math.abs(item.z0 - middle.z)))) * 2.2;
      this.tiny = { id: home.id, boxes: near.map((item) => [((item.x0 + item.x1 + 1) / 2 - middle.x) / wide, ((item.z0 + item.z1 + 1) / 2 - middle.z) / wide, (item.x1 - item.x0 + 0.8) / wide, (item.z1 - item.z0 + 0.8) / wide, Math.min(0.5, drawnHeight(item) / 60), { homes: 0xd98a6a, shops: 0x6fa0c8, offices: 0x9fb4c6, industry: 0xc9a94a }[item.typeId as 'homes'] ?? WHITE]) };
    }
    const home = this.world.buildingById(this.tiny.id)!;
    const at = this.put(frame, home.x0 + 0.12, home.z1 + 0.86);
    if (!at) return;
    const wide = 1.5;
    stage.at(at.x, at.y, at.z);
    stage.put('box', 0, 0.2, 0, wide + 0.15, 0.4, wide + 0.15, 0x8a5a3a);
    stage.put('box', 0, 0.41, 0, wide, 0.04, wide, 0x7fae6a);
    for (const [x, z, w, d, high, color] of this.tiny.boxes) stage.put('box', x * wide, 0.43 + (high * wide) / 2, z * wide, w * wide, high * wide, d * wide, color);
    this.answer(stage, frame, at, 'tiny', 1, 'surprises.tiny', 0, 2);
  }

  /** Once in a city: Gary, the soup stand, the pigeon king and the cone, all beside the roundabout. */
  private big(stage: Stage, frame: FunFrame): void {
    const ring = garyRing(this.world);
    if (!ring) return;
    const out = ring.radius + 12 / this.world.cellMeters;
    const at = this.put(frame, ring.x + out * 0.71, ring.z + out * 0.71);
    if (!at) return;
    const { size } = frame;
    this.car(stage, at.clone().add(new THREE.Vector3(-2.6 * size, 0, -0.3)), Math.PI / 2, Math.min(1.3, size));
    stage.at(at.x, at.y, at.z, 0, size);
    // The stand, a little crooked now.
    stage.put('box', 0.4, 0.55, 0, 2.6, 1.1, 1.1, 0xb5533c, 0, 0.12);
    for (const side of [-1, 1]) stage.put('box', 0.4 + side * 1.2, 1.5, 0, 0.1, 2, 0.1, 0x8a5a3a, 0, 0.12);
    for (let i = 0; i < 6; i += 1) stage.put('box', -0.75 + i * 0.45, 2.55 + i * 0.05, 0, 0.45, 0.12, 1.6, i % 2 ? WHITE : 0xc23b3b, 0, 0.12);
    stage.put('ball', 0.4, 1.35, 0, 0.9, 0.7, 0.9, 0x596775);
    for (let i = 0; i < 9; i += 1) stage.put('ball', Math.cos(i * 2.1) * (1 + (i % 3) * 0.7), 0.05, 0.6 + Math.sin(i * 2.1) * (0.9 + (i % 3) * 0.5), 0.9 - (i % 3) * 0.2, 0.08, 0.7, SOUP);
    const drip = frame.motion ? Math.abs(Math.sin(resting(frame.time) * 1.6)) : 0.5;
    for (const x of [0.1, 0.7]) stage.put('ball', x, 1.6 + drip * 0.5, 0.3, 0.2, 0.2, 0.2, SOUP);
    this.pigeon(stage, frame, at, 0.6 * size, 2.75 * size, 0, 0, true);
    // Mr. Pemberton, Gary, and everybody who came to look.
    this.person(stage, frame, at, 2.4, 0.5, 0.2, 'scratch', 'none', 1, 0x3b3f5c);
    this.person(stage, frame, at, -2.4, 1.9, 0.2, 'cheer', 'none', 2, 0x7cc4b8);
    for (let i = 0; i < 6; i += 1) this.person(stage, frame, at, -2.5 + i * 1.1, 4 + (i % 2) * 0.8, Math.PI, i % 3 === 1 ? 'yawn' : 'cheer', 'none', i + 3);
    this.answer(stage, frame, at, 'big', 3 * size, 'surprises.soup', 3, 6);
  }

  /** For browser tests. */
  list(): string[] {
    return this.seen;
  }
}
