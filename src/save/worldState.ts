import { applySavedBuilders } from '../engine/builders';
import { applySavedAnimals } from '../engine/animals';
import { applySavedSurprises } from '../engine/surprises';
import { applySavedDecisions } from '../engine/decisions';
import { applySavedWear } from '../engine/wear';
import { applySavedCare } from '../engine/growingCare';
import { createClock, sanitizeClock, type ClockState } from '../engine/clock';
import { generateWorldData } from '../engine/mapGen';
import { mapWorldInit } from '../engine/mapWorld';
import type { CustomMap } from '../engine/mapEditor';
import { mapToPayload, payloadToMap } from './mapFile';
import { mapById } from '../engine/mapGen';
import { restoreRoads, saveRoads } from '../engine/roads';
import { applySavedZones, zonesToSave } from '../engine/zones';
import { applySavedUtilities, applySavedPowerLines, powerLinesToSave, utilitiesToSave } from '../engine/utilities';
import { applySavedServices, servicesToSave } from '../engine/services';
import { applySavedBuildings, buildingsToSave } from '../engine/buildings';
import { LEVEL_RULES, resetBuildingLevels } from '../engine/levels';
import { applySavedCrime, crimeToSave } from '../engine/crime';
import { applySavedFires, firesToSave } from '../engine/fire';
import { applySavedHealth, healthToSave } from '../engine/health';
import { applySavedEducation, educationToSave } from '../engine/education';
import { applySavedDeathcare, deathcareToSave } from '../engine/deathcare';
import { applySavedEconomy, economyToSave } from '../engine/budget';
import { applySavedFeed, feedToSave } from '../engine/feed';
import { demandFromSave } from '../engine/demandPace';
import { applySavedNeeds } from '../engine/cityNeeds';
import { applySavedWeather, weatherToSave } from '../engine/weather';
import { applySavedTourism, tourismToSave } from '../engine/tourism';
import { applySavedIndustry, industryToSave } from '../engine/industry';
import { applySavedTowns, applySavedTrade, townsToSave, tradeToSave } from '../engine/region';
import { applySavedDisasters, disastersToSave } from '../engine/disasters';
import { restoreTransit, snapshotTransit } from '../engine/transit';
import { applySavedScenario } from '../engine/scenarios';
import { applySavedQuests } from '../engine/quests';
import { applySavedDistricts, districtsToSave } from '../engine/districts';
import { applySavedDecor, decorToSave } from '../engine/decor';
import { applySavedSurfaces, surfacesToSave } from '../engine/surfaces';
import { applySavedLandmarks, landmarksToSave } from '../engine/landmarks';
import { applySavedManager, managerToSave } from '../engine/manager';
import { TerrainWorld, type SceneryInstance, type TreeInstance, type WorldInit } from '../engine/world';
import { CURRENT_SAVE_VERSION, GAME_VERSION, createSave, type SaveData } from './schema';
import { centimetresToMeters, decodeBytes, decodeInt16, decodeUint32, encodeBytes, encodeInt16, encodeUint32, metersToCentimetres } from './bytes';

/**
 * A live city: the world the game plays and the clock that drives it.
 *
 * Before Phase 14 nothing built a world from a `SaveData`; every save was a fresh, empty city shape.
 * `captureSave` and `worldFromSave` are the two halves of the real round trip, and `saves.md` §17's
 * first row is their test: save a city, load it, and the state — ground included — is identical.
 */
export interface LiveCity {
  world: TerrainWorld;
  clock: ClockState;
}

export interface CaptureOptions {
  id?: string;
  now?: string;
  language?: string;
}

/** No water in a cell. The file stores centimetres, where -32768 is the empty marker. */
const NO_WATER = -32768;

function packTrees(world: TerrainWorld): { cells: string; look: string } {
  const count = world.trees.length;
  const cells = new Uint32Array(count);
  const look = new Uint8Array(count * 2);
  for (let index = 0; index < count; index += 1) {
    const tree = world.trees[index];
    const x = Math.max(0, Math.min(world.size - 1, Math.floor(tree.x)));
    const z = Math.max(0, Math.min(world.size - 1, Math.floor(tree.z)));
    cells[index] = z * world.size + x;
    // Height 1.2–2.7 m fits one byte at 1 cm steps once its base is taken off.
    look[index * 2] = Math.max(0, Math.min(255, Math.round((tree.height - 1.2) * 100)));
    look[index * 2 + 1] = Math.max(0, Math.min(255, tree.variant));
  }
  return { cells: encodeUint32(cells), look: encodeBytes(look) };
}

