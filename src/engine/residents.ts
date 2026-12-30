import { loudestNeed, type NeedId } from './cityNeeds';
import data from '../data/residents.json';
import { homesHappiness, type ApprovalReasonId } from './approval';
import type { BuildingRecord } from './buildings';
import { feedMinute, feedOf, type Verbosity } from './feed';
import type { WarningId } from './cityWarnings';
import { parksCoverage } from './parks';
import { populationReport } from './population';
import { serviceCard } from './services';
import { solveUtilities } from './utilities';
import type { TerrainWorld, TileCoord } from './world';

/**
 * "People are saying" (owner design 2026-12-28, "City talk"): one resident at a time says something that is
 * true for the home they live in. The same thing said again joins the earlier post. Nothing here touches
 * the simulation.
 */

export interface ResidentFaceLook {
  skin: string;
  hair: string;
  hairColour: string;
  shirt: string;
  extra?: string;
}

export interface Resident {
  id: string;
  name: string;
  handle: string;
  manner: string;
  face: ResidentFaceLook;
}

interface TopicRule {
  id: string;
  mood: 'happy' | 'sad';
  points?: number;
  from?: number;
  days?: number;
  level?: number;
  money?: boolean;
  /** Said while the city misses this (city-needs.md). */
  need?: NeedId;
}

export const RESIDENTS = data.residents as Resident[];
export const TOPICS = data.topics as TopicRule[];
export const TALK = data;
const THANKS = data.thanks as Record<string, string>;
const RESIDENT_BY_ID = new Map(RESIDENTS.map((item) => [item.id, item]));

export const resident = (id: string): Resident | undefined => RESIDENT_BY_ID.get(id);

export interface Voice {
  id: number;
  residentId: string;
  /** A topic of `residents.json`, or the thing somebody says thank you for. */
  topic: string;
  mood: 'happy' | 'sad' | 'thanks';
  textKey: string;
  day: number;
  minute: number;
  /** How many people live in homes for which it is true. */
  people: number;
  /** The nearest service building, or the side of town. */
  place: { key: string; near?: string };
  focus: TileCoord;
}

/** Real seconds between two posts. */
export const secondsBetween = (verbosity: Verbosity): number => data.seconds[verbosity];

/** The approval line each topic listens to, for the topics that have one. */
const REASON: Partial<Record<string, ApprovalReasonId>> = {
  smoke: 'pollution',
  crime: 'crime',
  health: 'health',
  deathcare: 'deathcare',
  commute: 'commute',
  taxes: 'taxes',
  funding: 'funding',
  disaster: 'disaster',
  goodLand: 'landValue',
  shortCommute: 'commute',
  lowTax: 'taxes',
};

interface Heard {
  rule: TopicRule;
  people: number;
  homes: BuildingRecord[];
}

/** Everything somebody in the city could truthfully say now, with who it is true for. */
export function whatPeopleFeel(world: TerrainWorld, day: number): Heard[] {
  const homes = homesHappiness(world);
  if (homes.length === 0) return [];
  const supply = solveUtilities(world).byBuilding;
  // One missing thing at a time, or nobody would talk about anything else.
  const asked = loudestNeed(world);
  const parks = parksCoverage(world);
  const jobless = populationReport(world).unemployed;
  const heard = TOPICS.filter((rule) => !(rule.money && world.meta.mode === 'sandbox')).map((rule): Heard => ({ rule, people: 0, homes: [] }));
  for (const { home, reasons } of homes) {
    const has = supply[home.id];
    for (const item of heard) {
      const { rule } = item;
      const line = REASON[rule.id];
      let holds = false;
      if (line && rule.points !== undefined) holds = rule.points < 0 ? reasons[line] <= rule.points : reasons[line] >= rule.points;
      else if (rule.id === 'noPower') holds = has?.power === false;
      else if (rule.id === 'noWater') holds = has?.water === false;
      else if (rule.id === 'sewage') holds = has?.sewage === false;
      else if (rule.id === 'jobless') holds = jobless >= (rule.from ?? 0);
      else if (rule.id === 'newHome') holds = home.builtDay > 0 && day - home.builtDay <= (rule.days ?? 0);
      else if (rule.need) holds = rule.need === asked;
      else if (rule.id === 'growing') holds = home.level >= (rule.level ?? 0);
      else if (rule.id === 'park') holds = (parks.coveredBy[home.id]?.length ?? 0) > 0;
      if (!holds) continue;
      item.people += home.residents;
      item.homes.push(home);
    }
  }
  const unemployed = heard.find((item) => item.rule.id === 'jobless');
  if (unemployed && unemployed.homes.length > 0) unemployed.people = jobless;
  return heard.filter((item) => item.homes.length > 0);
}

/** Where somebody lives, in words a player can find on the map. */
export function placeOf(world: TerrainWorld, home: BuildingRecord): Voice['place'] {
  let near: string | null = null;
  let best: number = data.nearTiles;
  for (const record of world.services) {
    if (record.daysLeft > 0) continue;
    const away = Math.max(Math.abs(record.x0 - home.x0), Math.abs(record.z0 - home.z0));
    const card = serviceCard(record.cardId);
    if (card && away < best) [near, best] = [card.nameKey, away];
  }
  if (near) return { key: 'voices.lives', near };
  const homes = world.buildings;
  const x = home.x0 - homes.reduce((sum, item) => sum + item.x0, 0) / homes.length;
  const z = home.z0 - homes.reduce((sum, item) => sum + item.z0, 0) / homes.length;
  if (Math.max(Math.abs(x), Math.abs(z)) < data.nearTiles / 2) return { key: 'voices.side.middle' };
  const side = Math.abs(x) > Math.abs(z) ? (x > 0 ? 'east' : 'west') : z > 0 ? 'south' : 'north';
  return { key: `voices.side.${side}` };
}

