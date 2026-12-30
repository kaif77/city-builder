import * as THREE from 'three';
import data from '../data/motion.json';
import { eventParks } from '../engine/decisionEffects';
import { waitsForTeam } from '../engine/builders';
import { roadPath } from '../engine/roadWalk';
import { roadBesideCells } from '../engine/services';
import type { TerrainWorld } from '../engine/world';
import { hash01, seedOf } from '../render/hash01';
import type { FunFrame } from './index';
import { SKINS, drawPerson, type Look, type Pose } from './person';
import type { Stage } from './stage';

/**
 * Animations that tell the player something (docs/specs/life-animations.md): cranes, a sparkle for a new level,
 * the city's services on the road, and people where there is something to do. All of it is for show; the rules
 * of fire, health and rubbish neither know nor wait for it. Numbers: `motion.json → life`.
 */
const RULES = data.life;

export type TripKind = 'fire' | 'ambulance' | 'garbage' | 'school' | 'funeral';
interface Rect {
  id: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}
interface Trip {
  kind: TripKind;
  /** Corners of the way, in cells. */
  way: Array<{ x: number; z: number }>;
  length: number;
  at: number;
  phase: 'go' | 'stop' | 'back';
  waited: number;
  target: string;
  seed: number;
}
interface Crane {
  rect: Rect;
  height: number;
  from: number;
  gone: number | null;
}

const near = (rect: Rect, frame: { x: number; z: number }): number => Math.hypot((rect.x0 + rect.x1 + 1) / 2 - frame.x, (rect.z0 + rect.z1 + 1) / 2 - frame.z);

/** The side of a plot that touches a road. */
export function roadSide(world: TerrainWorld, { x0, z0, x1, z1 }: Omit<Rect, 'id'>): 'S' | 'N' | 'E' | 'W' | null {
  const road = (x: number, z: number) => world.inBounds(x, z) && world.roadCells.has(world.cellIndex(x, z));
  return road(x0, z1 + 1) ? 'S' : road(x0, z0 - 1) ? 'N' : road(x1 + 1, z0) ? 'E' : road(x0 - 1, z0) ? 'W' : null;
}

/** Building sites tall or wide enough for a crane, with somebody at work on them. */
export function craneSites(world: TerrainWorld): Array<Rect & { height: number }> {
  const sites: Array<Rect & { height: number }> = [];
  const wide = (rect: Rect) => (rect.x1 - rect.x0 + 1) * (rect.z1 - rect.z0 + 1) >= RULES.crane.fromTiles;
  for (const record of world.services) if (record.daysLeft > 0 && wide(record) && !waitsForTeam(world, record.id)) sites.push({ ...record, height: 13 });
  for (const record of world.utilities) if (record.state === 'constructing' && wide(record) && !waitsForTeam(world, record.id)) sites.push({ ...record, height: 14 });
  for (const record of world.landmarks) if (record.left && !record.paused && !waitsForTeam(world, record.id)) sites.push({ ...record, height: 20 });
  for (const record of world.buildings) {
    if (record.state === 'constructing' && (record.floors >= RULES.crane.fromFloors || wide(record)) && !waitsForTeam(world, record.id)) sites.push({ ...record, height: Math.min(40, record.floors * 3 + 8) });
  }
  return sites;
}

/** What may set out at this minute of the day. Children go to school in the morning, the hearse before noon. */
export function tripsAt(minute: number): TripKind[] {
  const kinds: TripKind[] = ['ambulance'];
  if (minute >= RULES.garbage.from && minute < RULES.garbage.to) kinds.push('garbage');
  if (minute >= RULES.school.from && minute < RULES.school.to) kinds.push('school');
  if (minute >= RULES.funeral.from && minute < RULES.funeral.to) kinds.push('funeral');
  return kinds;
}

const working = (record: { daysLeft: number; switchedOff?: boolean }) => record.daysLeft <= 0 && !record.switchedOff;

