import budgetConfig from '../data/budget.json';
import { roadType } from './roads';
import { utilityCard } from './utilities';
import { advanceTourismDays, lastTourismIncome } from './tourism';
import { defaultFunding, fundingLevel, fundingShare, FUNDING_SERVICES, type FundingLevels } from './funding';
import {
  closeLoans,
  defaultCredit,
  loadCredit,
  loadLoans,
  loansToSave,
  paymentOf,
  type CreditState,
  type LoanDay,
  type LoanRecord,
} from './loans';
import { advanceWarning, type WarningDay } from './ladder';
import { taxCapOf } from './scenarioRules';
import { serviceCard, serviceDef, serviceUpkeep } from './services';
import {
  defaultPolicies,
  expireDecrees,
  loadPolicies,
  policiesDailyCost,
  policiesToSave,
  type PolicyState,
} from './policies';
import { districtIdOfBuilding, effectiveTaxRate } from './districts';
import { demandFor, type BuildingRecord, type Demand } from './buildings';
import { shopIncomeShare } from './industry';
import { exportSurplus, tradeNet } from './region';
import { landValueOf } from './landValue';
import { landmarkShopFactor } from './landmarks';

/** A district's own policy is on (read straight off the saved state, so no import circle). */
function districtHasPolicy(world: TerrainWorld, districtId: number, id: string): boolean {
  if (!districtId) return false;
  return (world.economy.policies.districts[String(districtId)] ?? []).includes(id);
}
import type { TerrainWorld } from './world';

/**
 * The money side of the city (Phase 5, piece P-5.1): what a day earns and what it costs, plus the
 * daily close that moves the treasury. Every number comes from `src/data/budget.json`.
 *
 * Money always moves through `world.treasury`, and a Sandbox city (`treasury === null`) is never
 * charged or paid: its plants cost nothing and its roads have no upkeep.
 */

export type TaxZone = 'homes' | 'shops' | 'offices' | 'industry';
export const TAX_ZONES: readonly TaxZone[] = ['homes', 'shops', 'offices', 'industry'];

export interface TaxRates {
  homes: number;
  shops: number;
  offices: number;
  industry: number;
}

/** How far the treasury warning has gone (`ladder.ts` moves it at the midnight close). */
export type WarningStage = 'none' | 'first' | 'second';

export interface EconomyState {
  taxRates: TaxRates;
  /** Service funding 0–100 per service (P-5.3), keyed by the ids in `budget.json → funding.services`. */
  funding: FundingLevels;
  /** The loans the city is carrying (P-5.5); at most `loans.json → maxActive`. */
  loans: LoanRecord[];
  /** The credit rating and its counters (P-5.5). */
  credit: CreditState;
  /** City policies in force, running decrees and their cooldowns (P-5.6). */
  policies: PolicyState;
  /** One record per closed day, newest last (P-5.7). At most `budget.json → history.days`. */
  history: DayRecord[];
  warning: WarningStage;
  /** Days in a row the treasury has ended below zero, read by the warning ladder. */
  warningDays: number;
}

export const BUDGET = budgetConfig;

export function defaultTaxRates(): TaxRates {
  const rate = budgetConfig.taxes.defaultRate;
  return { homes: rate, shops: rate, offices: rate, industry: rate };
}

/** Owner decision 2026-11-17: a new city starts at 5 % on all four sliders and full funding. */
export function defaultEconomy(): EconomyState {
  return {
    taxRates: defaultTaxRates(),
    funding: defaultFunding(),
    loans: [],
    credit: defaultCredit(),
    policies: defaultPolicies(),
    history: [],
    warning: 'none',
    warningDays: 0,
  };
}

/**
 * One closed day (P-5.7): what came in, what went out (upkeep, policies and the bank's payment),
 * and where the treasury stood when the day ended. This is what the charts draw.
 */
