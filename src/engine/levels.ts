import balance from '../data/balance.json';
import { buildingDef, buildingWrongZone, moveInDaysOf, type BuildingRecord } from './buildings';
import { bandOf, highwayTiles, landValueOf, maxHomeLevelFor } from './landValue';
import { growthPausedAt } from './heritage';
import { placedCapacity, placedCard } from './placedBuildings';
import { CELL_METERS, type TerrainWorld } from './world';

/**
 * Levels, decline and the abandoned state — Phase 7, piece P-7.3
 * (`docs/specs/buildings.md` §19, §20, §21, `land-value.md` §19, `zoning.md` §4).
 *
 * A building's ceiling is its cell's land-value band: 2 / 3 / 4 / 5 levels for homes, and never more
 * than 3 for shops, offices and industry (§19's own table). It climbs one level after
 * `growthDays` (and a few days of its own, so a street does not change all at once) beside ground that can
 * hold it, and falls one after `downgradeDays` without it. Only grown buildings do: a placed one keeps its card's model.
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

/** True when a highway passes within reach of this building (`industryHighwayMeters`, buildings.md §19). */
export function highwayNear(building: BuildingRecord, tiles: ReadonlyArray<{ x: number; z: number }>): boolean {
  const reach = LEVEL_RULES.levels.industryHighwayMeters / CELL_METERS;
  return tiles.some((tile) => {
    const dx = Math.max(building.x0 - tile.x, 0, tile.x - building.x1);
    const dz = Math.max(building.z0 - tile.z, 0, tile.z - building.z1);
    return dx * dx + dz * dz <= reach * reach;
  });
}

/** The most levels this building's place allows: its land value, or for industry a highway close by. */
export function maxLevelFor(building: BuildingRecord, landValue: number, nearHighway = false): number {
  if (building.typeId === 'industry') {
    return nearHighway ? LEVEL_RULES.levels.otherMaxLevel : LEVEL_RULES.levels.industryLevelWithoutHighway;
  }
  const band = bandOf(landValue);
  const ceiling = LEVEL_RULES.levels;
  const bandMax = maxHomeLevelFor(band);
  if (building.typeId === 'homes') return bandMax;
  return Math.min(ceiling.otherMaxLevel, bandMax);
}

/** Only a building that grew on a zone upgrades itself. */
export function canUpgrade(building: BuildingRecord): boolean {
  return !building.cardId && building.placedBy !== 'player';
}

/** The highest level its type can ever reach, on the best ground. */
export function topLevelOf(typeId: string): number {
  const best = maxHomeLevelFor(bandOf(balance.landValue.max));
  return typeId === 'homes' ? best : Math.min(LEVEL_RULES.levels.otherMaxLevel, best);
}

function textHash(text: string): number {
  let hash = 7;
  for (const letter of text) hash = (hash * 31 + letter.charCodeAt(0)) >>> 0;
  // Mixed once more: ids that follow each other must not take turns.
  return Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d) >>> 8;
}

/** The good days in a row this building needs for its next level: the same for it every time, not for its neighbour. */
export function levelUpDaysFor(building: BuildingRecord): number {
  const { growthDays, growthSpreadDays } = LEVEL_RULES.levels;
  return growthDays + (textHash(building.id) % (growthSpreadDays + 1));
}

export interface LevelInfo {
  level: number;
  top: number;
  /** What its next level waits for: nothing more to reach, better ground, a highway, its own needs, a pause, or only time. */
  next: 'top' | 'land' | 'highway' | 'needs' | 'paused' | 'time';
  landValue: number;
  /** The land value the next level asks for (only with `land`). */
  needed: number;
  /** How many people or jobs fit at this level, and at the next one (the same at the top). */
  holds: number;
  nextHolds: number;
}

