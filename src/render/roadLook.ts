/**
 * The road's own furniture: surfaces, lane paint, kerbs and street lamps (F-2.5).
 *
 * Everything here is a rule read from `src/data/roads.json`, kept away from the mesh so it can be
 * tested on its own: which paint a road type gets, where its lamps stand, how a surface tints it.
 * `roadMesh.ts` turns these answers into triangles.
 */
import roadsData from '../data/roads.json';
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

/** What one line of paint is: an edge line, a dashed or solid lane line, a median or a footpath band. */
export interface RoadMarkLine {
  offsetMeters: number;
  kind: 'edge' | 'dash' | 'solid' | 'median' | 'walk';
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

/** How far back along a road its dead-end head flares out before it is the road's own width. */
export const TURNING_HEAD_BACK_METERS = roadsData.turning.headLengthMeters;
/** How far the square end of the head reaches past the road's last point. */
export const TURNING_HEAD_NOSE_METERS = roadsData.turning.noseMeters;

/** How many steps the flared sides of a dead-end head are drawn with. */
export const HEAD_FLARE_STEPS = 5;
/** How many steps the flat front of a dead-end head is drawn across, so it follows the ground. */
export const HEAD_FRONT_STEPS = 8;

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
 * A surface is cosmetic (roads spec aspect 2), so it never changes the type's colour completely:
 * asphalt is the type's colour untouched, and the others are tints.
 */
export function roadColor(typeColorHex: string, surfaceId: string | undefined): readonly [number, number, number] {
  const base = hexToLinear(typeColorHex);
  const surface = surfaceById(surfaceId);
  if (surface.mix <= 0) return base;
  const tint = hexToLinear(surface.color);
  const mix = Math.max(0, Math.min(1, surface.mix));
  return [
    base[0] + (tint[0] - base[0]) * mix,
    base[1] + (tint[1] - base[1]) * mix,
    base[2] + (tint[2] - base[2]) * mix,
  ];
}

/**
 * The paint one road type gets from its own data: two edge lines, footpath bands on a type whose
 * marks ask for a sidewalk, and one interior line per pair of lanes — a median band where the type
 * has a median, a dashed line everywhere else. A walking street (lanes 0) gets no paint at all.
 */
export function markingLines(type: RoadType, halfWidthMeters: number): RoadMarkLine[] {
  const marks = ROAD_LOOK.markings;
  const lines: RoadMarkLine[] = [];
  if (type.lanes <= 0) return lines;
  const edgeOffset = halfWidthMeters - marks.edgeInsetMeters / 2;
  lines.push({ offsetMeters: -edgeOffset, kind: 'edge', widthMeters: marks.edgeWidthMeters });
  lines.push({ offsetMeters: edgeOffset, kind: 'edge', widthMeters: marks.edgeWidthMeters });
  if (type.icon.marks.includes('sidewalk')) {
    const walkOffset = halfWidthMeters - marks.edgeInsetMeters - marks.walkWidthMeters / 2;
    if (walkOffset > 0) {
      lines.push({ offsetMeters: -walkOffset, kind: 'walk', widthMeters: marks.walkWidthMeters });
      lines.push({ offsetMeters: walkOffset, kind: 'walk', widthMeters: marks.walkWidthMeters });
    }
  }
  if (type.lanes >= 2) {
    const median = type.icon.marks.includes('median');
    for (let lane = 1; lane < type.lanes; lane += 1) {
      const offset = -halfWidthMeters + (halfWidthMeters * 2 * lane) / type.lanes;
      const isCentre = Math.abs(offset) < 0.01;
      lines.push({
        offsetMeters: offset,
        kind: isCentre && median ? 'median' : 'dash',
        widthMeters: isCentre && median ? marks.medianWidthMeters : marks.widthMeters,
      });
    }
  }
  return lines;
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

/** A point of a dead-end head's outline, in map metres. */
export interface HeadOutlinePoint {
  x: number;
  z: number;
}

/**
 * The outline of one ring of a dead end's turning head, drawn at `radius` from the road's line.
 *
 * A dead end opens into a kerbed pad: it flares out from the road's own half width at `backMeters`
 * behind the end to `radius` at the end itself, then runs straight on for `noseMeters` and closes
 * with a square front (owner asked for square corners, 2026-11-16). The outline only ever goes round
 * the outside of the road, never across it, so it can never close a road off from the network behind
 * it.
 *
 * `dirX`/`dirZ` is the direction the road runs as it leaves the dead end (a unit vector), so the
 * head grows out past the end. Every ring of the head (kerb, paving, asphalt, edge line) uses the
 * same function at its own radius, which keeps the bands exactly as wide as their data says.
 */
export function turningHeadOutline(
  x: number,
  z: number,
  dirX: number,
  dirZ: number,
  halfWidthMeters: number,
  radius: number,
  backMeters: number,
  noseMeters: number,
): HeadOutlinePoint[] {
  // Across the road: the left-hand normal of the direction it leaves on.
  const nx = -dirZ;
  const nz = dirX;
  const back = Math.max(0, backMeters);
  const nose = Math.max(0, noseMeters);
  const widen = (t: number) => halfWidthMeters + (radius - halfWidthMeters) * t;
  const at = (s: number, w: number) => ({ x: x + dirX * s + nx * w, z: z + dirZ * s + nz * w });
  const points: HeadOutlinePoint[] = [];
  // One side: from the road's own edge, back where the flare starts, up to the end point.
  for (let i = 0; i <= HEAD_FLARE_STEPS; i += 1) {
    const t = i / HEAD_FLARE_STEPS;
    points.push(at(-back * (1 - t), widen(t)));
  }
  // The square front: straight across the pad `noseMeters` past the end point. It is broken into
  // steps so the pad can follow rolling ground instead of cutting through a rise.
  for (let i = 0; i <= HEAD_FRONT_STEPS; i += 1) {
    points.push(at(nose, radius - (2 * radius * i) / HEAD_FRONT_STEPS));
  }
  // The other side, back to the road's edge.
  for (let i = HEAD_FLARE_STEPS; i >= 0; i -= 1) {
    const t = i / HEAD_FLARE_STEPS;
    points.push(at(-back * (1 - t), -widen(t)));
  }
  return points;
}

/**
 * Where lamps stand along one road: every `spacingMeters` from half a spacing in (so none sits on
 * the junction point itself), on one or both sides, `offsetMeters` in from the centre line.
 * Which of them may actually stand there (not in a junction, not over water) is
 * `lampSpotAllowed`.
 */
export function lampSpots(
  stations: Array<{ x: number; z: number }>,
  options: { spacingMeters: number; offsetMeters: number; sides: 'both' | 'left' | 'right' },
): LampSpot[] {
  let total = 0;
  for (let i = 1; i < stations.length; i += 1) total += Math.hypot(stations[i].x - stations[i - 1].x, stations[i].z - stations[i - 1].z);
  const spots: LampSpot[] = [];
  if (options.spacingMeters <= 0 || total < options.spacingMeters / 2) return spots;
  const sides: Array<-1 | 1> = options.sides === 'both' ? [-1, 1] : [options.sides === 'left' ? -1 : 1];
  for (let distance = options.spacingMeters / 2; distance <= total - options.spacingMeters / 4; distance += options.spacingMeters) {
    const at = alongStations(stations, distance);
    if (!at) continue;
    // Across the road: the normal of the road's own direction.
    const normalX = -at.dirZ;
    const normalZ = at.dirX;
    for (const side of sides) {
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
  for (const node of world.roads.nodes.values()) {
    const junction = world.roads.junctions.has(node.id) || world.roads.edgesAtNode(node.id).length >= 3;
    if (!junction) continue;
    if (Math.hypot(node.x - x, node.z - z) < junctionClearMeters) return false;
  }
  return true;
}
