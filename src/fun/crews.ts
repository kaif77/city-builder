import { isCalm } from '../engine/calm';
import * as THREE from 'three';
import data from '../data/fun.json';
import { teamNameKey } from '../engine/builders';
import type { TerrainWorld } from '../engine/world';
import { hash01, seedOf } from '../render/hash01';
import { actNow, crewSites, pick, wasFinished, type Act, type CrewSite } from './crew';
import { SKINS, drawPerson, type Look, type Pose } from './person';
import type { FunFrame, FunHost } from './index';
import type { Stage } from './stage';

const RULES = data.crew;
const SHIRTS = [0xd9622b, 0x3d6fa5, 0x4f8a4a, 0xb8443c, 0x5b4a8a, 0xc98fb0, 0x7a3f56, 0x2f8f8a, 0xc9a227, 0x596775, 0x8a5a2b, 0x46769b, 0xa34f7c, 0x6a8f3a, 0xb06a3a];
const WOOD = 0xb98a52;

interface Crew {
  site: CrewSite;
  seen: number;
  /** It arrived in front of the player, so its truck drives up. */
  arrives: boolean;
  forced: { act: Act; from: number } | null;
  jumpFrom: number;
  /** A worker reacting to a click. */
  react: { worker: number; kind: number; from: number } | null;
  said: string;
  bubble: { text: string; worker: number; until: number } | null;
  pokes: number;
}

/** The builder teams at work, near the camera (builder-teams.md §23). */
export class Crews {
  private readonly crews = new Map<string, Crew>();
  private readonly parties: Array<{ crew: Crew; from: number }> = [];
  private lookedAt = -Infinity;
  private started = false;
  private quietUntil = 0;
  private readonly spot = new THREE.Vector3();

  constructor(
    private readonly world: TerrainWorld,
    private readonly host: FunHost,
  ) {}

  /** Look again who works where, twice a second. */
  private look(frame: FunFrame): void {
    if (frame.time - this.lookedAt < RULES.lookEverySeconds) return;
    this.lookedAt = frame.time;
    const sites = crewSites(this.world, frame.x, frame.z);
    const ids = new Set(sites.map((site) => site.id));
    for (const [id, crew] of this.crews) {
      if (ids.has(id)) continue;
      this.crews.delete(id);
      if (wasFinished(this.world, id)) {
        this.parties.push({ crew, from: frame.time });
        this.say(crew, 0, `fun.crew.done.${crew.site.personality}.${pick(seedOf(id), 3)}`, frame.time, frame.calm);
      }
    }
    for (const site of sites) {
      const crew = this.crews.get(site.id);
      if (crew && crew.site.team.id === site.team.id) crew.site = site;
      else this.crews.set(site.id, { site, seen: frame.time, arrives: this.started && site.done < 0.15, forced: null, jumpFrom: -99, react: null, said: '', bubble: null, pokes: 0 });
    }
    this.started = true;
  }

  private say(crew: Crew, worker: number, key: string, now: number, allowed = true): void {
    if (!allowed) return;
    crew.bubble = { text: this.host.t(key, { team: crew.site.team.name ?? this.host.t(teamNameKey(crew.site.team)) }), worker, until: now + data.bubble.seconds };
    this.quietUntil = now + data.bubble.gapSeconds;
  }

  update(stage: Stage, frame: FunFrame): void {
    this.look(frame);
    for (const crew of this.crews.values()) this.draw(stage, frame, crew);
    for (let i = this.parties.length - 1; i >= 0; i -= 1) {
      const { crew, from } = this.parties[i];
      if (frame.time - from > RULES.partySeconds) this.parties.splice(i, 1);
      else this.party(stage, frame, crew, frame.time - from);
    }
  }

  private lookOf(crew: Crew, worker: number, night: boolean): Look {
    const { team, personality } = crew.site;
    const owls = personality === 'nightOwls';
    const hat = team.outfit ?? (team.gold ? 'gold' : 'helmet');
    return {
      skin: SKINS[(team.id * 3 + worker) % SKINS.length],
      shirt: owls && night ? 0x9fc4e8 : SHIRTS[team.id % SHIRTS.length],
      trousers: owls && night ? 0x8fb4d8 : 0x3f4a5a,
      hat, star: team.gold && team.outfit !== null, lamp: owls && night,
    };
  }