/** Where such a trip starts and ends near the camera; null when the city has no reason for one. */
export function tripEnds(world: TerrainWorld, kind: TripKind, frame: { x: number; z: number }, roll: number): { from: Rect; to: Rect } | null {
  const homes = world.buildings.filter((item) => item.typeId === 'homes' && item.state === 'built' && item.residents > 0 && near(item, frame) < RULES.radiusCells);
  const nearest = <T extends Rect>(list: T[], to: Rect): T | undefined => list.reduce<T | undefined>((best, item) => (!best || near(item, { x: to.x0, z: to.z0 }) < near(best, { x: to.x0, z: to.z0 }) ? item : best), undefined);
  const service = (id: string, only: (cardId: string) => boolean = () => true) => world.services.filter((item) => item.serviceId === id && working(item) && only(item.cardId));
  const pick = <T,>(list: T[]): T | undefined => list[Math.floor(roll * list.length)];
  if (kind === 'fire') {
    const fire = world.fires.find((item) => !item.out && !!world.buildingById(item.buildingId));
    const to = fire && world.buildingById(fire.buildingId);
    const from = to && nearest(service('fire'), to);
    return to && from && near(to, frame) < RULES.radiusCells ? { from, to } : null;
  }
  if (kind === 'ambulance') {
    const ill = new Set(world.health.filter((item) => item.sick >= 1).map((item) => item.buildingId));
    const to = pick(homes.filter((home) => ill.has(home.id)));
    const from = to && nearest(service('health'), to);
    return to && from ? { from, to } : null;
  }
  const home = pick(homes);
  if (!home) return null;
  if (kind === 'garbage') {
    const from = nearest(world.utilities.filter((item) => item.categoryId === 'garbage' && item.state === 'running'), home);
    return from ? { from, to: home } : null;
  }
  const to = kind === 'school' ? nearest(service('education', (id) => id !== 'library' && id !== 'university'), home) : nearest(service('deathcare', (id) => id === 'cemetery'), home);
  return to ? { from: home, to } : null;
}

export class Life {
  private readonly cranes = new Map<string, Crane>();
  private trips: Trip[] = [];
  private levels: Map<string, number> | null = null;
  private sparks: Array<{ rect: Rect; height: number; from: number }> = [];
  private floats: Array<{ text: string; good: boolean; x: number; z: number; from: number }> = [];
  private crowds: Array<{ rect: Rect; count: number; kind: 'park' | 'shop'; party: boolean }> = [];
  private lookedAt = -Infinity;
  private nextTrip = 0;
  private funeralDay = -1;
  private readonly spot = new THREE.Vector3();
  /** Its own clock: vehicles and cranes stand still while the game is paused, and never go faster at 4x. */
  private time = 0;

  constructor(private readonly world: TerrainWorld) {}

  /** Money or approval that changes here floats up for a moment. */
  float(text: string, good: boolean, x: number, z: number): void {
    this.floats.push({ text, good, x, z, from: -1 });
    if (this.floats.length > RULES.float.most) this.floats.shift();
  }

  update(stage: Stage, frame: FunFrame): void {
    if (!frame.motion) {
      this.clear();
      return;
    }
    if (frame.running) this.time += frame.dt;
    if (this.time - this.lookedAt >= RULES.lookEverySeconds) this.look(frame);
    this.drawCranes(stage, frame);
    this.drawSparks(stage, frame);
    this.drawCrowds(stage, frame);
    this.drawTrips(stage, frame);
    this.drawFloats(stage, frame);
  }

  private clear(): void {
    this.cranes.clear();
    this.trips = [];
    this.sparks = [];
    this.floats = [];
    this.crowds = [];
    this.levels = null;
    this.lookedAt = -Infinity;
  }

