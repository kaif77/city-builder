import tradeData from '../data/trade.json';
import { ensureIndustry, industryReport, reservedCap } from './industry';
import { solveUtilities } from './utilities';
import type { TerrainWorld } from './world';
import { linkedEdgeIds } from './cityLink';

/**
 * Trade and the neighbour towns (`industry-trade.md` §2, §3, §4, §8, §9, §10, §17, §19 and §20) —
 * Phase 9, pieces P-9.3 to P-9.6.
 *
 * Trade is the city's ledger with the outside world: a deal that buys spare power, a contract the
 * player signs in the Deals tab, goods sold over the edge. Towns are the people next door: they
 * have a population, a tax, a mood and a score with visible reasons, they ask for help, they offer
 * joint projects, and they can make our city's homes a little more or less attractive.
 *
 * Nothing here moves money by itself. `tradeNet` quotes one day's figure and the midnight close in
 * `budget.ts` is the only place the treasury moves.
 */

export type ResourceId = 'power' | 'water' | 'sewage' | 'garbage';
export const DEAL_RESOURCES: readonly ResourceId[] = ['power', 'water', 'sewage', 'garbage'];

export const DEAL = tradeData.deal;
export const RELATIONSHIP = tradeData.relationship;
export const TOWNS = tradeData.towns;
export const JOINT_PROJECT = tradeData.jointProject;
export const GOODS = tradeData.goods;

export type TownMood = 'unfriendly' | 'neutral' | 'friendly';

export function moodOf(score: number): TownMood {
  if (score >= RELATIONSHIP.friendlyAt) return 'friendly';
  if (score < RELATIONSHIP.unfriendlyBelow) return 'unfriendly';
  return 'neutral';
}

export type DealState = 'offered' | 'running' | 'completed' | 'declined' | 'expired';

export interface DealRecord {
  id: string;
  townId: string;
  resource: ResourceId;
  amount: number;
  /** Coins a day the deal pays, fixed when it is accepted. */
  price: number;
  /** Days the contract runs once accepted. */
  days: number;
  daysLeft: number;
  state: DealState;
  offeredDay: number;
  /** The reason a relationship moved, shown on the town card. */
  reason?: string;
}

export interface ProjectRecord {
  state: 'offered' | 'running' | 'done';
  cost: number;
  daysLeft: number;
}

export interface TownRecord {
  id: string;
  nameKey: string;
  roleKey: string;
  population: number;
  target: number;
  taxRate: number;
  score: number;
  /** Reasons the score moved, newest last (max six). */
  reasons: Array<{ key: string; amount: number; day: number }>;
  event: { id: string; daysLeft: number; pricePercent: number } | null;
  project: ProjectRecord | null;
  lastOfferDay: number;
  lastEventDay: number;
  lastProjectDay: number;
}

export interface TownsState {
  towns: TownRecord[];
  deals: DealRecord[];
  nextDeal: number;
}

export interface TradeContract {
  resource: ResourceId;
  /** Positive: we sell and are paid. Negative: we hand over and pay. */
  amount: number;
}

export interface TradeState {
  /** The player's standing contracts with the towns: positive sells, negative hands over. */
  contracts: TradeContract[];
  /** The neighbours have already seen a sewage outfall at our edge (Phase 4 carry-over). */
  outfallNoticed: boolean;
}

export function ensureTrade(world: TerrainWorld): TradeState {
  if (!world.trade) world.trade = { contracts: [], outfallNoticed: false };
  return world.trade;
}

/** 2–4 towns, seeded from the map so a save and a reload name the same neighbours. */
export function ensureTowns(world: TerrainWorld): TownsState {
  if (world.towns) return world.towns;
  const count = Math.max(TOWNS.minCount, Math.min(TOWNS.maxCount, TOWNS.count));
  const ids = ['willowbrook', 'ashford', 'millvale', 'northgate'];
  const roles = ['market', 'industry', 'resort', 'port'];
  let seed = (world.meta.seed >>> 0) || 1;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const towns: TownRecord[] = [];
  for (let index = 0; index < count; index += 1) {
    const target = Math.round(2500 + next() * 12000);
    towns.push({
      id: ids[index],
      nameKey: `region.town.${ids[index]}`,
      roleKey: `region.role.${roles[index]}`,
      population: Math.round(target * (0.45 + next() * 0.25)),
      target,
      taxRate: Math.round(4 + next() * 5),
      score: 0,
      reasons: [],
      event: null,
      project: null,
      lastOfferDay: 0,
      lastEventDay: 0,
      lastProjectDay: 0,
    });
  }
  world.towns = { towns, deals: [], nextDeal: 1 };
  return world.towns;
}

