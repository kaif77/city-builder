import budgetConfig from '../data/budget.json';
import districtData from '../data/districts.json';
import type { BuildingRecord } from './buildings';
import type { Command } from './commands';
import { districtIdOfRect, HERITAGE_RULES } from './heritage';
import { policyTaxShift } from './policies';
import { managerDay, managerShortfall } from './manager';
import { styleById, styleRefusal, type StyleContext } from './styles';
import type { TerrainWorld, TileCoord } from './world';

/**
 * Districts — Phase 13, piece P-13.2 (`docs/specs/districts.md`).
 *
 * A district is a named area the player paints. Everything a district can do is here as plain
 * TypeScript so each rule is testable without a browser:
 *
 * - **Painting** writes a district number into `world.districtCells` (0 = the City, the default
 *   district every unpainted cell belongs to). A stroke is one undo step.
 * - **Each district** has a name (1–24 letters), a colour, a style pen, tax overrides inside the
 *   ±5-point window, its own policies and a heritage flag.
 * - **Heritage** can only start on a building 30 years old or more, protects every building in the
 *   district from being bulldozed, and is worth +5 % land value.
 * - **Rebuild now** re-skins a district's existing buildings to its style over 7 days for 10 % of
 *   each building's price.
 *
 * Every number lives in `src/data/districts.json` (owner-approved 2026-11-19).
 */

export type TaxZoneId = 'homes' | 'shops' | 'offices' | 'industry';
export const TAX_ZONE_IDS: readonly TaxZoneId[] = ['homes', 'shops', 'offices', 'industry'];

export const DISTRICT_RULES = {
  maxDistricts: districtData.maxDistricts,
  nameMaxChars: districtData.nameMaxChars,
  brushSizes: districtData.brushSizes as number[],
  defaultBrushIndex: districtData.defaultBrushIndex,
  taxRangePoints: districtData.taxRangePoints,
  heritage: districtData.heritage,
  rebuild: districtData.rebuild,
  manager: districtData.manager,
  daysPerYear: districtData.daysPerYear,
  cityColor: districtData.cityColor,
  palette: districtData.palette as string[],
} as const;

/** The tool id the district brush is armed under. */
export const DISTRICT_TOOL = 'district';

export interface DistrictRecord {
  id: number;
  name: string;
  color: string;
  styleId: string;
  /** Points added to the city rate for a zone, inside ±`taxRangePoints`. */
  taxOverrides: Partial<Record<TaxZoneId, number>>;
  heritage: boolean;
  /** True while the player holds growth here: nothing new starts and nothing climbs a level. Missing means off. */
  pauseGrowth?: boolean;
  /** The day the player revoked heritage (‑1 when it never was). A one-day −3 approval hit. */
  revokedOn: number;
}

export interface DistrictResult {
  ok: boolean;
  reasonKey?: string;
  reasonVars?: Record<string, string | number>;
  district?: DistrictRecord;
}

const numbers = (value: number): boolean => Number.isFinite(value);

/* ------------------------------------------------------------------ reads */

export function districtsOf(world: TerrainWorld): DistrictRecord[] {
  return world.districts;
}

export function districtById(world: TerrainWorld, id: number): DistrictRecord | undefined {
  if (!id) return undefined;
  return world.districts.find((district) => district.id === id);
}

/** The district number a cell belongs to; 0 is the City's own, unpainted land. */
export function districtIdAt(world: TerrainWorld, x: number, z: number): number {
  if (!world.inBounds(x, z)) return 0;
  return world.districtCells[world.cellIndex(x, z)] ?? 0;
}

export function districtAt(world: TerrainWorld, x: number, z: number): DistrictRecord | null {
  const id = districtIdAt(world, x, z);
  return id ? (districtById(world, id) ?? null) : null;
}

/** How many cells a district covers, so an empty one can be offered for deletion. */
export function districtCellCount(world: TerrainWorld, id: number): number {
  let count = 0;
  for (let index = 0; index < world.districtCells.length; index += 1) {
    if (world.districtCells[index] === id) count += 1;
  }
  return count;
}

/** The people living in a district (by each building's centre cell), for the list's own line. */
export function districtPopulation(world: TerrainWorld, id: number): number {
  let people = 0;
  for (const building of world.buildings) {
    if (building.state === 'constructing') continue;
    if (districtIdOfRect(world, building) === id) people += building.residents;
  }
  return people;
}

