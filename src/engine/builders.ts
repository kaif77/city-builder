/**
 * Builder teams (docs/specs/builder-teams.md, design by the owner 2026-12-28).
 *
 * What the player places waits for one of the city's teams; zones have private builders of their own. The list
 * of jobs is read from the city itself (everything that is going up, being extended or repaired), so placing,
 * undoing, loading and bulldozing need nothing special: `syncBuilders` hands the free teams to whatever waits.
 */
import data from '../data/builders.json';
import { constructionDaysForSize, type BuildingRecord } from './buildings';
import { emptyBuilders, type BuildersState, type BuilderTeam, type BuildSpeed, type BuiltWith, type Outfit } from './buildersState';
import { dateOf } from './calendar';
import type { Command } from './commands';
import { stageFor, stageIndex } from './progression';
import type { LandmarkRecord } from './landmarks';
import type { Sentence } from './lotReason';
import { SERVICE_RULES, type ServiceRecord } from './services';
import { UTILITY_RULES, type UtilityRecord } from './utilities';
import type { TerrainWorld } from './world';

export const BUILDERS = data;
export type { BuildersState, BuilderTeam } from './buildersState';

/** Work on something that already stands: an extension or a repair. It goes on working meanwhile. */
export interface Work {
  kind: 'upgrade' | 'repair';
  left: number;
  total: number;
  paid: number;
}

export interface Job {
  id: string;
  kind: 'build' | 'upgrade' | 'repair' | 'project';
  urgent: boolean;
  nameKey: string;
  /** Days until it is done, at the pace of whoever works on it. */
  left: number;
  /** How much of the work is done, from 0 to 1. */
  done: number;
  speed: BuildSpeed;
  x: number;
  z: number;
  paid: number;
}

const NO_TEAM = new Set(BUILDERS.noTeamCards);
export const needsTeam = (cardId: string): boolean => !NO_TEAM.has(cardId);

/** Teams only work where the setting is on, never in Sandbox. */
export const buildersOn = (world: TerrainWorld): boolean => world.builders.on && world.meta.mode !== 'sandbox';

const isOwn = (world: TerrainWorld, building: BuildingRecord) => building.placedBy === 'player' || world.builders.urgent.includes(building.id);

/** Everything the player's teams have to do, in no order. A paused project is not among them. */
export function jobsOf(world: TerrainWorld): Job[] {
  const jobs: Job[] = [];
  const { urgent } = world.builders;
  const add = (record: { id: string; x0: number; z0: number; x1: number; z1: number } & BuiltWith, nameKey: string, kind: Job['kind'], left: number, total: number, paid: number) =>
    jobs.push({
      id: record.id, kind, nameKey, paid, left: left / workRate(world, record, kind), done: Math.min(1, Math.max(0, 1 - left / Math.max(0.01, total))),
      speed: kind === 'build' ? (record.speed ?? 'normal') : 'normal', urgent: kind === 'repair' || urgent.includes(record.id),
      x: (record.x0 + record.x1 + 1) / 2, z: (record.z0 + record.z1 + 1) / 2,
    });
  for (const record of world.services) {
    if (record.daysLeft > 0) {
      if (needsTeam(record.cardId)) add(record, `service.building.${record.cardId}`, 'build', record.daysLeft, SERVICE_RULES.constructionDays, record.paid);
    } else if (record.work) add(record, `service.building.${record.cardId}`, record.work.kind, record.work.left, record.work.total, record.work.paid);
  }
  for (const record of world.utilities) {
    if (record.state === 'constructing') add(record, record.nameKey, 'build', record.daysLeft, UTILITY_RULES.constructionDays, record.paid);
    else if (record.work) add(record, record.nameKey, record.work.kind, record.work.left, record.work.total, record.work.paid);
  }
  for (const building of world.buildings) {
    if (building.state === 'constructing' && isOwn(world, building)) add(building, building.nameKey, 'build', building.daysLeft, constructionDaysForSize(building.cells.length, building.floors), building.paid);
  }
  for (const record of world.landmarks) {
    if (record.left && !record.paused) add(record, `landmark.${record.cardId}.name`, 'project', record.left, BUILDERS.project.days, record.paid);
  }
  return jobs;
}