export function townById(world: TerrainWorld, id: string): TownRecord | undefined {
  return ensureTowns(world).towns.find((town) => town.id === id);
}

export function dealById(world: TerrainWorld, id: string): DealRecord | undefined {
  return ensureTowns(world).deals.find((deal) => deal.id === id);
}

export function moveScore(town: TownRecord, amount: number, reasonKey: string, day: number): void {
  town.score += amount;
  town.reasons.push({ key: reasonKey, amount, day });
  if (town.reasons.length > 6) town.reasons.splice(0, town.reasons.length - 6);
}

/** The city is linked to the map edge, so goods and deals can cross it (`cityLink.ts`). */
export function hasEdgeLink(world: TerrainWorld): boolean {
  return linkedEdgeIds(world).size > 0;
}

export interface SpareRow {
  resource: ResourceId;
  supply: number;
  demand: number;
  spare: number;
  /** How much of the spare a running deal or a sell contract already has spoken for. */
  reserved: number;
  /** Spare a deal or a sell contract may still take (the 30 % cap, never more than the spare). */
  available: number;
  /** What the city is short of, which is what a hand-over can cover. */
  shortage: number;
  unitKey: string;
}

/** What the city can spare, from the same utility solve the plants use. */
export function spareCapacity(world: TerrainWorld): SpareRow[] {
  const report = solveUtilities(world);
  const state = ensureTowns(world);
  const trade = ensureTrade(world);
  const raw: Record<ResourceId, { supply: number; demand: number }> = {
    power: { supply: report.power.supply, demand: report.power.demand },
    water: { supply: report.water.supply, demand: report.water.demand },
    sewage: { supply: report.sewage.supply, demand: report.sewage.demand },
    garbage: { supply: report.garbage.capacity, demand: report.garbage.produced },
  };
  return DEAL_RESOURCES.map((resource) => {
    const supply = Math.round(raw[resource].supply * 10) / 10;
    const demand = Math.round(raw[resource].demand * 10) / 10;
    const spare = Math.max(0, Math.round((supply - demand) * 10) / 10);
    let reserved = 0;
    for (const deal of state.deals) {
      if (deal.resource !== resource || deal.state !== 'running') continue;
      reserved += deal.amount;
    }
    // A sell contract is a promise of the same capacity, so it is spoken for as well.
    for (const contract of trade.contracts) {
      if (contract.resource === resource) reserved += Math.max(0, contract.amount);
    }
    const cap = reservedCap(supply);
    return {
      resource,
      supply,
      demand,
      spare,
      reserved: Math.round(reserved * 10) / 10,
      // The approved 30 % cap of supply, but never a promise of more than the spare itself.
      available: Math.max(0, Math.round((Math.min(spare, cap) - reserved) * 10) / 10),
      shortage: Math.max(0, Math.round((demand - supply) * 10) / 10),
      unitKey: `region.unit.${resource}`,
    };
  });
}

/** Coins a day one unit of a deal pays: base price × 2 (spec §2, approved). */
export function dealPrice(world: TerrainWorld, resource: ResourceId, townId?: string): number {
  const base = (DEAL.basePrice as Record<ResourceId, number>)[resource] ?? 0;
  let price = base * DEAL.priceMultiplier;
  // An event (a drought, a new factory) raises what that town will pay for its resource.
  const town = townId ? townById(world, townId) : undefined;
  if (town?.event) price *= 1 + town.event.pricePercent / 100;
  return Math.round(price * 100) / 100;
}

/** A city buying (handing over) pays Tough's import multiplier on top (spec §9). */
export function handoverPrice(world: TerrainWorld, resource: ResourceId, townId?: string): number {
  const price = dealPrice(world, resource, townId);
  return world.meta.mode === 'tough' ? Math.round(price * DEAL.toughImportMultiplier * 100) / 100 : price;
}