/** The jobs in a district, so the list can show what a tax rate is taxing. */
export function districtJobs(world: TerrainWorld, id: number): number {
  let jobs = 0;
  for (const building of world.buildings) {
    if (building.state === 'constructing') continue;
    if (districtIdOfRect(world, building) === id) jobs += building.jobs;
  }
  return jobs;
}

/* ------------------------------------------------------------- validation */

/** Why a name cannot be used, or null. Empty and too-long names are separate refusals (§3). */
export function validateDistrictName(world: TerrainWorld, name: string, exceptId = 0): string | null {
  const trimmed = name.trim();
  if (trimmed.length === 0) return 'msg.districts.nameEmpty';
  if (trimmed.length > DISTRICT_RULES.nameMaxChars) return 'msg.districts.nameLong';
  const clash = world.districts.find((district) => district.id !== exceptId && district.name.toLowerCase() === trimmed.toLowerCase());
  if (clash) return 'msg.districts.nameTaken';
  return null;
}

/** The next colour from the palette, so every new district looks different from its neighbours. */
export function nextDistrictColor(world: TerrainWorld): string {
  const palette = DISTRICT_RULES.palette;
  const used = new Set(world.districts.map((district) => district.color));
  return palette.find((color) => !used.has(color)) ?? palette[world.districts.length % palette.length];
}

/* ------------------------------------------------------- create and name */

export function createDistrict(
  world: TerrainWorld,
  input: { name: string; color?: string; styleId?: string },
  ctx?: StyleContext,
): DistrictResult {
  if (world.districts.length >= DISTRICT_RULES.maxDistricts) {
    return { ok: false, reasonKey: 'msg.districts.tooMany', reasonVars: { n: DISTRICT_RULES.maxDistricts } };
  }
  const nameError = validateDistrictName(world, input.name);
  if (nameError) return { ok: false, reasonKey: nameError };
  const styleId = input.styleId ?? world.styleId;
  if (ctx) {
    const refusal = styleRefusalOf(styleId, ctx);
    if (refusal) return { ok: false, ...refusal };
  }
  const district: DistrictRecord = {
    id: world.nextDistrictId,
    name: input.name.trim(),
    color: input.color ?? nextDistrictColor(world),
    styleId,
    taxOverrides: {},
    heritage: false,
    revokedOn: -1,
  };
  world.districts.push(district);
  world.nextDistrictId += 1;
  world.touchDistricts();
  return { ok: true, district };
}

export function renameDistrict(world: TerrainWorld, id: number, name: string): DistrictResult {
  const district = districtById(world, id);
  if (!district) return { ok: false, reasonKey: 'msg.districts.unknown' };
  const nameError = validateDistrictName(world, name, id);
  if (nameError) return { ok: false, reasonKey: nameError };
  district.name = name.trim();
  world.touchDistricts();
  return { ok: true, district };
}

export function setDistrictColor(world: TerrainWorld, id: number, color: string): DistrictResult {
  const district = districtById(world, id);
  if (!district) return { ok: false, reasonKey: 'msg.districts.unknown' };
  district.color = color;
  world.touchDistricts();
  return { ok: true, district };
}

export function setDistrictStyle(world: TerrainWorld, id: number, styleId: string, ctx?: StyleContext): DistrictResult {
  const district = districtById(world, id);
  if (!district) return { ok: false, reasonKey: 'msg.districts.unknown' };
  if (ctx) {
    const refusal = styleRefusalOf(styleId, ctx);
    if (refusal) return { ok: false, ...refusal };
  }
  district.styleId = styleId;
  world.touchDistricts();
  return { ok: true, district };
}

function styleRefusalOf(
  styleId: string,
  ctx: StyleContext,
): { reasonKey: string; reasonVars?: Record<string, string | number> } | null {
  const style = styleById(styleId);
  if (!style) return null;
  return styleRefusal(style, ctx);
}

/* ------------------------------------------------------------------- tax */

/** The ±5-point window is measured from the city rate, so the tooltip can say so. */
export function taxOverrideOf(world: TerrainWorld, id: number, zone: TaxZoneId): number {
  return districtById(world, id)?.taxOverrides[zone] ?? 0;
}

export function setDistrictTax(world: TerrainWorld, id: number, zone: TaxZoneId, points: number): DistrictResult {
  const district = districtById(world, id);
  if (!district) return { ok: false, reasonKey: 'msg.districts.unknown' };
  if (!numbers(points)) return { ok: false, reasonKey: 'msg.budget.badRate' };
  const range = DISTRICT_RULES.taxRangePoints;
  const clamped = Math.max(-range, Math.min(range, Math.round(points)));
  district.taxOverrides[zone] = clamped;
  world.touchDistricts();
  return { ok: true, district };
}