/** One star for every ten jobs and one for each big project, three at most. */
export const starsOf = (team: Pick<BuilderTeam, 'built' | 'bonus'>): number => Math.min(BUILDERS.stars.most, Math.floor(team.built / BUILDERS.stars.every) + team.bonus);
/** Outfits the city's finished jobs have unlocked, and what the next one asks for. */
export function outfits(world: TerrainWorld): { open: Outfit[]; next: number | null } {
  const jobs = world.builders.teams.reduce((sum, team) => sum + team.built, 0);
  const all = BUILDERS.outfits as Array<{ id: Outfit; jobs: number }>;
  return { open: all.filter((item) => jobs >= item.jobs).map((item) => item.id), next: all.find((item) => jobs < item.jobs)?.jobs ?? null };
}
/** Dress a team. False for what is not unlocked yet. */
export function dressTeam(world: TerrainWorld, id: number, outfit: Outfit | null): boolean {
  const team = world.builders.teams.find((item) => item.id === id);
  if (!team || (outfit && !outfits(world).open.includes(outfit))) return false;
  team.outfit = outfit;
  return true;
}
export const teamsOn = (world: TerrainWorld, id: string): BuilderTeam[] => world.builders.teams.filter((team) => team.job === id);

/**
 * How many days of work are done in one day: more with stars, a second team or "fast", fewer with "careful",
 * never more than three. A big project keeps its own pace, and only its teams' stars count.
 */
export function workRate(world: TerrainWorld, record: { id: string } & BuiltWith, kind: Job['kind'] = 'build'): number {
  const teams = teamsOn(world, record.id);
  let time = 1;
  if (kind === 'project') {
    time -= teams.reduce((sum, team) => sum + starsOf(team), 0) * (BUILDERS.stars.faster / BUILDERS.project.teams);
  } else {
    if (kind === 'build' && record.speed) time *= BUILDERS.speed[record.speed];
    if (teams.length > 0) time *= 1 - Math.max(...teams.map(starsOf)) * BUILDERS.stars.faster;
    if (teams.length > 1) time *= BUILDERS.secondTeam;
  }
  return 1 / Math.max(BUILDERS.leastTime, time);
}

/** Working builders' yards. A yard being built, switched off or without a road brings nobody. */
function yards(world: TerrainWorld): number {
  return world.services.filter((record) => record.cardId === BUILDERS.yard.cardId && record.daysLeft <= 0 && !record.switchedOff && besideRoad(world, record)).length;
}
function besideRoad(world: TerrainWorld, record: ServiceRecord): boolean {
  for (let z = record.z0 - 1; z <= record.z1 + 1; z += 1) {
    for (let x = record.x0 - 1; x <= record.x1 + 1; x += 1) if (world.inBounds(x, z) && world.roadCells.has(world.cellIndex(x, z))) return true;
  }
  return false;
}

/** How many teams the city has today. */
export function teamCount(world: TerrainWorld): number {
  return Math.min(BUILDERS.maxTeams, BUILDERS.startTeams + world.builders.milestones + Math.min(BUILDERS.yard.most, yards(world)) * BUILDERS.yard.teams);
}

/** The teams the city has, and any that still finishes a job after its yard closed. */
export function teamsOf(world: TerrainWorld): BuilderTeam[] {
  const count = teamCount(world);
  return world.builders.teams.filter((team) => team.id < count || team.job);
}
export const personalityOf = (team: Pick<BuilderTeam, 'id'>): string => BUILDERS.teams[team.id % BUILDERS.teams.length];
/** The text key of a team's own name: the second Early Birds are called something else. */
export const teamNameKey = (team: Pick<BuilderTeam, 'id'>): string => `builders.team.${personalityOf(team)}.${team.id < BUILDERS.teams.length ? 1 : 2}`;

const looks = new WeakMap<TerrainWorld, string>();

/**
 * Bring the teams and the line up to date with what stands in the city. Safe to call at any time: it changes
 * nothing when nothing changed.
 */
