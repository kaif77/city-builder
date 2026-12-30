/**
 * The road's own furniture: surfaces, lane paint, kerbs and street lamps (F-2.5).
 *
 * Everything here is a rule read from `src/data/roads.json`, kept away from the mesh so it can be
 * tested on its own: which paint a road type gets, where its lamps stand, how a surface tints it.
 * `roadMesh.ts` turns these answers into triangles.
 */
import roadsData from '../data/roads.json';
import { roundaboutSize } from '../engine/junctions';
import type { RoadType } from '../engine/roads';
import type { TerrainWorld } from '../engine/world';

export interface SurfaceDef {
  id: string;
  nameKey: string;
  /** The colour this surface pulls the road's own type colour towards. */
  color: string;
  /** 0 = the type's colour as it is; 1 = the surface's colour only. */
  mix: number;
}

/** What one line of paint is: an edge line, a dashed or solid lane line, or a median. */
export interface RoadMarkLine {
  offsetMeters: number;
  kind: 'edge' | 'dash' | 'solid' | 'median';
  widthMeters: number;
}

export interface LampSpot {
  x: number;
  z: number;
  /** Which side of the road it stands on: -1 left, 1 right (in the road's own direction). */
  side: -1 | 1;
  /** Unit direction of the road at the lamp, so the arm can reach over the asphalt. */
  dirX: number;
  dirZ: number;
}

export const ROAD_LOOK = roadsData.look;
export const SURFACES = roadsData.surfaces as SurfaceDef[];
export const DEFAULT_SURFACE = SURFACES[0].id;

