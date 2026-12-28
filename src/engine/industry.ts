import tradeData from '../data/trade.json';
import { supplyOf } from './utilities';
import type { TerrainWorld } from './world';

/**
 * Industry chains, goods and shop shelves (`industry-trade.md` §2, §3, §4, §8, §19 and §21) —
 * Phase 9, piece P-9.1/P-9.2.
 *
 * A chain is a raw building and a processor. The raw building only works on its resource
 * (`farmland`, `forest-floor`, `rock`, `gravel`), the processor turns what it makes into goods, and
 * a processor with nothing to eat imports the difference and runs at half output. Goods sit in one
 * warehouse; shops pull `shopPerDay` a day, and an empty shelf halves the shops' income.
 *
 * Every number is `trade.json`. Nothing here charges money: the bill for importing raw goods is
 * quoted by `industryImportCost` and paid by `trade.ts`, so one ledger owns the money.
 */

export type ChainId = 'farming' | 'forestry' | 'ore' | 'oil' | 'general';

export interface ChainDef {
  id: ChainId;
  nameKey: string;
  resource: string | null;
  raw: { cardId: string; output: number } | null;
  processor: { cardId: string; input: number; output: Record<string, number> };
}

export interface ResourceDef {
  /** How far from the footprint the resource may lie; 0 or missing means under it. */
  reachTiles?: number;
  /** Trees within reach that count as the resource (forest only). */
  minTrees?: number;
  nameKey: string;
  terrain: string[];
  halfOutput?: boolean;
}

export const CHAINS = tradeData.chains as unknown as ChainDef[];
export const RESOURCES = tradeData.resources as unknown as Record<string, ResourceDef>;
export const GOODS = tradeData.goods;
export const CHAIN_RULES = tradeData.chainRules;
export const GOODS_PRICES = tradeData.prices as unknown as Record<string, number>;
export const DEPLETION = tradeData.depletion;

const CHAIN_BY_ID = new Map(CHAINS.map((chain) => [chain.id, chain]));

export function chainDef(id: string | null | undefined): ChainDef | undefined {
  return id ? CHAIN_BY_ID.get(id as ChainId) : undefined;
}

/** The chain and stage a placed card belongs to, read from the data (null for an ordinary card). */
export function chainCardOf(cardId: string | null | undefined): { chain: ChainDef; stage: 'raw' | 'processor' } | null {
  if (!cardId) return null;
  for (const chain of CHAINS) {
    if (chain.raw?.cardId === cardId) return { chain, stage: 'raw' };
    if (chain.processor.cardId === cardId) return { chain, stage: 'processor' };
  }
  return null;
}

/** The chain's primary good, used for prices and the import bill. */
export function primaryGood(chain: ChainDef): string {
  return Object.keys(chain.processor.output)[0] ?? 'goods';
}

export interface ChainState {
  id: ChainId;
  /** Raw units waiting for the processor. */
  raw: number;
  /** Goods this chain has made since the city began (for the report). */
  produced: number;
}

export interface IndustryState {
  chains: ChainState[];
  /** Goods in the warehouse. */
  stock: number;
  /** True when the shops could not fill their shelves at the last close. */
  shelvesEmpty: boolean;
  lastDay: number;
  /** Raw units the city had to import on the last close, for the ledger. */
  importedRaw: number;
}

export function ensureIndustry(world: TerrainWorld): IndustryState {
  if (!world.industry) {
    world.industry = {
      chains: CHAINS.map((chain) => ({ id: chain.id, raw: 0, produced: 0 })),
      stock: 0,
      shelvesEmpty: false,
      lastDay: 0,
      importedRaw: 0,
    };
  }
  return world.industry;
}

export function chainStateOf(world: TerrainWorld, id: ChainId): ChainState {
  const state = ensureIndustry(world);
  return state.chains.find((chain) => chain.id === id) ?? state.chains[0];
}

/** True when the footprint, or the ground within the resource's own reach, carries it. */
export function resourceAt(world: TerrainWorld, cells: Array<{ x: number; z: number }>, resourceId: string): boolean {
  const resource = RESOURCES[resourceId];
  if (!resource) return false;
  if (cells.length === 0) return false;
  if (cells.some((cell) => resource.terrain.includes(world.typeAt(cell.x, cell.z).id))) return true;
  const reach = resource.reachTiles ?? 0;
  if (reach <= 0) return false;
  const x0 = Math.min(...cells.map((cell) => cell.x)) - reach;
  const x1 = Math.max(...cells.map((cell) => cell.x)) + reach;
  const z0 = Math.min(...cells.map((cell) => cell.z)) - reach;
  const z1 = Math.max(...cells.map((cell) => cell.z)) + reach;
  for (let z = Math.max(0, z0); z <= Math.min(world.size - 1, z1); z += 1) {
    for (let x = Math.max(0, x0); x <= Math.min(world.size - 1, x1); x += 1) {
      if (resource.terrain.includes(world.typeAt(x, z).id)) return true;
    }
  }
  if (!resource.minTrees) return false;
  let trees = 0;
  for (const tree of world.trees) {
    if (tree.x >= x0 && tree.x < x1 + 1 && tree.z >= z0 && tree.z < z1 + 1) trees += 1;
  }
  return trees >= resource.minTrees;
}

