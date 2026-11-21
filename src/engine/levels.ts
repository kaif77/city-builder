import balance from '../data/balance.json';
import { buildingDef, buildingWrongZone, type BuildingRecord } from './buildings';
import { bandOf, landValueOf, maxHomeLevelFor } from './landValue';
import { placedCapacity, placedCard } from './placedBuildings';
import type { TerrainWorld } from './world';

/**
 * Levels, decline and the abandoned state — Phase 7, piece P-7.3
 * (`docs/specs/buildings.md` §19, §20, §21, `land-value.md` §19, `zoning.md` §4).
 *
 * A building's ceiling is its cell's land-value band: 2 / 3 / 4 / 5 levels for homes, and never more
 * than 3 for shops, offices and industry (§19's own table). It climbs one level after
 * `growthDays` beside ground that can hold it and falls one after `downgradeDays` without it.
 *
 * When a need is not met (no power or water, no sewage, or standing on a zone that is no longer its
 * own) the building first **declines** — it still stands and still has its people — and after the
 * approved 7 + 14 days it is **abandoned**: everyone leaves, its crime rises (`crime.json`'s
 * abandoned weight), a fire is three times as likely (`balance.json → fire.abandonedRisk`) and the
 * ground under it loses value (`land-value.ts`). Nothing here creates or removes a building.
 */

export const LEVEL_RULES = balance.buildings;

export interface LevelEvents {
  /** Buildings that gained a level. */
  upgraded: BuildingRecord[];
  /** Buildings that lost one, with the people or jobs that left. */
  downgraded: BuildingRecord[];
  /** Buildings that became Declining today. */
  declining: BuildingRecord[];
  /** Buildings abandoned today. */
  abandoned: BuildingRecord[];
  /** Buildings that came back from Declining. */
  recovered: BuildingRecord[];
}

/** The most levels this building's ground allows. */
export function maxLevelFor(building: BuildingRecord, landValue: number): number {
  const band = bandOf(landValue);
  const ceiling = LEVEL_RULES.levels;
  const bandMax = maxHomeLevelFor(band);
  if (building.typeId === 'homes') return bandMax;
  return Math.min(ceiling.otherMaxLevel, bandMax);
}

/** True when this building is standing and working (a declining building still counts). */
export function isWorking(building: BuildingRecord): boolean {
  return building.state === 'built';
}

/** True when today's needs are met: supply, sewage and the zone it was grown for. */
export function needsMet(
  world: TerrainWorld,
  building: BuildingRecord,
  active: (building: BuildingRecord) => boolean,
): boolean {
  if (building.state !== 'built') return false;
  if (!active(building)) return false;
  if (building.noSewageDays > 0) return false;
  return !buildingWrongZone(world, building);
}

/** The capacity a building of this type and level holds, from the form and the level rule. */
export function capacityAtLevel(building: BuildingRecord, level: number): number {
  const def = buildingDef(building.typeId, building.densityId);
  if (!def) return building.capacity;
  const base = building.typeId === 'homes' ? def.residents : def.jobs;
  const growth = 1 + LEVEL_RULES.levels.capacityPerLevel * Math.max(0, level - 1);
  return Math.max(0, Math.round(base * growth));
}

function setLevel(world: TerrainWorld, building: BuildingRecord, level: number): void {
  building.level = Math.max(1, level);
  const def = buildingDef(building.typeId, building.densityId);
  const capacity = capacityAtLevel(building, building.level);
  building.capacity = capacity;
  // A taller building: one more floor per level, so the change is visible on the map.
  if (def) {
    building.floors = Math.min(LEVEL_RULES.levels.maxFloors, def.floors + building.level - 1);
  }
  if (building.residents > capacity) {
    world.population = Math.max(0, world.population - (building.residents - capacity));
    building.residents = capacity;
  }
  if (building.jobs > capacity) building.jobs = capacity;
  // The people a level brings arrive over the usual move-in day rather than in one jump.
  if (building.residents < capacity || building.jobs < capacity) building.moveInLeft = 1;
}

/**
 * Put every levelled-up building back to level 1 (used while level-up is switched off, so a city saved
 * with levels on loses nothing it cannot draw). A card building returns to its card's own floors, so it
 * draws its model again; its capacity follows, and anyone who no longer fits leaves.
 * Returns how many buildings changed.
 */