  /** A place on the walk around the site, `u` from 0 to 1, in scene metres. */
  private around(frame: FunFrame, site: CrewSite, u: number, out = 0.16): { x: number; y: number; z: number } {
    const x0 = site.x0 - out;
    const z0 = site.z0 - out;
    const w = site.x1 + 1 + out - x0;
    const d = site.z1 + 1 + out - z0;
    let at = (((u % 1) + 1) % 1) * 2 * (w + d);
    let x = x0;
    let z = z0;
    if (at < w) x += at;
    else if ((at -= w) < d) [x, z] = [x0 + w, z0 + at];
    else if ((at -= d) < w) [x, z] = [x0 + w - at, z0 + d];
    else z += d - (at - w);
    frame.place(x, z, this.spot);
    return { x: this.spot.x, y: this.spot.y, z: this.spot.z };
  }
  private middle(frame: FunFrame, site: CrewSite) {
    frame.place((site.x0 + site.x1 + 1) / 2, (site.z0 + site.z1 + 1) / 2, this.spot);
    return { x: this.spot.x, y: this.spot.y, z: this.spot.z };
  }

  private person(stage: Stage, frame: FunFrame, crew: Crew, worker: number, at: { x: number; y: number; z: number }, yaw: number, pose: Pose): void {
    const { time, size } = frame;
    const night = frame.minute > 1110 || frame.minute < 360;
    const { react } = crew;
    const reacting = react && react.worker === worker && time - react.from < RULES.reactSeconds;
    if (reacting) pose = react.kind === 0 ? 'wave' : react.kind === 1 ? 'scratch' : 'cheer';
    drawPerson(stage, at.x, at.y, at.z, yaw, size, frame.motion ? time + worker * 1.7 : 0, pose, this.lookOf(crew, worker, night));
    if (reacting && react.kind === 1) {
      // The hammer lies where it fell.
      stage.put('box', 0.6, 0.06, 0.4, 0.5, 0.06, 0.06, WOOD);
      stage.put('box', 0.85, 0.08, 0.4, 0.12, 0.12, 0.26, 0x70757a);
    } else if (pose === 'hammer') stage.put('box', 0.36, 1.35 + 0.35 * Math.sin(time * 7 + worker), 0.55, 0.12, 0.14, 0.3, 0x70757a);
    stage.clickable(at.x, at.y + 1.2 * size, at.z, () => this.poke(crew, worker, frame));
    if (crew.bubble && crew.bubble.worker === worker && time < crew.bubble.until) stage.say({ text: crew.bubble.text, x: at.x, y: at.y + 2.4 * size, z: at.z });
  }

  private poke(crew: Crew, worker: number, frame: FunFrame): void {
    const act = this.act(crew, frame);
    crew.pokes += 1;
    const seed = seedOf(crew.site.id) + crew.pokes * 31;
    this.host.sound('poke');
    if (act.act === 'tea') {
      crew.jumpFrom = frame.time;
      crew.forced = null;
      this.say(crew, worker, `fun.crew.jump.${pick(seed, 4)}`, frame.time);
      return;
    }
    crew.react = { worker, kind: crew.pokes % 3, from: frame.time };
    // Every third time a line that only this crew would say.
    this.say(crew, worker, crew.pokes % 3 === 0 ? `fun.crew.quirk.${crew.site.personality}.${pick(seed, 3)}` : `fun.crew.poke.${pick(seed, 8)}`, frame.time);
  }

  private act(crew: Crew, frame: FunFrame): { act: Act; since: number; turn: number } {
    if (crew.forced && frame.calm) {
      const since = frame.time - crew.forced.from;
      if (since < RULES.actTo - RULES.actFrom) return { act: crew.forced.act, since, turn: Math.floor(crew.forced.from) };
      crew.forced = null;
    }
    const now = actNow(crew.site.id, frame.time, crew.site.done, frame.calm && frame.motion);
    // Whoever was caught at their tea works on until the next turn.
    if (now.act === 'tea' && frame.time - crew.jumpFrom < now.since + 1) return { ...now, act: 'work' };
    return now;
  }