export function surfaceById(id: string | undefined): SurfaceDef {
  return SURFACES.find((surface) => surface.id === id) ?? SURFACES[0];
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

/** A paint-chart colour as the renderer wants it. */
export function hexToLinear(hex: string): readonly [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [toLinear(((n >> 16) & 255) / 255), toLinear(((n >> 8) & 255) / 255), toLinear((n & 255) / 255)];
}

/**
 * The colour a road is drawn in: its type's own colour, pulled towards the chosen surface's colour.
 * A surface is cosmetic (roads spec aspect 2), so it never changes the type's colour completely: all
 * asphalt is nearly one dark grey, with a hint of the type. A walking street keeps its own warm paving.
 */
export function roadColor(typeColorHex: string, surfaceId: string | undefined, lanes = 1): readonly [number, number, number] {
  const base = hexToLinear(typeColorHex);
  const surface = surfaceById(surfaceId);
  if (surface.mix <= 0 || (lanes <= 0 && surface.id === DEFAULT_SURFACE)) return base;
  const tint = hexToLinear(surface.color);
  const mix = Math.max(0, Math.min(1, surface.mix));
  return [
    base[0] + (tint[0] - base[0]) * mix,
    base[1] + (tint[1] - base[1]) * mix,
    base[2] + (tint[2] - base[2]) * mix,
  ];
}

/** How wide the raised pavement of a road type is, kerbstone included; 0 where nobody walks beside the traffic. */
export function pavementWidth(type: RoadType): number {
  if (type.lanes <= 0) return 0;
  return (ROAD_LOOK.pavement.byType as Record<string, number>)[type.id] ?? ROAD_LOOK.pavement.widthMeters;
}

/** What stands along each edge: the pavement, or a bare kerb where there is none. */
export function sideWidth(type: RoadType): number {
  return pavementWidth(type) || ROAD_LOOK.kerb.widthMeters;
}

/**
 * The paint one road type gets from its own data: a dark line along each kerb, and one interior line per
 * pair of lanes: a median where the type has one, a solid line between two directions of two lanes each, a
 * dashed line everywhere else. A fast road also has a white line at each side. A walking street (lanes 0) gets
 * no paint at all.
 */
export function markingLines(type: RoadType, halfWidthMeters: number): RoadMarkLine[] {
  const marks = ROAD_LOOK.markings;
  const lines: RoadMarkLine[] = [];
  if (type.lanes <= 0) return lines;
  const pair = (offsetMeters: number, kind: RoadMarkLine['kind'], widthMeters: number) => {
    lines.push({ offsetMeters: -offsetMeters, kind, widthMeters }, { offsetMeters, kind, widthMeters });
  };
  const inner = halfWidthMeters - sideWidth(type);
  pair(inner - marks.edgeWidthMeters / 2, 'edge', marks.edgeWidthMeters);
  if (pavementWidth(type) === 0) pair(inner - marks.edgeWidthMeters - 0.3, 'solid', marks.widthMeters);
  const median = type.icon.marks.includes('median');
  for (let lane = 1; lane < type.lanes; lane += 1) {
    const offsetMeters = -halfWidthMeters + (halfWidthMeters * 2 * lane) / type.lanes;
    const centre = Math.abs(offsetMeters) < 0.01;
    if (centre && median) lines.push({ offsetMeters, kind: 'median', widthMeters: marks.medianWidthMeters });
    else lines.push({ offsetMeters, kind: centre && type.lanes > 2 && !type.oneWay ? 'solid' : 'dash', widthMeters: marks.widthMeters });
  }
  return lines;
}

/** Where the trees of a tree-lined road stand, none of them against a lamp. */
export function streetTreeSpots(type: RoadType, stations: Array<{ x: number; z: number }>, lamps: ReadonlyArray<{ x: number; z: number }>): LampSpot[] {
  const look = ROAD_LOOK.streetTrees;
  const row = (look.types as Record<string, { spacingMeters: number; place: string }>)[type.id];
  if (!row) return [];
  const median = row.place === 'median';
  const spots = lampSpots(stations, {
    spacingMeters: row.spacingMeters,
    offsetMeters: median ? 0 : type.widthCells * 4 - 0.4,
    sides: median ? 'left' : 'both',
  });
  return spots.filter((spot) => median || lamps.every((lamp) => Math.hypot(lamp.x - spot.x, lamp.z - spot.z) >= look.lampClearMeters));
}

/** Does this type draw parking-bay ticks along its kerb? (Curbside: street + parking.) */
export function hasBays(type: RoadType): boolean {
  return type.icon.marks.includes('bays');
}

/** A point and direction a given distance along a polyline. */
function alongStations(
  stations: Array<{ x: number; z: number }>,
  distance: number,
): { x: number; z: number; dirX: number; dirZ: number } | null {
  let walked = 0;
  for (let i = 1; i < stations.length; i += 1) {
    const a = stations[i - 1];
    const b = stations[i];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    if (length === 0) continue;
    if (walked + length >= distance) {
      const t = (distance - walked) / length;
      return {
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
        dirX: (b.x - a.x) / length,
        dirZ: (b.z - a.z) / length,
      };
    }
    walked += length;
  }
  return null;
}

/**
 * Where lamps stand along one road (opposite each other, or `staggered`): every `spacingMeters` from half a spacing in (so none sits on
 * the junction point itself), on one or both sides, `offsetMeters` in from the centre line.
 * Which of them may actually stand there (not in a junction, not over water) is
 * `lampSpotAllowed`.
 */
export function lampSpots(
  stations: Array<{ x: number; z: number }>,
  options: { spacingMeters: number; offsetMeters: number; sides: 'both' | 'left' | 'right'; staggered?: boolean },
): LampSpot[] {
  let total = 0;
  for (let i = 1; i < stations.length; i += 1) total += Math.hypot(stations[i].x - stations[i - 1].x, stations[i].z - stations[i - 1].z);
  const spots: LampSpot[] = [];
  if (options.spacingMeters <= 0 || total < options.spacingMeters / 2) return spots;
  const sides: Array<-1 | 1> = options.sides === 'both' ? [-1, 1] : [options.sides === 'left' ? -1 : 1];
  // Staggered: with both sides lit, the two rows are half a spacing apart (a quarter either side of the
  // usual first lamp), so no lamp faces another across the road and the light alternates along it.
  const shift = options.staggered === true && sides.length === 2 ? options.spacingMeters / 4 : 0;
  for (const side of sides) {
    const first = options.spacingMeters / 2 + shift * side * -1;
    for (let distance = first; distance <= total - options.spacingMeters / 4; distance += options.spacingMeters) {
      const at = alongStations(stations, distance);
      if (!at) continue;
      // Across the road: the normal of the road's own direction.
      const normalX = -at.dirZ;
      const normalZ = at.dirX;
      spots.push({
        x: at.x + normalX * options.offsetMeters * side,
        z: at.z + normalZ * options.offsetMeters * side,
        side,
        dirX: at.dirX,
        dirZ: at.dirZ,
      });
    }
  }
  return spots;
}

interface JunctionSpot {
  x: number;
  z: number;
  clear: number;
}

/** Junctions are sorted into squares this wide, so a lamp only asks the ones beside it. */
const SPOT_METERS = 32;
const spotKey = (x: number, z: number) => x * 4096 + z;
const spotCache = new WeakMap<TerrainWorld, { version: string; clear: number; squares: Map<number, JunctionSpot[]> }>();

/** Every junction's clear space, by the squares it reaches into; worked out once per road change. */
function junctionSpots(world: TerrainWorld, clearMeters: number): Map<number, JunctionSpot[]> {
  const version = `${world.roads.version}|${world.roads.junctions.size}`;
  const known = spotCache.get(world);
  if (known && known.version === version && known.clear === clearMeters) return known.squares;
  const squares = new Map<number, JunctionSpot[]>();
  for (const node of world.roads.nodes.values()) {
    const record = world.roads.junctions.get(node.id);
    if (record === undefined && world.roads.edgesAtNode(node.id).length < 3) continue;
    // A roundabout's ring is much wider than a plain junction's clear space, so measure from its
    // own radius: the fixed 9 m left lamps standing on the carriageway and the island (F-2.6).
    const size = record ? roundaboutSize(record.size) : undefined;
    const clear = size ? Math.max(clearMeters, size.radiusMeters) : clearMeters;
    const spot = { x: node.x, z: node.z, clear };
    for (let sx = Math.floor((node.x - clear) / SPOT_METERS); sx <= Math.floor((node.x + clear) / SPOT_METERS); sx += 1) {
      for (let sz = Math.floor((node.z - clear) / SPOT_METERS); sz <= Math.floor((node.z + clear) / SPOT_METERS); sz += 1) {
        const list = squares.get(spotKey(sx, sz));
        if (list) list.push(spot);
        else squares.set(spotKey(sx, sz), [spot]);
      }
    }
  }
  spotCache.set(world, { version, clear: clearMeters, squares });
  return squares;
}

/**
 * May a lamp stand here? Not over water (the spec's "must not float over water"), not inside a
 * junction or a roundabout, and not in a tunnel mouth.
 */
export function lampSpotAllowed(
  world: TerrainWorld,
  x: number,
  z: number,
  junctionClearMeters: number,
): boolean {
  const cellX = Math.floor(x / world.cellMeters);
  const cellZ = Math.floor(z / world.cellMeters);
  if (!world.inBounds(cellX, cellZ)) return false;
  if (world.isWater(cellX, cellZ)) return false;
  const near = junctionSpots(world, junctionClearMeters).get(spotKey(Math.floor(x / SPOT_METERS), Math.floor(z / SPOT_METERS)));
  for (const spot of near ?? []) if (Math.hypot(spot.x - x, spot.z - z) < spot.clear) return false;
  return true;
}
