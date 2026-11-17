import budgetConfig from '../data/budget.json';
import { roadType } from './roads';
import { utilityCard } from './utilities';
import type { BuildingRecord } from './buildings';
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

/** How far the treasury warning has gone (the ladder itself lands in P-5.8). */
export type WarningStage = 'none' | 'first' | 'second';

export interface EconomyState {
  taxRates: TaxRates;
  /** Service funding 0–100 per service; empty until P-5.3 fills it. */
  funding: Record<string, number>;
  warning: WarningStage;
  /** Days in a row the treasury has ended below zero, read by the warning ladder. */
  warningDays: number;
}

export const BUDGET = budgetConfig;

export function defaultTaxRates(): TaxRates {
  const rate = budgetConfig.taxes.defaultRate;
  return { homes: rate, shops: rate, offices: rate, industry: rate };
}

/** Owner decision 2026-11-17: a new city starts at 5 % on all four sliders. */
export function defaultEconomy(): EconomyState {
  return { taxRates: defaultTaxRates(), funding: {}, warning: 'none', warningDays: 0 };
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
}

/**
 * One day of taxes: residents (homes) and jobs (shops, offices, industry) times the zone's wealth
 * multiplier, the tax base and the slider's points. A building still going up pays nothing.
 */
export function collectTaxes(world: TerrainWorld): TaxBreakdown {
  const rates = world.economy.taxRates;
  const byZone: Record<TaxZone, number> = { homes: 0, shops: 0, offices: 0, industry: 0 };
  for (const building of world.buildings) {
    if (building.state === 'constructing') continue;
    const zone = taxZoneOf(building);
    const people = building.typeId === 'homes' ? building.residents : building.jobs;
    const rate = rates[zone];
    if (people <= 0 || rate <= 0) continue;
    byZone[zone] += people * budgetConfig.taxes.basePerPoint * budgetConfig.taxes.wealthMultiplier[zone] * rate;
  }
  for (const zone of TAX_ZONES) byZone[zone] = round2(byZone[zone]);
  const total = round2(TAX_ZONES.reduce((sum, zone) => sum + byZone[zone], 0));
  return { byZone, total };
}

export interface UpkeepBreakdown {
  buildings: number;
  utilities: number;
  roads: number;
  total: number;
}

/** One day of upkeep: every finished building, every plant and every paved cell. */
export function payUpkeep(world: TerrainWorld): UpkeepBreakdown {
  let buildings = 0;
  for (const building of world.buildings) {
    if (building.state === 'constructing') continue;
    buildings += budgetConfig.upkeep.buildingByType[taxZoneOf(building)] ?? 0;
    buildings += building.residents * budgetConfig.upkeep.perResident;
    buildings += building.jobs * budgetConfig.upkeep.perJob;
  }
  let utilities = 0;
  for (const record of world.utilities) {
    if (record.state === 'constructing') continue;
    utilities += utilityCard(record.cardId)?.upkeep ?? 0;
  }
  let roads = 0;
  for (const edge of world.roads.edges.values()) {
    roads += (roadType(edge.typeId)?.upkeepPerTile ?? 0) * edge.cells.length;
  }
  return {
    buildings: round2(buildings),
    utilities: round2(utilities),
    roads: round2(roads),
    total: round2(buildings + utilities + roads),
  };
}

export type BudgetStatus = 'empty' | 'lasts' | 'growing';

export interface BudgetForecast {
  income: number;
  expenses: number;
  net: number;
  status: BudgetStatus;
  /** Days the treasury lasts at this net, or null when the city is not losing money. */
  daysLeft: number | null;
}

/** The three plain sentences the HUD and the budget panel read (budget-taxes §2). */
export function budgetForecast(world: TerrainWorld): BudgetForecast {
  const income = collectTaxes(world).total;
  const expenses = payUpkeep(world).total;
  const net = round2(income - expenses);
  const treasury = world.treasury;
  if (treasury !== null && treasury < 0) return { income, expenses, net, status: 'empty', daysLeft: 0 };
  if (net < 0) {
    const daysLeft = treasury === null ? null : Math.floor(treasury / -net);
    return { income, expenses, net, status: 'lasts', daysLeft };
  }
  return { income, expenses, net, status: 'growing', daysLeft: null };
}

export interface BudgetDay {
  day: number;
  income: number;
  expenses: number;
  net: number;
  treasury: number;
}

/**
 * The midnight close: take the taxes, pay the upkeep, move the treasury once. Returns null in
 * Sandbox, where nothing is charged. Not an undoable command (budget-taxes §11): undoing a road
 * never refunds a day of upkeep.
 */
export function closeDay(world: TerrainWorld, day: number): BudgetDay | null {
  if (world.treasury === null) return null;
  const income = collectTaxes(world).total;
  const expenses = payUpkeep(world).total;
  const net = round2(income - expenses);
  const treasury = round2(world.treasury + net);
  world.treasury = treasury;
  world.economy.warningDays = treasury < 0 ? world.economy.warningDays + 1 : 0;
  if (treasury >= 0) world.economy.warning = 'none';
  return { day, income, expenses, net, treasury };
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
  const next = clampRate(rate, world.economy.taxRates[zone]);
  world.economy.taxRates[zone] = next;
  return next;
}

// ---------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------

export interface SavedEconomy {
  taxRates: TaxRates;
  funding: Record<string, number>;
  warning: WarningStage;
  warningDays: number;
}

export function economyToSave(world: TerrainWorld): SavedEconomy {
  return {
    taxRates: { ...world.economy.taxRates },
    funding: { ...world.economy.funding },
    warning: world.economy.warning,
    warningDays: world.economy.warningDays,
  };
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
    funding: raw.funding && typeof raw.funding === 'object' ? { ...raw.funding } : {},
    warning: raw.warning === 'first' || raw.warning === 'second' ? raw.warning : 'none',
    warningDays: Number.isFinite(Number(raw.warningDays)) ? Math.max(0, Math.floor(Number(raw.warningDays))) : 0,
  };
}
