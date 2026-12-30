import { optionEffects, type DecisionPlace, type OptionEffect } from './decisionEffects';
import { fireRiskOf } from './fire';
import { transitReport } from './transit';
import { weatherOf } from './weather';
import data from '../data/decisions.json';
import { RESIDENTS } from './residents';
import { serviceCard } from './services';
import type { TerrainWorld } from './world';

/**
 * City decisions (`docs/specs/city-decisions.md`): every few days somebody asks for something with no perfect
 * answer. The main effects are shown before the choice, the result comes days later, and no answer is a mild no.
 */
export type DecisionPace = 'normal' | 'relaxed' | 'off';
export interface DecisionOption {
  id: string;
  now?: number;
  after: number;
  approval?: number;
  perDay?: number;
  days: number;
  /** What it changes in the city (decisionEffects.ts). */
  does?: OptionEffect[];
}
export interface DecisionDef {
  id: string;
  when?: string;
  /** Which place it is about: the street with the most fire risk, or a park. */
  place?: 'fireRisk' | 'park';
  options: DecisionOption[];
}
export const DECISIONS = data.decisions as DecisionDef[];
export const DECISION_RULES = data;
const DEF_BY_ID = new Map(DECISIONS.map((def) => [def.id, def]));
export const decisionDef = (id: string): DecisionDef | undefined => DEF_BY_ID.get(id);

/** Something decided: first it waits for its result, then it works for a while. */
export interface DecisionEffect {
  id: string;
  /** The option, or `none` when nobody answered. */
  option: string;
  wait: number;
  left: number;
  approval: number;
  perDay: number;
  place?: DecisionPlace;
}
export interface DecisionState {
  pace: DecisionPace;
  /** Days until the next question. */
  next: number;
  open: { id: string; who: string; left: number; scale: number; place?: DecisionPlace } | null;
  effects: DecisionEffect[];
  /** The latest questions, so that none comes back too soon. */
  asked: string[];
  count: number;
}
export const newDecisions = (): DecisionState => ({ pace: 'normal', next: data.everyDays.normal[0], open: null, effects: [], asked: [], count: 0 });

/** The same city always gets the same questions in the same order. */
function pick(world: TerrainWorld, salt: number, size: number): number {
  let hash = 17 + salt * 7919 + world.decisions.count * 104729;
  for (const letter of world.meta.cityName ?? '') hash = (hash * 31 + letter.charCodeAt(0)) >>> 0;
  return (Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d) >>> 0) % size;
}

function holds(world: TerrainWorld, when: string | undefined): boolean {
  if (!when) return true;
  if (when === 'industry' || when === 'shops') return world.buildings.some((item) => item.state === 'built' && item.typeId === when);
  if (when === 'garbage') return world.utilities.some((item) => item.categoryId === 'garbage' && item.state === 'running');
  const { season } = weatherOf(world);
  if (when === 'busFull') return transitReport(world).lines.some((line) => line.load >= data.busFullFrom);
  if (when === 'drySummer') return season === 'summer' && world.utilities.some((item) => item.state === 'running' && ['waterIntake', 'waterworks'].includes(item.cardId));
  if (when === 'flu') return season === 'winter' && holds(world, 'health');
  if (when === 'bus') return (world.transit?.lines ?? []).length > 0;
  const service = when === 'park' ? 'parks' : when === 'school' ? 'education' : when;
  return world.services.some((item) => item.serviceId === service && item.daysLeft === 0);
}