export function syncBuilders(world: TerrainWorld): void {
  const state = world.builders;
  if (!buildersOn(world)) {
    if (state.queue.length > 0 || state.teams.some((team) => team.job)) {
      state.queue = [];
      for (const team of state.teams) team.job = null;
      redraw(world);
    }
    return;
  }
  const jobs = new Map(jobsOf(world).map((job) => [job.id, job]));
  const count = teamCount(world);
  for (let id = state.teams.length; id < count; id += 1) state.teams.push({ id, name: null, built: 0, bonus: 0, gold: false, outfit: null, job: null });
  const known = new Set<string>();
  for (const team of state.teams) {
    if (team.job && !jobs.has(team.job)) team.job = null;
    if (team.job) known.add(team.job);
  }
  state.queue = state.queue.filter((id) => jobs.has(id) && !known.has(id));
  state.helped = state.helped.filter((id) => jobs.has(id) && !known.has(id));
  state.urgent = state.urgent.filter((id) => jobs.has(id));
  for (const id of [...state.queue, ...state.helped]) known.add(id);
  const early = world.population < BUILDERS.helpersBelowResidents && state.milestones === 0;
  for (const job of jobs.values()) {
    if (known.has(job.id)) continue;
    if (state.careful && !early && job.kind === 'build' && !job.urgent && job.done === 0) {
      const site = siteOf(world, job.id);
      if (site && !site.speed) site.speed = 'careful';
    }
    if (early) state.helped.push(job.id);
    else if (job.urgent) {
      const at = state.queue.findIndex((id) => !jobs.get(id)!.urgent);
      state.queue.splice(at < 0 ? state.queue.length : at, 0, job.id);
    } else state.queue.push(job.id);
  }
  const free = state.teams.filter((team) => !team.job && team.id < count);
  const urgentWait = () => state.queue.length > 0 && jobs.get(state.queue[0])!.urgent;
  while (free.length > 0 && urgentWait()) free.shift()!.job = state.queue.shift()!;
  // A big project gathers its teams one by one as they come free, before the rest of the line moves on.
  const gather = (id: string) => {
    for (let missing = BUILDERS.project.teams - teamsOn(world, id).length; missing > 0 && free.length > 0; missing -= 1) free.shift()!.job = id;
  };
  for (const job of jobs.values()) if (job.kind === 'project' && teamsOn(world, job.id).length > 0) gather(job.id);
  while (free.length > 0 && state.queue.length > 0) {
    const id = state.queue.shift()!;
    if (jobs.get(id)!.kind === 'project') gather(id);
    else free.shift()!.job = id;
  }
  redraw(world);
}

/** A site that starts or stops waiting looks different, so its meshes are made again; nothing else is. */
function redraw(world: TerrainWorld): void {
  const look = world.builders.queue.join();
  const before = looks.get(world) ?? '';
  if (look === before) return;
  looks.set(world, look);
  const ids = new Set([...look.split(','), ...before.split(',')]);
  if (world.services.some((record) => ids.has(record.id))) world.touchServices();
  if (world.utilities.some((record) => ids.has(record.id))) world.touchUtilities();
  if (world.buildings.some((record) => ids.has(record.id))) world.touchBuildings();
  if (world.landmarks.some((record) => ids.has(record.id))) world.touchLandmarks();
}

/** This job stands in line, so no work is done on it. */
export const waitsForTeam = (world: TerrainWorld, id: string): boolean => world.builders.queue.length > 0 && buildersOn(world) && world.builders.queue.includes(id);

/** The names on a finished building, as they are today. */
const signature = (team: BuilderTeam): string => team.name ?? teamNameKey(team);

/** A job is done: its teams count it and are free for the next one. With a record it also says who built it. */
export function jobDone(world: TerrainWorld, id: string, built?: BuiltWith): void {
  const teams = teamsOn(world, id);
  if (teams.length > 0 && built) {
    built.by = teams.slice(0, 3).map(signature);
    built.byDay = world.builders.day;
  }
  for (const team of teams) {
    team.built += 1;
    team.job = null;
  }
}

/** Work on standing buildings moves on. `finish` is what the end of the work brings. */
export function advanceWork<T extends { id: string; work?: Work }>(world: TerrainWorld, records: readonly T[], days: number, finish: (record: T, work: Work) => void): void {
  for (const record of records) {
    if (!record.work || waitsForTeam(world, record.id)) continue;
    record.work.left = Math.max(0, record.work.left - days * workRate(world, record, record.work.kind));
    if (record.work.left > 0) continue;
    const { work } = record;
    delete record.work;
    jobDone(world, record.id);
    finish(record, work);
  }
}

