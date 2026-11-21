import districtData from '../data/districts.json';
import tradeData from '../data/trade.json';
import { districtIdOfRect } from './heritage';
import { solveUtilities } from './utilities';
import type { TerrainWorld } from './world';

/**
 * The district manager (Phase 13B, `districts.md` §2 and §18; owner answer 16a).
 *
 * A convenience, not a second economy. One manager serves one district and does four things:
 *
 * 1. **Buys the district's power and water shortfall** at the trade data's own base price, so the
 *    lights stay on without the player hunting for the cause.
 * 2. **Does not promise funding** (owner answer 5c): service funding is per service, so a per-district
 *    funding pass was dropped rather than half-built, and the screen says only what it buys.
 * 3. **Takes 2 % of the district's taxes every 30 days, minimum 200 ◉** — the fee in
 *    `districts.json → manager`.
 * 4. **Can be taken back at any time**, when the fee is no longer worth it.
 *
 * It unlocks at 6,000 residents. Sandbox is free and has no fees.
 */

export interface ManagerRules {
  unlockResidents: number;
  feePercent: number;
  /** The shortest fee a period may charge, in ◉. */
  minFee: number;
  /** Game days between fee charges. */
  periodDays: number;
  /** The base prices the manager pays for a shortfall, from `trade.json`. */
  powerPrice: number;
  waterPrice: number;
}

const tradeBase = (tradeData.deal?.basePrice ?? {}) as Record<string, number>;

export const MANAGER_RULES: ManagerRules = {
  unlockResidents: districtData.manager.unlockResidents,
  feePercent: districtData.manager.feePercent,
  minFee: districtData.manager.minFee,
  periodDays: districtData.manager.periodDays,
  powerPrice: tradeBase.power ?? 30,
  waterPrice: tradeBase.water ?? 4,
};

export interface ManagerState {
  districtId: number;
  hiredDay: number;
  /** The last day a fee was charged; -1 until the first period ends. */
  lastFeeDay: number;
}

export interface ManagerResult {
  ok: boolean;
  reasonKey?: string;
  reasonVars?: Record<string, string | number>;
}

export function managerOf(world: TerrainWorld): ManagerState | null {
  return world.manager;
}

export function managerUnlocked(world: TerrainWorld): boolean {
  return world.population >= MANAGER_RULES.unlockResidents;
}

export function hireManager(world: TerrainWorld, districtId: number, day: number): ManagerResult {
  if (world.manager) return { ok: false, reasonKey: 'msg.manager.already' };
  if (world.meta.mode === 'sandbox') return { ok: false, reasonKey: 'msg.manager.sandbox' };
  if (!managerUnlocked(world)) {
    return {
      ok: false,
      reasonKey: 'msg.lock.population',
      reasonVars: { n: MANAGER_RULES.unlockResidents },
    };
  }
  if (!districtId || !world.districts.some((district) => district.id === districtId)) {
    return { ok: false, reasonKey: 'msg.districts.unknown' };
  }
  world.manager = { districtId, hiredDay: day, lastFeeDay: -1 };
  world.touchDistricts();
  return { ok: true };
}

export function returnManager(world: TerrainWorld): ManagerResult {
  if (!world.manager) return { ok: false, reasonKey: 'msg.manager.none' };
  world.manager = null;
  world.touchDistricts();
  return { ok: true };
}

/** The fee one period charges: 2 % of the district's tax income, never less than 200 ◉. */
export function managerFeeFor(districtTaxPerDay: number): number {
  const fee = Math.round((districtTaxPerDay * MANAGER_RULES.feePercent) / 100);
  return Math.max(MANAGER_RULES.minFee, fee);
}

export interface ShortfallCount {
  powerShort: number;
  waterShort: number;
}

/**
 * How many of the district's buildings the utility solve leaves without power or water. The report
 * counts buildings rather than units, so the manager's purchase is one market lot per building — the
 * honest reading of what the data says, not a guessed kilowatt.
 */
export function managerShortfall(world: TerrainWorld): ShortfallCount {
  const manager = world.manager;
  if (!manager) return { powerShort: 0, waterShort: 0 };
  const report = solveUtilities(world);
  let powerShort = 0;
  let waterShort = 0;
  for (const building of world.buildings) {
    if (building.state === 'constructing') continue;
    if (districtIdOfRect(world, building) !== manager.districtId) continue;
    const supply = report.byBuilding[building.id];
    if (!supply) continue;
    if (!supply.power) powerShort += 1;
    if (!supply.water) waterShort += 1;
  }
  return { powerShort, waterShort };
}

export interface ManagerDay {
  /** The fee charged this day (0 on most days). */
  fee: number;
  /** What the manager paid for the district's shortfall this day. */
  bought: number;
}

/**
 * One close's worth of manager work. Called by the daily pass with the day's per-district taxes.
 * A period of 30 days is charged on the 30th day after hiring and every 30 days after that.
 */
export function managerDay(
  world: TerrainWorld,
  day: number,
  options: { districtTax: number; powerShort: number; waterShort: number },
): ManagerDay {
  const manager = world.manager;
  if (!manager || world.treasury === null) return { fee: 0, bought: 0 };
  const bought = Math.round(
    (Math.max(0, options.powerShort) * MANAGER_RULES.powerPrice +
      Math.max(0, options.waterShort) * MANAGER_RULES.waterPrice) *
      100,
  ) / 100;
  let fee = 0;
  const due = manager.lastFeeDay < 0
    ? day - manager.hiredDay >= MANAGER_RULES.periodDays
    : day - manager.lastFeeDay >= MANAGER_RULES.periodDays;
  if (due) {
    fee = managerFeeFor(options.districtTax);
    manager.lastFeeDay = day;
  }
  const charge = Math.round((fee + bought) * 100) / 100;
  if (charge > 0) world.treasury = Math.round((world.treasury - charge) * 100) / 100;
  return { fee, bought };
}

export interface ManagerReport {
  hired: boolean;
  unlocked: boolean;
  districtId: number | null;
  districtName: string | null;
  feePercent: number;
  nextFeeIn: number;
  lastFeeDay: number;
}

export function managerReport(world: TerrainWorld, day: number): ManagerReport {
  const manager = world.manager;
  const district = manager ? world.districts.find((entry) => entry.id === manager.districtId) : undefined;
  const since = manager ? (manager.lastFeeDay < 0 ? manager.hiredDay : manager.lastFeeDay) : 0;
  return {
    hired: Boolean(manager),
    unlocked: managerUnlocked(world),
    districtId: manager?.districtId ?? null,
    districtName: district?.name ?? null,
    feePercent: MANAGER_RULES.feePercent,
    nextFeeIn: manager ? Math.max(0, MANAGER_RULES.periodDays - (day - since)) : 0,
    lastFeeDay: manager?.lastFeeDay ?? -1,
  };
}

export function managerToSave(world: TerrainWorld): ManagerState | null {
  return world.manager ? { ...world.manager } : null;
}

export function applySavedManager(world: TerrainWorld, raw: unknown): void {
  world.manager = null;
  if (!raw || typeof raw !== 'object') return;
  const item = raw as Record<string, unknown>;
  const districtId = Number(item.districtId);
  if (!world.districts.some((district) => district.id === districtId)) return;
  const hiredDay = Number(item.hiredDay);
  const lastFeeDay = Number(item.lastFeeDay);
  world.manager = {
    districtId,
    hiredDay: Number.isFinite(hiredDay) ? Math.max(0, Math.floor(hiredDay)) : 0,
    lastFeeDay: Number.isFinite(lastFeeDay) ? Math.floor(lastFeeDay) : -1,
  };
}