function unpackTrees(size: number, packed: { cells?: unknown; look?: unknown } | undefined): TreeInstance[] {
  if (!packed || typeof packed.cells !== 'string') return [];
  const cells = decodeUint32(packed.cells);
  const look = typeof packed.look === 'string' ? decodeBytes(packed.look) : new Uint8Array(0);
  const trees: TreeInstance[] = [];
  for (let index = 0; index < cells.length; index += 1) {
    const cell = cells[index];
    if (cell >= size * size) continue;
    trees.push({
      x: (cell % size) + 0.5,
      z: Math.floor(cell / size) + 0.5,
      height: 1.2 + (look[index * 2] ?? 60) / 100,
      variant: look[index * 2 + 1] ?? 0,
    });
  }
  return trees;
}

/** The ground block of a save: heights (corners), ground types and water (cells). */
function packGround(world: TerrainWorld): Pick<SaveData['world'], 'heights' | 'types' | 'water' | 'start'> {
  const heights = new Int16Array(world.heights.length);
  for (let index = 0; index < world.heights.length; index += 1) {
    heights[index] = metersToCentimetres(world.heights[index]);
  }
  const water = new Int16Array(world.waterLevels.length);
  for (let index = 0; index < world.waterLevels.length; index += 1) {
    const level = world.waterLevels[index];
    water[index] = Number.isFinite(level) ? metersToCentimetres(level) : NO_WATER;
  }
  return {
    heights: encodeInt16(heights),
    types: encodeBytes(world.types),
    water: encodeInt16(water),
    start: { x: world.start.x, z: world.start.z },
  };
}

/**
 * Write the live city into a save file. Every subsystem has its own `…ToSave`; this is the one
 * place that calls them all, so a new block is added in a single file.
 */
export function captureSave(world: TerrainWorld, clock: ClockState, options: CaptureOptions = {}): SaveData {
  const base = createSave({
    id: options.id,
    name: world.meta.cityName,
    mode: world.meta.mode,
    mapId: world.meta.mapId,
    mapSize: world.meta.size,
    money: world.treasury ?? 0,
    now: options.now,
    language: options.language,
  });
  return {
    ...base,
    saveVersion: CURRENT_SAVE_VERSION,
    gameVersion: GAME_VERSION,
    meta: {
      ...base.meta,
      id: options.id ?? base.meta.id,
      name: world.meta.cityName,
      mode: world.meta.mode,
      mapId: world.meta.mapId,
      mapSize: world.meta.size,
      residents: world.population,
      money: world.treasury ?? 0,
      day: clock.day,
      styleId: world.meta.styleId,
      difficulty: world.meta.difficulty,
      startYear: world.meta.startYear,
      ...(world.meta.calendarOffset ? { calendarOffset: world.meta.calendarOffset } : {}),
    },
    world: {
      seed: world.meta.seed,
      ...packGround(world),
      trees: packTrees(world),
      scenery: world.scenery.map((item) => ({ ...item })),
      // A city on a player's map carries the map itself (map-editor.md §10): the arrays are the
      // ground, so nothing is regenerated on load and the library need not still hold the map.
      ...(world.customMap ? { customMap: mapToPayload(world.customMap) } : {}),
    },
    roads: saveRoads(world),
    zones: zonesToSave(world),
    buildings: buildingsToSave(world),
    utilities: utilitiesToSave(world),
    powerLines: powerLinesToSave(world),
    services: servicesToSave(world),
    crime: crimeToSave(world),
    fires: firesToSave(world),
    health: healthToSave(world),
    education: educationToSave(world),
    deathcare: deathcareToSave(world),
    progression: world.progression ?? base.progression,
    chronicle: world.chronicle ?? base.chronicle,
    feed: feedToSave(world),
    weather: weatherToSave(world),
    tourism: tourismToSave(world),
    industry: industryToSave(world),
    trade: tradeToSave(world),
    towns: townsToSave(world),
    disasters: disastersToSave(world),
    transit: world.transit ? snapshotTransit(world) : null,
    trafficControls: world.trafficControls,
    scenario: world.scenario,
    quests: world.quests,
    districts: districtsToSave(world),
    decor: decorToSave(world),
    surfaces: surfacesToSave(world),
    landmarks: landmarksToSave(world),
    manager: managerToSave(world),
    catalogueSeen: [...world.catalogueSeen],
    parkedCars: { ...world.parkedCars },
    budget: { treasury: world.treasury ?? 0, economy: economyToSave(world) },
    // The live loan list is inside the economy block since P-5.5; the top-level list is kept empty
    // for the file shape older builds read.
    loans: [],
    time: { ...clock },
    ending: world.ending ? { ...world.ending } : null,
    approvalRun: world.lowApprovalMonths,
    demandNow: world.demandNow ? { ...world.demandNow } : null,
    needs: world.needs.map((item) => ({ ...item })),
    careDays: world.careDays,
    wear: { ...world.wear },
    decisions: structuredClone(world.decisions),
    animals: structuredClone(world.animals),
    surprises: structuredClone(world.surprises),
    builders: structuredClone(world.builders),
    preferences: { language: options.language ?? base.preferences.language },
  };
}