export interface DayRecord {
  day: number;
  income: number;
  expenses: number;
  net: number;
  treasury: number;
  /** What trade brought in (or cost) on this day (Phase 9). Optional on older records. */
  trade?: number;
  /** The people the city held at the close (P-7.5). Optional: a record from before it lacks them. */
  population?: number;
  /** The four bars at the close (P-7.5), so the charts can show what the money followed. */
  demand?: Demand;
  /**
   * The city's mood at the close (Phase 8, owner decision 2026-11-18). Approval stays derived; this
   * is only a stored copy so the approval graph has a history. Optional: a day recorded before this
   * piece has none, and the graph simply starts on the first day played after it. No save bump.
   */
  approval?: number;
  /** The tax each district paid at this close (Phase 13B), keyed by district number. Optional. */
  districtTax?: Record<number, number>;
  /** What tourism added to the day (Phase 15B), inside `income`. Optional on older records. */
  tourism?: number;
  /** How full the busiest road was, in percent (play-test 20k: 131). Optional: older records have none. */
  roadPercent?: number;
}

/** One service's funding level, for the panel and the solver. */
export function fundingOf(world: TerrainWorld, id: string): number {
  return fundingLevel(world.economy.funding, id);
}

/** Set one funding slider. Clamped to the approved 0–100, ready to save as it stands. */
export function setFunding(world: TerrainWorld, id: string, level: number): number {
  const next = fundingLevel({ [id]: level }, id);
  world.economy.funding[id] = next;
  return next;
}