/** Goods above the line the city keeps, up to one day's make: what the edge buys. */
function surplusOf(industry: ReturnType<typeof industryReport>): number {
  return Math.max(0, Math.min(industry.stock - GOODS.warehouseLimit * 0.25, industry.producedPerDay));
}

function goodsSurplus(world: TerrainWorld): number {
  return hasEdgeLink(world) ? surplusOf(industryReport(world)) : 0;
}

function goodsAveragePrice(): number {
  const prices = Object.entries(tradeData.prices)
    .filter(([key]) => key !== '_note')
    .map(([, value]) => Number(value));
  return prices.reduce((sum, value) => sum + value, 0) / Math.max(1, prices.length);
}

/**
 * The goods the edge actually took today: the coins are already in `tradeNet`'s quote, so this only
 * takes them out of the warehouse — otherwise the same stock would be sold again every day.
 * Side effect only, and only from the midnight close: a report must never move stock.
 */
export function exportSurplus(world: TerrainWorld): void {
  const amount = goodsSurplus(world);
  if (amount <= 0) return;
  const state = ensureIndustry(world);
  state.stock = Math.max(0, state.stock - amount);
}

export interface TradeParts {
  /** Coins a day from the towns' running deals. */
  deals: number;
  /** Coins a day from the player's contracts: sells earn, hand-overs cost. */
  contracts: number;
  /** Coins a day from goods the edge takes. */
  goods: number;
  /** Coins a day the city pays for imported raw. */
  imports: number;
}

/**
 * The one place a day's trade money is split up. `tradeNet` adds it and `tradeReport` shows the
 * same parts, so the panel and the midnight close can never disagree or count a line twice.
 */
function tradeParts(world: TerrainWorld): TradeParts {
  const towns = ensureTowns(world);
  const trade = ensureTrade(world);
  let deals = 0;
  for (const deal of towns.deals) {
    if (deal.state === 'running') deals += deal.amount * deal.price;
  }
  let contracts = 0;
  for (const contract of trade.contracts) {
    if (contract.amount === 0) continue;
    const price = contract.amount > 0 ? dealPrice(world, contract.resource) : handoverPrice(world, contract.resource);
    contracts += contract.amount * price;
  }
  const industry = industryReport(world);
  // Surplus goods above the line the city keeps are sold at the edge.
  const surplus = hasEdgeLink(world) ? surplusOf(industry) : 0;
  return {
    deals,
    contracts,
    goods: surplus * goodsAveragePrice() * GOODS.exportMultiplier,
    // Imported raw is paid for even without a road out: the processors already run on it.
    imports: industry.importCostPerDay,
  };
}

function tradeTotal(parts: TradeParts): number {
  return Math.round((parts.deals + parts.contracts + parts.goods - parts.imports) * 100) / 100;
}

/**
 * One day's trade money: deals, signed contracts with the towns, and goods sold over the edge less
 * imports. Deals and town contracts need no edge connection; only the goods do.
 */
export function tradeNet(world: TerrainWorld): number {
  return tradeTotal(tradeParts(world));
}

export interface TradeReport {
  linked: boolean;
  netPerDay: number;
  dealsIncome: number;
  contractIncome: number;
  importsCost: number;
  spare: SpareRow[];
  contracts: TradeContract[];
  stock: number;
}

export function tradeReport(world: TerrainWorld): TradeReport {
  const parts = tradeParts(world);
  const industry = industryReport(world);
  return {
    linked: hasEdgeLink(world),
    netPerDay: tradeTotal(parts),
    dealsIncome: Math.round(parts.deals * 100) / 100,
    contractIncome: Math.round(parts.contracts * 100) / 100,
    importsCost: parts.imports,
    spare: spareCapacity(world),
    contracts: ensureTrade(world).contracts.map((contract) => ({ ...contract })),
    stock: industry.stock,
  };
}

// ---------------------------------------------------------------------------
// Deals (spec §2, §17, §20)
// ---------------------------------------------------------------------------

export type DealRefusal = 'msg.deals.noSpare' | 'msg.deals.expired';

