import { describe, expect, it } from 'vitest';
import { edgePath } from '../engine/roadCurve';
import { junctionArms } from '../engine/junctionArms';
import { restoreRoads, roadType } from '../engine/roads';
import { taperMeters, taperShare } from '../engine/roadTaper';
import type { TerrainWorld } from '../engine/world';
import junctionsData from '../data/junctions.json';
import { flatWorld } from '../test/worlds';
import { hexToLinear, ROAD_LOOK } from './roadLook';
import { buildRoadMesh, insideBand } from './roadMesh';

/** Lamps and crosswalks where roads leave close together (the owner's city, 2026-12-30). */
type Pt = [number, number];
type Road = [string, Pt, Pt, Pt?];
function city(roads: Road[]): TerrainWorld {
  const world = flatWorld({ size: 128 });
  const nodes = new Map<string, { id: string; x: number; y: number; z: number }>();
  const at = ([x, z]: Pt) => {
    const key = `${x},${z}`;
    if (!nodes.has(key)) nodes.set(key, { id: `n${nodes.size}`, x, y: 0, z });
    return nodes.get(key)!.id;
  };
  const edges = roads.map(([typeId, a, b, mid], i) => ({
    id: `e${i}`, from: at(a), to: at(b), typeId, curve: mid ? { cx: mid[0], cz: mid[1] } : null, profile: 'follow', levels: [], structure: null, surface: 'asphalt', sideL: 'auto', sideR: 'auto', builtDay: 1,
  }));
  restoreRoads(world, { nodes: [...nodes.values()], edges, junctions: [], nextNode: 999, nextEdge: 999 } as unknown as Parameters<typeof restoreRoads>[1]);
  return world;
}
/** The owner's own junction, in metres. */
const OWNERS: Road[] = [
  ['fourLane', [308, 884], [348, 884]], ['fourLane', [348, 884], [364, 884]], ['street', [364, 884], [396, 884]], ['street', [348, 884], [348, 908]],
  ['street', [348, 884], [356.6, 898.9]], ['street', [356.6, 898.9], [357.9, 908.8], [358.25, 903.74]], ['street', [357.9, 908.8], [356, 916]],
];
/** A street leaving a road of this type at an angle, beside a square one. */
const tight = (wide: string, degrees: number): Road[] => {
  const turn = (degrees * Math.PI) / 180;
  return [[wide, [300, 404], [404, 404]], [wide, [404, 404], [500, 404]], ['street', [404, 404], [404, 480]], ['street', [404, 404], [404 + Math.sin(turn) * 90, 404 + Math.cos(turn) * 90]]];
};
const bandsOf = (world: TerrainWorld) =>
  [...world.roads.edges.values()].map((edge) => {
    const [a, b] = [world.roads.nodes.get(edge.from)!, world.roads.nodes.get(edge.to)!];
    const wide = roadType(edge.typeId)!.widthCells;
    return { edge, half: wide * 4, path: edgePath(a, b, edge.curve ? { x: edge.curve.cx, z: edge.curve.cz } : null, wide, 3) };
  });
function points(world: TerrainWorld, rgb: readonly number[]): Pt[] {
  const mesh = buildRoadMesh(world, 'low');
  const half = world.areaMeters / 2;
  const out: Pt[] = [];
  for (let i = 0; i < mesh.positions.length; i += 3) if ([0, 1, 2].every((k) => Math.abs(mesh.colors[i + k] - rgb[k]) < 1e-4)) out.push([mesh.positions[i] + half, mesh.positions[i + 2] + half]);
  return out;
}
/** A lamp stands at a road's edge; further in than its pavement is on the asphalt. */
const lampsOnRoad = (world: TerrainWorld) => {
  const bands = bandsOf(world);
  return points(world, hexToLinear(ROAD_LOOK.lamp.color)).filter(([x, z]) => bands.some((band) => insideBand(x, z, band.path, band.half - 0.6)));
};
const CITIES: Array<[string, Road[]]> = [
  ["the owner's junction", OWNERS],
  ...['street', 'fourLane', 'avenue', 'boulevard'].flatMap((wide) => [20, 30, 45, 60].map((degrees): [string, Road[]] => [`${wide}, a street at ${degrees} degrees`, tight(wide, degrees)])),
];

describe('tight junctions', () => {
  it.each(CITIES)('no lamp stands on the asphalt: %s', (_, roads) => {
    const world = city(roads);
    expect(points(world, hexToLinear(ROAD_LOOK.lamp.color)).length).toBeGreaterThan(0);
    expect(lampsOnRoad(world)).toEqual([]);
  });

  it.each([16, 24, 32, 48])('a crosswalk stays between the kerbs where a wide road of %d m narrows', (length) => {
    for (const way of [1, -1]) {
      for (const wide of ['fourLane', 'avenue', 'boulevard']) {
        const end = 404 + way * length;
        const world = city([[wide, [404 - way * 80, 404], [404, 404]], [wide, [404, 404], [end, 404]], ['street', [end, 404], [end + way * 40, 404]], ['street', [404, 404], [404, 470]]]);
        const arm = junctionArms(world, [...world.roads.nodes.values()].find((n) => n.x === 404 && n.z === 404)!.id).find((item) => item.edge.id === 'e1')!;
        const meters = taperMeters(world, arm.edge, arm.edge.to);
        expect(meters).toBeGreaterThan(0);
        const bars = points(world, hexToLinear(junctionsData.crosswalk.color)).filter(([x, z]) => (x - 404) * way > arm.band!.start - 0.1 && (x - 404) * way < arm.band!.end + 0.1 && z > 400 && z < 416);
        expect(bars.length).toBeGreaterThan(8);
        for (const [x, z] of bars) {
          const kerb = 416 - 8 * taperShare(meters, Math.abs(end - x)) - 0.9;
          expect(z, `${wide} ${way} at ${x}`).toBeLessThan(kerb);
          expect(z).toBeGreaterThan(400.5);
        }
      }
    }
  });
});
