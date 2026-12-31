import balance from '../data/balance.json';
import feedData from '../data/feed-templates.json';
import personasData from '../data/personas.json';
import type { FeedFacts } from './feedFacts';
import type { Sentence } from './lotReason';
import { loadVoices, type Voice } from './residents';
import type { TerrainWorld } from './world';

/**
 * The city feed (`city-info-feed.md` §2, §4, §10, §19, §20 and §21) — Phase 8.
 *
 * One short post at a time, from a citizen, City Hall, the utility board, the builder or the
 * tutorial guide. A post is data: a template says who writes it, what kind of event it belongs to,
 * how often it may repeat, how serious it is and which locale key carries its words. This module
 * only decides **whether** a template may post now and keeps the ring buffer of the last 100.
 *
 * The rules, all of them from the approved spec:
 *
 * - **no invented posts** — a template only posts when the game calls `emitFeed` for it;
 * - **no same-day duplicates** — a second call for the same template on the same day folds into
 *   the earlier card as ×N (§21) instead of adding a copy;
 * - **cooldown** — `cooldownDays` must pass before the same template posts again;
 * - **once** — a `once` template posts at most once in a city's life;
 * - **verbosity** — Quiet lets only severity 2 through, To the point everything but severity 0's
 *   noise, Chatty everything (the panel's three settings);
 * - **Sandbox hides money posts** (owner answer 2026-11-18);
 * - **priority by severity** — the cards on show are the newest `visible` posts, ordered worst
 *   first, so a fire outranks a quiet tip that arrived in the same moment.
 *
 * Nothing here touches the simulation: the feed only reads and records.
 */

export const FEED = balance.feed;

export type Verbosity = 'chatty' | 'normal' | 'quiet';
export const VERBOSITIES: readonly Verbosity[] = ['chatty', 'normal', 'quiet'];

/** 0 quiet, 1 worth a word, 2 a warning that also gets the screen-reader live region (§14). */
export type Severity = 0 | 1 | 2;

export type FeedTrigger =
  | 'tip'
  | 'firstRoad'
  | 'firstZone'
  | 'noPower'
  | 'noWater'
  | 'sewage'
  | 'garbage'
  | 'ribbonCutting'
  | 'dailyBalance'
  | 'stageChange'
  | 'arrival'
  | 'approvalDrop'
  | 'unemployment'
  | 'commute'
  | 'schooling'
  | 'fire'
  | 'fireOut'
  | 'ruin'
  | 'blockedLot'
  | 'sandboxMoney'
  | 'dealRequest'
  | 'scenarioStage'
  | 'scenarioCleared'
  | 'neighbourNews'
  | 'shelvesEmpty'
  // Phase 10: one post per disaster, and one when the last ruin is cleared.
  | 'disasterFire'
  | 'disasterTornado'
  | 'disasterEarthquake'
  | 'disasterMeteor'
  | 'disasterFlood'
  | 'disasterRecovered'
  // Phase 11: a new bus line, a jam and a neighbourhood with no way out.
  | 'busLine'
  | 'jam'
  | 'disconnected'
  // Phase 14: one post per badge earned (achievements.md §6).
  | 'achievement'
  // Phase 15A: the guide says one line as each tutorial step is done (tutorial.md §6).
  | 'guideStep'
  // Play-test 20k (126): small news that goes straight to the list, without a pop-up.
  | 'cityNews';

export interface Persona {
  id: string;
  /** A proper noun, written by us in `personas.json` (owner decision 2026-11-18). */
  name: string;
  handle: string;
  kind: string;
  /** The locale key of what this persona is, e.g. "City Treasurer". */
  roleKey: string;
}

export const PERSONAS = personasData.personas as Persona[];

const PERSONA_BY_ID = new Map(PERSONAS.map((entry) => [entry.id, entry]));

export function persona(id: string): Persona | undefined {
  return PERSONA_BY_ID.get(id);
}

/** A template's row in `feed-templates.json`. */
export interface FeedTemplate {
  id: string;
  persona: string;
  trigger: FeedTrigger;
  variant?: string;
  severity: Severity;
  cooldownDays: number;
  once?: boolean;
  /** True when the post is about money, so Sandbox hides it (§9). */
  money?: boolean;
  /** False when a later phase owns the trigger; the row then never posts. */
  built?: boolean;
  likes: number;
  reposts: number;
  textKey: string;
  vars?: string[];
}

