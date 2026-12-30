import layersData from '../data/layers.json';
import pollutionData from '../data/pollution.json';
import type { BuildingRecord } from './buildings';
import { crimeReport } from './crime';
import { educatedAdults, educationCoverage } from './education';
import { fireReport } from './fire';
import { healthReport, sickInBuilding } from './health';
import { ensureLandValue } from './landValue';
import { parkReport, parksCoverage } from './parks';
import { cityCoverage } from './services';
import type { TerrainWorld } from './world';
import { airOf } from './smoke';
import { pollutionGrids, ROAD_NONE, ROAD_SHORT, solveUtilities } from './utilities';
import { trafficAdviceKey, trafficLayerValue, trafficReport } from './traffic';

/**
 * The Phase 4 map layers (map-layers.md): Power, Water, Sewage, Garbage, Smog and Dirty water.
 *
 * Each layer gives one headline number, a legend, one plain sentence and a grid to tint. Every
 * string is an i18n key in `layers.json`; this file only works out numbers, so the overlay and the
 * card can never disagree. Phase 6 adds the crime layer (P-6.4); the remaining layers belong to
 * Phases 6, 7 and 11.
 */

export type LayerId =
  | 'power'
  | 'water'
  | 'sewage'
  | 'garbage'
  | 'air'
  | 'dirtyWater'
  | 'crime'
  | 'fire'
  | 'health'
  | 'parks'
  | 'education'
  | 'landValue'
  | 'traffic';

export interface LayerDef {
  id: LayerId;
  nameKey: string;
  sentenceKey: string;
  ramp: 'problem' | 'intensity' | 'value';
  legend: string[];
  /** Where on the colour ramp each legend word sits, 0 to 1. */
  legendAt: number[];
  buildCategory?: string;
  /** The panel tab the build button opens (the crime layer opens Services on police). */
  buildTab?: string;
  /** The build button's own wording, when "Build a utility" is not what it builds. */
  buildLabelKey?: string;
}

export const LAYERS = layersData.layers as LayerDef[];

export function layerDef(id: string | null | undefined): LayerDef | undefined {
  if (!id) return undefined;
  return LAYERS.find((layer) => layer.id === id);
}

export interface LayerView {
  id: LayerId;
  def: LayerDef;
  /** Headline numbers: the layer's own count and the total it is out of. */
  n: number;
  total: number;
  /** Extra numbers for the sentence: produced / collected t/day, days left, metres of dirty water. */
  extra: Record<string, number>;
  /** Tint grid, `res × res` cells over the whole map; 0 draws nothing. */
  grid: Float32Array;
  res: number;
  max: number;
  /** Cells to pin as the worst spots. */
  pins: Array<{ x: number; z: number }>;
  /** Buildings to colour as well as the ground, so a tall one never hides the layer (play-test 99). */
  tall?: Array<{ building: BuildingRecord; value: number }>;
  /** Which way the wind blows, for layers it matters to: arrows are drawn on the ground. */
  wind?: { x: number; z: number };
  /** An extra line of advice (the traffic layer's own), as an i18n key. */
  adviceKey?: string;
}

const EMPTY = new Float32Array(0);

/**
 * One layer's numbers and tint grid. Buildings that miss a utility are painted solid on the
 * utility layers; the pollution layers paint the grid itself, faded by how strong it is.
 */
