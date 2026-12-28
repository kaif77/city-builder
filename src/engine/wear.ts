import { BUILDERS, buildersOn, markUrgent } from './builders';
import data from '../data/wear.json';
import type { Command } from './commands';
import type { TerrainWorld, TileCoord } from './world';
import {
  planUtilityPlacement, roundMoney, solveUtilities, utilityCard, utilityCards, UTILITY_RULES, type UtilityCard, type UtilityCategoryId, type UtilityPlaceOptions, type UtilityPlan, type UtilityRecord,
} from './utilities';

/**
 * Utilities wear out (`docs/specs/utility-wear.md`): Good, Worn, Poor, Broken. A plant that runs nearly full
 * wears faster, no two are alike, and they never break together. Repair, replace on the spot, or let the
 * city repair by itself for a little more.
 */
export const WEAR = data;
export type Condition = 'good' | 'worn' | 'poor' | 'broken';
export interface WearState {
  /** The city repairs by itself. */
  auto: boolean;
  /** Days until another plant may break. */
  gap: number;
  /** Automatic repair was offered, at the first repair. */
  offered: boolean;
}
export const newWearState = (): WearState => ({ auto: false, gap: 0, offered: false });

export function conditionOf(record: UtilityRecord): Condition {
  if (record.state === 'broken') return 'broken';
  const wear = record.wear ?? 0;
  return wear >= WEAR.poorFrom ? 'poor' : wear >= WEAR.wornFrom ? 'worn' : 'good';
}

/** The share of its output a plant still makes. A Poor landfill takes in less a day; its room stays. */
export const wearOutput = (record: UtilityRecord): number => ({ good: 1, worn: 1, poor: WEAR.poorOutput, broken: 0 })[conditionOf(record)];

/** 0 to 1, the same for one plant every time and different for its neighbour. */
function ownShare(id: string): number {
  let hash = 11;
  for (const letter of id) hash = (hash * 31 + letter.charCodeAt(0)) >>> 0;
  return (Math.imul(hash ^ (hash >>> 13), 0x5bd1e995) >>> 0) / 0xffffffff;
}
/** The wear an older save's plant starts with, so that they are not all old at once. */
export const oldSaveWear = (id: string): number => Math.floor(ownShare(id) * WEAR.oldSaveSpreadDays);

const wearsHere = (world: TerrainWorld) => world.meta.mode !== 'sandbox' && world.population >= WEAR.fromResidents;

/** A substation makes nothing, so there is nothing in it to wear out. */
const ages = (record: UtilityRecord) => (utilityCard(record.cardId)?.output ?? 0) > 0;

/** How much of what plants of this kind make is used, and what that does to them. */
export function workloadOf(world: TerrainWorld, kind: UtilityCategoryId): { share: number; rate: number; id: string } {
  const report = solveUtilities(world);
  const made = kind === 'garbage' ? report.garbage.capacity : report[kind].supply;
  const used = kind === 'garbage' ? report.garbage.produced : report[kind].demand;
  const share = made > 0 ? Math.min(1, used / made) : 0;
  const step = WEAR.use.find((item) => share >= item.from)!;
  return { share, rate: step.rate, id: step.id };
}
/** A carefully built plant wears more slowly for good. */
const ownRate = (record: UtilityRecord) => (1 + (ownShare(record.id) * 2 - 1) * WEAR.spread) * (record.speed === 'careful' ? BUILDERS.careful.wear : 1);

/** Days until this plant reaches its next condition at today's use; null when nothing wears here. */
export function daysToNext(world: TerrainWorld, record: UtilityRecord): number | null {
  if (!wearsHere(world) || record.state !== 'running' || !ages(record)) return null;
  const wear = record.wear ?? 0;
  const next = [WEAR.wornFrom, WEAR.poorFrom, WEAR.brokenFrom].find((from) => from > wear) ?? WEAR.brokenFrom;
  return Math.max(1, Math.ceil((next - wear) / (workloadOf(world, record.categoryId).rate * ownRate(record))));
}

