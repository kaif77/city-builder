import decorData from '../data/decor.json';
import type { Command } from './commands';
import { CELL_METERS, type ModeId, type TerrainWorld, type TileCoord } from './world';
import { redoCheck } from './redoCheck';

/**
 * Decoration (Phase 13B, `docs/specs/decoration-surfaces.md` §2, §18).
 *
 * A decor item is one prop on one tile. It is not a building and not a service: it has no
 * capacity, needs no road, and is worth **+0.5 land value** to every cell within 32 m, capped at
 * +5 per cell (owner answers 10a–12a, 2026-11-19). All numbers are in `src/data/decor.json`.
 *
 * The one rule that matters here is the grid: a press snaps to the tile under the pointer, so a
 * decor item can never sit half on a cell. The land-value field is derived, never saved.
 */

export interface DecorTab {
  id: string;
  nameKey: string;
}

export interface DecorCard {
  id: string;
  tabId: string;
  nameKey: string;
  price: number;
  /** Height in metres, used by the renderer. */
  height: number;
  color: string;
}

export interface DecorRules {
  landValuePerItem: number;
  radiusMeters: number;
  landValueCap: number;
  maxSlopePercent: number;
  /** The most props a city may hold (`decoration-surfaces.md` §3). */
  maxItems: number;
}

/** The tool that places a decor card. It is a press: the prop snaps to the tile under the pointer. */
export const DECOR_TOOL = 'decor:place';

export const DECOR_RULES = decorData.rules as DecorRules;
export const DECOR_TABS = decorData.tabs as DecorTab[];
export const DECOR_CARDS = decorData.items as DecorCard[];

/** Things people give to the city (surprises.md): never in the Yard panel, one of each, worth no land value. */
export const GIFT_CARDS = decorData.gifts as DecorCard[];
export const isGift = (cardId: string): boolean => GIFT_CARDS.some((card) => card.id === cardId);

const CARD_BY_ID = new Map([...DECOR_CARDS, ...GIFT_CARDS].map((card) => [card.id, card]));

export function decorCard(id: string | null | undefined): DecorCard | undefined {
  return id ? CARD_BY_ID.get(id) : undefined;
}

export function decorCardsInTab(tabId: string): DecorCard[] {
  return DECOR_CARDS.filter((card) => card.tabId === tabId);
}

/** One placed prop. `x`/`z` are the tile it stands on. */
export interface DecorItem {
  id: string;
  cardId: string;
  x: number;
  z: number;
}

export interface DecorPlan {
  card: DecorCard;
  x: number;
  z: number;
  price: number;
  allowed: boolean;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
}

/** Why a decor item cannot go here, or null. */
export function decorRefusal(world: TerrainWorld, x: number, z: number): string | null {
  if (world.decor.length >= DECOR_RULES.maxItems) return 'msg.decor.limit';
  if (!world.inBounds(x, z)) return 'msg.place.outside';
  if (world.isWater(x, z)) return 'msg.place.water';
  if (world.occupantAt(x, z)) return 'msg.place.blocked';
  if (world.roadCells.has(world.cellIndex(x, z))) return 'msg.place.blocked';
  if (world.slopePercent(x, z) > DECOR_RULES.maxSlopePercent) return 'msg.place.tooSteep';
  if (world.decor.some((item) => item.x === x && item.z === z)) return 'msg.decor.taken';
  return null;
}

/** What one click would place, and what it costs. Sandbox is free. */
export function planDecorPlacement(
  world: TerrainWorld,
  cardId: string,
  tile: TileCoord,
  options: { mode: ModeId; money: number | null },
): DecorPlan | null {
  const card = decorCard(cardId);
  if (!card) return null;
  const x = Math.round(tile.x);
  const z = Math.round(tile.z);
  const free = options.mode === 'sandbox' || options.money === null;
  const price = free ? 0 : card.price;
  const plan: DecorPlan = { card, x, z, price, allowed: false, reasonKey: null };
  const refusal = decorRefusal(world, x, z);
  if (refusal) return { ...plan, reasonKey: refusal, ...(refusal === 'msg.place.blocked' ? { reasonVars: { name: world.occupantAt(x, z)?.nameKey ?? 'map.blocker.road' } } : {}) };
  if (!free && options.money !== null && options.money < price) {
    return { ...plan, reasonKey: 'msg.money.notEnough', reasonVars: { cost: price } };
  }
  return { ...plan, allowed: true };
}

