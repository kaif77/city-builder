import { taxOf, taxZoneOf, upkeepOf, type TaxZone } from './budget';
import { fundingShare } from './funding';
import { landmarkShopFactor } from './landmarks';
import { loanSize, paymentOf } from './loans';
import { activePolicyIds, policyDef } from './policies';
import { roadType } from './roads';
import { serviceCard, serviceUpkeep } from './services';
import { shopIncomeShare } from './industry';
import { utilityCard } from './utilities';
import type { TerrainWorld } from './world';

/**
 * What stands behind each line of the budget (owner request 2026-12-28): how many things it counts, and
 * a list of them, biggest first. Every amount comes from the function the books themselves use, so a
 * list always adds up to its line.
 */
export type BudgetLineId = TaxZone | 'buildings' | 'utilities' | 'roads' | 'services' | 'policies' | 'loans';

/** Why something on the list brings in or costs nothing. */
export type BudgetNote = 'empty' | 'abandoned' | 'building' | 'waitingRoad' | 'off' | 'broken';

export interface BudgetSpot {
  id: string;
  x: number;
  z: number;
  /** Its tiles, for the glow that marks it. */
  cells: Array<{ x: number; z: number }>;
}

export interface BudgetGroup {
  key: string;
  nameKey: string;
  /** Things in the group; tiles for a road. */
  count: number;
  /** Coins a day, always positive. */
  amount: number;
  note: BudgetNote | null;
  /** Where they stand, for "Show"; empty for a loan or a policy. */
  spots: BudgetSpot[];
}

export interface BudgetLine {
  count: number;
  /** Residents or jobs behind a tax line. */
  people: number;
  groups: BudgetGroup[];
}

class Lines {
  readonly all = Object.fromEntries(
    (['homes', 'shops', 'offices', 'industry', 'buildings', 'utilities', 'roads', 'services', 'policies', 'loans'] as const).map((id) => [
      id,
      { count: 0, people: 0, groups: [] as BudgetGroup[] },
    ]),
  ) as Record<BudgetLineId, BudgetLine>;
  private readonly byKey = new Map<string, BudgetGroup>();

  add(id: BudgetLineId, nameKey: string, amount: number, note: BudgetNote | null, spot: BudgetSpot | null, count = 1): void {
    const key = `${id}:${nameKey}:${note ?? ''}`;
    let group = this.byKey.get(key);
    if (!group) {
      group = { key, nameKey, count: 0, amount: 0, note, spots: [] };
      this.byKey.set(key, group);
      this.all[id].groups.push(group);
    }
    group.count += count;
    group.amount += amount;
    if (spot) group.spots.push(spot);
    this.all[id].count += count;
  }
}

function middle(record: { id: string; x0: number; z0: number; x1: number; z1: number }): BudgetSpot {
  const cells: BudgetSpot['cells'] = [];
  for (let z = record.z0; z <= record.z1; z += 1) for (let x = record.x0; x <= record.x1; x += 1) cells.push({ x, z });
  return { id: record.id, x: Math.floor((record.x0 + record.x1) / 2), z: Math.floor((record.z0 + record.z1) / 2), cells };
}

export function budgetLines(world: TerrainWorld): Record<BudgetLineId, BudgetLine> {
  const lines = new Lines();
  const city = { shopShare: shopIncomeShare(world), landmarkFactor: landmarkShopFactor(world) };
  for (const building of world.buildings) {
    const zone = taxZoneOf(building);
    const people = building.state === 'constructing' ? 0 : building.typeId === 'homes' ? building.residents : building.jobs;
    const note =
      building.state === 'constructing' ? 'building' : building.state === 'abandoned' ? 'abandoned' : people <= 0 ? 'empty' : null;
    lines.add(zone, building.nameKey, taxOf(world, building, city), note, middle(building));
    lines.all[zone].people += people;
    const upkeep = upkeepOf(building);
    if (upkeep > 0) lines.add('buildings', building.nameKey, upkeep, null, middle(building));
  }
  const utilityShare = fundingShare(world.economy.funding, 'utilities');
  for (const record of world.utilities) {
    const running = record.state === 'running';
    const note = running ? null : record.state === 'constructing' ? 'building' : record.state === 'broken' ? 'broken' : 'waitingRoad';
    lines.add('utilities', record.nameKey, running ? (utilityCard(record.cardId)?.upkeep ?? 0) * utilityShare : 0, note, middle(record));
  }
  const roadShare = fundingShare(world.economy.funding, 'roads');
  for (const edge of world.roads.edges.values()) {
    const type = roadType(edge.typeId);
    if (!type || edge.cells.length === 0) continue;
    const cells = edge.cells.map((index) => ({ x: index % world.size, z: Math.floor(index / world.size) }));
    const at = cells[Math.floor(cells.length / 2)];
    lines.add('roads', type.nameKey, type.upkeepPerTile * edge.cells.length * roadShare, null, { id: String(edge.id), x: at.x, z: at.z, cells }, cells.length);
  }
  for (const record of world.services) {
    const card = serviceCard(record.cardId);
    if (!card) continue;
    const note = record.daysLeft > 0 ? 'building' : record.switchedOff ? 'off' : null;
    lines.add('services', card.nameKey, serviceUpkeep(record, world.economy.funding), note, middle(record));
  }
  for (const id of activePolicyIds(world)) {
    const def = policyDef(id);
    if (def?.kind === 'policy' && world.treasury !== null) lines.add('policies', def.nameKey, def.costPerDay, null, null);
  }
  for (const loan of world.economy.loans) {
    lines.add('loans', loanSize(loan.sizeId)?.nameKey ?? 'bank.loans.size.small', paymentOf(loan), null, null);
  }
  for (const line of Object.values(lines.all)) line.groups.sort((a, b) => b.amount - a.amount || b.count - a.count);
  return lines.all;
}