/**
 * Accept an offered deal: the capacity is reserved, the score rises, and money starts tomorrow.
 * A town is a neighbour, not an overseas market, so a deal needs no map-edge connection — the edge
 * only gates the goods sold and bought there.
 */
export function acceptDeal(world: TerrainWorld, dealId: string, day: number): { deal: DealRecord | null; refusal: DealRefusal | null } {
  const deal = dealById(world, dealId);
  if (!deal) return { deal: null, refusal: 'msg.deals.expired' };
  if (deal.state !== 'offered') return { deal, refusal: 'msg.deals.expired' };
  const row = spareCapacity(world).find((item) => item.resource === deal.resource);
  if (!row || row.available < deal.amount) return { deal, refusal: 'msg.deals.noSpare' };
  deal.state = 'running';
  deal.daysLeft = deal.days;
  deal.price = dealPrice(world, deal.resource, deal.townId);
  const town = townById(world, deal.townId);
  if (town) moveScore(town, RELATIONSHIP.help, 'region.reason.help', day);
  return { deal, refusal: null };
}

/** Say no: free, but the town remembers a small slight. */
export function declineDeal(world: TerrainWorld, dealId: string, day: number): DealRecord | null {
  const deal = dealById(world, dealId);
  if (!deal || deal.state !== 'offered') return null;
  deal.state = 'declined';
  const town = townById(world, deal.townId);
  if (town) moveScore(town, RELATIONSHIP.decline, 'region.reason.decline', day);
  return deal;
}

export interface DealRequest {
  town: TownRecord;
  deal: DealRecord;
}

/**
 * One day of neighbour life: offers, deadlines, events, growth and the projects. Returns what
 * happened so the caller can post the deal request once.
 */
export interface TownsDay {
  newOffers: DealRequest[];
  expired: DealRecord[];
  completed: DealRecord[];
  newEvents: TownRecord[];
  newProjects: TownRecord[];
}

export function advanceTowns(world: TerrainWorld, day: number, days = 1): TownsDay {
  const state = ensureTowns(world);
  const result: TownsDay = { newOffers: [], expired: [], completed: [], newEvents: [], newProjects: [] };
  const steps = Math.max(0, Math.min(3650, Math.floor(days)));
  for (let step = 0; step < steps; step += 1) {
    const today = day - steps + step + 1;
    for (const deal of state.deals) {
      if (deal.state === 'offered' && today - deal.offeredDay >= DEAL.deadlineDays) {
        deal.state = 'expired';
        const town = townById(world, deal.townId);
        if (town) moveScore(town, RELATIONSHIP.ignore, 'region.reason.ignore', today);
        result.expired.push(deal);
      } else if (deal.state === 'running') {
        deal.daysLeft -= 1;
        // A contract ends when the town no longer counts us as a friend (owner answer 14).
        const town = townById(world, deal.townId);
        if (deal.daysLeft <= 0 || (town && moodOf(town.score) === 'unfriendly')) {
          deal.state = 'completed';
          result.completed.push(deal);
        }
      }
    }
    for (const town of state.towns) {
      // Population creeps toward the target; a joint project lifts the target (spec §2).
      town.population = Math.min(town.target, town.population + Math.max(1, town.population * TOWNS.growthPerDay));
      if (town.event) {
        town.event.daysLeft -= 1;
        if (town.event.daysLeft <= 0) town.event = null;
      }
      if (town.project?.state === 'running') {
        town.project.daysLeft -= 1;
        if (town.project.daysLeft <= 0) town.project = { ...town.project, state: 'done', daysLeft: 0 };
      }
      // An event every so often changes what the town needs for a few days.
      if (!town.event && today - town.lastEventDay >= RELATIONSHIP.eventEveryDays) {
        const events = ['drought', 'factory', 'election'];
        const id = events[(town.population + today) % events.length];
        town.event = { id, daysLeft: RELATIONSHIP.eventDays, pricePercent: RELATIONSHIP.eventPricePercent };
        town.lastEventDay = today;
        result.newEvents.push(town);
      }
      // A deal request for whatever we have spare, every fifteen days.
      if (today - town.lastOfferDay >= DEAL.offerEveryDays) {
        const row = spareCapacity(world).find((item) => item.available >= 1);
        if (row) {
          const amount = Math.max(1, Math.round(row.available * (0.25 + (state.nextDeal % 3) * 0.1)));
          const deal: DealRecord = {
            id: `deal${state.nextDeal}`,
            townId: town.id,
            resource: row.resource,
            amount,
            price: dealPrice(world, row.resource, town.id),
            days: DEAL.defaultDays,
            daysLeft: DEAL.deadlineDays,
            state: 'offered',
            offeredDay: today,
          };
          state.nextDeal += 1;
          state.deals.push(deal);
          town.lastOfferDay = today;
          result.newOffers.push({ town, deal });
        }
      }
      // A joint project for a town that already likes us.
      if (
        town.score >= JOINT_PROJECT.minScore &&
        !town.project &&
        today - town.lastProjectDay >= JOINT_PROJECT.offerEveryDays
      ) {
        town.project = { state: 'offered', cost: JOINT_PROJECT.cost, daysLeft: 0 };
        town.lastProjectDay = today;
        result.newProjects.push(town);
      }
    }
  }
  return result;
}