/** The level line on a building's card, or null for a building that never upgrades. */
export function levelInfoOf(world: TerrainWorld, building: BuildingRecord, met: boolean): LevelInfo | null {
  if (!LEVEL_RULES.levels.enabled || building.state !== 'built' || !canUpgrade(building)) return null;
  const landValue = landValueOf(world, building);
  const top = topLevelOf(building.typeId);
  const level = building.level ?? 1;
  const { middle, upscale, elite } = balance.landValue.bands;
  const needed = [0, middle, upscale, elite].find((value) => maxLevelFor(building, value) > level) ?? 0;
  const industry = building.typeId === 'industry';
  const held = maxLevelFor(building, landValue, industry && highwayNear(building, highwayTiles(world))) <= level;
  const next = level >= top ? 'top' : !met ? 'needs' : held ? (industry ? 'highway' : 'land') : growthPausedAt(world, building.x0, building.z0) ? 'paused' : 'time';
  const holds = capacityAtLevel(building, level);
  return { level, top, next, landValue: Math.floor(landValue), needed, holds, nextHolds: level >= top ? holds : capacityAtLevel(building, level + 1) };
}

/** The upgrade worth a notice: the first time the city reaches a level. Later ones only show on the map. */
export function levelNews(world: TerrainWorld, upgraded: readonly BuildingRecord[]): BuildingRecord | null {
  const best = [...upgraded].sort((a, b) => b.level - a.level)[0];
  if (!best) return null;
  const now = new Set(upgraded);
  return world.buildings.some((building) => !now.has(building) && building.level >= best.level) ? null : best;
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
    building.floors = Math.min(LEVEL_RULES.levels.maxFloors, def.maxFloors, def.floors + building.level - 1);
  }
  if (building.residents > capacity) {
    world.population = Math.max(0, world.population - (building.residents - capacity));
    building.residents = capacity;
  }
  if (building.jobs > capacity) building.jobs = capacity;
  // The people a level brings arrive over the usual move-in day rather than in one jump.
  if (building.residents < capacity || building.jobs < capacity) building.moveInLeft = moveInDaysOf(building.typeId, building.densityId);
}

/**
 * Put every levelled-up building back to level 1 (used while level-up is switched off, so a city saved
 * with levels on loses nothing it cannot draw). A card building returns to its card's own floors, so it
 * draws its model again; its capacity follows, and anyone who no longer fits leaves.
 * With `placedOnly` it does this for placed buildings alone: they never climb, whatever an old save says.
 * Returns how many buildings changed.
 */
export function resetBuildingLevels(world: TerrainWorld, placedOnly = false): number {
  let changed = 0;
  for (const building of world.buildings) {
    if ((building.level ?? 1) <= 1 || (placedOnly && canUpgrade(building))) continue;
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
  let highways: ReturnType<typeof highwayTiles> | null = null;
  if (resetBuildingLevels(world, rules.levels.enabled) > 0) changed = true;

  for (const building of [...world.buildings]) {
    if (building.state === 'abandoned' || building.state === 'constructing') continue;
    // A home waiting to be rebuilt stands still: it neither declines nor climbs.
    if (building.rebuild) {
      building.needDays = 0;
      building.declining = false;
      continue;
    }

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

    // With the flag off everything stays at level 1; a placed building always does.
    if (!rules.levels.enabled || !canUpgrade(building)) {
      building.levelUpDays = 0;
      building.levelDownDays = 0;
      continue;
    }
    const industry = building.typeId === 'industry';
    if (industry) highways ??= highwayTiles(world);
    const ceiling = maxLevelFor(building, landValueOf(world, building), industry && highwayNear(building, highways ?? []));
    if (met && building.level < ceiling && growthPausedAt(world, building.x0, building.z0)) {
      // The player holds growth here: it keeps its level and its good days, and climbs once released.
      building.levelDownDays = 0;
    } else if (met && building.level < ceiling) {
      building.levelUpDays = (building.levelUpDays ?? 0) + days;
      building.levelDownDays = 0;
      if (building.levelUpDays >= levelUpDaysFor(building)) {
        building.levelUpDays = 0;
        setLevel(world, building, building.level + 1);
        events.upgraded.push(building);
        changed = true;
      }
    } else if ((!met || building.level > ceiling) && building.level > 1) {
      // Its own needs, or ground that no longer carries this level (buildings.md §20: requirement lost for 14 days).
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
