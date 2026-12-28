import buildingData from '../data/buildings.json';
import { streetCellsOf } from './access';
import type { BuildingRecord } from './buildings';
import { endDirection } from './roadCurve';
import { ROAD_NONE, inReach, solveUtilities, utilityCard, type UtilityCategoryId, type UtilityReport } from './utilities';
import type { TerrainWorld, TileCoord } from './world';

/**
 * Where a road is broken, and which buildings that break leaves without a utility (owner play-test
 * 2026-12-28: a city making 64 MW of the 4 it needed had dark houses, because one road tile was gone).
 *
 * A gap is a loose road end with another, unconnected road in front of it, at most `maxTiles` missing
 * tiles away, on ground where the road could be joined again. It only counts when joining it brings the
 * utility: two streets that merely pass near each other are not a break.
 */
export interface RoadGap {
  /** The missing tiles, from one loose end to the other road. */
  tiles: TileCoord[];
}

/** Sewage needs no road to reach a building, so a gap can never cut it off. */
type RoadUtility = Exclude<UtilityCategoryId, 'sewage'>;
export const ROAD_UTILITIES: RoadUtility[] = ['power', 'water', 'garbage'];

const MAX_TILES = buildingData.roadGap.maxTiles;
/** How far to the side of straight ahead the other road may lie: 45° still counts, so a lost corner or T does too. */
const AHEAD = 0.6;

interface Link {
  gap: RoadGap;
  to: number;
}

/** Every road cell's connected piece, by the cell that names it. */
function roadPieces(world: TerrainWorld): Map<number, number> {
  const pieces = new Map<number, number>();
  for (const start of world.roadCells) {
    if (pieces.has(start)) continue;
    const stack = [start];
    pieces.set(start, start);
    while (stack.length > 0) {
      const index = stack.pop() as number;
      const x = index % world.size;
      const z = (index - x) / world.size;
      for (const [nx, nz] of [[x - 1, z], [x + 1, z], [x, z - 1], [x, z + 1]]) {
        if (!world.inBounds(nx, nz)) continue;
        const next = world.cellIndex(nx, nz);
        if (pieces.has(next) || !world.roadCells.has(next)) continue;
        pieces.set(next, start);
        stack.push(next);
      }
    }
  }
  return pieces;
}

/** The free tiles between two road cells, straight on first and then round the corner, or null when something stands there. */
function tilesBetween(world: TerrainWorld, a: TileCoord, b: TileCoord, alongX: boolean): TileCoord[] | null {
  for (const xFirst of [alongX, !alongX]) {
    const tiles: TileCoord[] = [];
    let { x, z } = a;
    while (x !== b.x || z !== b.z) {
      if (x !== b.x && (xFirst || z === b.z)) x += Math.sign(b.x - x);
      else z += Math.sign(b.z - z);
      if (x !== b.x || z !== b.z) tiles.push({ x, z });
    }
    const free = tiles.every((tile) => !world.occupantAt(tile.x, tile.z) && !world.isWater(tile.x, tile.z));
    if (free) return tiles;
  }
  return null;
}

/** The gaps between unconnected pieces of road, listed under both pieces. */
function gapLinks(world: TerrainWorld, pieces: Map<number, number>): Map<number, Link[]> {
  const links = new Map<number, Link[]>();
  const add = (from: number, link: Link) => links.set(from, [...(links.get(from) ?? []), link]);
  for (const node of world.roads.nodes.values()) {
    const edges = world.roads.edgesAtNode(node.id);
    if (edges.length !== 1) continue;
    const edge = edges[0];
    const a = world.roads.nodes.get(edge.from);
    const b = world.roads.nodes.get(edge.to);
    if (!a || !b || edge.structure === 'tunnel') continue;
    const inward = endDirection(a, b, edge.curve ? { x: edge.curve.cx, z: edge.curve.cz } : null, edge.from === node.id);
    const at = { x: Math.floor(node.x / world.cellMeters), z: Math.floor(node.z / world.cellMeters) };
    const own = world.inBounds(at.x, at.z) ? pieces.get(world.cellIndex(at.x, at.z)) : undefined;
    if (own === undefined) continue;
    // The nearest cell of each other piece in front of this end.
    const best = new Map<number, TileCoord[]>();
    for (let dz = -MAX_TILES - 1; dz <= MAX_TILES + 1; dz += 1) {
      for (let dx = -MAX_TILES - 1; dx <= MAX_TILES + 1; dx += 1) {
        const missing = Math.abs(dx) + Math.abs(dz) - 1;
        if (missing < 1 || missing > MAX_TILES || !world.inBounds(at.x + dx, at.z + dz)) continue;
        if (-(dx * inward.x + dz * inward.z) < AHEAD * Math.hypot(dx, dz)) continue;
        const other = pieces.get(world.cellIndex(at.x + dx, at.z + dz));
        if (other === undefined || other === own || missing >= (best.get(other)?.length ?? Infinity)) continue;
        const tiles = tilesBetween(world, at, { x: at.x + dx, z: at.z + dz }, Math.abs(inward.x) >= Math.abs(inward.z));
        if (tiles) best.set(other, tiles);
      }
    }
    for (const [other, tiles] of best) {
      add(own, { gap: { tiles }, to: other });
      add(other, { gap: { tiles }, to: own });
    }
  }
  return links;
}