export function repairPrice(world: TerrainWorld, record: UtilityRecord, automatic = false): number {
  const condition = conditionOf(record);
  const card = utilityCard(record.cardId);
  if (condition === 'good' || !card || world.treasury === null) return 0;
  return roundMoney(card.cost * WEAR.repairShare[condition] * (automatic ? 1 + WEAR.automaticExtra : 1));
}
export const needRepair = (world: TerrainWorld): UtilityRecord[] => world.utilities.filter((record) => conditionOf(record) !== 'good' && !record.work);
export const repairAllPrice = (world: TerrainWorld): number => needRepair(world).reduce((sum, record) => sum + repairPrice(world, record), 0);

const pay = (world: TerrainWorld, price: number) => {
  if (world.treasury !== null && price !== 0) world.treasury = Math.round((world.treasury - price) * 100) / 100;
};
function mend(world: TerrainWorld, record: UtilityRecord): void {
  record.wear = 0;
  if (record.state === 'broken') record.state = 'running';
  world.markCellsDirty(record.cells);
  world.touchUtilities();
}

/** A team mends it; without teams it is done at once. */
function startRepair(world: TerrainWorld, record: UtilityRecord, paid: number): void {
  const condition = conditionOf(record);
  if (!buildersOn(world) || condition === 'good') return mend(world, record);
  const total = BUILDERS.repairDays[condition];
  record.work = { kind: 'repair', left: total, total, paid };
}

/** Repair these plants as one step that can be undone. Null when there is nothing to repair or not enough money. */
export function repairCommand(world: TerrainWorld, records: UtilityRecord[]): Command | null {
  const old = records
    .filter((record) => conditionOf(record) !== 'good' && !record.work)
    .map((record) => ({ record, wear: record.wear ?? 0, state: record.state, cost: repairPrice(world, record) }));
  if (old.length === 0) return null;
  const price = old.reduce((sum, { cost }) => sum + cost, 0);
  if (world.treasury !== null && price > world.treasury) return null;
  return {
    labelKey: 'cmd.repair',
    moneyDelta: -price,
    canUndo: () => ({ ok: true }),
    canRedo: () => (world.treasury !== null && price > world.treasury ? { ok: false, reasonKey: 'msg.money.notEnough', reasonVars: { cost: price } } : { ok: true }),
    do: () => {
      for (const { record, cost } of old) startRepair(world, record, cost);
      pay(world, price);
    },
    undo: () => {
      for (const { record, wear, state } of old) {
        if (record.work) {
          delete record.work;
          continue;
        }
        // The days since the repair are not given back.
        record.wear = Math.min(WEAR.brokenFrom, wear + (record.wear ?? 0));
        record.state = state;
        world.markCellsDirty(record.cells);
      }
      world.touchUtilities();
      pay(world, -price);
    },
  };
}

export interface ReplaceOption {
  card: UtilityCard;
  plan: UtilityPlan;
}

/** Better plants of the same kind that could stand on this spot, for the difference in price. A landfill keeps its rubbish, so it stays. */
export function replaceOptions(world: TerrainWorld, record: UtilityRecord, options: UtilityPlaceOptions): ReplaceOption[] {
  const old = utilityCard(record.cardId);
  if (!old || old.storage || record.state === 'constructing') return [];
  const found: ReplaceOption[] = [];
  for (const card of utilityCards(record.categoryId)) {
    // The same output for more money is the cleaner kind: gas after coal, treatment after an outfall.
    if (card.output < old.output || card.cost <= old.cost) continue;
    if (options.mode !== 'sandbox' && options.residents < card.unlockResidents) continue;
    let best: UtilityPlan | null = null;
    for (let z = record.z0 - Math.max(0, card.d - old.d); z <= record.z0; z += 1) {
      for (let x = record.x0 - Math.max(0, card.w - old.w); x <= record.x0; x += 1) {
        const plan = planUtilityPlacement(world, card.id, { x, z }, { ...options, replaces: { id: record.id, worth: old.cost } });
        if (plan && (!best || (plan.allowed && !best.allowed))) best = plan;
      }
    }
    if (best) found.push({ card, plan: best });
  }
  return found;
}

