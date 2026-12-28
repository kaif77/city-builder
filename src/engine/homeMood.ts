import { APPROVAL_REASONS, buildingHappiness, type ApprovalReasonId } from './approval';
import type { BuildingRecord } from './buildings';
import { smokeOver, type SmokeSource } from './smoke';
import type { TerrainWorld } from './world';

/** How the people of one home feel and why (play-test 20k: 87). Null for a home nobody lives in. */
export interface HomeMood {
  happiness: number;
  /** What moves it, worst first; a line worth nothing is left out. */
  lines: Array<{ id: ApprovalReasonId; points: number }>;
  /** Where most of the smoke here comes from, when smoke or noise costs points. */
  smoke: SmokeSource | null;
}

export function homeMood(world: TerrainWorld, building: BuildingRecord): HomeMood | null {
  if (building.residents <= 0) return null;
  const { happiness, reasons } = buildingHappiness(world, building);
  const lines = APPROVAL_REASONS.map((id) => ({ id, points: Math.round(reasons[id] * 10) / 10 }))
    .filter((line) => line.points !== 0)
    .sort((a, b) => a.points - b.points);
  return { happiness: Math.round(happiness), lines, smoke: reasons.pollution < 0 ? smokeOver(world, building) : null };
}

/** The home with the lowest mood, the most people first when several are equal. */
export function unhappiestHome(world: TerrainWorld): BuildingRecord | null {
  let worst: BuildingRecord | null = null;
  let low = Infinity;
  for (const building of world.buildings) {
    if (building.residents <= 0) continue;
    const { happiness } = buildingHappiness(world, building);
    if (happiness < low || (happiness === low && building.residents > (worst?.residents ?? 0))) [low, worst] = [happiness, building];
  }
  return worst;
}
