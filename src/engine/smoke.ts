import { CARE } from './growingCare';
import pollutionData from '../data/pollution.json';
import balance from '../data/balance.json';
import type { BuildingRecord } from './buildings';
import { CELL_METERS, type TerrainWorld, type TileCoord } from './world';
import { pollutionGrids, utilityCard, type PollutionState } from './utilities';

/**
 * Where the smoke and the noise come from (play-test 20k: 28, 40, 67, 83, 99, 100, 108, 114).
 *
 * The pollution grids say how bad a spot is, never why. This file takes the same sum apart again: it asks
 * every plant and factory how much of the smoke over each home is its own, so the Approval card, the Air
 * layer and a home's card can all name the same cause. It decides no rule and stores nothing.
 */

const AIR = pollutionData.air;
const RULES = balance.approval.pollution;

/** A place that makes smoke. Factories close together count as one place, or the list would be endless. */
export interface SmokeSource {
  /** `u:<plant id>` or `f:<block>`. */
  id: string;
  kind: 'plant' | 'factories' | 'roads' | 'traffic';
  nameKey: string;
  /** Factories in the block, or 1. */
  count: number;
  /** Where to fly to. */
  x: number;
  z: number;
  tiles: TileCoord[];
  /** Homes that get some of it, and the approval points the whole city would win back without it. */
  homes: number;
  points: number;
}

export interface SmokeReport {
  /** The approval line "Smoke and noise": the same average the approval report shows. */
  points: number;
  smokePoints: number;
  noisePoints: number;
  sources: SmokeSource[];
  /** Homes by how bad their air is: clean, light, noticeable, heavy, worst (`pollution.air.bands`). */
  bands: number[];
  homes: number;
  /** Homes whose smoke comes from more places than one, all of it past the full charge. */
  overloaded: number;
}

interface Emitter {
  group: string;
  x: number;
  z: number;
  strength: number;
}

/** The smoke of one place at a distance: it peaks a little downwind and is gone at `decayMeters`. */
export function smokeAt(strength: number, dxMeters: number, dzMeters: number): number {
  const reach = AIR.decayMeters;
  const d = Math.hypot(dxMeters - reach * AIR.driftShare * AIR.windX, dzMeters - reach * AIR.driftShare * AIR.windZ);
  return d > reach ? 0 : strength * (1 - d / reach);
}

/** 0 clean, 1 light, 2 noticeable, 3 heavy (the full charge), 4 worst. */
export function airBand(air: number): number {
  const ratio = air / AIR.smogThreshold;
  return AIR.bands.filter((from) => ratio >= from).length;
}

/** The share of the full approval charge a spot pays: the worse of smoke and noise, once. */
export function pollutionShare(air: number, noise: number): number {
  const loud = (noise - RULES.noiseAbove) / (RULES.noiseFull - RULES.noiseAbove);
  return Math.min(1, Math.max(0, air / AIR.smogThreshold, loud));
}

const middle = (item: { x0: number; z0: number; x1: number; z1: number }) => ({ x: (item.x0 + item.x1 + 1) / 2, z: (item.z0 + item.z1 + 1) / 2 });

function tilesOf(item: { x0: number; z0: number; x1: number; z1: number }): TileCoord[] {
  const tiles: TileCoord[] = [];
  for (let z = item.z0; z <= item.z1; z += 1) for (let x = item.x0; x <= item.x1; x += 1) tiles.push({ x, z });
  return tiles;
}

/** The grid is coarser than the map: everything is read at the middle of the grid cell a spot lies in. */
function gridSpot(world: TerrainWorld, state: PollutionState, x: number, z: number) {
  const at = (value: number) => Math.min(state.res - 1, Math.max(0, Math.floor((value * state.res) / world.size)));
  const gx = at(x);
  const gz = at(z);
  const step = world.size / state.res;
  return { index: gz * state.res + gx, x: (gx + 0.5) * step, z: (gz + 0.5) * step };
}

export function airOf(world: TerrainWorld, building: BuildingRecord, state = pollutionGrids(world)): number {
  const c = middle(building);
  return state.air[gridSpot(world, state, c.x, c.z).index];
}