/** Swap a plant for a better one: the old one goes, the new one is built for as long as any other. */
export function replaceCommand(world: TerrainWorld, record: UtilityRecord, plan: UtilityPlan, day: number): Command | null {
  if (!plan.allowed) return null;
  const cells: TileCoord[] = plan.tiles.map((cell) => ({ ...cell }));
  const id = `u${world.nextUtilityId}`;
  world.nextUtilityId += 1;
  const fresh: UtilityRecord = {
    id, cardId: plan.card.id, categoryId: plan.card.categoryId, nameKey: plan.card.nameKey, x0: plan.x0, z0: plan.z0, x1: plan.x1, z1: plan.z1, cells,
    state: 'constructing', daysLeft: UTILITY_RULES.constructionDays, builtDay: day, paid: record.paid + plan.price, stored: 0, wear: 0,
  };
  const swap = (out: UtilityRecord, into: UtilityRecord, price: number) => {
    for (const cell of out.cells) world.removeBuildingCell(cell.x, cell.z);
    world.utilities = world.utilities.map((item) => (item.id === out.id ? into : item));
    for (const cell of into.cells) world.addBuildingCell(cell.x, cell.z, into.nameKey, into.id);
    world.markCellsDirty([...out.cells, ...into.cells]);
    world.touchUtilities();
    pay(world, price);
  };
  const free = (keep: TileCoord[], own: string) => keep.every((cell) => {
    const there = world.occupantAt(cell.x, cell.z);
    return (!there || there.id === own) && !world.roadCells.has(world.cellIndex(cell.x, cell.z));
  });
  return {
    labelKey: 'cmd.replace',
    moneyDelta: -plan.price,
    canUndo: () => (free(record.cells, fresh.id) ? { ok: true } : { ok: false, reasonKey: 'msg.undo.blockedByLater' }),
    canRedo: () => (free(cells, record.id) ? { ok: true } : { ok: false, reasonKey: 'msg.undo.blockedByLater' }),
    do: () => {
      swap(record, fresh, plan.price);
      markUrgent(world, fresh.id);
    },
    undo: () => swap(fresh, record, -plan.price),
  };
}

export interface WearEvents {
  broken: UtilityRecord[];
  repaired: { count: number; price: number };
  /** Automatic repair wanted to work and there was no money. */
  noMoney: boolean;
}

/** One night of wear for the whole city. */
export function advanceWear(world: TerrainWorld, days: number): WearEvents {
  const events: WearEvents = { broken: [], repaired: { count: 0, price: 0 }, noMoney: false };
  if (!(days > 0) || !wearsHere(world)) return events;
  const state = world.wear;
  state.gap = Math.max(0, state.gap - days);
  const rates = new Map<UtilityCategoryId, number>();
  let changed = false;
  for (const record of world.utilities) {
    if ((record.state !== 'running' && record.state !== 'broken') || !ages(record)) continue;
    const before = conditionOf(record);
    if (record.state === 'running') {
      if (!rates.has(record.categoryId)) rates.set(record.categoryId, workloadOf(world, record.categoryId).rate);
      record.wear = (record.wear ?? 0) + days * rates.get(record.categoryId)! * ownRate(record);
    }
    if (state.auto && !record.work && conditionOf(record) !== 'good') {
      const price = repairPrice(world, record, true);
      if (world.treasury === null || world.treasury >= price) {
        pay(world, price);
        startRepair(world, record, price);
        events.repaired.count += 1;
        events.repaired.price += price;
      } else events.noMoney = true;
    }
    if (record.state === 'running' && record.wear! >= WEAR.brokenFrom) {
      // Another one broke a few days ago: this one holds on until the city has had time.
      if (state.gap > 0) record.wear = WEAR.brokenFrom - 0.01;
      else {
        record.wear = WEAR.brokenFrom;
        record.state = 'broken';
        state.gap = WEAR.breakGapDays;
        events.broken.push(record);
      }
    }
    if (conditionOf(record) !== before) changed = true;
  }
  if (changed) world.touchUtilities();
  return events;
}

export function applySavedWear(world: TerrainWorld, raw: unknown): void {
  const item = (raw && typeof raw === 'object' ? raw : {}) as Partial<WearState>;
  world.wear = { auto: item.auto === true, gap: Math.min(WEAR.breakGapDays, Math.max(0, Number(item.gap) || 0)), offered: item.offered === true };
}