  private draw(stage: Stage, frame: FunFrame, crew: Crew): void {
    const { site } = crew;
    const { time, motion } = frame;
    const seed = seedOf(site.id);
    const now = this.act(crew, frame);
    const line = `${now.act}:${now.turn}`;
    if (now.act !== 'work' && crew.said !== line) {
      crew.said = line;
      const key = now.act === 'quirk' ? `fun.crew.quirk.${site.personality}` : `fun.crew.${now.act}`;
      if (time > this.quietUntil) this.say(crew, 0, `${key}.${pick(seed + now.turn, 3)}`, time);
    }
    this.truck(stage, frame, crew);
    const middle = this.middle(frame, site);
    const jumping = time - crew.jumpFrom < 1;
    if (now.act === 'tea') return this.tea(stage, frame, crew);
    for (let worker = 0; worker < RULES.workers; worker += 1) {
      // Everybody goes to another spot now and then and hammers there.
      const clock = motion ? time / 9 + worker * 0.37 + hash01(seed) : 0;
      const turn = Math.floor(clock);
      const into = (clock - turn) * 9;
      const from = hash01(seed + worker * 101 + turn * 13);
      let gap = hash01(seed + worker * 101 + (turn + 1) * 13) - from;
      if (gap > 0.5) gap -= 1;
      if (gap < -0.5) gap += 1;
      const walk = Math.min(1, Math.max(0, (into - 5) / 4));
      const at = this.around(frame, site, from + gap * walk);
      let yaw = Math.atan2(middle.x - at.x, middle.z - at.z);
      let pose: Pose = motion ? 'hammer' : 'stand';
      if (jumping) pose = 'cheer';
      else if (walk > 0) {
        const ahead = this.around(frame, site, from + gap * Math.min(1, walk + 0.02));
        if (ahead.x !== at.x || ahead.z !== at.z) yaw = Math.atan2(ahead.x - at.x, ahead.z - at.z);
        pose = 'walk';
      }
      if (worker === 0 && now.act === 'oops') {
        this.oops(stage, frame, crew, now.since, now.turn);
        continue;
      }
      if (now.act === 'quirk' && !jumping) pose = QUIRK_POSE[site.personality]?.[worker] ?? pose;
      this.person(stage, frame, crew, worker, at, now.act === 'quirk' && pose !== 'walk' && pose !== 'hammer' ? yaw + Math.PI : yaw, pose);
      if (now.act === 'quirk') this.prop(stage, site.personality, worker, time);
    }
    this.always(stage, frame, crew);
  }

  /** Sandwiches on a beam, legs dangling. */
  private tea(stage: Stage, frame: FunFrame, crew: Crew): void {
    const { site } = crew;
    frame.place((site.x0 + site.x1 + 1) / 2, site.z1 + 1.08, this.spot);
    const { x, y, z } = this.spot;
    const { size } = frame;
    stage.at(x, y, z);
    stage.put('box', 0, 2.9, 0, 5.2 * size, 0.22, 0.3, WOOD);
    for (const side of [-1, 1]) stage.put('box', side * 2.4 * size, 1.45, 0, 0.18, 2.9, 0.18, WOOD);
    for (let worker = 0; worker < RULES.workers; worker += 1) {
      this.person(stage, frame, crew, worker, { x: x + (worker - 1) * 1.5 * size, y: y + 3, z: z + 0.1 }, 0, 'sit');
      stage.put('box', 0.36, 0.95 + 0.12 * Math.max(0, Math.sin(frame.time * 1.5 + worker)), 0.55, 0.24, 0.1, 0.2, 0xf2dfb0);
    }
  }

  /** A door on the second floor, or a sign upside down. Somebody notices, scratches their head and puts it right. */
  private oops(stage: Stage, frame: FunFrame, crew: Crew, since: number, turn: number): void {
    const { site } = crew;
    const door = pick(seedOf(site.id) + turn, 2) === 1;
    frame.place((site.x0 + site.x1 + 1) / 2, site.z1 + 1.06, this.spot);
    const { x, y, z } = this.spot;
    const { size } = frame;
    // It hangs wrong for eight seconds, then goes where it belongs.
    const mend = Math.min(1, Math.max(0, (since - 8) / 3));
    stage.at(x, y, z, 0, size);
    if (door) {
      const up = 3.2 * (1 - mend);
      stage.put('box', 0, up + 1, 0, 1, 2, 0.12, 0x8a4b32);
      stage.put('ball', 0.35, up + 1, 0.08, 0.1, 0.1, 0.08, 0xffd24a);
      if (mend < 0.1) stage.put('box', 0, up - 0.1, 0.25, 1.2, 0.1, 0.5, 0xb9b4a8);
    } else {
      const turnOver = Math.PI * (1 - mend);
      stage.put('box', 0, 3, 0, 2.2, 0.9, 0.1, 0xf4ecd8, 0, turnOver);
      // A little house on the sign shows which way is up.
      const flip = Math.cos(turnOver);
      stage.put('box', 0, 3 - 0.12 * flip, 0.07, 0.4, 0.3, 0.04, 0xc85a4a, 0, turnOver);
      stage.put('box', 0, 3 + 0.12 * flip, 0.07, 0.36, 0.36, 0.03, 0x596775, 0, Math.PI / 4);
    }
    this.person(stage, frame, crew, 0, { x: x + 1.4 * size, y, z: z + 1.3 * size }, Math.PI + 0.7, since < 8 ? 'scratch' : since < 11 ? 'hammer' : 'cheer');
  }