/** The place a question is about, chosen when it is asked. */
function placeFor(world: TerrainWorld, kind: DecisionDef['place']): DecisionPlace | undefined {
  const at = (item: { id: string; x0: number; z0: number; x1: number; z1: number }, nameKey: string): DecisionPlace => ({ id: item.id, x: (item.x0 + item.x1 + 1) / 2, z: (item.z0 + item.z1 + 1) / 2, nameKey });
  if (kind === 'park') {
    const parks = world.services.filter((item) => item.serviceId === 'parks' && item.daysLeft === 0 && (serviceCard(item.cardId)?.w ?? 1) > 1 && serviceCard(item.cardId)?.capacity);
    const park = parks[pick(world, 4, Math.max(1, parks.length))];
    return park && at(park, serviceCard(park.cardId)!.nameKey);
  }
  if (kind === 'fireRisk') {
    let worst: { risk: number; item: (typeof world.buildings)[number] } | null = null;
    for (const item of world.buildings) {
      const risk = item.state === 'built' ? fireRiskOf(world, item, false) : 0;
      if (risk > (worst?.risk ?? 0)) worst = { risk, item };
    }
    return worst ? at(worst.item, worst.item.nameKey) : undefined;
  }
  return undefined;
}

/** Money grows with the city, and is fixed when the question is asked: the price on the card is the price paid. */
export function decisionMoney(amount: number, scale: number): number {
  const money = Math.round((Math.abs(amount) * scale) / data.roundTo) * data.roundTo;
  return amount === 0 ? 0 : Math.sign(amount) * Math.max(data.roundTo, money);
}
const nextIn = (world: TerrainWorld): number => {
  const [from, to] = data.everyDays[world.decisions.pace === 'relaxed' ? 'relaxed' : 'normal'];
  return from + pick(world, 3, to - from + 1);
};
const asks = (world: TerrainWorld) => world.meta.mode !== 'sandbox' && world.decisions.pace !== 'off' && world.population >= data.fromResidents;
/** Nobody asks about a street fair while a street burns. */
const busy = (world: TerrainWorld) => world.fires.some((fire) => !fire.out) || (world.disasters?.active ?? []).length > 0;

export interface DecisionEvents {
  asked: string | null;
  /** A question that ran out without an answer. */
  ignored: string | null;
  /** Results that began today. */
  results: DecisionEffect[];
}

export function advanceDecisions(world: TerrainWorld, days = 1): DecisionEvents {
  const events: DecisionEvents = { asked: null, ignored: null, results: [] };
  const state = world.decisions;
  for (let day = 0; day < days; day += 1) {
    for (const effect of state.effects) {
      if (effect.wait > 0) {
        effect.wait -= 1;
        if (effect.wait === 0) events.results.push(effect);
        continue;
      }
      effect.left -= 1;
    }
    state.effects = state.effects.filter((effect) => effect.left > 0);
    const daily = state.effects.filter((effect) => effect.wait === 0).reduce((sum, effect) => sum + effect.perDay, 0);
    if (daily !== 0 && world.treasury !== null) world.treasury = Math.round((world.treasury + daily) * 100) / 100;
    if (state.open) {
      state.open.left -= 1;
      if (state.open.left <= 0) {
        events.ignored = state.open.id;
        state.effects.push({ id: state.open.id, option: 'none', wait: 0, left: data.noAnswer.days, approval: data.noAnswer.approval, perDay: 0 });
        state.open = null;
        state.next = nextIn(world);
      }
      continue;
    }
    if (!asks(world)) continue;
    state.next -= 1;
    if (state.next > 0 || busy(world)) continue;
    const possible = DECISIONS.filter((def) => holds(world, def.when) && (!def.place || placeFor(world, def.place)));
    // A small town has few questions, so the oldest one may come back.
    while (possible.every((def) => state.asked.includes(def.id))) state.asked = state.asked.slice(1);
    const fresh = possible.filter((def) => !state.asked.includes(def.id));
    const def = fresh[pick(world, 1, fresh.length)];
    const who = RESIDENTS[pick(world, 2, RESIDENTS.length)].id;
    const scale = Math.min(data.mostScale, Math.max(data.leastScale, world.population / 1000));
    state.open = { id: def.id, who, left: data.openDays, scale: Math.round(scale * 100) / 100, ...(def.place ? { place: placeFor(world, def.place) } : {}) };
    state.asked = [...state.asked, def.id].slice(-data.forgetAfter);
    state.count += 1;
    events.asked = def.id;
  }
  if (events.results.length > 0 || events.ignored || events.asked) world.decisions = { ...state };
  return events;
}