export const TEMPLATES = feedData.templates as FeedTemplate[];

const TEMPLATE_BY_ID = new Map(TEMPLATES.map((entry) => [entry.id, entry]));

export function templateById(id: string): FeedTemplate | undefined {
  return TEMPLATE_BY_ID.get(id);
}

/** The row a trigger and its optional variant pick. */
export function templateFor(trigger: FeedTrigger, variant?: string): FeedTemplate | undefined {
  return TEMPLATES.find(
    (entry) => entry.trigger === trigger && (variant === undefined ? entry.variant === undefined : entry.variant === variant),
  );
}

export interface FeedPost {
  /** Unique, stable: the template, the day and a counter. Never reused. */
  id: string;
  templateId: string;
  personaId: string;
  day: number;
  /** Minute of the game day (0–1439) the post was stamped with. */
  minute: number;
  severity: Severity;
  textKey: string;
  vars: Record<string, string | number>;
  /** Values that are text keys themselves, translated when the post is shown. */
  names?: Record<string, string>;
  /** A lasting problem that has ended since: the post stays in the history but is no headline any more. */
  over?: boolean;
  likes: number;
  reposts: number;
  /** How many times the same template folded into this card (§21). Starts at 1. */
  repeats: number;
  /** Where the card's Show button flies the camera, when the post is about one place. */
  focus?: { x: number; z: number } | null;
}

/** The saved feed block. */
export interface FeedState {
  /** Newest last. At most `feed.keep` posts. */
  posts: FeedPost[];
  /** The last day each template posted, so the cooldown can be measured. */
  lastDay: Record<string, number>;
  /** The newest post the player has opened the feed to; the unread count reads from here. */
  lastReadId: string | null;
  verbosity: Verbosity;
  /** A counter for post ids, so two posts in the same day never collide. */
  nextId: number;
  /** What residents said lately (`residents.ts`), newest last. Missing in saves from before 2026-12-28. */
  voices?: Voice[];
}

export function defaultFeed(): FeedState {
  // A new city starts Chatty so the Guide's two starter tips are heard (owner answer 2026-11-18:
  // the Guide writes exactly two). The player can turn it down to To the point or Quiet.
  return { posts: [], lastDay: {}, lastReadId: null, verbosity: 'chatty', nextId: 1 };
}

/** The feed block of a world, made on first use so an older save needs no migration step. */
export function feedOf(world: TerrainWorld): FeedState {
  if (!world.feed) world.feed = defaultFeed();
  return world.feed;
}

/** Absolute game minutes since day 1, 00:00 — the one clock the card window is measured on. */
export function feedMinute(day: number, minute: number): number {
  return (Math.max(1, day) - 1) * 1440 + Math.min(1439, Math.max(0, minute));
}

/** May this severity post at this verbosity? Quiet is severity 2 only (§17). */
export function allows(verbosity: Verbosity, severity: Severity): boolean {
  if (verbosity === 'quiet') return severity >= FEED.quietSeverity;
  if (verbosity === 'normal') return severity >= FEED.normalSeverity;
  return severity >= FEED.chattySeverity;
}

export interface FeedEvent {
  trigger: FeedTrigger;
  /** Picks one of several rows with the same trigger, e.g. a profitable or a losing day. */
  variant?: string;
  day: number;
  minute?: number;
  vars?: Record<string, string | number>;
  names?: Record<string, string>;
  focus?: { x: number; z: number } | null;
}

/**
 * Fold a repeat into the newest card of the same template. It is what stops ten identical gripes
 * becoming ten cards: one card, ×10 (§21). Returns the card it folded into, or null when the card
 * has already left the ring buffer (there is nothing to fold onto, so the post is dropped).
 */
function fold(state: FeedState, templateId: string): FeedPost | null {
  for (let index = state.posts.length - 1; index >= 0; index -= 1) {
    const post = state.posts[index];
    if (post && post.templateId === templateId) {
      post.repeats += 1;
      return post;
    }
  }
  return null;
}

/**
 * Post one event. Returns the new card, or null when the template is unbuilt, hidden, cooling
 * down, already used, filtered by the verbosity, or folded into an earlier card.
 */