/** Which tax slider a building pays on. Anything that is not a zone type pays as a shop. */
export function taxZoneOf(building: BuildingRecord): TaxZone {
  const typeId = building.typeId as TaxZone;
  return TAX_ZONES.includes(typeId) ? typeId : 'shops';
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

export interface TaxBreakdown {
  byZone: Record<TaxZone, number>;
  total: number;
  /** The part of the homes tax that good areas add (already inside `byZone.homes`). */
  goodAreas: number;
  /** What each district paid, keyed by district number (0 is the City). Phase 13B. */
  byDistrict: Record<number, number>;
}

/**
 * How much more tax a small Casual town pays (owner decision 2026-12-28): `factor` times up to
 * `fadeFrom` people, back to 1 at `untilResidents`. The fade is squared, so a growing town never earns
 * less than it did with fewer people. Scenarios keep their own balance.
 */
export function smallTownTaxFactor(world: TerrainWorld): number {
  const rules = budgetConfig.smallTownTax;
  if (world.scenario || world.meta.difficulty !== rules.difficulty) return 1;
  const past = (world.population - rules.fadeFrom) / (rules.untilResidents - rules.fadeFrom);
  const left = 1 - Math.min(1, Math.max(0, past));
  return 1 + (rules.factor - 1) * left * left;
}

/** What `people` pay a day in a zone at a rate, before anything that only one building has. */
function taxFor(world: TerrainWorld, zone: TaxZone, people: number, rate: number): number {
  return people * budgetConfig.taxes.basePerPoint * budgetConfig.taxes.wealthMultiplier[zone] * rate * smallTownTaxFactor(world);
}

/** How many times the normal tax a home pays on ground of this value: 1 up to `from`, `atFull` at `full`. */
export function goodAreaFactor(landValue: number): number {
  const { from, full, atFull } = budgetConfig.goodArea;
  return 1 + (atFull - 1) * Math.min(1, Math.max(0, (landValue - from) / (full - from)));
}

/** The same for one building: anything that is not a home pays the normal tax. */
export function goodAreaOf(world: TerrainWorld, building: BuildingRecord): number {
  return building.typeId === 'homes' ? goodAreaFactor(landValueOf(world, building)) : 1;
}

/** One building's tax for today: the figure on its card and the one the books take. */
export function taxOf(
  world: TerrainWorld,
  building: BuildingRecord,
  city = { shopShare: shopIncomeShare(world), landmarkFactor: landmarkShopFactor(world) },
): number {
  if (building.state === 'constructing') return 0;
  const zone = taxZoneOf(building);
  const people = building.typeId === 'homes' ? building.residents : building.jobs;
  const districtId = districtIdOfBuilding(world, building);
  // The city rate, the district's own points and any running Tax Holiday, in one place: the rate
  // the district panel shows is the rate this charges (P-13.2, `districts.md` §8).
  const rate = effectiveTaxRate(world, zone, districtId);
  if (people <= 0 || rate <= 0) return 0;
  const nightFactor = zone === 'shops' && districtHasPolicy(world, districtId, 'nightShopHours') ? 1.1 : 1;
  const share = zone === 'shops' ? city.shopShare * city.landmarkFactor * nightFactor : 1;
  return taxFor(world, zone, people, rate) * share * goodAreaOf(world, building);
}

/** One finished building's upkeep for a day. */
export function upkeepOf(building: BuildingRecord): number {
  if (building.state === 'constructing') return 0;
  return upkeepFor(taxZoneOf(building), building.residents, building.jobs);
}

function upkeepFor(zone: TaxZone, residents: number, jobs: number): number {
  const rules = budgetConfig.upkeep;
  return (rules.buildingByType[zone] ?? 0) + residents * rules.perResident + jobs * rules.perJob;
}

/**
 * What a building card would bring in a day once it is full, at today's rate, upkeep taken off. A card has no
 * place yet, so it promises the normal tax only: a good area can pay more, never less.
 */
export function expectedEarnings(world: TerrainWorld, typeId: string, people: number): number {
  const zone = TAX_ZONES.includes(typeId as TaxZone) ? (typeId as TaxZone) : 'shops';
  const home = zone === 'homes';
  return taxFor(world, zone, people, effectiveTaxRate(world, zone, 0)) - upkeepFor(zone, home ? people : 0, home ? 0 : people);
}

/**
 * One day of taxes: residents (homes) and jobs (shops, offices, industry) times the zone's wealth
 * multiplier, the tax base and the slider's points. A building still going up pays nothing.
 */
export function collectTaxes(world: TerrainWorld): TaxBreakdown {
  const byZone: Record<TaxZone, number> = { homes: 0, shops: 0, offices: 0, industry: 0 };
  const byDistrict: Record<number, number> = {};
  let goodAreas = 0;
  // A landmark depot lifts shop income, and empty shelves halve what the shops pay (spec §8, approved):
  // one shared warehouse for the city, so both are worked out once.
  const city = { shopShare: shopIncomeShare(world), landmarkFactor: landmarkShopFactor(world) };
  for (const building of world.buildings) {
    const paid = taxOf(world, building, city);
    if (paid <= 0) continue;
    goodAreas += paid * (1 - 1 / goodAreaOf(world, building));
    const districtId = districtIdOfBuilding(world, building);
    byZone[taxZoneOf(building)] += paid;
    byDistrict[districtId] = round2((byDistrict[districtId] ?? 0) + paid);
  }
  for (const zone of TAX_ZONES) byZone[zone] = round2(byZone[zone]);
  const total = round2(TAX_ZONES.reduce((sum, zone) => sum + byZone[zone], 0));
  return { byZone, total, goodAreas: round2(goodAreas), byDistrict };
}

export interface UpkeepBreakdown {
  buildings: number;
  utilities: number;
  roads: number;
  /** Service buildings (Phase 6): each one's upkeep at its service's funding level. */
  services: number;
  total: number;
}

/**
 * One day of upkeep: every finished building, every plant and every paved cell.
 *
 * Plants and roads are service budgets, so their charge follows the funding slider (P-5.3): a
 * service at 50 % costs half. General building upkeep is not a service and never scales.
 */
export function payUpkeep(world: TerrainWorld): UpkeepBreakdown {
  let buildings = 0;
  for (const building of world.buildings) {
    buildings += upkeepOf(building);
  }
  const utilityShare = fundingShare(world.economy.funding, 'utilities');
  const roadShare = fundingShare(world.economy.funding, 'roads');
  let utilities = 0;
  for (const record of world.utilities) {
    // A plant that waits for its street costs nothing until it runs (owner decision 2026-12-28).
    if (record.state !== 'running') continue;
    utilities += (utilityCard(record.cardId)?.upkeep ?? 0) * utilityShare;
  }
  let roads = 0;
  for (const edge of world.roads.edges.values()) {
    roads += (roadType(edge.typeId)?.upkeepPerTile ?? 0) * edge.cells.length * roadShare;
  }
  const services = round2(world.services.reduce((sum, record) => sum + serviceUpkeep(record, world.economy.funding), 0));
  return {
    buildings: round2(buildings),
    utilities: round2(utilities),
    roads: round2(roads),
    services,
    total: round2(buildings + utilities + roads + services),
  };
}

export interface FundingCost {
  /** The full-price daily charge for the service, before its funding level. */
  base: number;
  /** What the city actually pays today at the current level. */
  cost: number;
}

/**
 * The daily charge of each service at full price and at the level it is funded today, for the
 * panel's funding rows. Only plants and roads cost anything until Phase 6's service buildings land.
 */
export function fundingCosts(world: TerrainWorld): Record<string, FundingCost> {
  let utilities = 0;
  for (const record of world.utilities) {
    // A plant that waits for its street costs nothing until it runs (owner decision 2026-12-28).
    if (record.state !== 'running') continue;
    utilities += utilityCard(record.cardId)?.upkeep ?? 0;
  }
  let roads = 0;
  for (const edge of world.roads.edges.values()) {
    roads += (roadType(edge.typeId)?.upkeepPerTile ?? 0) * edge.cells.length;
  }
  const base: Record<string, number> = { utilities: round2(utilities), roads: round2(roads) };
  // Phase 6: the five services with buildings now cost money, at full price before funding.
  for (const record of world.services) {
    if (record.switchedOff || record.daysLeft > 0) continue;
    const card = serviceCard(record.cardId);
    const fundingId = card ? (serviceDef(card.serviceId)?.fundingId ?? null) : null;
    if (!card || !fundingId) continue;
    base[fundingId] = round2((base[fundingId] ?? 0) + card.upkeep);
  }
  const costs: Record<string, FundingCost> = {};
  for (const service of FUNDING_SERVICES) {
    const full = base[service.id] ?? 0;
    costs[service.id] = { base: full, cost: round2(full * fundingShare(world.economy.funding, service.id)) };
  }
  return costs;
}

export type BudgetStatus = 'empty' | 'lasts' | 'growing';

/** The Casual starter grant for one day: whole for a small town, gone at `untilResidents`. */
export function starterGrant(world: TerrainWorld): number {
  const rules = budgetConfig.starterGrant;
  if (world.treasury === null || world.scenario) return 0;
  if (world.meta.difficulty !== rules.difficulty) return 0;
  const people = world.population;
  if (people <= 0 || people >= rules.untilResidents) return 0;
  const left = (rules.untilResidents - people) / (rules.untilResidents - rules.fadeFrom);
  return Math.round(rules.perDay * Math.min(1, left));
}

export interface BudgetForecast {
  income: number;
  /** The tourism share of `income` (Phase 15B). */
  tourism: number;
  expenses: number;
  net: number;
  status: BudgetStatus;
  /** Days the treasury lasts at this net, or null when the city is not losing money. */
  daysLeft: number | null;
}

/** The three plain sentences the HUD and the budget panel read (budget-taxes §2). */
export function budgetForecast(world: TerrainWorld): BudgetForecast {
  // The forecast runs on every HUD tick, so it reads the last recorded tourism day instead of
  // solving the whole city's parks, rubbish and crime again (that is the day tick's job).
  const taxes = collectTaxes(world).total;
  const tourism = lastTourismIncome(world);
  const income = round2(taxes + tourism + starterGrant(world));
  const expenses = round2(payUpkeep(world).total + policiesDailyCost(world));
  const net = round2(income - expenses + tradeNet(world));
  const treasury = world.treasury;
  if (treasury !== null && treasury < 0) return { income, tourism, expenses, net, status: 'empty', daysLeft: 0 };
  if (net < 0) {
    const daysLeft = treasury === null ? null : Math.floor(treasury / -net);
    return { income, tourism, expenses, net, status: 'lasts', daysLeft };
  }
  return { income, tourism, expenses, net, status: 'growing', daysLeft: null };
}

export interface BudgetDay {
  day: number;
  income: number;
  expenses: number;
  net: number;
  treasury: number;
  /** What trade brought in (or cost) today (Phase 9). Optional: older records have none. */
  trade?: number;
  /** What tourism added to the day's income (Phase 15B). Optional: older records have none. */
  tourism?: number;
  /** What the bank took today, or null when there was nothing to take (P-5.5). */
  loans: LoanDay | null;
  /** Where the failure ladder stands after this close, and the step it moved to (P-5.8). */
  warning: WarningDay;
  /** What the day's money came from and went to, for the headline's reason. The names are those of the Money page. */
  lines: { income: Record<string, number>; expense: Record<string, number> };
}

/** The biggest lines of one side of the books, largest first; lines worth nothing are left out. */
export function biggestLines(lines: Record<string, number>, most: number): { id: string; amount: number }[] {
  return Object.entries(lines)
    .map(([id, amount]) => ({ id, amount }))
    .filter((line) => Math.round(line.amount) > 0)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, most);
}

