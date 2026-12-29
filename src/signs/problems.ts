import type { BuildingRecord } from '../engine/buildings';
import { buildingWrongZone } from '../engine/buildings';
import { fullSchools } from '../engine/buildingIdeas';
import type { CityWarning, WarningId } from '../engine/cityWarnings';
import { cemeteryOutlook, DEATHCARE } from '../engine/deathcare';
import { tallFarFromFire } from '../engine/fire';
import { stoppedHomes } from '../engine/rebuild';
import type { TerrainWorld } from '../engine/world';
import type { LateKind, MoreSigns, SignKind, SupplyPin } from '../render/supplyPins';

/** People left these homes because nobody treated them; the sign stays until somebody does (building-signs.md §19, row 7). */
const left = new WeakMap<TerrainWorld, Map<string, number>>();
export function noteLeft(world: TerrainWorld, homes: readonly BuildingRecord[], day: number): void {
  const known = left.get(world) ?? new Map<string, number>();
  for (const home of homes) known.set(home.id, day);
  left.set(world, known);
}

/** The sign that stands for a row of the news panel, so its Show button opens the right words. */
export const SIGN_OF: Partial<Record<WarningId, SignKind>> = {
  noPower: 'power', noWater: 'water', noSewage: 'sewage', plantBroken: 'broken', plantPoor: 'poor', plantNoRoad: 'break',
  fire: 'fire', emptying: 'emptying', cemeteryFull: 'cemeteryFull', cemeteryLow: 'cemeteryLow', schoolFull: 'schoolFull', rebuildStopped: 'rebuildStopped', roadNearFull: 'roadNearFull', roadFilling: 'roadFilling', tallFire: 'tallFire',
};

/**
 * The problems that had no sign before. `warnings` is the list the news panel shows, so a sign and its row
 * always agree about whether something is wrong.
 */
export function moreSigns(world: TerrainWorld, warnings: readonly CityWarning[], day: number): MoreSigns {
  const byBuilding = new Map<string, LateKind[]>();
  const places: SupplyPin[] = [];
  const add = (id: string, kind: LateKind) => {
    const list = byBuilding.get(id);
    if (!list) byBuilding.set(id, [kind]);
    else if (!list.includes(kind)) list.push(kind);
  };
  const said = new Map(warnings.map((item) => [item.id, item]));

  for (const fire of world.fires) if (!fire.out) add(fire.buildingId, 'fire');

  const gone = left.get(world);
  if (gone && gone.size > 0) {
    const ill = new Map(world.health.map((record) => [record.buildingId, record]));
    for (const [id, since] of gone) {
      if (day > since && !((ill.get(id)?.uncoveredDays ?? 0) > 0)) gone.delete(id);
      else add(id, 'ill');
    }
  }
  for (const record of world.deathcare) if (record.waiting > 0 && record.uncoveredDays >= DEATHCARE.uncollectedDays) add(record.buildingId, 'rest');

  const wrongZone = said.has('emptying');
  for (const building of world.buildings) {
    if (building.state === 'abandoned') add(building.id, 'abandoned');
    else if (building.state === 'built') {
      if (building.declining) add(building.id, 'declining');
      if (wrongZone && buildingWrongZone(world, building)) add(building.id, 'emptying');
    }
  }
  if (said.has('tallFire')) for (const building of tallFarFromFire(world)) add(building.id, 'tallFire');

  const service = (kind: LateKind, record: { id: string; x0: number; z0: number; x1: number; z1: number }) =>
    places.push({ kind, x: (record.x0 + record.x1 + 1) / 2, z: (record.z0 + record.z1 + 1) / 2, top: world.cellHeight(record.x0, record.z0) + 14, count: 1, buildingId: record.id, keys: [`${kind}:${record.id}`] });
  for (const kind of ['cemeteryFull', 'cemeteryLow'] as const) if (said.has(kind)) for (const yard of cemeteryOutlook(world).yards) service(kind, yard);
  if (said.has('schoolFull')) for (const school of fullSchools(world)) service('schoolFull', school);
  for (const kind of ['roadNearFull', 'roadFilling'] as const) {
    const spot = said.get(kind)?.spot;
    // One key for the whole city: the busiest spot wanders along the road, and that is no new problem.
    if (spot) places.push({ kind, x: spot.x + 0.5, z: spot.z + 0.5, top: world.cellHeight(spot.x, spot.z) + 3, count: 1, buildingId: '', keys: [`${kind}:road`] });
  }
  return { byBuilding, places };
}

/** Homes whose rebuilding stands still, for the red hourglass. */
export function stoppedSigns(world: TerrainWorld, warnings: readonly CityWarning[]): { homes: ReadonlySet<string>; level: 'now' | 'soon' } | null {
  const warning = warnings.find((item) => item.id === 'rebuildStopped');
  return warning ? { homes: new Set(stoppedHomes(world).keys()), level: warning.level } : null;
}