/** The line is full: nothing more can be ordered until a team is free. Repairs always may. */
export function lineRefusal(world: TerrainWorld, cardId: string | null): { key: string; vars: Record<string, number> } | null {
  if (!buildersOn(world) || (cardId !== null && !needsTeam(cardId))) return null;
  const waiting = world.builders.queue.filter((id) => !world.builders.urgent.includes(id)).length;
  return waiting >= BUILDERS.mostWaiting ? { key: 'msg.builders.full', vars: { n: waiting } } : null;
}
/** Allowed, but it will stand in line first. */
export function lineNote(world: TerrainWorld, cardId: string): string | undefined {
  if (!buildersOn(world) || !needsTeam(cardId) || (world.population < BUILDERS.helpersBelowResidents && world.builders.milestones === 0)) return undefined;
  const count = teamCount(world);
  const free = Math.max(0, count - world.builders.teams.length) + world.builders.teams.filter((team) => team.id < count && !team.job).length;
  return free > 0 ? undefined : 'msg.builders.waits';
}
/** Two yards are the most a city can have. */
export const yardRefusal = (world: TerrainWorld, cardId: string): string | null =>
  cardId === BUILDERS.yard.cardId && world.services.filter((record) => record.cardId === cardId).length >= BUILDERS.yard.most ? 'msg.builders.yards' : null;

/** Nothing has been done yet, so all the money comes back. Something rebuilt or replaced was not empty ground, so it keeps the usual rule. */
export const notBegun = (world: TerrainWorld, id: string): boolean =>
  waitsForTeam(world, id) && !world.builders.urgent.includes(id) && (world.landmarks.find((item) => item.id === id)?.left ?? BUILDERS.project.days) >= BUILDERS.project.days;

/** Move a waiting job one place up. Repairs stay in front of everything else. */
export function moveUp(world: TerrainWorld, id: string): boolean {
  const { queue } = world.builders;
  const at = queue.indexOf(id);
  if (at < 1 || (urgentJob(world, queue[at - 1]) && !urgentJob(world, id))) return false;
  [queue[at - 1], queue[at]] = [queue[at], queue[at - 1]];
  return true;
}
const urgentJob = (world: TerrainWorld, id: string) => jobsOf(world).find((job) => job.id === id)?.urgent ?? false;

/** Call off an extension or a repair that has not begun: the money comes back. */
export function cancelWorkCommand(world: TerrainWorld, record: ServiceRecord | UtilityRecord): Command | null {
  const { work } = record;
  if (!work || !waitsForTeam(world, record.id)) return null;
  const pay = (amount: number) => {
    if (world.treasury !== null) world.treasury = Math.round((world.treasury + amount) * 100) / 100;
  };
  return {
    labelKey: 'cmd.cancelWork',
    moneyDelta: work.paid,
    canUndo: () => ({ ok: true }),
    do: () => { delete record.work; pay(work.paid); },
    undo: () => { record.work = work; pay(-work.paid); },
  };
}

/** Repairs and rebuilt ruins go first. */
export function markUrgent(world: TerrainWorld, id: string): void {
  if (!world.builders.urgent.includes(id)) world.builders.urgent.push(id);
}

export interface PrivateBuilders {
  most: number;
  busy: number;
  /** Sites that replace homes painted with another density. They have builders of their own and take none of the others. */
  replacing: number;
}
/** The builders behind the zones: how many sites they can have at once, and how many they have. */
export function privateBuilders(world: TerrainWorld): PrivateBuilders {
  let busy = 0;
  let replacing = 0;
  for (const building of world.buildings) {
    if (building.state !== 'constructing' || isOwn(world, building)) continue;
    if (building.replaces) replacing += 1;
    else busy += 1;
  }
  return { most: BUILDERS.privateSites + Math.floor(world.population / BUILDERS.privatePerResidents), busy, replacing };
}

/** Once a night: a milestone brings one more team, for good. Returns how many are new. */
export function advanceBuilders(world: TerrainWorld): number {
  if (!buildersOn(world)) return 0;
  const passed = milestonesPassed(world);
  const fresh = Math.max(0, passed - world.builders.milestones);
  world.builders.milestones += fresh;
  if (fresh > 0) syncBuilders(world);
  return fresh;
}
function milestonesPassed(world: TerrainWorld): number {
  const now = stageIndex(stageFor(world.population, world.meta.mode).id);
  return BUILDERS.milestones.filter((id) => stageIndex(id) <= now).length;
}