/** A joint project that has been built or is under way (both keep their benefit). */
function projectBuilt(world: TerrainWorld): boolean {
  return ensureTowns(world).towns.some(
    (town) => town.project?.state === 'running' || town.project?.state === 'done',
  );
}

/** A running joint project shortens the cross-border commute by its approved share. */
export function jointCommutePercent(world: TerrainWorld): number {
  return projectBuilt(world) ? JOINT_PROJECT.commutePercent : 0;
}

/**
 * ...and raises our own growth target, the other half of the same rule (spec §2, §17): the town's
 * target rose when the player chipped in, and our homes demand rises with it while the project is
 * running or finished. Derived from the towns, so the save needs nothing extra.
 */
export function jointGrowthPercent(world: TerrainWorld): number {
  return projectBuilt(world) ? JOINT_PROJECT.growthPercent : 0;
}

/** How attractive our city looks next to the towns, for the homes demand (spec §2 competition). */
export function townDemandPercent(world: TerrainWorld): number {
  const state = ensureTowns(world);
  let percent = 100;
  const friendly = state.towns.some((town) => moodOf(town.score) === 'friendly');
  if (friendly) percent = TOWNS.friendlyHomeDemandPercent;
  // With no friendly neighbour, a town that has turned hostile is the one luring people away.
  const hostile = state.towns.some((town) => moodOf(town.score) === 'unfriendly');
  if (!friendly && hostile) percent = TOWNS.homeDemandPercent;
  return percent;
}

export interface TownReport {
  id: string;
  nameKey: string;
  roleKey: string;
  population: number;
  target: number;
  taxRate: number;
  score: number;
  mood: TownMood;
  reasons: Array<{ key: string; amount: number; day: number }>;
  event: { id: string; daysLeft: number } | null;
  project: ProjectRecord | null;
  commutersIn: number;
  commutersOut: number;
}

export interface RegionReport {
  towns: TownReport[];
  deals: DealRecord[];
  offers: DealRecord[];
  trade: TradeReport;
}

export function regionReport(world: TerrainWorld): RegionReport {
  const state = ensureTowns(world);
  const towns = state.towns.map((town) => {
    const inbound = moodOf(town.score) === 'friendly';
    const commuters = Math.round((town.population * TOWNS.commuterSharePercent) / 100);
    return {
      id: town.id,
      nameKey: town.nameKey,
      roleKey: town.roleKey,
      population: Math.round(town.population),
      target: town.target,
      taxRate: town.taxRate,
      score: town.score,
      mood: moodOf(town.score),
      reasons: town.reasons.map((reason) => ({ ...reason })),
      event: town.event ? { id: town.event.id, daysLeft: town.event.daysLeft } : null,
      project: town.project ? { ...town.project } : null,
      commutersIn: inbound ? commuters : 0,
      commutersOut: inbound ? 0 : commuters,
    };
  });
  const deals = state.deals.filter((deal) => deal.state === 'running');
  return {
    towns,
    deals: deals.map((deal) => ({ ...deal })),
    offers: state.deals.filter((deal) => deal.state === 'offered').map((deal) => ({ ...deal })),
    trade: tradeReport(world),
  };
}