  /** Once a second: what is being built, what went up a level, who is out and about. */
  private look(frame: FunFrame): void {
    this.lookedAt = this.time;
    const { world, time } = this;
    const share = frame.low ? RULES.lowShare : 1;
    const close = <T extends Rect>(list: T[], most: number) =>
      list.map((item) => ({ item, away: near(item, frame) })).filter(({ away }) => away < RULES.radiusCells).sort((a, b) => a.away - b.away).slice(0, Math.round(most * share)).map(({ item }) => item);

    const sites = close(craneSites(world), RULES.crane.most);
    const ids = new Set(sites.map((site) => site.id));
    for (const site of sites) if (!this.cranes.has(site.id)) this.cranes.set(site.id, { rect: site, height: site.height, from: time, gone: null });
    for (const [id, crane] of this.cranes) if (!ids.has(id)) crane.gone ??= time;

    // The first look only learns the levels, so loading a city does not replay them all.
    const levels = new Map(world.buildings.map((item) => [item.id, item.level] as const));
    if (this.levels) {
      const up = world.buildings.filter((item) => item.level > (this.levels!.get(item.id) ?? Infinity));
      for (const rect of close(up, RULES.sparkle.most - this.sparks.length)) this.sparks.push({ rect, height: rect.floors * 3 + 2, from: time + this.sparks.length * RULES.sparkle.gap });
    }
    this.levels = levels;

    const { minute } = frame;
    this.crowds = [];
    let people = Math.round(RULES.people.most * share);
    const add = (rect: Rect, kind: 'park' | 'shop', count: number, party = false) => {
      const here = Math.min(people, count);
      if (here > 0) this.crowds.push({ rect, kind, count: here, party });
      people -= here;
    };
    if (minute >= RULES.people.parkFrom && minute < RULES.people.parkTo) {
      const events = new Set(eventParks(world));
      const parks = world.services.filter((item) => item.serviceId === 'parks' && working(item) && !(RULES.people.empty as string[]).includes(item.cardId));
      for (const park of close(parks, 12)) add(park, 'park', events.has(park.id) ? 16 : 2 + Math.min(6, (park.x1 - park.x0 + 1) * (park.z1 - park.z0 + 1) * 0.5));
    }
    if (minute >= RULES.people.shopFrom && minute < RULES.people.shopTo) {
      for (const shop of close(world.buildings.filter((item) => item.typeId === 'shops' && item.state === 'built'), 16)) add(shop, 'shop', 1 + Math.floor(hash01(seedOf(shop.id)) * 3));
    }

    const most = Math.max(1, Math.round(RULES.trips.most * share));
    if (world.fires.some((fire) => !fire.out) && !this.trips.some((trip) => trip.kind === 'fire')) this.send('fire', frame);
    if (time >= this.nextTrip && this.trips.length < most) {
      this.nextTrip = time + RULES.trips.everySeconds;
      const kinds = tripsAt(minute).filter((kind) => kind !== 'funeral' || this.funeralDay !== frame.day);
      this.send(kinds[Math.floor(hash01(Math.floor(time * 7)) * kinds.length)], frame);
    }
  }

  /** Send somebody on the way, over real roads. False when the city has no reason or no road for it. */
  send(kind: TripKind, frame: { x: number; z: number; day: number }): boolean {
    const { world } = this;
    const roll = hash01(Math.floor(this.time * 13) + this.trips.length);
    const ends = tripEnds(world, kind, frame, roll);
    if (!ends) return false;
    const gate = (rect: Rect) => roadBesideCells(world, rect)[0];
    const [a, b] = [gate(ends.from), gate(ends.to)];
    const cells = a && b ? roadPath(world, world.cellIndex(a.x, a.z), world.cellIndex(b.x, b.z)) : null;
    if (!cells || cells.length < 2) return false;
    // Only the last stretch is shown; the rest would pass far from the camera.
    const way = cells.slice(-RULES.trips.lastCells).map((index) => world.cellFromIndex(index));
    this.trips.push({ kind, way, length: (way.length - 1) * world.cellMeters, at: 0, phase: 'go', waited: 0, target: ends.to.id, seed: Math.floor(roll * 1e6) });
    if (kind === 'funeral') this.funeralDay = frame.day;
    return true;
  }

  /** A point on the way, `side` cells to the right of the road's middle. */
  private along(trip: Trip, at: number, side: number, frame: FunFrame): { x: number; y: number; z: number; yaw: number } {
    const cell = this.world.cellMeters;
    const back = trip.phase === 'back';
    const place = Math.min(trip.length - 0.01, Math.max(0, back ? trip.length - at : at)) / cell;
    const i = Math.floor(place);
    const p = trip.way[i];
    const q = trip.way[i + 1];
    const way = back ? -1 : 1;
    const dx = (q.x - p.x) * way;
    const dz = (q.z - p.z) * way;
    const f = place - i;
    frame.place(p.x + (q.x - p.x) * f + 0.5 - dz * side, p.z + (q.z - p.z) * f + 0.5 + dx * side, this.spot);
    return { x: this.spot.x, y: this.spot.y, z: this.spot.z, yaw: Math.atan2(dx, dz) };
  }