/**
 * What the end of a day sounds like: coins when the city gained, a low falling pair when it lost. A city
 * nobody lives in yet always spends a little, and that is no worry, so it stays quiet.
 */
export function closeSound(moved: number, population: number): 'coins' | 'loss' | null {
  if (moved > 0) return 'coins';
  return moved < 0 && population > 0 ? 'loss' : null;
}

/** How the treasury really moved over a closed day, the bank's payments included, for the day's headline. */
export function dayHeadline(closed: Pick<BudgetDay, 'net' | 'loans'>): { variant: 'profit' | 'loss' | 'loanLoss'; amount: number; paid: number } {
  const paid = closed.loans?.paid ?? 0;
  const moved = round2(closed.net - paid);
  const variant = moved >= 0 ? 'profit' : closed.net >= 0 ? 'loanLoss' : 'loss';
  return { variant, amount: Math.abs(moved), paid };
}

/**
 * The midnight close: take the taxes, pay the upkeep, pay the bank, move the treasury once. Returns
 * null in Sandbox, where nothing is charged. Not an undoable command (budget-taxes §11): undoing a
 * road never refunds a day of upkeep.
 */
export function closeDay(world: TerrainWorld, day: number, approval: number | null = null, roadPercent: number | null = null): BudgetDay | null {
  if (world.treasury === null) {
    // A Sandbox city earns nothing, but its visitors are still recorded, so the tab's history keeps
    // going while the books stay empty.
    advanceTourismDays(world, day, 0);
    return null;
  }
  const taxes = collectTaxes(world);
  // Visitors spend at the close (tourism.md §2), and the day's row is written here — once, from the
  // same tax income the books take — so the history, the panel and the books cannot disagree.
  const tourism = advanceTourismDays(world, day, taxes.total)?.income ?? 0;
  const earned = round2(taxes.total + tourism);
  // The bank rates what the city earns itself, so the grant is not part of that figure.
  const grant = starterGrant(world);
  const income = round2(earned + grant);
  // The policies in force are paid at the same close as the upkeep (policies.md §2).
  const upkeep = payUpkeep(world);
  const policies = policiesDailyCost(world);
  const expenses = round2(upkeep.total + policies);
  // Trade is the third side of the books (Phase 9): deals, contracts and goods over the edge.
  const trade = tradeNet(world);
  const net = round2(income - expenses + trade);
  world.treasury = round2(world.treasury + net);
  // The goods the quote just paid for leave the warehouse once, at the close.
  exportSurplus(world);
  // The loan payments come out after the day's own money (P-5.5), so a payment can push a thin
  // treasury into the red — that is exactly the missed payment the spec describes.
  const ratingBefore = world.economy.credit.rating;
  const loans = closeLoans(world, earned);
  // A decree lasts the day it was used, so it stops being in force at that day's close.
  expireDecrees(world);
  const treasury = world.treasury ?? 0;
  // One record for the charts (P-5.7): the day's true movement, the bank's payment included.
  const dayExpenses = round2(expenses + (loans?.paid ?? 0));
  pushHistory(world, {
    day,
    income,
    expenses: dayExpenses,
    net: round2(income - dayExpenses + trade),
    treasury,
    trade,
    tourism,
    districtTax: { ...taxes.byDistrict },
    // The people and the four bars go with the money (P-7.5), read from the one model each.
    population: world.population,
    demand: { ...demandFor(world, world.meta.mode) },
    // And the mood, when the caller has it (Phase 8). Omitted rather than written as undefined, so
    // an old city's records keep their shape.
    ...(typeof approval === 'number' && Number.isFinite(approval) ? { approval: Math.round(approval) } : {}),
    ...(typeof roadPercent === 'number' && Number.isFinite(roadPercent) ? { roadPercent: round2(roadPercent) } : {}),
  });
  // The failure ladder reads the day's true end (P-5.8). The bank may already have taken a step
  // off the rating for a missed payment, so city hall does not take a second one.
  const warning = advanceWarning(world, treasury, world.economy.credit.rating !== ratingBefore);
  const lines = {
    income: { ...taxes.byZone, tourism, grant, trade: Math.max(0, trade) },
    expense: { buildings: upkeep.buildings, utilities: upkeep.utilities, roads: upkeep.roads, services: upkeep.services, policies, loans: loans?.paid ?? 0, trade: Math.max(0, -trade) },
  };
  return { day, income, expenses, net, treasury, trade, tourism, loans, warning, lines };
}