function emittersOf(world: TerrainWorld): { emitters: Emitter[]; sources: Map<string, SmokeSource> } {
  const emitters: Emitter[] = [];
  const sources = new Map<string, SmokeSource>();
  for (const record of world.utilities) {
    const strength = utilityCard(record.cardId)?.airPollution ?? 0;
    if (record.state !== 'running' || strength <= 0) continue;
    const c = middle(record);
    const id = `u:${record.id}`;
    emitters.push({ group: id, ...c, strength });
    sources.set(id, { id, kind: 'plant', nameKey: record.nameKey, count: 1, ...c, tiles: tilesOf(record), homes: 0, points: 0 });
  }
  const block = AIR.sourceBlockTiles;
  for (const building of world.buildings) {
    if (building.state !== 'built' || building.typeId !== 'industry') continue;
    const c = middle(building);
    const id = `f:${Math.floor(c.x / block)}:${Math.floor(c.z / block)}`;
    emitters.push({ group: id, ...c, strength: pollutionData.industryAir });
    const source = sources.get(id);
    if (!source) sources.set(id, { id, kind: 'factories', nameKey: 'smoke.source.factories', count: 1, ...c, tiles: tilesOf(building), homes: 0, points: 0 });
    else {
      source.x = (source.x * source.count + c.x) / (source.count + 1);
      source.z = (source.z * source.count + c.z) / (source.count + 1);
      source.count += 1;
      source.tiles.push(...tilesOf(building));
    }
  }
  return { emitters, sources };
}

let kept: { state: PollutionState; key: string; report: SmokeReport } | null = null;

/** The whole account. Kept while the grids and the people stay the same: only an open card asks for it. */
export function smokeReport(world: TerrainWorld): SmokeReport {
  const state = pollutionGrids(world);
  const key = `${world.buildingRevision}:${world.population}`;
  if (kept && kept.state === state && kept.key === key) return kept.report;

  const { emitters, sources } = emittersOf(world);
  const roads: SmokeSource = { id: 'roads', kind: 'roads', nameKey: 'smoke.source.roads', count: 1, x: 0, z: 0, tiles: [], homes: 0, points: 0 };
  const traffic: SmokeSource = { ...roads, id: 'traffic', kind: 'traffic', nameKey: 'smoke.source.traffic', tiles: [] };
  const bands = [0, 0, 0, 0, 0];
  let people = 0;
  let homes = 0;
  let total = 0;
  let noiseTotal = 0;
  let overloaded = 0;
  const full = -RULES.approvalAtFull;
  const worst = { roads: 0, traffic: 0 };

  for (const building of world.buildings) {
    if (building.residents <= 0) continue;
    const c = middle(building);
    const spot = gridSpot(world, state, c.x, c.z);
    const air = state.air[spot.index];
    const noise = state.noise[spot.index];
    const weight = building.residents;
    people += weight;
    homes += 1;
    bands[airBand(air)] += 1;
    const share = pollutionShare(air, noise);
    if (share <= 0) continue;
    const cost = share * full * weight;
    total += cost;
    const loud = pollutionShare(0, noise);

    // Everybody's own part of the smoke here. Trees and rain take the same share off each of them.
    const parts = new Map<string, number>();
    let raw = 0;
    if (air > 0) {
      for (const from of emitters) {
        const amount = smokeAt(from.strength, (spot.x - from.x) * CELL_METERS, (spot.z - from.z) * CELL_METERS);
        if (amount <= 0) continue;
        raw += amount;
        parts.set(from.group, (parts.get(from.group) ?? 0) + amount);
      }
    }
    const kept = raw > 0 ? Math.min(1, air / raw) : 0;
    if (air / AIR.smogThreshold >= 2 && parts.size > 1) overloaded += 1;
    const wonBack = (without: number) => (share - pollutionShare(Math.max(0, air - without), noise)) * full * weight;
    for (const [group, amount] of parts) {
      const source = sources.get(group)!;
      if (amount * kept >= AIR.smogThreshold * AIR.bands[0]) source.homes += 1;
      source.points += wonBack(amount * kept);
    }
    const fumes = air - raw * kept;
    if (fumes > 0.01) {
      traffic.homes += 1;
      traffic.points += wonBack(fumes);
      if (fumes * weight > worst.traffic) [worst.traffic, traffic.x, traffic.z] = [fumes * weight, c.x, c.z];
    }
    if (loud > 0) {
      roads.homes += 1;
      const quiet = (share - pollutionShare(air, 0)) * full * weight;
      roads.points += quiet;
      noiseTotal += quiet;
      if (quiet > worst.roads) [worst.roads, roads.x, roads.z] = [quiet, c.x, c.z];
    }
  }

  const each = (value: number) => (people > 0 ? value / people : 0);
  const list = [...sources.values(), roads, traffic]
    .filter((source) => source.homes > 0)
    .map((source) => ({ ...source, points: each(source.points) }))
    .sort((a, b) => b.points - a.points || b.homes - a.homes);
  const report: SmokeReport = {
    points: -each(total),
    noisePoints: -each(noiseTotal),
    smokePoints: -each(total - noiseTotal),
    sources: list,
    bands,
    homes,
    overloaded,
  };
  kept = { state, key, report };
  return report;
}