/** How many gaps lie between each piece of road and the nearest supplied one. */
function gapsToSupply(fed: Set<number>, links: Map<number, Link[]>): Map<number, number> {
  const steps = new Map([...fed].map((piece) => [piece, 0]));
  const queue = [...fed];
  for (const piece of queue) {
    for (const link of links.get(piece) ?? []) {
      if (steps.has(link.to)) continue;
      steps.set(link.to, (steps.get(piece) as number) + 1);
      queue.push(link.to);
    }
  }
  return steps;
}

function distanceTo(building: BuildingRecord, gap: RoadGap): number {
  const { x, z } = gap.tiles[0];
  return Math.hypot(x - (building.x0 + building.x1) / 2, z - (building.z0 + building.z1) / 2);
}

export type SupplyGaps = Record<RoadUtility, Map<string, RoadGap>>;

const solved = new WeakMap<UtilityReport, SupplyGaps>();

/** For each utility: the buildings a broken road cuts off, and the gap to join first for each. */
export function supplyGaps(world: TerrainWorld): SupplyGaps {
  const report = solveUtilities(world);
  const known = solved.get(report);
  if (known) return known;
  const result: SupplyGaps = { power: new Map(), water: new Map(), garbage: new Map() };
  solved.set(report, result);

  /** Out of reach, rather than waiting because the plants are full. */
  const unreached = (kind: RoadUtility) => {
    const waiting = new Set(report[kind].waiting);
    return new Set(report[kind].unserved.filter((id) => !waiting.has(id)));
  };
  const lacking = { power: unreached('power'), water: unreached('water'), garbage: unreached('garbage') };
  if (ROAD_UTILITIES.every((kind) => lacking[kind].size === 0)) return result;

  const pieces = roadPieces(world);
  const links = gapLinks(world, pieces);
  if (links.size === 0) return result;

  const piecesBeside = (record: Parameters<typeof streetCellsOf>[1]) =>
    new Set(streetCellsOf(world, record).map((cell) => pieces.get(world.cellIndex(cell.x, cell.z)) as number));

  const assign = (kind: RoadUtility, building: BuildingRecord, steps: Map<number, number>) => {
    let best = result[kind].get(building.id) ?? null;
    for (const piece of piecesBeside(building)) {
      const here = steps.get(piece);
      if (!here) continue;
      for (const link of links.get(piece) ?? []) {
        if (steps.get(link.to) !== here - 1) continue;
        if (!best || distanceTo(building, link.gap) < distanceTo(building, best)) best = link.gap;
      }
    }
    if (best) result[kind].set(building.id, best);
  };

  for (const kind of ['power', 'water'] as const) {
    if (lacking[kind].size === 0) continue;
    const fed = new Set<number>();
    for (const [index, state] of report[kind].roads ?? []) {
      const piece = pieces.get(index);
      if (state !== ROAD_NONE && piece !== undefined) fed.add(piece);
    }
    const steps = gapsToSupply(fed, links);
    for (const building of world.buildings) if (lacking[kind].has(building.id)) assign(kind, building, steps);
  }

  // A truck needs a road from the site and stays inside its circle, so a gap matters only within it.
  if (lacking.garbage.size > 0) {
    for (const site of world.utilities) {
      const card = site.categoryId === 'garbage' && site.state === 'running' ? utilityCard(site.cardId) : undefined;
      if (!card) continue;
      const steps = gapsToSupply(piecesBeside(site), links);
      for (const building of world.buildings) {
        if (lacking.garbage.has(building.id) && inReach(site, building, card.radiusTiles)) assign('garbage', building, steps);
      }
    }
  }
  return result;
}

/** The gap that leaves the most buildings without one utility, and how many: what the checklist names. */
export function worstGap(world: TerrainWorld, kind: UtilityCategoryId): { gap: RoadGap; buildings: number } | null {
  if (kind === 'sewage') return null;
  const counts = new Map<string, { gap: RoadGap; buildings: number }>();
  for (const gap of supplyGaps(world)[kind].values()) {
    const entry = counts.get(gapKey(gap)) ?? { gap, buildings: 0 };
    entry.buildings += 1;
    counts.set(gapKey(gap), entry);
  }
  return [...counts.values()].sort((a, b) => b.buildings - a.buildings)[0] ?? null;
}

/** The same hole found from either of its two ends gets one name. */
export function gapKey(gap: RoadGap): string {
  return gap.tiles.map((tile) => `${tile.x},${tile.z}`).sort().join(' ');
}