  private drawTrips(stage: Stage, frame: FunFrame): void {
    const dt = frame.running ? frame.dt : 0;
    this.trips = this.trips.filter((trip) => {
      const rules = RULES[trip.kind];
      if (trip.phase === 'stop') {
        trip.waited += dt;
        const burns = trip.kind === 'fire' && this.world.fires.some((fire) => fire.buildingId === trip.target && !fire.out);
        if (!burns && trip.waited >= rules.stopSeconds) {
          if (!rules.back) return false;
          trip.phase = 'back';
          trip.at = 0;
        }
      } else {
        trip.at += rules.speed * dt;
        if (trip.at >= trip.length) {
          if (trip.phase === 'back') return false;
          trip.phase = 'stop';
          trip.at = trip.length;
        }
      }
      this.drawTrip(stage, frame, trip);
      return true;
    });
  }

  private drawTrip(stage: Stage, frame: FunFrame, trip: Trip): void {
    const { size } = frame;
    // Whoever appears far down the road grows in and out, so nobody pops up.
    const grow = trip.phase === 'stop' ? 1 : Math.min(1, trip.at / 6 + 0.05, trip.phase === 'back' ? (trip.length - trip.at) / 6 + 0.05 : 1);
    if (trip.kind === 'school') {
      for (let child = 0; child < 3; child += 1) {
        const at = this.along(trip, trip.at - child * 1.6 * size, 0.42, frame);
        drawPerson(stage, at.x, at.y, at.z, at.yaw, 0.68 * size * grow, this.time + child, trip.phase === 'stop' ? 'wave' : 'walk', { skin: SKINS[(trip.seed + child) % SKINS.length], shirt: [0xd95f4b, 0x4a86c5, 0xe0b13c][child], trousers: 0x3f4a5a, hat: 'none' });
        stage.put('box', 0, 1.2, -0.24, 0.4, 0.44, 0.18, [0x2f8f8a, 0xc85a8a, 0x5b8a3a][child]);
      }
      return;
    }
    const at = this.along(trip, trip.at, 0.2, frame);
    stage.at(at.x, at.y, at.z, at.yaw, 0.9 * size * grow);
    drawVan(stage, trip.kind);
    if (trip.kind === 'funeral') {
      for (let person = 0; person < 4; person += 1) {
        const behind = this.along(trip, trip.at - (4.6 + person * 1.5) * size, 0.2 + (person % 2) * 0.08, frame);
        drawPerson(stage, behind.x, behind.y, behind.z, behind.yaw, size * grow, this.time * 0.45 + person, trip.phase === 'stop' ? 'stand' : 'walk', { skin: SKINS[(trip.seed + person) % SKINS.length], shirt: 0x2f333b, trousers: 0x24272d, hat: 'none' });
      }
    }
    if (trip.kind === 'fire' && trip.phase === 'stop') this.spray(stage, frame, trip, at);
  }

  /** Water in an arc from the engine to the burning house. */
  private spray(stage: Stage, frame: FunFrame, trip: Trip, from: { x: number; y: number; z: number }): void {
    const house = this.world.buildingById(trip.target);
    if (!house) return;
    frame.place((house.x0 + house.x1 + 1) / 2, (house.z0 + house.z1 + 1) / 2, this.spot);
    stage.at(0, 0, 0);
    const top = Math.min(12, house.floors * 3);
    for (let i = 0; i < RULES.fire.drops; i += 1) {
      const t = (i / RULES.fire.drops + this.time * 0.9) % 1;
      const y = from.y + 2.6 + (this.spot.y + top - from.y - 2.6) * t + Math.sin(t * Math.PI) * 5;
      stage.put('ball', from.x + (this.spot.x - from.x) * t, y, from.z + (this.spot.z - from.z) * t, 0.5, 0.5, 0.5, 0x8fc7ea);
    }
  }