  /** What a crew always has with it. */
  private always(stage: Stage, frame: FunFrame, crew: Crew): void {
    const { site } = crew;
    const { size } = frame;
    if (site.personality === 'slowSteady') {
      // The tortoise walks around the site, once in four minutes.
      const u = (frame.motion ? frame.time / 240 : 0) + hash01(seedOf(site.id));
      const at = this.around(frame, site, u, 0.24);
      const next = this.around(frame, site, u + 0.004, 0.24);
      const step = Math.sin(frame.time * 2.5) * 0.3;
      stage.at(at.x, at.y, at.z, Math.atan2(next.x - at.x, next.z - at.z), size);
      stage.put('ball', 0, 0.3, 0, 0.72, 0.56, 0.86, 0x7a6a3a);
      stage.put('ball', 0, 0.36, 0, 0.5, 0.52, 0.6, 0x94824a);
      stage.put('ball', 0, 0.3, 0.52, 0.24, 0.22, 0.28, 0x8fae5a);
      for (const [x, z, way] of [[-0.3, 0.28, 1], [0.3, 0.28, -1], [-0.3, -0.28, -1], [0.3, -0.28, 1]]) stage.put('box', x, 0.2, z, 0.14, 0.2, 0.16, 0x8fae5a, step * way, 0, true);
      stage.clickable(at.x, at.y + 0.4 * size, at.z, () => {
        this.host.sound('poke');
        crew.pokes += 1;
        this.say(crew, 0, `fun.crew.tortoise.${pick(crew.pokes * 17, 3)}`, frame.time);
      });
    }
    if (site.personality === 'grandmas') {
      // A knitted scarf around the scaffold, a stripe longer as the work goes on.
      frame.place((site.x0 + site.x1 + 1) / 2, site.z1 + 1.02, this.spot);
      stage.at(this.spot.x, this.spot.y, this.spot.z);
      const width = (site.x1 - site.x0 + 1) * this.world.cellMeters * 0.92;
      const stripes = Math.max(3, Math.ceil(12 * site.done));
      for (let i = 0; i < stripes; i += 1) stage.put('box', -width / 2 + ((i + 0.5) * width) / 12, 2.1 - 0.12 * Math.sin((i / 11) * Math.PI), 0, width / 12, 0.36, 0.14, [0xd9534f, 0xf2d16b, 0x5b9bd5][i % 3]);
    }
  }

  private prop(stage: Stage, personality: string, worker: number, time: number): void {
    if (worker !== 0) {
      if (personality === 'earlyBirds') this.notes(stage, time + worker);
      return;
    }
    if (personality === 'earlyBirds') this.notes(stage, time);
    if (personality === 'perfectionists') stage.put('box', 0, 1.3, 1.3, 0.05, 0.03, 2, 0xffd84a);
    if (personality === 'grandmas') {
      stage.put('box', 0, 1.18, 0.55, 0.5, 0.05, 0.3, 0xc9c4b8);
      for (const x of [-0.12, 0.1]) stage.put('ball', x, 1.24, 0.55, 0.14, 0.06, 0.14, 0xb9803f);
    }
    if (personality === 'newKids') {
      // The plan is upside down: its little house stands on its roof.
      stage.put('box', 0, 1.35, 0.6, 0.8, 0.56, 0.03, 0xdce9f5, -0.35);
      stage.put('box', 0, 1.42, 0.57, 0.2, 0.16, 0.05, 0x3d6fa5, -0.35);
      stage.put('box', 0, 1.3, 0.6, 0.15, 0.15, 0.05, 0x3d6fa5, -0.35, Math.PI / 4);
    }
  }
  private notes(stage: Stage, time: number): void {
    for (let i = 0; i < 2; i += 1) {
      const rise = (time * 0.5 + i * 0.5) % 1;
      const x = 0.3 + Math.sin(time * 2 + i * 3) * 0.2;
      stage.put('ball', x, 2 + rise, 0, 0.16, 0.13, 0.08, 0x2f3f55);
      stage.put('box', x + 0.07, 2.17 + rise, 0, 0.03, 0.34, 0.03, 0x2f3f55);
    }
  }