/** Chip in on a shared build: paid up front, the score rises, both towns grow a little faster. */
export function chipInProject(
  world: TerrainWorld,
  townId: string,
  day: number,
): { ok: boolean; refusal: string | null; town: TownRecord | null } {
  const town = townById(world, townId);
  if (!town || town.project?.state !== 'offered') return { ok: false, refusal: 'region.project.none', town: town ?? null };
  const free = world.treasury === null;
  if (!free && (world.treasury ?? 0) < town.project.cost) {
    return { ok: false, refusal: 'msg.loans.short', town };
  }
  if (world.treasury !== null) world.treasury = Math.round((world.treasury - town.project.cost) * 100) / 100;
  town.project = { state: 'running', cost: town.project.cost, daysLeft: JOINT_PROJECT.days };
  town.target = Math.round(town.target * (1 + JOINT_PROJECT.growthPercent / 100));
  moveScore(town, JOINT_PROJECT.score, 'region.reason.project', day);
  return { ok: true, refusal: null, town };
}

export function declineProject(world: TerrainWorld, townId: string, day: number): TownRecord | null {
  const town = townById(world, townId);
  if (!town || town.project?.state !== 'offered') return null;
  // Saying no leaves no project on the card; the usual 60-day wait before the next offer stays.
  town.project = null;
  moveScore(town, RELATIONSHIP.decline, 'region.reason.decline', day);
  return town;
}

/**
 * The player's own trade: set how much of a resource to sell (positive) or hand over (negative).
 * A sale is capped by what is still spare; a hand-over is capped by the shortage it covers, so a
 * young city with more demand than supply can sign one before it has a single plant to spare.
 */
export function setContract(world: TerrainWorld, resource: ResourceId, amount: number): number {
  const trade = ensureTrade(world);
  const row = spareCapacity(world).find((item) => item.resource === resource);
  const current = trade.contracts.find((contract) => contract.resource === resource)?.amount ?? 0;
  // The row already counts this contract as spoken for; its own room is what is left plus itself.
  // Contracts are whole units, so both rooms round down.
  const sellRoom = row ? Math.floor(row.available + Math.max(0, current)) : 0;
  const handRoom = row ? Math.floor(row.shortage) : 0;
  const capped = Math.max(-handRoom, Math.min(sellRoom, Math.round(amount)));
  if (capped === 0) {
    trade.contracts = trade.contracts.filter((contract) => contract.resource !== resource);
    return 0;
  }
  const found = trade.contracts.find((contract) => contract.resource === resource);
  if (found) found.amount = capped;
  else trade.contracts.push({ resource, amount: capped });
  return capped;
}

export function contractAmount(world: TerrainWorld, resource: ResourceId): number {
  return ensureTrade(world).contracts.find((contract) => contract.resource === resource)?.amount ?? 0;
}

/** A sewage outfall at the map edge is noticed by the neighbours once (Phase 4 carry-over). */
export function noticeOutfall(world: TerrainWorld, day: number): boolean {
  const state = ensureTowns(world);
  const trade = ensureTrade(world);
  if (trade.outfallNoticed) return false;
  const last = world.size - 1;
  const atEdge = world.utilities.some(
    (record) =>
      record.cardId === 'sewageOutfall' &&
      (record.x0 <= 0 || record.z0 <= 0 || record.x1 >= last || record.z1 >= last),
  );
  if (!atEdge) return false;
  trade.outfallNoticed = true;
  for (const town of state.towns) moveScore(town, RELATIONSHIP.outfall, 'region.reason.outfall', day);
  return true;
}

// ---------------------------------------------------------------------------
// Saving (save version 17)
// ---------------------------------------------------------------------------

export type SavedTrade = TradeState;
export type SavedTowns = TownsState;

export function tradeToSave(world: TerrainWorld): SavedTrade {
  return JSON.parse(JSON.stringify(ensureTrade(world))) as SavedTrade;
}