/** Answer the open question. False when it is gone or there is not enough money. */
export function answerDecision(world: TerrainWorld, optionId: string): boolean {
  const { open } = world.decisions;
  const option = open ? decisionDef(open.id)?.options.find((item) => item.id === optionId) : undefined;
  if (!open || !option) return false;
  const money = decisionMoney(option.now ?? 0, open.scale);
  if (world.treasury !== null && money < 0 && world.treasury + money < 0) return false;
  if (world.treasury !== null) world.treasury = Math.round((world.treasury + money) * 100) / 100;
  const effect: DecisionEffect = { id: open.id, option: option.id, wait: option.after, left: option.days, approval: option.approval ?? 0, perDay: decisionMoney(option.perDay ?? 0, open.scale), ...(open.place && optionEffects(open.id, option.id).length > 0 ? { place: open.place } : {}) };
  world.decisions = { ...world.decisions, open: null, effects: [...world.decisions.effects, effect] };
  world.decisions.next = nextIn(world);
  return true;
}

export function setDecisionPace(world: TerrainWorld, pace: DecisionPace): void {
  world.decisions = { ...world.decisions, pace };
  if (pace === 'off') world.decisions.open = null;
  world.decisions.next = nextIn(world);
}

/** What is decided is worth to everybody today, a few points at most either way. */
export function decisionApproval(world: TerrainWorld): number {
  if (world.meta.mode === 'sandbox') return 0;
  const sum = world.decisions.effects.filter((effect) => effect.wait === 0).reduce((total, effect) => total + effect.approval, 0);
  return Math.min(data.mostApproval, Math.max(-data.mostApproval, sum));
}

const savedPlace = (raw: DecisionPlace | undefined): { place?: DecisionPlace } =>
  raw && Number.isFinite(raw.x) && Number.isFinite(raw.z) ? { place: { id: String(raw.id), x: raw.x, z: raw.z, nameKey: String(raw.nameKey) } } : {};

export function applySavedDecisions(world: TerrainWorld, raw: unknown): void {
  const fresh = newDecisions();
  const item = (raw && typeof raw === 'object' ? raw : {}) as Partial<DecisionState>;
  const number = (value: unknown, fallback: number, low: number, high: number) => (Number.isFinite(Number(value ?? NaN)) ? Math.min(high, Math.max(low, Number(value))) : fallback);
  const { open } = item;
  world.decisions = {
    pace: item.pace === 'relaxed' || item.pace === 'off' ? item.pace : 'normal',
    next: number(item.next, fresh.next, 0, 30),
    open: open && decisionDef(String(open.id)) ? { id: open.id, who: RESIDENTS.some((person) => person.id === open.who) ? open.who : RESIDENTS[0].id, left: number(open.left, data.openDays, 1, data.openDays), scale: number(open.scale, 1, data.leastScale, data.mostScale), ...savedPlace(open.place) } : null,
    effects: (Array.isArray(item.effects) ? item.effects : [])
      .filter((effect) => effect && decisionDef(String(effect.id)))
      .map((effect) => ({ id: effect.id, option: String(effect.option), wait: number(effect.wait, 0, 0, 10), left: number(effect.left, 1, 1, 30), approval: number(effect.approval, 0, -4, 4), perDay: number(effect.perDay, 0, -10_000, 10_000), ...savedPlace(effect.place) })),
    asked: (Array.isArray(item.asked) ? item.asked : []).filter((id) => decisionDef(String(id))).slice(-data.forgetAfter),
    count: number(item.count, 0, 0, 1_000_000),
  };
}