/** Place the prop: one charge, one undo step. Undo takes the prop away and refunds it. */
export function decorCommand(world: TerrainWorld, plan: DecorPlan): Command | null {
  if (!plan.allowed) return null;
  const item: DecorItem = { id: `d${world.nextDecorId}`, cardId: plan.card.id, x: plan.x, z: plan.z };
  // There is one statue: putting it down somewhere else moves it.
  const old = isGift(plan.card.id) ? world.decor.find((entry) => entry.cardId === plan.card.id) : undefined;
  const touched = [{ x: item.x, z: item.z }, ...(old ? [{ x: old.x, z: old.z }] : [])];
  world.nextDecorId += 1;
  const pay = (sign: 1 | -1) => {
    if (world.treasury === null || plan.price === 0) return;
    world.treasury = Math.round((world.treasury - sign * plan.price) * 100) / 100;
  };
  return {
    labelKey: old ? 'surprises.moved' : 'cmd.decor',
    moneyDelta: -plan.price,
    canUndo: () => ({ ok: true }),
    canRedo: () => redoCheck(world, [{ x: item.x, z: item.z }], plan.price),
    do: () => {
      world.decor = [...world.decor.filter((entry) => entry !== old), item];
      world.markCellsDirty(touched);
      world.touchDecor();
      pay(1);
    },
    undo: () => {
      world.decor = [...world.decor.filter((entry) => entry.id !== item.id), ...(old ? [old] : [])];
      world.markCellsDirty(touched);
      world.touchDecor();
      pay(-1);
    },
  };
}

/** Remove a prop (the bulldozer's decor pass). Free, and one undo step. */
export function removeDecorCommand(world: TerrainWorld, itemId: string): Command | null {
  const item = world.decor.find((entry) => entry.id === itemId);
  if (!item) return null;
  return {
    labelKey: 'cmd.decorRemove',
    moneyDelta: 0,
    canUndo: () => ({ ok: true }),
    do: () => {
      world.decor = world.decor.filter((entry) => entry.id !== itemId);
      world.markCellsDirty([{ x: item.x, z: item.z }]);
      world.touchDecor();
    },
    undo: () => {
      world.decor = [...world.decor, item];
      world.markCellsDirty([{ x: item.x, z: item.z }]);
      world.touchDecor();
    },
  };
}

/**
 * The land-value field decor makes: the best single item's value within 32 m, summed per cell and
 * capped at +5. A cell with two items in reach gets +1, and so on; nothing is stored.
 */
export function decorLandValueField(world: TerrainWorld): Float32Array {
  const size = world.size;
  const field = new Float32Array(size * size);
  if (world.decor.length === 0) return field;
  const radius = Math.max(0, Math.round(DECOR_RULES.radiusMeters / CELL_METERS));
  const value = DECOR_RULES.landValuePerItem;
  for (const item of world.decor) {
    if (isGift(item.cardId)) continue;
    for (let dz = -radius; dz <= radius; dz += 1) {
      const z = item.z + dz;
      if (z < 0 || z >= size) continue;
      for (let dx = -radius; dx <= radius; dx += 1) {
        const x = item.x + dx;
        if (x < 0 || x >= size) continue;
        if (dx * dx + dz * dz > radius * radius) continue;
        const index = z * size + x;
        field[index] = Math.min(DECOR_RULES.landValueCap, field[index] + value);
      }
    }
  }
  return field;
}

/** Decor as the save holds it: one small list, nothing derived. */
export function decorToSave(world: TerrainWorld): DecorItem[] {
  return world.decor.map((item) => ({ ...item }));
}

export function applySavedDecor(world: TerrainWorld, raw: unknown): void {
  world.decor = [];
  let next = 1;
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (!entry || typeof entry !== 'object') continue;
      const item = entry as Record<string, unknown>;
      const cardId = typeof item.cardId === 'string' ? item.cardId : '';
      if (!decorCard(cardId)) continue;
      const x = Number(item.x);
      const z = Number(item.z);
      if (!world.inBounds(x, z)) continue;
      // One prop to a cell, whatever a hand-edited save says.
      if (world.decor.some((placed) => placed.x === x && placed.z === z)) continue;
      const id = typeof item.id === 'string' && item.id ? item.id : `d${next}`;
      world.decor.push({ id, cardId, x, z });
      const numeric = Number(id.replace(/^d/, ''));
      if (Number.isFinite(numeric)) next = Math.max(next, Math.floor(numeric) + 1);
    }
  }
  world.nextDecorId = next;
  world.touchDecor();
}