export function layerView(world: TerrainWorld, id: LayerId): LayerView {
  const def = layerDef(id) as LayerDef;
  const res = Math.min(128, world.size);
  const grid = new Float32Array(res * res);
  const pins: Array<{ x: number; z: number }> = [];
  const report = solveUtilities(world);
  const built = world.buildings.filter((building) => building.state === 'built');
  const paintBuilding = (x0: number, x1: number, z0: number, z1: number, value: number) => {
    const gx0 = Math.floor((x0 / world.size) * res);
    const gx1 = Math.min(res - 1, Math.floor((x1 / world.size) * res));
    const gz0 = Math.floor((z0 / world.size) * res);
    const gz1 = Math.min(res - 1, Math.floor((z1 / world.size) * res));
    for (let z = gz0; z <= gz1; z += 1) {
      for (let x = gx0; x <= gx1; x += 1) grid[z * res + x] = value;
    }
  };

  if (id === 'power' || id === 'water' || id === 'sewage') {
    const unserved = new Set(report[id].unserved);
    // Roads first, so a building painted after them stays on top: green = supply arrives, amber = the
    // network is short, red = a road beside a building that no source reaches (power and water).
    for (const [index, status] of report[id].roads ?? []) {
      const x = index % world.size;
      const z = (index - x) / world.size;
      paintBuilding(x, x, z, z, status === ROAD_NONE ? 0.95 : status === ROAD_SHORT ? 0.5 : 0.1);
    }
    for (const building of built) {
      const missing = unserved.has(building.id);
      paintBuilding(building.x0, building.x1, building.z0, building.z1, missing ? 1 : 0.1);
      if (missing && pins.length < 8) pins.push({ x: building.x0, z: building.z0 });
    }
    return {
      id,
      def,
      n: unserved.size,
      total: built.length,
      extra: {},
      grid,
      res,
      max: 1,
      pins,
    };
  }

  if (id === 'crime') {
    const report = crimeReport(world);
    const crimeGrid = world.crimeGrid;
    if (crimeGrid && report.res === res) {
      for (let index = 0; index < grid.length; index += 1) grid[index] = crimeGrid[index] / 100;
    }
    for (const spot of report.worst) {
      if (pins.length >= 8) break;
      pins.push({ x: (spot.x / report.res) * world.size, z: (spot.z / report.res) * world.size });
    }
    return {
      id,
      def,
      n: report.homesInHighCrime,
      total: report.homes,
      extra: { average: Math.round(report.average), covered: Math.round(report.covered * 100) },
      grid,
      res,
      max: 1,
      pins,
    };
  }

  if (id === 'fire') {
    // Burning buildings paint solid red; a building with no fire station in reach is a lighter
    // warning, and one the engines can reach is left pale (map-layers.md: colour plus hatching).
    const report = fireReport(world);
    const coverage = cityCoverage(world);
    const burning = new Set(world.fires.filter((fire) => !fire.out).map((fire) => fire.buildingId));
    let covered = 0;
    for (const building of built) {
      const reached = (coverage.coveredBy[building.id] ?? []).some(
        (stationId) => coverage.byBuilding[stationId]?.serviceId === 'fire',
      );
      if (reached) covered += 1;
      paintBuilding(
        building.x0,
        building.x1,
        building.z0,
        building.z1,
        burning.has(building.id) ? 1 : reached ? 0.25 : 0.6,
      );
    }
    for (const pin of report.pins) {
      if (pins.length >= 8) break;
      pins.push({ x: pin.x, z: pin.z });
    }
    return {
      id,
      def,
      n: report.burning,
      total: report.buildings,
      extra: { uncovered: report.uncovered, covered },
      grid,
      res,
      max: 1,
      pins,
    };
  }

  if (id === 'health') {
    // Each building is painted by the share of its people who are ill: pale for a healthy street,
    // solid red where sickness is worst, and the worst buildings are pinned (map-layers.md).
    const report = healthReport(world);
    for (const building of built) {
      const people = building.residents;
      if (people <= 0) continue;
      const share = sickInBuilding(world, building.id) / people;
      paintBuilding(building.x0, building.x1, building.z0, building.z1, Math.min(1, share / 0.25));
    }
    for (const spot of report.worst) {
      if (pins.length >= 8) break;
      pins.push({ x: spot.x, z: spot.z });
    }
    return {
      id,
      def,
      n: report.sick,
      total: report.people,
      extra: { share: Math.round(report.share * 100), worst: report.worst.length },
      grid,
      res,
      max: 1,
      pins,
    };
  }

  if (id === 'parks') {
    // Homes with a park in reach stay pale; a home the parks cannot take, or one with no park in
    // reach at all, is painted solid so the missing streets stand out (map-layers.md).
    const report = parkReport(world);
    const coverage = parksCoverage(world).coveredBy;
    let covered = 0;
    for (const building of built) {
      if (building.typeId !== 'homes') continue;
      const has = (coverage[building.id] ?? []).length > 0;
      if (has) covered += 1;
      paintBuilding(building.x0, building.x1, building.z0, building.z1, has ? 0 : 1);
      if (!has && pins.length < 8) pins.push({ x: building.x0, z: building.z0 });
    }
    return {
      id,
      def,
      n: report.uncoveredHomes,
      total: report.homes,
      extra: {
        average: report.landValue.average,
        memorials: report.memorials,
        full: report.fullParks,
        covered,
      },
      grid,
      res,
      max: 1,
      pins,
    };
  }

  if (id === 'education') {
    // Each home is painted by the share of its pupils with no place at their own level: pale for a
    // street whose schools have room, solid blue-grey where children are waiting (map-layers.md).
    const coverage = educationCoverage(world);
    const worst: Array<{ id: string; x: number; z: number; uncovered: number }> = [];
    let pupils = 0;
    let enrolled = 0;
    for (const record of world.education) {
      const building = world.buildings.find((item) => item.id === record.buildingId);
      if (!building) continue;
      let here = 0;
      let missing = 0;
      for (let level = 0; level < record.at.length; level += 1) {
        const count = record.at[level] ?? 0;
        here += count;
        if (!coverage.served[level]?.has(record.buildingId)) missing += count;
      }
      pupils += here;
      enrolled += here - missing;
      if (here <= 0) continue;
      paintBuilding(building.x0, building.x1, building.z0, building.z1, Math.min(1, missing / here));
      if (missing > 0) worst.push({ id: building.id, x: building.x0, z: building.z0, uncovered: missing });
    }
    worst.sort((a, b) => b.uncovered - a.uncovered);
    for (const spot of worst) {
      if (pins.length >= 8) break;
      pins.push({ x: spot.x, z: spot.z });
    }
    return {
      id,
      def,
      n: enrolled,
      total: pupils,
      extra: { graduates: educatedAdults(world), uncovered: pupils - enrolled },
      grid,
      res,
      max: 1,
      pins,
    };
  }

  if (id === 'landValue') {
    // Land value (P-7.2): the grid is one value per map cell, so it is sampled onto the layer's
    // coarser tint grid at each tint cell's centre. Nothing is recomputed here — the layer, the
    // inspector and the building levels all read the one grid.
    const land = ensureLandValue(world);
    const step = world.size / res;
    for (let gz = 0; gz < res; gz += 1) {
      const cz = Math.min(world.size - 1, Math.floor((gz + 0.5) * step));
      for (let gx = 0; gx < res; gx += 1) {
        const cx = Math.min(world.size - 1, Math.floor((gx + 0.5) * step));
        grid[gz * res + gx] = (land.values[cz * world.size + cx] ?? 0) / 100;
      }
    }
    const upscaleHomes = land.homesByBand.upscale + land.homesByBand.elite;
    // Pin the most valuable corners of the map, so the player can find them.
    const wanted = 6;
    const spots: Array<{ x: number; z: number; value: number }> = [];
    for (const building of built) {
      const value = land.byBuilding[building.id] ?? 0;
      if (value >= 1) spots.push({ x: building.x0, z: building.z0, value });
    }
    spots.sort((a, b) => b.value - a.value);
    for (const spot of spots.slice(0, wanted)) pins.push({ x: spot.x, z: spot.z });
    return {
      id,
      def,
      n: upscaleHomes,
      total: land.homes,
      extra: {
        average: Math.round(land.average),
        elite: land.homesByBand.elite,
        upscale: land.homesByBand.upscale,
        middle: land.homesByBand.middle,
      },
      grid,
      res,
      max: 1,
      pins,
    };
  }

  if (id === 'garbage') {
    const short = new Set(report.garbage.unserved);
    for (const building of built) {
      const missing = short.has(building.id);
      paintBuilding(building.x0, building.x1, building.z0, building.z1, missing ? 1 : 0.1);
      if (missing && pins.length < 8) pins.push({ x: building.x0, z: building.z0 });
    }
    for (const record of world.utilities) {
      if (record.categoryId !== 'garbage') continue;
      paintBuilding(record.x0, record.x1, record.z0, record.z1, 0.6);
    }
    return {
      id,
      def,
      n: short.size,
      total: built.length,
      extra: {
        produced: report.garbage.produced,
        collected: report.garbage.collected,
        daysLeft: report.garbage.daysToFull ?? -1,
      },
      grid,
      res,
      max: 1,
      pins,
    };
  }

  if (id === 'traffic') {
    // Traffic (P-11.6): every road cell is tinted from clear to jammed, and the worst cells are
    // pinned. The layer is rebuilt only when the open layer redraws, so it always shows today's flows.
    const report = trafficReport(world);
    const toGrid = (x: number, z: number) => {
      const gx = Math.min(res - 1, Math.max(0, Math.floor((x / world.size) * res)));
      const gz = Math.min(res - 1, Math.max(0, Math.floor((z / world.size) * res)));
      return gz * res + gx;
    };
    for (const index of world.roadCells) {
      const { x, z } = world.cellFromIndex(index);
      const value = trafficLayerValue(world, index);
      // An empty street is "Clear", not without a colour (play-test 20k: 41).
      if (value >= 0) grid[toGrid(x, z)] = Math.max(grid[toGrid(x, z)], def.legendAt[0], value);
    }
    if (report.worst) {
      const spot = world.cellFromIndex(report.worst.cell);
      pins.push({ x: spot.x, z: spot.z });
    }
    for (const [cell, factor] of report.factors) {
      if (pins.length >= 8) break;
      if (factor < 1.6) continue;
      const spot = world.cellFromIndex(cell);
      pins.push({ x: spot.x, z: spot.z });
    }
    return {
      id,
      def,
      // "busy" is what the legend shows (clear → busy → slow → jammed), so the headline counts the
      // same cells the player can see tinted. Jammed cells stay in `extra` for a reader that wants them.
      n: report.busyCells,
      total: report.roadCells,
      extra: {
        average: Math.round(report.commuteMinutes * 10) / 10,
        busy: Math.round(report.busyShare * 100),
        jammed: report.jammedCells,
        parking: report.parking.short,
      },
      grid,
      res,
      max: 1,
      pins,
      adviceKey: trafficAdviceKey(report),
    };
  }

  const pollution = pollutionGrids(world);
  if (id === 'air') {
    // One fixed scale for every city (play-test 28): half is where the full approval charge begins. It used
    // to be a share of the worst spot, so a faint haze looked exactly like heavy smog.
    const shade = (air: number) => Math.min(1, air / (pollutionData.air.smogThreshold * pollutionData.air.bands[3]));
    for (let i = 0; i < grid.length; i += 1) grid[i] = shade(pollution.air[i]);
    const homes = built.filter((building) => building.typeId === 'homes');
    const tall = homes.map((building) => ({ building, value: shade(airOf(world, building, pollution)) }));
    const from = (band: number) => pollutionData.air.bands[band] / pollutionData.air.bands[3];
    if (pollution.worstAir) pins.push({ x: pollution.worstAir.x, z: pollution.worstAir.z });
    return {
      id,
      def,
      n: tall.filter((item) => item.value >= from(2)).length,
      total: homes.length,
      extra: { light: tall.filter((item) => item.value >= from(0) && item.value < from(2)).length },
      grid,
      res,
      max: 1,
      pins,
      tall: tall.filter((item) => item.value >= from(0)),
      wind: { x: pollutionData.air.windX, z: pollutionData.air.windZ },
    };
  }
  const source = pollution.water;
  let max = 0;
  for (let i = 0; i < source.length; i += 1) max = Math.max(max, source[i]);
  const scale = max > 0 ? 1 / max : 0;
  for (let i = 0; i < source.length; i += 1) grid[i] = source[i] * scale;
  return {
    id,
    def,
    n: pollution.dirtyWaterMetres,
    total: 0,
    extra: { metres: pollution.dirtyWaterMetres },
    grid,
    res,
    max: 1,
    pins,
  };
}

/** An empty layer view, for a layer id that is not part of Phase 4. */
export function emptyLayerView(): LayerView {
  return {
    id: 'power',
    def: LAYERS[0],
    n: 0,
    total: 0,
    extra: {},
    grid: EMPTY,
    res: 0,
    max: 0,
    pins: [],
  };
}