/**
 * The refusal a raw industry card gets off its resource (`msg.industry.noResource`), or null. A
 * processor and the general factory never need one: they can import what they lack.
 */
export function industryPlacementRefusal(
  world: TerrainWorld,
  cardId: string,
  cells: Array<{ x: number; z: number }>,
): { key: string; vars: { resource: string } } | null {
  const entry = chainCardOf(cardId);
  if (!entry || entry.stage !== 'raw' || !entry.chain.resource) return null;
  if (resourceAt(world, cells, entry.chain.resource)) return null;
  return { key: 'msg.industry.noResource', vars: { resource: RESOURCES[entry.chain.resource]?.nameKey ?? entry.chain.resource } };
}

/** A finished chain building that has power and water. */
function running(world: TerrainWorld, buildingId: string): boolean {
  const building = world.buildings.find((item) => item.id === buildingId);
  if (!building || building.state !== 'built') return false;
  const supply = supplyOf(world, building.id);
  return !supply.inactive && supply.power && supply.water;
}

/** True once ore and oil have run out (twenty years, spec §8). */
export function depositDepleted(_world: TerrainWorld, day: number): boolean {
  return day >= DEPLETION.years * DEPLETION.daysPerYear;
}

export interface ChainFlow {
  id: ChainId;
  rawBuildings: number;
  processors: number;
  /** Raw units the chain's own ground makes a day (0 once depleted). */
  rawPerDay: number;
  /** Raw units a day the processors need at full output. */
  inputPerDay: number;
  /** Goods a day at full output. */
  outputPerDay: number;
  /** Raw units a day the city must import because its ground cannot supply them. */
  importedPerDay: number;
  depleted: boolean;
}

/** What one chain would do in a day with today's buildings (no state is changed). */
export function chainFlow(world: TerrainWorld, chain: ChainDef, day: number): ChainFlow {
  let rawBuildings = 0;
  let processors = 0;
  for (const building of world.buildings) {
    if (building.cardId !== chain.raw?.cardId && building.cardId !== chain.processor.cardId) continue;
    if (!running(world, building.id)) continue;
    if (building.cardId === chain.raw?.cardId) rawBuildings += 1;
    else processors += 1;
  }
  let rawPerDay = rawBuildings * (chain.raw?.output ?? 0);
  let depleted = false;
  if (chain.resource && (chain.id === 'ore' || chain.id === 'oil') && depositDepleted(world, day)) {
    rawPerDay = 0;
    depleted = true;
  }
  // A resource the map does not carry (oil on gravel) yields half and imports the rest.
  if (chain.resource && RESOURCES[chain.resource]?.halfOutput) rawPerDay *= 0.5;
  const inputPerDay = processors * chain.processor.input;
  const fullOutput =
    processors * Object.values(chain.processor.output).reduce((sum, value) => sum + value, 0);
  // The processor eats local raw first, then imports the difference at half output (spec §4).
  const localUsed = Math.min(rawPerDay, inputPerDay);
  const imported = Math.max(0, inputPerDay - localUsed);
  // The general factory has no input at all: it runs on imports and makes its full output.
  const scale =
    inputPerDay === 0
      ? 1
      : localUsed / inputPerDay + (imported / inputPerDay) * (CHAIN_RULES.importShortfallOutputPercent / 100);
  return {
    id: chain.id,
    rawBuildings,
    processors,
    rawPerDay,
    inputPerDay,
    outputPerDay: fullOutput * scale,
    importedPerDay: imported,
    depleted,
  };
}

export interface IndustryReport {
  chains: ChainFlow[];
  stock: number;
  /** Goods made a day by every chain. */
  producedPerDay: number;
  /** Units the shops want a day. */
  shopDemandPerDay: number;
  /** Shops that exist and are built. */
  shops: number;
  shelvesEmpty: boolean;
  /** Coins a day the city pays for imported raw goods. */
  importCostPerDay: number;
}

/** Everything the panel and the ledger need, computed from the live city. */
export function industryReport(world: TerrainWorld, day = ensureIndustry(world).lastDay): IndustryReport {
  const chains = CHAINS.map((chain) => chainFlow(world, chain, day));
  let producedPerDay = 0;
  let importCostPerDay = 0;
  for (const flow of chains) {
    producedPerDay += flow.outputPerDay;
    const chain = chainDef(flow.id);
    const price = chain ? (GOODS_PRICES[primaryGood(chain)] ?? 0) : 0;
    importCostPerDay += flow.importedPerDay * price * GOODS.importMultiplier;
  }
  const shops = world.buildings.filter((building) => building.typeId === 'shops' && building.state === 'built').length;
  return {
    chains,
    stock: ensureIndustry(world).stock,
    producedPerDay,
    shopDemandPerDay: shops * GOODS.shopPerDay,
    shops,
    shelvesEmpty: ensureIndustry(world).shelvesEmpty,
    importCostPerDay: Math.round(importCostPerDay * 100) / 100,
  };
}