/**
 * What the approval curve says a slider costs: a straight line between the six approved points,
 * clamped at both ends (approval.md §2). P-5.4 folds this into the city's real approval.
 */
export function taxApproval(rate: number): number {
  const points = budgetConfig.taxes.approvalCurve;
  const value = Math.min(budgetConfig.taxes.maxRate, Math.max(budgetConfig.taxes.minRate, rate));
  for (let index = 1; index < points.length; index += 1) {
    const left = points[index - 1];
    const right = points[index];
    if (value <= right.rate) {
      const span = right.rate - left.rate;
      const share = span === 0 ? 0 : (value - left.rate) / span;
      return round2(left.approval + (right.approval - left.approval) * share);
    }
  }
  return points[points.length - 1].approval;
}

/** True when a rate is over the line where residents start complaining. */
export function taxAngers(rate: number): boolean {
  return rate > budgetConfig.taxes.angerAbove;
}

/** Set one slider. The value is rounded and kept inside the approved 0–30 range. */
export function setTaxRate(world: TerrainWorld, zone: TaxZone, rate: number): number {
  // A challenge may cap every slider by its charter (Phase 12, the `taxCap` rule).
  const cap = taxCapOf(world);
  const wanted = cap === null ? rate : Math.min(cap, rate);
  const next = clampRate(wanted, world.economy.taxRates[zone]);
  world.economy.taxRates[zone] = next;
  return next;
}