/** Load the ledger: one finite, whole-number contract per resource, and nothing else. */
export function applySavedTrade(world: TerrainWorld, raw: unknown): void {
  const trade = ensureTrade(world);
  if (!raw || typeof raw !== 'object') return;
  const saved = raw as Partial<TradeState>;
  const byResource = new Map<ResourceId, number>();
  for (const contract of Array.isArray(saved.contracts) ? saved.contracts : []) {
    if (!contract || !DEAL_RESOURCES.includes(contract.resource)) continue;
    const amount = Math.round(Number(contract.amount));
    if (!Number.isFinite(amount) || amount === 0) continue;
    byResource.set(contract.resource, amount);
  }
  trade.contracts = [...byResource].map(([resource, amount]) => ({ resource, amount }));
  trade.outfallNoticed = saved.outfallNoticed === true;
}

export function townsToSave(world: TerrainWorld): SavedTowns {
  return JSON.parse(JSON.stringify(ensureTowns(world))) as SavedTowns;
}

export function applySavedTowns(world: TerrainWorld, raw: unknown): void {
  const state = ensureTowns(world);
  if (!raw || typeof raw !== 'object') return;
  const saved = raw as Partial<TownsState>;
  if (Array.isArray(saved.towns) && saved.towns.length > 0) {
    state.towns = saved.towns
      .filter((town) => town && typeof town.id === 'string')
      .map((town) => ({
        id: town.id,
        nameKey: town.nameKey ?? `region.town.${town.id}`,
        roleKey: town.roleKey ?? 'region.role.market',
        population: Math.max(0, Number(town.population) || 0),
        // A target below the people already there would shrink the town overnight.
        target: Math.max(
          1,
          Number(town.target) || 1,
          Math.max(0, Number(town.population) || 0),
        ),
        taxRate: Math.max(0, Number(town.taxRate) || 0),
        score: Number(town.score) || 0,
        reasons: Array.isArray(town.reasons)
          ? town.reasons
              .filter((reason) => reason && typeof reason.key === 'string')
              .slice(-6)
              .map((reason) => ({
                key: reason.key,
                amount: Number(reason.amount) || 0,
                day: Number(reason.day) || 0,
              }))
          : [],
        event:
          town.event && typeof town.event.id === 'string'
            ? {
                id: town.event.id,
                daysLeft: Math.max(0, Number(town.event.daysLeft) || 0),
                pricePercent: Number(town.event.pricePercent) || 0,
              }
            : null,
        project: savedProject(town.project),
        lastOfferDay: Number(town.lastOfferDay) || 0,
        lastEventDay: Number(town.lastEventDay) || 0,
        lastProjectDay: Number(town.lastProjectDay) || 0,
      }));
  }
  state.deals = Array.isArray(saved.deals)
    ? saved.deals
        .filter((deal) => deal && typeof deal.id === 'string' && DEAL_RESOURCES.includes(deal.resource))
        .map((deal) => ({
          ...deal,
          townId: typeof deal.townId === 'string' ? deal.townId : state.towns[0]?.id ?? '',
          state: DEAL_STATES.includes(deal.state) ? deal.state : 'expired',
          days: Math.max(0, Number(deal.days) || 0),
          daysLeft: Math.max(0, Number(deal.daysLeft) || 0),
          amount: Math.max(0, Number(deal.amount) || 0),
          price: Math.max(0, Number(deal.price) || 0),
          offeredDay: Math.max(0, Number(deal.offeredDay) || 0),
        }))
    : [];
  // Never reuse an id: the next offer carries on after the highest one already played.
  const highest = state.deals.reduce((max, deal) => Math.max(max, Number(deal.id.replace(/^deal/, '')) || 0), 0);
  state.nextDeal = Math.max(Number(saved.nextDeal) || 0, highest + 1);
}

const DEAL_STATES: DealState[] = ['offered', 'running', 'completed', 'declined', 'expired'];

/** A saved project is either offered, running or done; anything else is dropped. */
function savedProject(raw: ProjectRecord | null | undefined): ProjectRecord | null {
  if (!raw || (raw.state !== 'offered' && raw.state !== 'running' && raw.state !== 'done')) return null;
  return {
    state: raw.state,
    cost: Math.max(0, Number(raw.cost) || 0),
    daysLeft: Math.max(0, Number(raw.daysLeft) || 0),
  };
}