/** The place that sends the most smoke over one building, or null when none does. */
export function smokeOver(world: TerrainWorld, building: BuildingRecord): SmokeSource | null {
  const c = middle(building);
  const spot = gridSpot(world, pollutionGrids(world), c.x, c.z);
  const { emitters, sources } = emittersOf(world);
  const parts = new Map<string, number>();
  for (const from of emitters) {
    const amount = smokeAt(from.strength, (spot.x - from.x) * CELL_METERS, (spot.z - from.z) * CELL_METERS);
    if (amount > 0) parts.set(from.group, (parts.get(from.group) ?? 0) + amount);
  }
  const top = [...parts].sort((a, b) => b[1] - a[1])[0];
  return top ? sources.get(top[0])! : null;
}

export interface SmokePreview {
  /** Tiles the new smoke would reach strongly enough to be noticed. */
  tiles: TileCoord[];
  /** Homes on them, and how many of those would pay the full charge. */
  homes: number;
  heavy: number;
}

/** What a smoking building would do before it is placed. Null for one that makes no smoke. */
export function smokePreview(world: TerrainWorld, footprint: readonly TileCoord[], strength: number): SmokePreview | null {
  if (strength <= 0 || footprint.length === 0) return null;
  const cx = footprint.reduce((sum, tile) => sum + tile.x + 0.5, 0) / footprint.length;
  const cz = footprint.reduce((sum, tile) => sum + tile.z + 0.5, 0) / footprint.length;
  const noticed = AIR.smogThreshold * AIR.bands[0];
  const span = Math.ceil((AIR.decayMeters * (1 + AIR.driftShare)) / CELL_METERS);
  const tiles: TileCoord[] = [];
  for (let z = Math.max(0, Math.floor(cz) - span); z <= Math.min(world.size - 1, Math.floor(cz) + span); z += 1) {
    for (let x = Math.max(0, Math.floor(cx) - span); x <= Math.min(world.size - 1, Math.floor(cx) + span); x += 1) {
      if (smokeAt(strength, (x + 0.5 - cx) * CELL_METERS, (z + 0.5 - cz) * CELL_METERS) >= noticed) tiles.push({ x, z });
    }
  }
  const state = pollutionGrids(world);
  let homes = 0;
  let heavy = 0;
  for (const building of world.buildings) {
    if (building.typeId !== 'homes' || building.state === 'abandoned') continue;
    const c = middle(building);
    const more = smokeAt(strength, (c.x - cx) * CELL_METERS, (c.z - cz) * CELL_METERS);
    if (more < noticed) continue;
    homes += 1;
    if (airOf(world, building, state) + more >= AIR.smogThreshold) heavy += 1;
  }
  return { tiles, homes, heavy };
}

/** How strongly a tool's building smokes, before it is built. */
export function smokeStrength(what: { utilityCardId?: string; industry?: boolean }): number {
  if (what.industry) return pollutionData.industryAir;
  return what.utilityCardId ? (utilityCard(what.utilityCardId)?.airPollution ?? 0) : 0;
}

/** Homes in air this thick get a sign on the map. Their card already names where it comes from. */
export function smokyHomes(world: TerrainWorld): Set<string> {
  const found = new Set<string>();
  if (world.meta.mode === 'sandbox' || world.population < CARE.fromResidents) return found;
  const state = pollutionGrids(world);
  for (const building of world.buildings) {
    if (building.residents > 0 && airBand(airOf(world, building, state)) >= CARE.smoke.pinFromBand) found.add(building.id);
  }
  return found;
}