// ---------------------------------------------------------------------------
// The charts and the overview (P-5.7)
// ---------------------------------------------------------------------------

/** Keep the newest record, and never hold more days than the data file allows. */
function pushHistory(world: TerrainWorld, record: DayRecord): void {
  const history = world.economy.history;
  history.push(record);
  const limit = budgetConfig.history.days;
  if (history.length > limit) history.splice(0, history.length - limit);
}

export interface ExpenseLines {
  buildings: number;
  utilities: number;
  roads: number;
  services: number;
  policies: number;
  loans: number;
  total: number;
}

export interface BudgetOverview {
  income: TaxBreakdown;
  /** Coins a day from visitors, already inside `net` (Phase 15B). */
  tourism: number;
  /** The Casual starter grant, already inside `net`. */
  grant: number;
  expenses: ExpenseLines;
  net: number;
  /** Coins a day from trade, positive when the city earns on it (Phase 9). */
  trade: number;
  status: BudgetStatus;
  daysLeft: number | null;
}

/**
 * The Overview tab's numbers (budget-taxes §2, §5). Every figure is the engine's own: the same tax,
 * upkeep, policy and loan functions the midnight close uses, so the panel can never promise a
 * different day from the one that will happen.
 */
export function budgetOverview(world: TerrainWorld): BudgetOverview {
  const income = collectTaxes(world);
  const upkeep = payUpkeep(world);
  const policies = policiesDailyCost(world);
  let loans = 0;
  for (const loan of world.economy.loans) loans += paymentOf(loan);
  loans = round2(loans);
  const total = round2(upkeep.total + policies + loans);
  // Trade is its own line: a positive figure is income, a negative one a bill (Phase 9).
  const trade = tradeNet(world);
  const tourism = lastTourismIncome(world);
  const grant = starterGrant(world);
  const net = round2(income.total + tourism + grant - total + trade);
  const treasury = world.treasury;
  let status: BudgetStatus = 'growing';
  let daysLeft: number | null = null;
  if (treasury !== null && treasury < 0) {
    status = 'empty';
    daysLeft = 0;
  } else if (net < 0) {
    status = 'lasts';
    daysLeft = treasury === null ? null : Math.floor(treasury / -net);
  }
  return {
    income,
    tourism,
    grant,
    expenses: {
      buildings: upkeep.buildings,
      utilities: upkeep.utilities,
      roads: upkeep.roads,
      services: upkeep.services,
      policies,
      loans,
      total,
    },
    net,
    trade,
    status,
    daysLeft,
  };
}