  private drawCranes(stage: Stage, frame: FunFrame): void {
    const { time } = this;
    for (const [id, crane] of this.cranes) {
      const { rect } = crane;
      const up = Math.min(1, (time - crane.from) / RULES.crane.upSeconds);
      const down = crane.gone === null ? 1 : 1 - (time - crane.gone) / RULES.crane.downSeconds;
      if (down <= 0) {
        this.cranes.delete(id);
        continue;
      }
      const height = crane.height * Math.min(up, down);
      const turn = Math.sin(time * RULES.crane.turnSpeed + seedOf(id)) * 1.4 + 0.8;
      frame.place(rect.x1 + 0.94, rect.z0 + 0.06, this.spot);
      const { x, y, z } = this.spot;
      stage.at(x, y, z, turn + Math.PI);
      stage.put('box', 0, height / 2, 0, 0.7, height, 0.7, 0xe0a52c);
      stage.put('box', 0, height + 0.5, 0, 1, 1, 1, 0xf4ecd8);
      stage.put('box', 0, height + 1.1, 3.6, 0.45, 0.4, 11, 0xe0a52c);
      stage.put('box', 0, height + 0.9, -2.4, 1, 0.9, 1, 0x8d8f93);
      const drop = height * (0.35 + 0.2 * Math.sin(time * 0.6 + seedOf(id)));
      stage.put('box', 0, height + 0.9 - drop / 2, 7.6, 0.07, drop, 0.07, 0x3a3f45);
      stage.put('box', 0, height + 0.6 - drop, 7.6, 1.2, 0.35, 0.6, 0xb98a52);
    }
  }

  /** A few gold sparks and a new floor sliding onto the roof, over in less than a second. */
  private drawSparks(stage: Stage, frame: FunFrame): void {
    this.sparks = this.sparks.filter(({ rect, height, from }) => {
      const t = (this.time - from) / RULES.sparkle.seconds;
      if (t >= 1) return false;
      if (t < 0) return true;
      const w = (rect.x1 - rect.x0 + 1) * this.world.cellMeters;
      const d = (rect.z1 - rect.z0 + 1) * this.world.cellMeters;
      frame.place((rect.x0 + rect.x1 + 1) / 2, (rect.z0 + rect.z1 + 1) / 2, this.spot);
      stage.at(this.spot.x, this.spot.y, this.spot.z);
      stage.put('box', w * 0.8 * (1 - t) ** 2, height - 1, 0, w * 0.6, 0.6, d * 0.6, 0xf4ecd8);
      for (let i = 0; i < 9; i += 1) {
        const angle = (i / 9) * Math.PI * 2 + 0.4;
        const size = 0.7 * Math.sin(Math.PI * t);
        stage.put('box', Math.cos(angle) * w * 0.5, height * (0.4 + 0.8 * t) + (i % 3), Math.sin(angle) * d * 0.5, size, size, size, 0xffd24a, 0.6, 0.78);
      }
      return true;
    });
  }