export function emitFeed(world: TerrainWorld, event: FeedEvent): FeedPost | null {
  const template = templateFor(event.trigger, event.variant);
  if (!template || template.built === false) return null;
  // Sandbox is free of money talk (owner answer 2026-11-18).
  if (template.money && world.meta.mode === 'sandbox') return null;
  const state = feedOf(world);
  if (!allows(state.verbosity, template.severity)) return null;

  const last = state.lastDay[template.id];
  if (last !== undefined) {
    // A second post from the same template on the same day is never a new card.
    if (last === event.day) {
      fold(state, template.id);
      return null;
    }
    if (template.once) return null;
    if (event.day - last < template.cooldownDays) {
      fold(state, template.id);
      return null;
    }
  }

  const id = `${template.id}:${event.day}:${state.nextId}`;
  state.nextId += 1;
  const post: FeedPost = {
    id,
    templateId: template.id,
    personaId: template.persona,
    day: event.day,
    minute: Math.min(1439, Math.max(0, event.minute ?? 0)),
    severity: template.severity,
    textKey: template.textKey,
    vars: { ...(event.vars ?? {}) },
    ...(event.names ? { names: { ...event.names } } : {}),
    likes: template.likes,
    reposts: template.reposts,
    repeats: 1,
    focus: event.focus ?? null,
  };
  state.posts.push(post);
  if (state.posts.length > FEED.keep) state.posts.splice(0, state.posts.length - FEED.keep);
  state.lastDay[template.id] = event.day;
  return post;
}

/**
 * News that needs no pop-up goes straight to the list (126). The same news on the same day stays one card
 * with the newest words. `always` is for a pop-up that found the line full: that one is kept on Quiet too.
 */
export function listNews(world: TerrainWorld, news: Sentence & { focus?: FeedPost['focus'] }, stamp: { day: number; minute: number }, always = false): FeedPost | null {
  const template = TEMPLATE_BY_ID.get('cityNews')!;
  const state = feedOf(world);
  if (!always && !allows(state.verbosity, template.severity)) return null;
  const words = { vars: { ...news.vars }, ...(news.names ? { names: { ...news.names } } : {}), focus: news.focus ?? null };
  const today = state.posts.find((post) => post.templateId === template.id && post.textKey === news.key && post.day === stamp.day);
  if (today) return Object.assign(today, words);
  const { likes, reposts, severity } = template;
  const post: FeedPost = { id: `${template.id}:${stamp.day}:${state.nextId}`, templateId: template.id, personaId: template.persona, ...stamp, severity, textKey: news.key, likes, reposts, repeats: 1, ...words };
  state.nextId += 1;
  state.posts.push(post);
  if (state.posts.length > FEED.keep) state.posts.splice(0, state.posts.length - FEED.keep);
  return post;
}

/**
 * The cards on show: every post from the last `cardMinutes` game minutes, newest `visible` of them,
 * worst first. A warning sorts above a quiet tip from the same moment (§4: priority by severity).
 */
export function visiblePosts(world: TerrainWorld, now: { day: number; minute: number }): FeedPost[] {
  const state = feedOf(world);
  const limit = feedMinute(now.day, now.minute) - FEED.cardMinutes;
  const fresh = state.posts.filter((post) => feedMinute(post.day, post.minute) >= limit);
  const newest = fresh.slice(-FEED.visible);
  // Newest first, and within the same moment the worse news first.
  return newest
    .slice()
    .sort((a, b) => b.severity - a.severity || feedMinute(b.day, b.minute) - feedMinute(a.day, a.minute) || b.id.localeCompare(a.id));
}

/** Every post in the ring buffer, newest first — the panel's history list. */
export function feedHistory(world: TerrainWorld): FeedPost[] {
  return feedOf(world).posts.slice().reverse();
}

/** How many posts arrived after the last one the player read. */
export function unreadCount(world: TerrainWorld): number {
  const state = feedOf(world);
  if (state.posts.length === 0) return 0;
  if (!state.lastReadId) return state.posts.length;
  const index = state.posts.findIndex((post) => post.id === state.lastReadId);
  // A read marker that has already left the ring buffer means everything here is newer.
  if (index < 0) return state.posts.length;
  return state.posts.length - index - 1;
}

/** Opening the feed clears the badge. Returns how many posts were marked read. */
export function markFeedRead(world: TerrainWorld): number {
  const state = feedOf(world);
  const unread = unreadCount(world);
  const newest = state.posts[state.posts.length - 1];
  if (newest) state.lastReadId = newest.id;
  return unread;
}