/** The setting in the builders' panel. Off: everything goes up at once, as before there were teams. */
export function setBuilders(world: TerrainWorld, on: boolean): void {
  if (world.builders.on === on) return;
  world.builders.on = on;
  world.builders.helped = on ? jobsOf(world).map((job) => job.id) : [];
  syncBuilders(world);
}

/** Roughly how many days until a waiting job is begun, from what the teams still have to do. Null when it does not wait. */
export function daysToStart(world: TerrainWorld, id: string, jobs: Job[] = jobsOf(world)): number | null {
  const at = world.builders.queue.indexOf(id);
  if (at < 0) return null;
  const left = new Map(jobs.map((job) => [job.id, job.left]));
  const free = teamsOf(world).filter((team) => team.id < teamCount(world)).map((team) => (team.job ? (left.get(team.job) ?? 0) : 0));
  for (const waiting of world.builders.queue.slice(0, at)) {
    free.sort((a, b) => a - b);
    free[0] += left.get(waiting) ?? 0;
  }
  return Math.min(...free);
}

/** Work in a save; junk is none. */
export function savedWork(raw: unknown): Work | undefined {
  const item = (raw && typeof raw === 'object' ? raw : {}) as Partial<Work>;
  const left = Number(item.left);
  if ((item.kind !== 'upgrade' && item.kind !== 'repair') || !(left > 0)) return undefined;
  return { kind: item.kind, left, total: Math.max(left, Number(item.total) || 0), paid: Math.max(0, Number(item.paid) || 0) };
}

/** Who works on a site, or how long it waits, for its card. Null when nothing is being built there. */
export function siteNote(world: TerrainWorld, id: string, isPrivate = false): Sentence | null {
  const jobs = jobsOf(world);
  const job = jobs.find((item) => item.id === id);
  if (!job) {
    const building = isPrivate ? world.buildingById(id) : undefined;
    return building?.state === 'constructing' ? { key: 'builders.note.private', vars: { n: Math.max(1, Math.ceil(building.daysLeft)) } } : null;
  }
  const n = Math.max(1, Math.ceil(job.left));
  if (waitsForTeam(world, id)) {
    return { key: 'builders.note.waits', vars: { place: world.builders.queue.indexOf(id) + 1, n: Math.max(1, Math.ceil(daysToStart(world, id, jobs) ?? 0)) } };
  }
  const teams = teamsOn(world, id);
  if (teams.length === 0) return { key: 'builders.note.plain', vars: { n } };
  if (job.kind === 'project' && teams.length < BUILDERS.project.teams) return { key: 'builders.note.gathers', vars: { here: teams.length, n: BUILDERS.project.teams } };
  return named(teams.length === 1 ? `builders.note.${job.kind}` : `builders.note.${job.kind}${Math.min(3, teams.length)}`, teams.map(signature), { n });
}

/** A sentence with one to three team names in it: `team`, `team2` and `team3`. */
function named(key: string, by: string[], vars: Record<string, string | number>): Sentence {
  const line: Sentence = { key, vars: { ...vars }, names: {} };
  by.slice(0, 3).forEach((name, at) => {
    const slot = at === 0 ? 'team' : `team${at + 1}`;
    if (name.startsWith('builders.team.')) line.names![slot] = name;
    else line.vars![slot] = name;
  });
  return line;
}

/** "Built by the Early Birds, spring 1950". Null when nobody knows who built it. */
export function builtByLine(world: TerrainWorld, record: BuiltWith, day = record.byDay): Sentence | null {
  if (!record.by || day === undefined) return null;
  const { season, year } = dateOf(world, day);
  const line = record.by.length === 0 ? named('builders.by.private', [], { year }) : named(`builders.by.${Math.min(3, record.by.length)}`, record.by, { year });
  return { ...line, names: { ...line.names, season: `builders.season.${season}` } };
}

type Site = BuiltWith & { id: string; paid: number };
/** The record behind a job of the kind "build". */
export function siteOf(world: TerrainWorld, id: string): Site | undefined {
  return world.services.find((item) => item.id === id) ?? world.utilities.find((item) => item.id === id) ?? world.buildingById(id);
}