export interface IndustryDay {
  day: number;
  produced: number;
  sold: number;
  importedRaw: number;
  /** True on the day the shelves first ran empty (the "Shelves are empty" post). */
  shelvesBecameEmpty: boolean;
}

/**
 * One or more days of industry: make the goods, feed the shops, keep what is left. The stock is
 * capped at the warehouse limit; anything above it is trade's to sell. Returns the day's totals so
 * the caller can post once instead of every day.
 */
export function advanceIndustryDays(world: TerrainWorld, days: number, day: number): IndustryDay {
  const state = ensureIndustry(world);
  const total: IndustryDay = { day, produced: 0, sold: 0, importedRaw: 0, shelvesBecameEmpty: false };
  const steps = Math.max(0, Math.min(CHAIN_RULES.maxChainDaysPerStep, Math.floor(days)));
  const flows = CHAINS.map((chain) => chainFlow(world, chain, day));
  for (let step = 0; step < steps; step += 1) {
    // Raw first: each raw building's output arrives, then its processor eats it.
    for (const chain of CHAINS) {
      const flow = flows.find((item) => item.id === chain.id);
      if (!flow || !chain.raw) continue;
      const chainState = chainStateOf(world, chain.id);
      // Half of the imported raw is eaten from the warehouse stock of raw units carried over.
      chainState.raw += flow.rawPerDay;
      let missing = 0;
      for (let index = 0; index < flow.processors; index += 1) {
        const need = chain.processor.input;
        const used = Math.min(chainState.raw, need);
        chainState.raw -= used;
        missing += need - used;
      }
      total.importedRaw += missing;
      state.importedRaw = missing;
      // Local raw is turned at full output; the imported part runs at half (spec §4).
      const full =
        flow.processors * Object.values(chain.processor.output).reduce((sum, value) => sum + value, 0);
      const localShare = flow.inputPerDay === 0 ? 1 : 1 - missing / flow.inputPerDay;
      const goods = full * (localShare + (1 - localShare) * (CHAIN_RULES.importShortfallOutputPercent / 100));
      chainState.produced += goods;
      state.stock = Math.min(GOODS.warehouseLimit, state.stock + goods);
      total.produced += goods;
    }
    // Then the shops: each sells its own units, or the shelf is empty for the whole city.
    const demand = world.buildings.filter(
      (building) => building.typeId === 'shops' && building.state === 'built',
    ).length * GOODS.shopPerDay;
    const wasEmpty = state.shelvesEmpty;
    if (state.stock >= demand) {
      state.stock -= demand;
      state.shelvesEmpty = false;
      total.sold += demand;
    } else {
      total.sold += state.stock;
      state.stock = 0;
      state.shelvesEmpty = true;
      if (!wasEmpty) total.shelvesBecameEmpty = true;
    }
  }
  state.lastDay = day;
  return total;
}

/** The share of shop income the city keeps: a full shelf is 100 %, an empty one is halved. */
export function shopIncomeShare(world: TerrainWorld): number {
  return ensureIndustry(world).shelvesEmpty ? GOODS.emptyShelfIncomePercent / 100 : 1;
}

/** The spare capacity a deal may reserve: 30 % of supply (spec §8, approved). */
export function reservedCap(supply: number): number {
  return Math.max(0, Math.round(supply * (tradeData.deal.reservedSharePercent / 100) * 10) / 10);
}

// ---------------------------------------------------------------------------
// Saving (P-9.1; the first block that raises the save to 17)
// ---------------------------------------------------------------------------

export type SavedIndustry = IndustryState;

export function industryToSave(world: TerrainWorld): SavedIndustry {
  return JSON.parse(JSON.stringify(ensureIndustry(world))) as SavedIndustry;
}

export function applySavedIndustry(world: TerrainWorld, raw: unknown): void {
  ensureIndustry(world);
  if (!raw || typeof raw !== 'object') return;
  const saved = raw as Partial<IndustryState>;
  const state = ensureIndustry(world);
  if (Array.isArray(saved.chains)) {
    for (const chain of state.chains) {
      const found = saved.chains.find((item) => item && item.id === chain.id);
      if (!found) continue;
      chain.raw = Math.max(0, Number(found.raw) || 0);
      chain.produced = Math.max(0, Number(found.produced) || 0);
    }
  }
  // The warehouse never holds more than its own limit, whatever the file says.
  state.stock = Math.max(0, Math.min(GOODS.warehouseLimit, Number(saved.stock) || 0));
  state.shelvesEmpty = saved.shelvesEmpty === true;
  state.lastDay = Number(saved.lastDay) || 0;
  state.importedRaw = Math.max(0, Number(saved.importedRaw) || 0);
}

/** The four chain cards' names for the report; keeps the UI off the data file. */
export function chainNameKey(id: ChainId): string {
  return chainDef(id)?.nameKey ?? 'industry.chain.general';
}