function groundFromSave(world: SaveData['world'], size: number): Int16Array | null {
  if (typeof world.heights !== 'string' || !world.heights) return null;
  const heights = decodeInt16(world.heights);
  const expected = (size + 1) * (size + 1);
  if (heights.length !== expected) return null;
  return heights;
}

/** The map a save carries, or null. A map it cannot read is treated as absent (§15). */
function customMapFromSave(save: SaveData): CustomMap | null {
  const raw = save.world.customMap;
  if (!raw || typeof raw !== 'object') return null;
  const read = payloadToMap(raw);
  if (!read.ok) return null;
  return read.map.size === save.meta.mapSize ? read.map : null;
}

/**
 * Build the world a save describes. A save that carries its ground (version 24 and later) uses it
 * exactly; an older save has only `{seed}` and gets its ground regenerated the way that version's
 * map made it — which is correct, because before version 24 nothing was ever stored.
 */
export function worldFromSave(save: SaveData): LiveCity {
  const size = save.meta.mapSize;
  const mapId = save.meta.mapId;
  const def = mapById(mapId);
  const styleId = save.meta.styleId ?? 'american-hometown';
  const difficulty = save.meta.difficulty ?? 'casual';
  const startYear = save.meta.startYear ?? 1960;
  const customMap = customMapFromSave(save);
  // A city on a player's map is built from the map in the save; a built-in map is regenerated.
  // A save naming neither is not a city this build can open (§15).
  if (!customMap && !def) throw new Error(`Unknown map: ${mapId}`);
  const generated = customMap
    ? mapWorldInit(customMap, { cityName: save.meta.name, mode: save.meta.mode, styleId, startYear })
    : generateWorldData({
        mapId,
        size,
        cityName: save.meta.name,
        styleId,
        mode: save.meta.mode,
        difficulty,
        startYear,
        seed: save.world.seed,
      });
  const storedHeights = groundFromSave(save.world, size);
  let init: WorldInit = generated;

  if (storedHeights) {
    const types = decodeBytes(String(save.world.types ?? ''));
    const water = decodeInt16(String(save.world.water ?? ''));
    const heights = new Float32Array(storedHeights.length);
    for (let index = 0; index < storedHeights.length; index += 1) {
      heights[index] = centimetresToMeters(storedHeights[index]);
    }
    const waterLevels = new Float32Array(size * size);
    for (let index = 0; index < waterLevels.length; index += 1) {
      const raw = water[index];
      waterLevels[index] = raw === undefined || raw === NO_WATER ? -Infinity : centimetresToMeters(raw);
    }
    const scenery = Array.isArray(save.world.scenery)
      ? (save.world.scenery.filter((item) => item && typeof item === 'object') as SceneryInstance[])
      : [];
    init = {
      meta: { ...generated.meta, mapId, size, seed: save.world.seed, cityName: save.meta.name },
      heights,
      types: types.length === size * size ? types : generated.types,
      waterLevels,
      trees: unpackTrees(size, save.world.trees),
      scenery,
      start: save.world.start && Number.isFinite(save.world.start.x) ? save.world.start : generated.start,
      edgeConnections: generated.edgeConnections,
      // The map travels with the city even when the stored ground is what the world plays on.
      ...(generated.customMap ? { customMap: generated.customMap } : {}),
    };
  }

  const world = new TerrainWorld(init);
  world.meta.mapNameKey = def?.nameKey ?? generated.meta.mapNameKey;
  // The map's own seed, so the city keeps its start money rule and its edges.
  if (customMap) world.meta.seed = customMap.seed;
  world.meta.difficulty = difficulty;
  world.meta.mode = save.meta.mode;
  world.meta.startYear = startYear;
  const offset = Number(save.meta.calendarOffset ?? 0);
  world.meta.calendarOffset = Number.isFinite(offset) && offset > 0 ? Math.floor(offset) : 0;
  world.meta.seed = save.world.seed;
  world.styleId = world.meta.styleId;

  world.treasury = save.meta.mode === 'sandbox' ? null : save.budget.treasury;
  restoreRoads(world, save.roads);
  applySavedZones(world, save.zones);
  applySavedDistricts(world, save.districts);
  applySavedUtilities(world, save.utilities);
  applySavedPowerLines(world, save.powerLines);
  applySavedServices(world, save.services);
  applySavedBuildings(world, save.buildings);
  // Level-up is off for the MVP: a city saved with levels on comes back at level 1, drawn with its models.
  resetBuildingLevels(world, LEVEL_RULES.levels.enabled);
  applySavedCrime(world, save.crime);
  applySavedFires(world, save.fires);
  applySavedHealth(world, save.health);
  applySavedEducation(world, save.education);
  applySavedDeathcare(world, save.deathcare);
  applySavedEconomy(world, save.budget.economy);
  applySavedFeed(world, save.feed);
  applySavedWeather(world, save.weather, save.meta.day);
  applySavedTourism(world, save.tourism);
  applySavedIndustry(world, save.industry);
  applySavedTrade(world, save.trade);
  applySavedTowns(world, save.towns);
  applySavedDisasters(world, save.disasters);
  if (save.transit) restoreTransit(world, save.transit);
  world.trafficControls = save.trafficControls ?? null;
  applySavedScenario(world, save.scenario);
  applySavedQuests(world, save.quests);
  applySavedDecor(world, save.decor);
  applySavedSurfaces(world, save.surfaces);
  applySavedLandmarks(world, save.landmarks);
  applySavedManager(world, save.manager);
  world.catalogueSeen = Array.isArray(save.catalogueSeen) ? [...save.catalogueSeen] : [];
  world.parkedCars = save.parkedCars && typeof save.parkedCars === 'object' ? { ...save.parkedCars } : {};
  if (save.progression) world.progression = save.progression;
  if (save.chronicle) world.chronicle = save.chronicle;
  world.ending = save.ending ? { ...save.ending } : null;
  world.demandNow = demandFromSave(save.demandNow);
  applySavedNeeds(world, save.needs);
  applySavedCare(world, save.careDays);
  applySavedWear(world, save.wear);
  applySavedDecisions(world, save.decisions);
  applySavedAnimals(world, save.animals);
  applySavedSurprises(world, save.surprises);
  world.lowApprovalMonths = Number.isFinite(save.approvalRun) ? Math.max(0, Math.floor(save.approvalRun)) : 0;
  world.population = Number.isFinite(save.meta.residents) ? Math.max(0, save.meta.residents) : world.population;
  applySavedBuilders(world, save.builders);

  const clock = save.time ? sanitizeClock(save.time) : createClock({ day: Math.max(1, save.meta.day) });
  return { world, clock };
}

/** Size of a serialised save in bytes, for the album's storage meter and the §12 budget. */
export function saveByteSize(save: SaveData): number {
  try {
    return new TextEncoder().encode(JSON.stringify(save)).length;
  } catch {
    return 0;
  }
}