/**
 * What a building in `districtId` actually pays: the city rate, the district's own points and any
 * running tax decree, inside the budget's own limits. `budget.ts → collectTaxes` is the only
 * caller, so the rate on screen and the rate charged cannot drift apart.
 */
export function effectiveTaxRate(world: TerrainWorld, zone: TaxZoneId, districtId: number): number {
  const city = world.economy.taxRates[zone] ?? budgetConfig.taxes.defaultRate;
  const override = districtId ? taxOverrideOf(world, districtId, zone) : 0;
  const rate = city + override + policyTaxShift(world);
  return Math.min(budgetConfig.taxes.maxRate, Math.max(0, rate));
}

/** The district a building stands in, by its centre cell. */
export function districtIdOfBuilding(world: TerrainWorld, building: BuildingRecord): number {
  return districtIdOfRect(world, building);
}

/**
 * Hold or release growth in a district (play-test 20k: 92). Empty plots do not start, homes do not climb a level
 * and no marked home is rebuilt. What is already going up is finished and lived in, and nobody leaves.
 */
export function setPauseGrowth(world: TerrainWorld, id: number, paused: boolean): DistrictResult {
  const district = districtById(world, id);
  if (!district) return { ok: false, reasonKey: 'msg.districts.unknown' };
  district.pauseGrowth = paused;
  world.touchDistricts();
  return { ok: true, district };
}

/* -------------------------------------------------------------- heritage */

/** A building's age in whole game years (365 game days to a year). */
export function buildingAgeYears(building: BuildingRecord, day: number): number {
  const days = Math.max(0, day - (building.builtDay ?? 0));
  return Math.floor(days / DISTRICT_RULES.daysPerYear);
}

/** Why heritage cannot start here, or null (`districts.md` §3, §20). */
export function heritageRefusal(building: BuildingRecord | null, day: number): string | null {
  if (!building) return 'msg.districts.heritageNeedBuilding';
  if (buildingAgeYears(building, day) < HERITAGE_RULES.minAgeYears) return 'msg.districts.tooYoung';
  return null;
}

export function declareHeritage(
  world: TerrainWorld,
  id: number,
  input: { building?: BuildingRecord | null; day: number },
): DistrictResult {
  const district = districtById(world, id);
  if (!district) return { ok: false, reasonKey: 'msg.districts.unknown' };
  if (district.heritage) return { ok: true, district };
  if (input.building !== undefined) {
    const refusal = heritageRefusal(input.building, input.day);
    if (refusal) return { ok: false, reasonKey: refusal };
  }
  district.heritage = true;
  world.touchDistricts();
  return { ok: true, district };
}

/** Revoking heritage costs the city −3 approval for one day (`districts.md` §20). */
export function revokeHeritage(world: TerrainWorld, id: number, day: number): DistrictResult {
  const district = districtById(world, id);
  if (!district) return { ok: false, reasonKey: 'msg.districts.unknown' };
  district.heritage = false;
  district.revokedOn = day;
  world.touchDistricts();
  return { ok: true, district };
}

/**
 * The flat approval a revocation costs right now, and 0 once the day has passed. The reading needs no
 * clock: `advanceDistrictDays` is what ends the hit, at the same daily pass as growth.
 */
export function heritageApprovalPenalty(world: TerrainWorld): number {
  const revoked = world.districts.filter((district) => district.revokedOn >= 0).length;
  return revoked === 0 ? 0 : revoked * HERITAGE_RULES.revokeApproval;
}

/* --------------------------------------------------------------- painting */

export interface DistrictPlan {
  cells: TileCoord[];
  /** The district the stroke writes (0 clears the cells back to the City). */
  id: number;
  allowed: boolean;
  reasonKey?: string;
  reasonVars?: Record<string, string | number>;
  /** Cells that already belong to the target, so nothing would change. */
  already: number;
}