/** The last `days` closed days, oldest first — the line chart's own data. */
export function recentDays(world: TerrainWorld): DayRecord[] {
  return world.economy.history.slice(-budgetConfig.history.days);
}

export interface MonthRecord {
  /** 1 for the city's first thirty days, then 2, 3 … */
  month: number;
  net: number;
  days: number;
}

/**
 * The year's history in months of `daysPerMonth` days (budget-taxes §2's "12-month history").
 * Only months that have at least one closed day appear; the last twelve are kept.
 */
export function budgetMonths(world: TerrainWorld): MonthRecord[] {
  const per = budgetConfig.history.daysPerMonth;
  const months = new Map<number, MonthRecord>();
  for (const record of world.economy.history) {
    const month = Math.floor((record.day - 1) / per) + 1;
    const entry = months.get(month) ?? { month, net: 0, days: 0 };
    entry.net = round2(entry.net + record.net);
    entry.days += 1;
    months.set(month, entry);
  }
  return [...months.values()].sort((a, b) => a.month - b.month).slice(-budgetConfig.history.months);
}

// ---------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------

/** Every service gets a level: the saved one when it is a real number, the default otherwise. */
function loadFunding(raw: unknown): FundingLevels {
  const saved = (raw && typeof raw === 'object' ? raw : {}) as FundingLevels;
  const levels: FundingLevels = {};
  for (const service of FUNDING_SERVICES) levels[service.id] = fundingLevel(saved, service.id);
  return levels;
}

// The funding rules live in `funding.ts` (the money engine and the utility solver both use them);
// re-exported here so the panel and the HUD have one import for everything money-related.
export { FUNDING, FUNDING_SERVICES, fundingApproval, fundingApprovalOf, grumbling } from './funding';
export type { FundingLevels, FundingService } from './funding';

export interface SavedEconomy {
  taxRates: TaxRates;
  funding: Record<string, number>;
  loans: LoanRecord[];
  credit: CreditState;
  policies: PolicyState;
  history: DayRecord[];
  warning: WarningStage;
  warningDays: number;
}

export function economyToSave(world: TerrainWorld): SavedEconomy {
  return {
    taxRates: { ...world.economy.taxRates },
    funding: { ...world.economy.funding },
    loans: loansToSave(world),
    credit: { ...world.economy.credit },
    policies: policiesToSave(world),
    history: world.economy.history.map((record) => ({ ...record })),
    warning: world.economy.warning,
    warningDays: world.economy.warningDays,
  };
}

/**
 * A save's chart history. A file from before this piece has none, and a junk record is dropped
 * rather than drawn as a broken point; only the newest `history.days` days are kept.
 */