export const voicesOf = (world: TerrainWorld): Voice[] => (feedOf(world).voices ??= []);

/** The newest posts first, as the panel lists them. */
export const latestVoices = (world: TerrainWorld): Voice[] => voicesOf(world).slice(-data.shown).reverse();

const nextId = (list: readonly Voice[]): number => list.reduce((most, item) => Math.max(most, item.id), 0) + 1;

/** The resident who has been silent the longest, so everybody gets a turn. */
function whoSpeaks(list: readonly Voice[]): Resident {
  const last = new Map(list.map((item, index) => [item.residentId, index]));
  const start = nextId(list) * 7;
  return RESIDENTS.map((_, index) => RESIDENTS[(start + index) % RESIDENTS.length]).reduce((best, item) => ((last.get(item.id) ?? -1) < (last.get(best.id) ?? -1) ? item : best));
}

function add(world: TerrainWorld, voice: Voice): Voice {
  const list = voicesOf(world);
  list.push(voice);
  if (list.length > data.keep) list.splice(0, list.length - data.keep);
  return voice;
}

const centre = (home: BuildingRecord): TileCoord => ({ x: Math.floor((home.x0 + home.x1) / 2), z: Math.floor((home.z0 + home.z1) / 2) });

/**
 * One resident speaks. Something nobody said lately comes first, a happy post after an unhappy one if there
 * is a choice, and what touches the most people before the rest. When everything has been said, the oldest
 * post is brought up to date and moves to the top. Null when nobody lives here or, on Quiet, nobody complains.
 */
export function speakUp(world: TerrainWorld, now: { day: number; minute: number }): Voice | null {
  const quiet = feedOf(world).verbosity === 'quiet';
  const heard = whatPeopleFeel(world, now.day).filter((item) => !quiet || item.rule.mood === 'sad');
  if (heard.length === 0) return null;
  const list = voicesOf(world);
  const minute = feedMinute(now.day, now.minute);
  const recent = (topic: string): Voice | undefined =>
    list.find((item) => item.topic === topic && item.mood !== 'thanks' && minute - feedMinute(item.day, item.minute) < data.foldHours * 60);
  const fresh = heard.filter((item) => !recent(item.rule.id));
  if (fresh.length === 0) {
    const oldest = list.find((item) => heard.some((other) => other.rule.id === item.topic && recent(item.topic) === item));
    if (!oldest) return null;
    list.splice(list.indexOf(oldest), 1);
    oldest.people = heard.find((item) => item.rule.id === oldest.topic)!.people;
    return add(world, oldest);
  }
  const lastMood = list[list.length - 1]?.mood;
  const order = (item: Heard): number => (item.rule.mood === lastMood ? 0 : 1e9) + item.people;
  const pick = fresh.reduce((best, item) => (order(item) > order(best) ? item : best));
  const id = nextId(list);
  const person = whoSpeaks(list);
  const home = pick.homes[(id * 31) % pick.homes.length];
  return add(world, {
    id,
    residentId: person.id,
    topic: pick.rule.id,
    mood: pick.rule.mood,
    textKey: `voices.say.${pick.rule.id}.${person.manner}.${id % data.phrasings}`,
    ...now,
    people: pick.people,
    place: placeOf(world, home),
    focus: centre(home),
  });
}

/** Somebody near a solved problem says thank you. Null for a problem residents do not feel, or on Quiet. */
export function sayThanks(world: TerrainWorld, problem: { id: WarningId; spot: TileCoord | null }, now: { day: number; minute: number }): Voice | null {
  const thing = THANKS[problem.id];
  if (!thing || feedOf(world).verbosity === 'quiet') return null;
  const homes = world.buildings.filter((item) => item.state === 'built' && item.residents > 0);
  if (homes.length === 0) return null;
  const away = (home: BuildingRecord): number => (problem.spot ? Math.abs(home.x0 - problem.spot.x) + Math.abs(home.z0 - problem.spot.z) : 0);
  const home = homes.reduce((best, item) => (away(item) < away(best) ? item : best));
  const list = voicesOf(world);
  const person = whoSpeaks(list);
  return add(world, {
    id: nextId(list),
    residentId: person.id,
    topic: thing,
    mood: 'thanks',
    textKey: `voices.thanks.${thing}.${person.manner}`,
    ...now,
    people: 0,
    place: placeOf(world, home),
    focus: centre(home),
  });
}

/** Posts from a save: anything that is not one of ours is left out. */
export function loadVoices(raw: unknown): Voice[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Voice => {
      if (!item || typeof item !== 'object') return false;
      const numbers = [item.id, item.day, item.minute, item.people, item.focus?.x, item.focus?.z];
      if (!numbers.every((value) => typeof value === 'number' && Number.isFinite(value))) return false;
      const known = item.mood === 'thanks' ? Object.values(THANKS).includes(item.topic) : TOPICS.some((rule) => rule.id === item.topic && rule.mood === item.mood);
      return known && RESIDENT_BY_ID.has(item.residentId) && String(item.textKey).startsWith('voices.') && String(item.place?.key).startsWith('voices.');
    })
    .slice(-data.keep)
    .map((item) => ({ ...item, place: { ...item.place }, focus: { x: item.focus.x, z: item.focus.z } }));
}