/** Work out a whole stroke before it is written: one plan, one price, one undo step. */
export function planDistrictStroke(world: TerrainWorld, cells: TileCoord[], id: number): DistrictPlan {
  if (id !== 0 && !districtById(world, id)) {
    return { cells: [], id, allowed: false, reasonKey: 'msg.districts.unknown', already: 0 };
  }
  const seen = new Set<number>();
  const write: TileCoord[] = [];
  let already = 0;
  for (const cell of cells) {
    if (!world.inBounds(cell.x, cell.z)) continue;
    const index = world.cellIndex(cell.x, cell.z);
    if (seen.has(index)) continue;
    seen.add(index);
    if ((world.districtCells[index] ?? 0) === id) {
      already += 1;
      continue;
    }
    write.push({ x: cell.x, z: cell.z });
  }
  return { cells: write, id, allowed: write.length > 0, reasonKey: write.length ? undefined : 'msg.districts.already', already };
}

/**
 * One painting stroke as one undo step. Painting is free, so `moneyDelta` is 0; the overlay is
 * marked dirty so the colour shows at once.
 */
export function districtCommand(world: TerrainWorld, plan: DistrictPlan, labelKey = 'cmd.district'): Command | null {
  if (!plan.allowed || plan.cells.length === 0) return null;
  const before = plan.cells.map((cell) => world.districtCells[world.cellIndex(cell.x, cell.z)] ?? 0);
  const apply = (values: number[]) => {
    plan.cells.forEach((cell, index) => {
      world.districtCells[world.cellIndex(cell.x, cell.z)] = values[index];
    });
    world.markCellsDirty(plan.cells);
    world.touchDistricts();
  };
  return {
    labelKey,
    moneyDelta: 0,
    do: () => apply(plan.cells.map(() => plan.id)),
    undo: () => apply(before),
  };
}

/** Every cell inside a square brush centred on the pointer. */
export function brushCells(x: number, z: number, size: number): TileCoord[] {
  const half = Math.floor((size - 1) / 2);
  const cells: TileCoord[] = [];
  for (let dz = -half; dz <= half; dz += 1) {
    for (let dx = -half; dx <= half; dx += 1) cells.push({ x: x + dx, z: z + dz });
  }
  return cells;
}

/* ------------------------------------------------------------ delete/merge */

/** Delete a district: its cells go back to the City. The panel confirms before calling this. */
export function deleteDistrict(world: TerrainWorld, id: number): DistrictResult {
  const district = districtById(world, id);
  if (!district) return { ok: false, reasonKey: 'msg.districts.unknown' };
  for (let index = 0; index < world.districtCells.length; index += 1) {
    if (world.districtCells[index] === id) world.districtCells[index] = 0;
  }
  world.districts = world.districts.filter((entry) => entry.id !== id);
  world.markAllDirty();
  world.touchDistricts();
  return { ok: true };
}

/** Two districts renamed to the same name become one (`districts.md` §21). */
export function mergeDistricts(world: TerrainWorld, fromId: number, intoId: number): DistrictResult {
  if (fromId === intoId) return { ok: false, reasonKey: 'msg.districts.mergeSame' };
  const from = districtById(world, fromId);
  const into = districtById(world, intoId);
  if (!from || !into) return { ok: false, reasonKey: 'msg.districts.unknown' };
  for (let index = 0; index < world.districtCells.length; index += 1) {
    if (world.districtCells[index] === fromId) world.districtCells[index] = intoId;
  }
  world.districts = world.districts.filter((entry) => entry.id !== fromId);
  world.markAllDirty();
  world.touchDistricts();
  return { ok: true, district: into };
}

/* -------------------------------------------------------------- rebuild now */

/** What re-skinning every building in a district would cost (10 % of each one's price). */
export function rebuildNowCost(world: TerrainWorld, id: number): number {
  let total = 0;
  for (const building of world.buildings) {
    if (districtIdOfBuilding(world, building) !== id) continue;
    const value = building.paid || buildingValueEstimate(building);
    total += value * (DISTRICT_RULES.rebuild.costPercent / 100);
  }
  return Math.round(total);
}

function buildingValueEstimate(building: BuildingRecord): number {
  const cells = Math.max(1, (building.x1 - building.x0 + 1) * (building.z1 - building.z0 + 1));
  return cells * Math.max(1, building.floors) * 150;
}

/**
 * Start the 7-day re-skin. The money is charged once; each building then takes its district's
 * style after `rebuild.days` game days (`advanceDistrictDays` applies it).
 */