function loadDemand(raw: unknown): Demand {
  const source = (raw ?? {}) as Record<string, unknown>;
  const value = (key: string): number => (Number.isFinite(Number(source[key])) ? Number(source[key]) : 0);
  return { homes: value('homes'), shops: value('shops'), industry: value('industry'), offices: value('offices') };
}

function loadHistory(raw: unknown): DayRecord[] {
  if (!Array.isArray(raw)) return [];
  const records: DayRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Record<string, unknown>;
    const day = Number(entry.day);
    const income = Number(entry.income);
    const expenses = Number(entry.expenses);
    const net = Number(entry.net);
    const treasury = Number(entry.treasury);
    if (![day, income, expenses, net, treasury].every((value) => Number.isFinite(value))) continue;
    records.push({
      day: Math.max(1, Math.floor(day)),
      income: round2(income),
      expenses: round2(expenses),
      net: round2(net),
      treasury: round2(treasury),
      // A record from before P-7.5 has no people or bars: it loads with zeroes, never with junk.
      population: Number.isFinite(Number(entry.population)) ? Math.max(0, Math.floor(Number(entry.population))) : 0,
      demand: loadDemand(entry.demand),
      // Phase 9's trade line: left out when an older record has none, so the round trip is exact.
      ...(Number.isFinite(Number(entry.trade)) ? { trade: round2(Number(entry.trade)) } : {}),
      // Phase 15B's tourism line, under the same rule: absent in an older record, exact in a new one.
      ...(Number.isFinite(Number(entry.tourism)) ? { tourism: round2(Number(entry.tourism)) } : {}),
      // A record from before Phase 8 has no mood. It is left out, not loaded as zero, so the graph
      // can tell "nobody knew" from "the city was furious".
      ...(Number.isFinite(Number(entry.approval)) ? { approval: Math.round(Number(entry.approval)) } : {}),
      ...(Number.isFinite(Number(entry.roadPercent)) ? { roadPercent: round2(Number(entry.roadPercent)) } : {}),
      // Phase 13B's per-district taxes, kept so the manager reads the same number after a reload.
      ...(entry.districtTax && typeof entry.districtTax === 'object'
        ? { districtTax: { ...(entry.districtTax as Record<number, number>) } }
        : {}),
    });
  }
  records.sort((a, b) => a.day - b.day);
  return records.slice(-budgetConfig.history.days);
}

function clampRate(value: unknown, fallback: number): number {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(budgetConfig.taxes.maxRate, Math.max(budgetConfig.taxes.minRate, Math.round(number)));
}

/** Load the money block from a save. Junk falls back to the defaults, never throws. */
export function applySavedEconomy(world: TerrainWorld, saved: unknown): void {
  const fallback = defaultTaxRates();
  const raw = (saved ?? {}) as Partial<SavedEconomy>;
  const rates = (raw.taxRates ?? {}) as Partial<TaxRates>;
  world.economy = {
    taxRates: {
      homes: clampRate(rates.homes, fallback.homes),
      shops: clampRate(rates.shops, fallback.shops),
      offices: clampRate(rates.offices, fallback.offices),
      industry: clampRate(rates.industry, fallback.industry),
    },
    funding: loadFunding(raw.funding),
    // P-5.5: a save from before this piece has neither field, and loads as debt-free at the
    // starting rating.
    loans: loadLoans(raw.loans),
    credit: loadCredit(raw.credit),
    // P-5.6: a save from before this piece runs no policies, which is what that city had.
    policies: loadPolicies(raw.policies),
    history: loadHistory(raw.history),
    // P-5.8: an old or junk stage falls back to "none", and a cleared ladder has no days.
    warning: raw.warning === 'first' || raw.warning === 'second' ? raw.warning : 'none',
    warningDays:
      raw.warning === 'first' || raw.warning === 'second'
        ? Number.isFinite(Number(raw.warningDays))
          ? Math.max(0, Math.floor(Number(raw.warningDays)))
          : 0
        : 0,
  };
}