  private drawCrowds(stage: Stage, frame: FunFrame): void {
    for (const { rect, count, kind } of this.crowds) {
      const seed = seedOf(rect.id);
      const side = kind === 'shop' ? roadSide(this.world, rect) : null;
      if (kind === 'shop' && !side) continue;
      for (let i = 0; i < count; i += 1) {
        const [a, b, c] = [hash01(seed + i * 11), hash01(seed + i * 23 + 5), hash01(seed + i * 37 + 9)];
        const look: Look = { skin: SKINS[Math.floor(a * SKINS.length)], shirt: [0xc8553d, 0x3f7fae, 0xe0b13c, 0x6a9a58, 0x8a5a9a][Math.floor(b * 5)], trousers: 0x46515f, hat: 'none' };
        let x: number;
        let z: number;
        let yaw = c * 6.28;
        let pose: Pose = 'stand';
        if (kind === 'park') {
          x = rect.x0 + 0.15 + a * (rect.x1 - rect.x0 + 0.7);
          z = rect.z0 + 0.15 + b * (rect.z1 - rect.z0 + 0.7);
          if (i % 3 === 0) {
            // Some stroll in a small circle.
            const angle = this.time * 0.35 + c * 6.28;
            x += Math.cos(angle) * 0.18;
            z += Math.sin(angle) * 0.18;
            yaw = -angle;
            pose = 'walk';
          } else if (i % 3 === 1) pose = 'sit';
        } else {
          const u = 0.15 + 0.7 * ((i + 0.5) / count);
          const flat = side === 'S' || side === 'N';
          x = flat ? rect.x0 + u * (rect.x1 - rect.x0 + 1) : side === 'E' ? rect.x1 + 1.05 : rect.x0 - 0.05;
          z = flat ? (side === 'S' ? rect.z1 + 1.05 : rect.z0 - 0.05) : rect.z0 + u * (rect.z1 - rect.z0 + 1);
        }
        frame.place(x, z, this.spot);
        drawPerson(stage, this.spot.x, this.spot.y, this.spot.z, yaw, frame.size, this.time + i, pose, look);
        if (kind === 'shop') stage.put('box', -0.5, 0.5, 0.05, 0.3, 0.36, 0.16, 0xe8dcc0);
      }
    }
  }

  private drawFloats(stage: Stage, frame: FunFrame): void {
    this.floats = this.floats.filter((item) => {
      if (item.from < 0) item.from = frame.time;
      const t = (frame.time - item.from) / RULES.float.seconds;
      if (t >= 1) return false;
      frame.place(item.x + 0.5, item.z + 0.5, this.spot);
      stage.float({ text: item.text, good: item.good, x: this.spot.x, y: this.spot.y + 4, z: this.spot.z }, t);
      return true;
    });
  }

  /** For browser tests. */
  list() {
    return { cranes: this.cranes.size, trips: this.trips.map((trip) => ({ kind: trip.kind, phase: trip.phase, at: trip.at })), people: this.crowds.reduce((sum, crowd) => sum + crowd.count, 0), sparks: this.sparks.length, floats: this.floats.length };
  }
}

const PAINT: Record<Exclude<TripKind, 'school'>, number> = { fire: 0xc8372d, ambulance: 0xf4f4f0, garbage: 0x4f8a4a, funeral: 0x1f2228 };
function drawVan(stage: Stage, kind: Exclude<TripKind, 'school'>): void {
  const long = kind === 'fire' || kind === 'garbage' ? 6.4 : 5.2;
  const paint = PAINT[kind];
  const high = kind === 'funeral' ? 1.3 : 2;
  stage.put('box', 0, 0.55 + high / 2, -0.5, 2, high, long - 1.4, kind === 'garbage' ? 0x6f7a72 : paint);
  stage.put('box', 0, 0.55 + (high * 0.92) / 2, long / 2 - 0.65, 1.95, high * 0.92, 1.5, paint);
  stage.put('box', 0, 0.55 + high * 0.66, long / 2 + 0.06, 1.7, high * 0.36, 0.1, 0x9fc0d4);
  for (const x of [-0.95, 0.95]) for (const z of [-long / 2 + 1.1, long / 2 - 0.9]) stage.put('ball', x, 0.45, z, 0.3, 0.86, 0.86, 0x24272b);
  // The lamps burn steadily: nothing on the map flashes.
  if (kind === 'fire' || kind === 'ambulance') stage.put('box', 0, 0.65 + high, long / 2 - 0.8, 1.2, 0.22, 0.34, 0x4a90e2);
  if (kind === 'fire') {
    stage.put('box', 0, 0.75 + high, -0.8, 0.7, 0.14, 4.2, 0xdad7cf);
    for (const x of [-1.02, 1.02]) stage.put('box', x, 1.2, -0.5, 0.04, 0.3, long - 1.4, 0xf4ecd8);
  }
  if (kind === 'ambulance') for (const x of [-1.02, 1.02]) {
    stage.put('box', x, 1.6, -0.6, 0.04, 0.3, 0.95, 0xd23b3b);
    stage.put('box', x, 1.6, -0.6, 0.04, 0.95, 0.3, 0xd23b3b);
  }
}