export function rebuildNow(world: TerrainWorld, id: number, ctx?: { money?: number | null }): DistrictResult {
  const district = districtById(world, id);
  if (!district) return { ok: false, reasonKey: 'msg.districts.unknown' };
  const cost = rebuildNowCost(world, id);
  const money = ctx?.money === undefined ? world.treasury : ctx.money;
  if (money !== null && cost > money) {
    return { ok: false, reasonKey: 'msg.money.notEnough', reasonVars: { cost } };
  }
  if (money !== null) world.treasury = money - cost;
  for (const building of world.buildings) {
    if (districtIdOfBuilding(world, building) !== id) continue;
    building.restyleTo = district.styleId;
    building.restyleDays = DISTRICT_RULES.rebuild.days;
  }
  world.touchDistricts();
  return { ok: true, district };
}

/**
 * One game day for districts: buildings finish their re-skin, and the heritage approval hit from a
 * revocation lapses. Called from the same daily pass as growth and progression.
 *
 * A revocation costs −3 for **one whole day**: revoking late on day N keeps the hit for all of day
 * N+1, and the pass at the start of N+2 ends it. (`world.day` is the day the pass has just entered.)
 */
export function advanceDistrictDays(world: TerrainWorld, day: number): { restyled: number } {
  // The district manager's day: the shortfall it buys and the fee it charges every 30 days.
  if (world.manager) {
    const shortfall = managerShortfall(world);
    const tax = world.economy.history.at(-1)?.districtTax?.[world.manager.districtId] ?? 0;
    managerDay(world, day, { districtTax: tax, ...shortfall });
  }
  for (const district of world.districts) {
    if (district.revokedOn >= 0 && day > district.revokedOn + 1) district.revokedOn = -1;
  }
  let restyled = 0;
  for (const building of world.buildings) {
    if (!building.restyleTo) continue;
    building.restyleDays = Math.max(0, (building.restyleDays ?? 0) - 1);
    if (building.restyleDays <= 0) {
      building.styleId = building.restyleTo;
      building.restyleTo = null;
      restyled += 1;
    }
  }
  if (restyled > 0) world.touchBuildings();
  return { restyled };
}

/* ------------------------------------------------------------------- save */

export interface SavedDistricts {
  districts: DistrictRecord[];
  nextId: number;
  /** Cells as `index, id` pairs, in map order: a 256² map stays small. */
  cells: number[];
}

export function districtsToSave(world: TerrainWorld): SavedDistricts {
  const cells: number[] = [];
  for (let index = 0; index < world.districtCells.length; index += 1) {
    const id = world.districtCells[index];
    if (id) cells.push(index, id);
  }
  return {
    districts: world.districts.map((district) => ({
      ...district,
      taxOverrides: { ...district.taxOverrides },
    })),
    nextId: world.nextDistrictId,
    cells,
  };
}

export function applySavedDistricts(world: TerrainWorld, saved: SavedDistricts | null | undefined): void {
  world.districtCells.fill(0);
  world.districts = [];
  world.nextDistrictId = 1;
  if (!saved) {
    world.markAllDirty();
    world.touchDistricts();
    return;
  }
  const list = Array.isArray(saved.districts) ? saved.districts : [];
  world.districts = list
    .filter((district) => district && typeof district.name === 'string')
    .slice(0, DISTRICT_RULES.maxDistricts)
    .map((district, index) => ({
      id: typeof district.id === 'number' ? district.id : index + 1,
      name: String(district.name).slice(0, DISTRICT_RULES.nameMaxChars),
      color: typeof district.color === 'string' ? district.color : DISTRICT_RULES.palette[index % DISTRICT_RULES.palette.length],
      styleId: typeof district.styleId === 'string' ? district.styleId : world.styleId,
      taxOverrides: district.taxOverrides && typeof district.taxOverrides === 'object' ? district.taxOverrides : {},
      heritage: district.heritage === true,
      ...(district.pauseGrowth === true ? { pauseGrowth: true } : {}),
      revokedOn: typeof district.revokedOn === 'number' ? district.revokedOn : -1,
    }));
  const known = new Set(world.districts.map((district) => district.id));
  const cells = Array.isArray(saved.cells) ? saved.cells : [];
  for (let index = 0; index + 1 < cells.length; index += 2) {
    const cell = cells[index];
    const id = cells[index + 1];
    if (!Number.isInteger(cell) || cell < 0 || cell >= world.districtCells.length) continue;
    if (!known.has(id)) continue;
    world.districtCells[cell] = id;
  }
  const highest = world.districts.reduce((max, district) => Math.max(max, district.id), 0);
  world.nextDistrictId = Math.max(typeof saved.nextId === 'number' ? saved.nextId : 1, highest + 1);
  world.markAllDirty();
  world.touchDistricts();
}