/** What "fast" adds to the price of this job. */
export const fastPrice = (world: TerrainWorld, job: Pick<Job, 'id' | 'paid'>): number => {
  const site = siteOf(world, job.id);
  const base = site?.speed === 'fast' ? job.paid / (1 + BUILDERS.speed.fastExtra) : job.paid;
  return world.treasury === null ? 0 : Math.round(base * BUILDERS.speed.fastExtra);
};
/** The choice stays open until a quarter of the work is done. A rebuilt ruin or a new plant on an old spot has none. */
export const canChooseSpeed = (job: Job): boolean => job.kind === 'build' && !job.urgent && job.done < BUILDERS.speed.chooseUntil;

/** Fast, normal or careful for one building, as a step that can be undone. Null when it is too late, no change, or too dear. */
export function speedCommand(world: TerrainWorld, id: string, speed: BuildSpeed): Command | null {
  const job = jobsOf(world).find((item) => item.id === id);
  const site = siteOf(world, id);
  if (!job || !site || !canChooseSpeed(job) || job.speed === speed) return null;
  const before = site.speed;
  const extra = fastPrice(world, job);
  const price = (speed === 'fast' ? extra : 0) - (before === 'fast' ? extra : 0);
  if (world.treasury !== null && price > world.treasury) return null;
  const set = (value: BuiltWith['speed'], cost: number) => {
    if (value) site.speed = value;
    else delete site.speed;
    site.paid += cost;
    if (world.treasury !== null) world.treasury = Math.round((world.treasury - cost) * 100) / 100;
  };
  return {
    labelKey: 'cmd.buildSpeed',
    moneyDelta: -price,
    canUndo: () => ({ ok: true }),
    canRedo: () => (world.treasury !== null && price > world.treasury ? { ok: false, reasonKey: 'msg.money.notEnough', reasonVars: { cost: price } } : { ok: true }),
    do: () => set(speed === 'normal' ? undefined : speed, price),
    undo: () => set(before, -price),
  };
}

const freeTeams = (world: TerrainWorld): BuilderTeam[] => {
  const count = teamCount(world);
  return world.builders.teams.filter((team) => !team.job && team.id < count);
};
/** A second team can join while one works alone and another is free. */
export const canSendSecond = (world: TerrainWorld, job: Job): boolean => job.kind !== 'project' && teamsOn(world, job.id).length === 1 && freeTeams(world).length > 0;
/** Send a second team to a job, or call it back. */
export function secondTeam(world: TerrainWorld, id: string, send: boolean): boolean {
  const teams = teamsOn(world, id);
  const job = jobsOf(world).find((item) => item.id === id);
  if (!job || job.kind === 'project') return false;
  if (send && canSendSecond(world, job)) freeTeams(world)[0].job = id;
  else if (!send && teams.length > 1) teams[1].job = null;
  else return false;
  syncBuilders(world);
  return true;
}

export const NAME_MOST = 24;
/** Call a team something else; an empty name gives its own back. `others` are the names of the other teams as the player reads them. */
export function renameTeam(world: TerrainWorld, id: number, raw: string, others: string[]): boolean {
  const team = world.builders.teams.find((item) => item.id === id);
  const name = raw.trim().replace(/\s+/g, ' ').slice(0, NAME_MOST);
  if (!team || others.some((other) => other.trim().toLowerCase() === name.toLowerCase())) return false;
  team.name = name || null;
  return true;
}

/** Why a big project cannot begin here yet. */
export function projectRefusal(world: TerrainWorld): { key: string; vars: Record<string, number> } | null {
  if (!buildersOn(world)) return null;
  const n = teamCount(world);
  return n < BUILDERS.project.cityTeams ? { key: 'msg.builders.project', vars: { need: BUILDERS.project.cityTeams, n } } : null;
}
/** The stage a project has reached, 0 to 3; null once it stands. */
export const projectStage = (record: Pick<LandmarkRecord, 'left'>): number | null =>
  record.left ? Math.min(BUILDERS.project.stages - 1, Math.floor((1 - record.left / BUILDERS.project.days) * BUILDERS.project.stages)) : null;
/** Stop a project, or go on with it. Its teams are free at once and its stage stays as it is. */
export function pauseProject(world: TerrainWorld, id: string, paused: boolean): void {
  const record = world.landmarks.find((item) => item.id === id);
  if (!record?.left) return;
  if (paused) record.paused = true;
  else delete record.paused;
  syncBuilders(world);
}

