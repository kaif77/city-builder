import data from '../data/fun.json';
import { jobsOf, personalityOf, siteOf, teamsOn } from '../engine/builders';
import type { BuilderTeam } from '../engine/buildersState';
import type { TerrainWorld } from '../engine/world';
import { hash01, seedOf } from '../render/hash01';

/**
 * What the crews get up to (builder-teams.md §23). It is only for show: this file reads the teams and never
 * changes them, so a tea break costs nobody a minute.
 */
const RULES = data.crew;

export type Act = 'work' | 'tea' | 'oops' | 'quirk';
export interface CrewSite {
  id: string;
  team: BuilderTeam;
  personality: string;
  /** Footprint, in cells. */
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  done: number;
}
export interface ActNow {
  act: Act;
  /** Which one it is, so every tea break and every joke gets a line of its own. */
  turn: number;
  /** Seconds since it began. */
  since: number;
}

/** The sites with a team at work nearest to the middle of the screen. */
export function crewSites(world: TerrainWorld, x: number, z: number): CrewSite[] {
  const near = jobsOf(world)
    .map((job) => ({ job, away: Math.hypot(job.x - x, job.z - z) }))
    .filter(({ away }) => away <= RULES.radiusCells)
    .sort((a, b) => a.away - b.away);
  const sites: CrewSite[] = [];
  for (const { job } of near) {
    if (sites.length >= RULES.sites) break;
    const team = teamsOn(world, job.id)[0];
    const record = team && (world.services.find((item) => item.id === job.id) ?? world.utilities.find((item) => item.id === job.id) ?? world.buildingById(job.id) ?? world.landmarks.find((item) => item.id === job.id));
    if (!record) continue;
    sites.push({ id: job.id, team, personality: personalityOf(team), x0: record.x0, z0: record.z0, x1: record.x1, z1: record.z1, done: job.done });
  }
  return sites;
}

/** A site is gone from the list: true when the building stands, so there is something to wave about. */
export const wasFinished = (world: TerrainWorld, id: string): boolean => {
  const record = siteOf(world, id) ?? world.landmarks.find((item) => item.id === id);
  return record !== undefined && !jobsOf(world).some((job) => job.id === id) && !('state' in record && record.state === 'constructing');
};

/**
 * What a crew is doing at this moment. Time goes by in turns of half a minute, and most turns are plain work.
 * An "oops" never starts late in a job, so it is always put right before the building is finished.
 */
export function actNow(id: string, seconds: number, done: number, calm: boolean): ActNow {
  const seed = seedOf(id);
  const time = seconds + hash01(seed) * RULES.slotSeconds;
  const turn = Math.floor(time / RULES.slotSeconds);
  const into = time - turn * RULES.slotSeconds;
  const work: ActNow = { act: 'work', turn, since: into };
  if (!calm || into < RULES.actFrom || into > RULES.actTo) return work;
  const roll = hash01(seed + turn * 7919);
  const since = into - RULES.actFrom;
  if (roll < RULES.teaChance) return { act: 'tea', turn, since };
  if (roll < RULES.teaChance + RULES.oopsChance) return done < RULES.oopsUntilDone ? { act: 'oops', turn, since } : work;
  if (roll < RULES.teaChance + RULES.oopsChance + RULES.quirkChance) return { act: 'quirk', turn, since };
  return work;
}

/** Fires and disasters are no time for jokes. */
export const isCalm = (world: TerrainWorld): boolean => !world.fires.some((fire) => !fire.out) && (world.disasters?.active.length ?? 0) === 0;

/** One of `count` lines, a different one each turn. */
export const pick = (seed: number, count: number): number => 1 + (Math.floor(hash01(seed) * 997) % count);
