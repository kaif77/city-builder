/**
 * Builder teams (docs/specs/builder-teams.md, design by the owner 2026-12-28).
 *
 * What the player places waits for one of the city's teams; zones have private builders of their own. The list
 * of jobs is read from the city itself (everything that is going up, being extended or repaired), so placing,
 * undoing, loading and bulldozing need nothing special: `syncBuilders` hands the free teams to whatever waits.
 */
import data from '../data/builders.json';
import { constructionDaysForSize, type BuildingRecord } from './buildings';
import { emptyBuilders, type BuildersState, type BuilderTeam } from './buildersState';
import type { Command } from './commands';
import { stageFor, stageIndex } from './progression';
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
  kind: 'build' | 'upgrade' | 'repair';
  urgent: boolean;
  nameKey: string;
  /** Days of work left. */
  left: number;
  /** And how many there were at the start. */
  total: number;
  x: number;
  z: number;
  paid: number;
}

const NO_TEAM = new Set(BUILDERS.noTeamCards);
export const needsTeam = (cardId: string): boolean => !NO_TEAM.has(cardId);

/** Teams only work where the setting is on, never in Sandbox. */
export const buildersOn = (world: TerrainWorld): boolean => world.builders.on && world.meta.mode !== 'sandbox';

const isOwn = (world: TerrainWorld, building: BuildingRecord) => building.placedBy === 'player' || world.builders.urgent.includes(building.id);

/** Everything the player's teams have to do, in no order. */
export function jobsOf(world: TerrainWorld): Job[] {
  const jobs: Job[] = [];
  const { urgent } = world.builders;
  const add = (record: { id: string; x0: number; z0: number; x1: number; z1: number; paid?: number }, nameKey: string, kind: Job['kind'], left: number, total: number, paid: number) =>
    jobs.push({ id: record.id, kind, nameKey, left, total, paid, urgent: kind === 'repair' || urgent.includes(record.id), x: (record.x0 + record.x1 + 1) / 2, z: (record.z0 + record.z1 + 1) / 2 });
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
  return jobs;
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
  for (let id = state.teams.length; id < count; id += 1) state.teams.push({ id, name: null, built: 0, job: null });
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
    if (early) state.helped.push(job.id);
    else if (job.urgent) {
      const at = state.queue.findIndex((id) => !jobs.get(id)!.urgent);
      state.queue.splice(at < 0 ? state.queue.length : at, 0, job.id);
    } else state.queue.push(job.id);
  }
  for (const team of state.teams) {
    if (state.queue.length === 0) break;
    if (!team.job && team.id < count) team.job = state.queue.shift()!;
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
}

/** This job stands in line, so no work is done on it. */
export const waitsForTeam = (world: TerrainWorld, id: string): boolean => world.builders.queue.length > 0 && buildersOn(world) && world.builders.queue.includes(id);
export const teamOn = (world: TerrainWorld, id: string): BuilderTeam | undefined => world.builders.teams.find((team) => team.job === id);

/** A job is done: its team counts it and is free for the next one. */
export function jobDone(world: TerrainWorld, id: string): void {
  const team = teamOn(world, id);
  if (!team) return;
  team.built += 1;
  team.job = null;
}

/** Work on standing buildings moves on. `finish` is what the end of the work brings. */
export function advanceWork<T extends { id: string; work?: Work }>(world: TerrainWorld, records: readonly T[], days: number, finish: (record: T, work: Work) => void): void {
  for (const record of records) {
    if (!record.work || waitsForTeam(world, record.id)) continue;
    record.work.left = Math.max(0, record.work.left - days);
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
export const notBegun = (world: TerrainWorld, id: string): boolean => waitsForTeam(world, id) && !world.builders.urgent.includes(id);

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
}
/** The builders behind the zones: how many sites they can have at once, and how many they have. */
export function privateBuilders(world: TerrainWorld): PrivateBuilders {
  let busy = 0;
  for (const building of world.buildings) if (building.state === 'constructing' && !isOwn(world, building)) busy += 1;
  return { most: BUILDERS.privateSites + Math.floor(world.population / BUILDERS.privatePerResidents), busy };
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
  const team = teamOn(world, id);
  if (!team) return { key: 'builders.note.plain', vars: { n } };
  return team.name ? { key: `builders.note.${job.kind}`, vars: { n, team: team.name } } : { key: `builders.note.${job.kind}`, vars: { n }, names: { team: teamNameKey(team) } };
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
  const taken = new Set<string>();
  for (const team of (Array.isArray(item.teams) ? item.teams : []).slice(0, BUILDERS.maxTeams)) {
    const job = typeof team?.job === 'string' && !taken.has(team.job) ? team.job : null;
    if (job) taken.add(job);
    state.teams.push({
      id: state.teams.length,
      name: typeof team?.name === 'string' && team.name.trim() ? team.name.trim().slice(0, 24) : null,
      built: Math.max(0, Math.floor(Number(team?.built)) || 0),
      job,
    });
  }
  world.builders = state;
  syncBuilders(world);
}