export function resetBuildingLevels(world: TerrainWorld): number {
  let changed = 0;
  for (const building of world.buildings) {
    if ((building.level ?? 1) <= 1) continue;
    const card = building.cardId ? placedCard(building.cardId) : undefined;
    const def = buildingDef(building.typeId, building.densityId);
    building.level = 1;
    building.levelUpDays = 0;
    building.levelDownDays = 0;
    if (card) {
      building.floors = card.floors.default;
      building.capacity = placedCapacity(card, building.cells.length, building.floors);
    } else if (def) {
      building.floors = def.floors;
      building.capacity = capacityAtLevel(building, 1);
    }
    if (building.residents > building.capacity) {
      world.population = Math.max(0, world.population - (building.residents - building.capacity));
      building.residents = building.capacity;
    }
    if (building.jobs > building.capacity) building.jobs = building.capacity;
    changed += 1;
  }
  if (changed > 0) world.touchBuildings();
  return changed;
}

/** Abandon a building: everybody leaves, and the state itself is the warning. */
export function abandonBuilding(world: TerrainWorld, building: BuildingRecord, day: number): void {
  if (building.state === 'abandoned') return;
  world.population = Math.max(0, world.population - building.residents);
  building.residents = 0;
  building.jobs = 0;
  building.moveInLeft = 0;
  building.declining = false;
  building.state = 'abandoned';
  building.abandonedDay = day;
  building.needDays = 0;
  building.levelUpDays = 0;
  building.levelDownDays = 0;
  world.touchBuildings();
}

/**
 * One day (or several) of levels and decline. Called from the same daily pass as growth, so the
 * clock is the only thing that can cause it. Returns what happened, for the feed.
 */
export function advanceBuildingLevels(
  world: TerrainWorld,
  days: number,
  options: { day: number; active: (building: BuildingRecord) => boolean },
): LevelEvents {
  const events: LevelEvents = { upgraded: [], downgraded: [], declining: [], abandoned: [], recovered: [] };
  if (!Number.isFinite(days) || days <= 0) return events;
  const rules = LEVEL_RULES;
  let changed = false;
  if (!rules.levels.enabled && resetBuildingLevels(world) > 0) changed = true;

  for (const building of [...world.buildings]) {
    if (building.state === 'abandoned' || building.state === 'constructing') continue;

    const wrongZone = buildingWrongZone(world, building);
    building.wrongZoneDays = wrongZone ? (building.wrongZoneDays ?? 0) + days : 0;

    const met = needsMet(world, building, options.active);
    if (met) {
      building.needDays = Math.max(0, (building.needDays ?? 0) - days);
      if (building.declining && building.needDays <= 0) {
        building.declining = false;
        events.recovered.push(building);
        changed = true;
      }
    } else {
      building.needDays = (building.needDays ?? 0) + days;
      if (!building.declining && building.needDays >= rules.decline.decliningDays) {
        building.declining = true;
        events.declining.push(building);
        changed = true;
      }
      if (building.needDays >= rules.decline.decliningDays + rules.decline.abandonedDays) {
        abandonBuilding(world, building, options.day);
        events.abandoned.push(building);
        continue;
      }
    }

    // A permanently wrong zone is the zoning spec's own rule: 7 days and it is abandoned.
    if (wrongZone && building.wrongZoneDays >= rules.decline.wrongZoneDays) {
      abandonBuilding(world, building, options.day);
      events.abandoned.push(building);
      continue;
    }

    // Level-up is out of the MVP (owner decision 2026-11-20): buildings stay at level 1 unless the flag is on.
    if (!rules.levels.enabled) {
      building.levelUpDays = 0;
      building.levelDownDays = 0;
      continue;
    }
    const landValue = landValueOf(world, building);
    const ceiling = maxLevelFor(building, landValue);
    if (met && building.level < ceiling) {
      building.levelUpDays = (building.levelUpDays ?? 0) + days;
      building.levelDownDays = 0;
      if (building.levelUpDays >= rules.levels.growthDays) {
        building.levelUpDays = 0;
        setLevel(world, building, building.level + 1);
        events.upgraded.push(building);
        changed = true;
      }
    } else if (!met && building.level > 1) {
      building.levelUpDays = 0;
      building.levelDownDays = (building.levelDownDays ?? 0) + days;
      if (building.levelDownDays >= rules.levels.downgradeDays) {
        building.levelDownDays = 0;
        setLevel(world, building, building.level - 1);
        events.downgraded.push(building);
        changed = true;
      }
    } else {
      building.levelUpDays = 0;
      building.levelDownDays = 0;
    }
  }

  if (changed) world.touchBuildings();
  return events;
}

/** How many buildings of each state the inspector and the HUD can name. */
export function buildingCondition(world: TerrainWorld): {
  built: number;
  declining: number;
  abandoned: number;
} {
  let built = 0;
  let declining = 0;
  let abandoned = 0;
  for (const building of world.buildings) {
    if (building.state === 'abandoned') abandoned += 1;
    else if (building.state === 'built') {
      built += 1;
      if (building.declining) declining += 1;
    }
  }
  return { built, declining, abandoned };
}