/** What a landmark's card says: the work on it, or the plaque beside it. */
export function projectLines(world: TerrainWorld, record: LandmarkRecord): Sentence[] {
  const stage = projectStage(record);
  if (stage === null) {
    const by = builtByLine(world, record);
    return by ? [{ key: 'builders.project.plaque' }] : [];
  }
  const vars = { n: stage + 1, of: BUILDERS.project.stages };
  if (record.paused) return [{ key: 'builders.project.paused', vars }];
  const note = siteNote(world, record.id);
  return [{ key: 'builders.project.stage', vars }, ...(note ? [note] : [])];
}

export interface ProjectEvents {
  /** Projects that reached their next stage today. */
  stages: LandmarkRecord[];
  finished: LandmarkRecord[];
}
/** Big projects move on while all their teams are there. The last day brings a plaque, a star for each team, and gold for the best. */
export function advanceProjects(world: TerrainWorld, days: number): ProjectEvents {
  const events: ProjectEvents = { stages: [], finished: [] };
  if (!(days > 0)) return events;
  for (const record of world.landmarks) {
    if (!record.left || record.paused) continue;
    const teams = teamsOn(world, record.id);
    if (buildersOn(world) && teams.length < BUILDERS.project.teams) continue;
    const before = projectStage(record);
    record.left = Math.max(0, record.left - days * workRate(world, record, 'project'));
    if (record.left > 0) {
      if (projectStage(record) !== before) {
        events.stages.push(record);
        world.touchLandmarks();
      }
      continue;
    }
    delete record.left;
    for (const team of teams) {
      if (starsOf(team) >= BUILDERS.stars.most) team.gold = true;
      else team.bonus += 1;
    }
    jobDone(world, record.id, record);
    events.finished.push(record);
    world.touchLandmarks();
  }
  return events;
}

/** The land value careful buildings add around them, never more than `most` on one spot. */
export function carefulField(world: TerrainWorld): Map<number, number> {
  const field = new Map<number, number>();
  const { landValue, radiusTiles, most } = BUILDERS.careful;
  const stands = [...world.services.filter((record) => record.daysLeft <= 0), ...world.utilities.filter((record) => record.state !== 'constructing'), ...world.buildings.filter((record) => record.speed && record.state === 'built')];
  for (const record of stands) {
    if (record.speed !== 'careful') continue;
    for (let z = record.z0 - radiusTiles; z <= record.z1 + radiusTiles; z += 1) {
      for (let x = record.x0 - radiusTiles; x <= record.x1 + radiusTiles; x += 1) {
        if (!world.inBounds(x, z)) continue;
        const index = world.cellIndex(x, z);
        field.set(index, Math.min(most, (field.get(index) ?? 0) + landValue));
      }
    }
  }
  return field;
}

const texts = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []);

/** A city from before the teams keeps every site it has begun going, and has its milestones already. */
export function applySavedBuilders(world: TerrainWorld, raw: unknown): void {
  if (!raw || typeof raw !== 'object') {
    world.builders = emptyBuilders();
    world.builders.milestones = milestonesPassed(world);
    world.builders.helped = jobsOf(world).map((job) => job.id);
    syncBuilders(world);
    return;
  }
  const item = raw as Partial<BuildersState>;
  const state = emptyBuilders(item.on !== false);
  state.milestones = Math.min(BUILDERS.milestones.length, Math.max(0, Math.floor(Number(item.milestones)) || 0));
  state.queue = texts(item.queue);
  state.helped = texts(item.helped);
  state.urgent = texts(item.urgent);
  state.careful = item.careful === true;
  state.day = Math.max(1, Math.floor(Number(item.day)) || 1);
  for (const team of (Array.isArray(item.teams) ? item.teams : []).slice(0, BUILDERS.maxTeams)) {
    const job = typeof team?.job === 'string' ? team.job : null;
    state.teams.push({
      id: state.teams.length,
      name: typeof team?.name === 'string' && team.name.trim() ? team.name.trim().slice(0, 24) : null,
      built: Math.max(0, Math.floor(Number(team?.built)) || 0),
      bonus: Math.min(BUILDERS.stars.most, Math.max(0, Math.floor(Number(team?.bonus)) || 0)),
      gold: team?.gold === true,
      outfit: BUILDERS.outfits.some((item) => item.id === team?.outfit) ? team!.outfit : null,
      job,
    });
  }
  world.builders = state;
  syncBuilders(world);
}