/** Post the lasting problems that are true today. The cooldowns decide which of them become a new card. */
export function emitFacts(world: TerrainWorld, facts: FeedFacts, stamp: { day: number; minute: number }): void {
  for (const [trigger, fact] of Object.entries(facts) as Array<[FeedTrigger, FeedFacts[FeedTrigger]]>) {
    if (fact) emitFeed(world, { trigger, ...stamp, vars: fact.vars, names: fact.names });
  }
}

/**
 * Hold the newest post about each lasting problem against the city as it is now: its number is brought up
 * to date, it is marked over when the problem has gone, and it comes back if the problem does. Returns true
 * when something changed.
 */
export function refreshFeed(world: TerrainWorld, facts: FeedFacts): boolean {
  let changed = false;
  const seen = new Set<FeedTrigger>();
  const posts = feedOf(world).posts;
  for (let index = posts.length - 1; index >= 0; index -= 1) {
    const post = posts[index];
    const trigger = TEMPLATE_BY_ID.get(post.templateId)?.trigger;
    if (!trigger || !(trigger in facts)) continue;
    const fact = seen.has(trigger) ? null : facts[trigger];
    seen.add(trigger);
    if (!fact) {
      if (!post.over) changed = true;
      post.over = true;
      continue;
    }
    const next = JSON.stringify([fact.vars, fact.names]);
    if (post.over || JSON.stringify([post.vars, post.names]) !== next) changed = true;
    post.over = false;
    post.vars = { ...fact.vars };
    if (fact.names) post.names = { ...fact.names };
  }
  return changed;
}

/** The triggers `refreshFeed` looks after: they stay headlines for as long as they are true. */
const LASTING = new Set<FeedTrigger>([
  'noPower', 'noWater', 'sewage', 'garbage', 'commute', 'unemployment', 'schooling', 'jam', 'disconnected',
]);

/**
 * The headlines, newest first. A lasting problem is a headline while it is true; everything else (a day's
 * books, a fire that is out, a badge) only for `tickerHours`, and one of each kind at a time.
 * The day's books lead for `moneyLeadHours`: midnight brings much other news, and at high speed their turn never came.
 * Only news as serious as a fire goes before them.
 */
export function tickerPosts(world: TerrainWorld, now: { day: number; minute: number }): FeedPost[] {
  const oldest = feedMinute(now.day, now.minute) - FEED.tickerHours * 60;
  const seen = new Set<FeedTrigger>();
  const lines: FeedPost[] = [];
  const posts = feedOf(world).posts;
  for (let index = posts.length - 1; index >= 0 && lines.length < FEED.tickerLines; index -= 1) {
    const post = posts[index];
    const trigger = TEMPLATE_BY_ID.get(post.templateId)?.trigger;
    if (!trigger || trigger === 'cityNews' || post.over) continue;
    if (!LASTING.has(trigger) && feedMinute(post.day, post.minute) < oldest) continue;
    if (seen.has(trigger)) continue;
    seen.add(trigger);
    lines.push(post);
  }
  const books = lines.findIndex((post) => TEMPLATE_BY_ID.get(post.templateId)?.trigger === 'dailyBalance');
  if (books > 0 && feedMinute(lines[books].day, lines[books].minute) >= oldest + (FEED.tickerHours - FEED.moneyLeadHours) * 60) {
    const [money] = lines.splice(books, 1);
    let at = 0;
    while (at < books && lines[at].severity >= 2) at += 1;
    lines.splice(at, 0, money);
  }
  return lines;
}

export function setVerbosity(world: TerrainWorld, verbosity: Verbosity): Verbosity {
  const state = feedOf(world);
  state.verbosity = VERBOSITIES.includes(verbosity) ? verbosity : 'chatty';
  return state.verbosity;
}

// ---------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------

export type SavedFeed = FeedState;

export function feedToSave(world: TerrainWorld): SavedFeed {
  const state = feedOf(world);
  return {
    posts: state.posts.map((post) => ({ ...post, vars: { ...post.vars }, ...(post.names ? { names: { ...post.names } } : {}), focus: post.focus ? { ...post.focus } : null })),
    lastDay: { ...state.lastDay },
    lastReadId: state.lastReadId,
    verbosity: state.verbosity,
    nextId: state.nextId,
    ...(state.voices?.length ? { voices: state.voices.map((item) => ({ ...item, place: { ...item.place }, focus: { ...item.focus } })) } : {}),
  };
}