  /** The truck drives up when a crew comes, stands at the kerb, and leaves when they do. */
  private truck(stage: Stage, frame: FunFrame, crew: Crew, leaving = 0): void {
    const { site } = crew;
    const { x0, z0, x1, z1 } = site;
    const road = (x: number, z: number) => this.world.inBounds(x, z) && this.world.roadCells.has(this.world.cellIndex(x, z));
    const side = road(x0, z1 + 1) ? 'S' : road(x0, z0 - 1) ? 'N' : road(x1 + 1, z0) ? 'E' : road(x0 - 1, z0) ? 'W' : null;
    if (!side) return;
    const arrived = crew.arrives && frame.motion ? Math.min(1, (frame.time - crew.seen) / RULES.truckSeconds) : 1;
    const away = (1 - arrived) ** 2 * 4 + leaving ** 2 * 4;
    const along = side === 'S' || side === 'N';
    const x = along ? x0 + 0.45 - away : side === 'E' ? x1 + 1.1 : x0 - 0.1;
    const z = along ? (side === 'S' ? z1 + 1.1 : z0 - 0.1) : z0 + 0.45 - away;
    frame.place(x, z, this.spot);
    stage.at(this.spot.x, this.spot.y, this.spot.z, along ? Math.PI / 2 : 0, 0.8 * frame.size);
    const paint = SHIRTS[site.team.id % SHIRTS.length];
    stage.put('box', 0, 0.75, -0.5, 1.5, 0.3, 2.2, 0x6b6f76);
    for (const edge of [-0.7, 0.7]) stage.put('box', edge, 1.05, -0.5, 0.1, 0.4, 2.2, paint);
    stage.put('box', 0, 1.05, -0.4, 0.9, 0.3, 1.5, WOOD);
    stage.put('box', 0, 1.15, 1.1, 1.5, 1.1, 1, paint);
    stage.put('box', 0, 1.4, 1.55, 1.3, 0.45, 0.14, 0xa8c6d8);
    for (const wx of [-0.7, 0.7]) for (const wz of [-1.1, 1.05]) stage.put('ball', wx, 0.4, wz, 0.26, 0.72, 0.72, 0x26282c);
  }

  /** It stands. Everybody waves, bows or just stares at it. */
  private party(stage: Stage, frame: FunFrame, crew: Crew, since: number): void {
    const { site } = crew;
    const pose: Pose = site.personality === 'dramaClub' ? 'bow' : since > 3 && site.personality === 'newKids' ? 'cheer' : 'wave';
    for (let worker = 0; worker < RULES.workers; worker += 1) {
      frame.place((site.x0 + site.x1 + 1) / 2 + ((worker - 1) * 1.5 * frame.size) / this.world.cellMeters, site.z1 + 1.18, this.spot);
      this.person(stage, frame, crew, worker, { x: this.spot.x, y: this.spot.y, z: this.spot.z }, 0, frame.motion ? pose : 'stand');
    }
    this.truck(stage, frame, crew, Math.max(0, since - (RULES.partySeconds - 2)) / 2);
  }

  /** For browser tests: who is where, and one act to order. */
  list() {
    return [...this.crews.values()].map((crew) => ({ id: crew.site.id, personality: crew.site.personality, bubble: crew.bubble?.text ?? null, forced: crew.forced?.act ?? null }));
  }
  perform(id: string, act: Act, time: number): void {
    const crew = this.crews.get(id);
    if (crew) crew.forced = { act, from: time };
  }
}

const QUIRK_POSE: Record<string, Pose[]> = {
  earlyBirds: ['cheer', 'wave', 'cheer'],
  slowSteady: ['stand', 'sit', 'stand'],
  perfectionists: ['hold', 'scratch', 'hold'],
  halsCrew: ['wave', 'scratch', 'scratch'],
  nightOwls: ['yawn', 'yawn', 'yawn'],
  grandmas: ['hold', 'wave', 'wave'],
  dramaClub: ['bow', 'cheer', 'cheer'],
  newKids: ['hold', 'scratch', 'scratch'],
};
export { isCalm };