const SEVERITIES: readonly number[] = [0, 1, 2];

function loadPost(raw: unknown): FeedPost | null {
  if (!raw || typeof raw !== 'object') return null;
  const entry = raw as Record<string, unknown>;
  if (typeof entry.id !== 'string' || typeof entry.templateId !== 'string') return null;
  if (typeof entry.textKey !== 'string') return null;
  if (!TEMPLATE_BY_ID.has(entry.templateId)) return null;
  const severity = Number(entry.severity);
  if (!SEVERITIES.includes(severity)) return null;
  const day = Number(entry.day);
  if (!Number.isFinite(day)) return null;
  const person = PERSONA_BY_ID.get(String(entry.personaId));
  if (!person) return null;
  const vars: Record<string, string | number> = {};
  if (entry.vars && typeof entry.vars === 'object') {
    for (const [key, value] of Object.entries(entry.vars as Record<string, unknown>)) {
      if (typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value))) vars[key] = value;
    }
  }
  const names: Record<string, string> = {};
  if (entry.names && typeof entry.names === 'object') {
    for (const [key, value] of Object.entries(entry.names as Record<string, unknown>)) {
      if (typeof value === 'string') names[key] = value;
    }
  }
  const focus = entry.focus as { x?: unknown; z?: unknown } | null | undefined;
  const hasFocus = focus && Number.isFinite(Number(focus.x)) && Number.isFinite(Number(focus.z));
  return {
    id: entry.id,
    templateId: entry.templateId,
    personaId: person.id,
    day: Math.max(1, Math.floor(day)),
    minute: Number.isFinite(Number(entry.minute)) ? Math.min(1439, Math.max(0, Math.floor(Number(entry.minute)))) : 0,
    severity: severity as Severity,
    textKey: entry.textKey,
    vars,
    ...(Object.keys(names).length > 0 ? { names } : {}),
    ...(entry.over === true ? { over: true } : {}),
    likes: Number.isFinite(Number(entry.likes)) ? Math.max(0, Math.floor(Number(entry.likes))) : 0,
    reposts: Number.isFinite(Number(entry.reposts)) ? Math.max(0, Math.floor(Number(entry.reposts))) : 0,
    repeats: Number.isFinite(Number(entry.repeats)) ? Math.max(1, Math.floor(Number(entry.repeats))) : 1,
    focus: hasFocus ? { x: Math.floor(Number(focus?.x)), z: Math.floor(Number(focus?.z)) } : null,
  };
}

/** Load the feed from a save. A save from before this piece loads empty; junk is dropped. */
export function applySavedFeed(world: TerrainWorld, raw: unknown): void {
  const source = (raw ?? {}) as Partial<SavedFeed>;
  const state = defaultFeed();
  if (Array.isArray(source.posts)) {
    const posts: FeedPost[] = [];
    for (const item of source.posts) {
      const post = loadPost(item);
      if (post) posts.push(post);
    }
    state.posts = posts.slice(-FEED.keep);
  }
  if (source.lastDay && typeof source.lastDay === 'object') {
    for (const [key, value] of Object.entries(source.lastDay as Record<string, unknown>)) {
      if (!TEMPLATE_BY_ID.has(key)) continue;
      const day = Number(value);
      if (Number.isFinite(day) && day >= 0) state.lastDay[key] = Math.floor(day);
    }
  }
  state.lastReadId = typeof source.lastReadId === 'string' ? source.lastReadId : null;
  state.verbosity = VERBOSITIES.includes(source.verbosity as Verbosity) ? (source.verbosity as Verbosity) : 'chatty';
  const nextId = Number(source.nextId);
  // Never reuse an id that a loaded post already holds.
  state.nextId = Number.isFinite(nextId) && nextId > 0 ? Math.floor(nextId) : state.posts.length + 1;
  const voices = loadVoices(source.voices);
  if (voices.length > 0) state.voices = voices;
  world.feed = state;
}

/** Forget a city's feed (a new city or a different save). */
export function clearFeed(world: TerrainWorld): void {
  world.feed = null;
}
