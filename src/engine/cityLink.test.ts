import { describe, expect, it } from 'vitest';
import { CommandBus } from './commands';
import { linkedEdgeIds, roadTilesLinkToCity } from './cityLink';
import { planRoundabout, roundaboutCommand } from './junctions';
import { buildWorldSync } from './mapBuilder';
import { MAPS } from './mapGen';
import {
  bulldozeRoadCommand,
  planRoad,
  planRoadBulldozeBox,
  restoreRoads,
  roadCommand,
  roadType,
  saveRoads,
  STARTING_ROAD,
  type RoadPlan,
} from './roads';
import { CELL_METERS, startMoneyWithBonus, type TerrainWorld, type TileCoord } from './world';

const OPTIONS = { money: null, mode: 'sandbox' as const, residents: 0, day: 1 };

function city(mapId: string, size = 128, mode: 'classic' | 'sandbox' = 'classic'): TerrainWorld {
  return buildWorldSync({
    mapId,
    size,
    cityName: 'Link test',
    styleId: 'american-hometown',
    mode,
    difficulty: 'casual',
    startYear: 1950,
  });
}

/** The cell a node stands on. */
function cellOf(_world: TerrainWorld, x: number, z: number): TileCoord {
  return { x: Math.floor(x / CELL_METERS), z: Math.floor(z / CELL_METERS) };
}

function cellOfIndex(world: TerrainWorld, index: number): TileCoord {
  return { x: index % world.size, z: Math.floor(index / world.size) };
}

function build(world: TerrainWorld, plan: RoadPlan): void {
  expect(plan.allowed, plan.reasonKey ?? '').toBe(true);
  new CommandBus().execute(roadCommand(world, plan)!);
}

/** The starting road: the one edge with a node on the map's outer ring. */
function startingEdge(world: TerrainWorld) {
  return [...world.roads.edges.values()].find((edge) => {
    const from = world.roads.nodes.get(edge.from)!;
    const to = world.roads.nodes.get(edge.to)!;
    const ring = (node: { x: number; z: number }) => {
      const cell = cellOf(world, node.x, node.z);
      return cell.x === 0 || cell.z === 0 || cell.x === world.size - 1 || cell.z === world.size - 1;
    };
    return ring(from) || ring(to);
  });
}

const VARIANTS = MAPS.flatMap((map) => map.sizes.map((size) => ({ mapId: map.id, size })));

describe('a new city starts linked to the map edge (C-2.6)', () => {
  it('gives every map at every size one road from its entrance to the start cell', () => {
    for (const { mapId, size } of VARIANTS) {
      const world = city(mapId, size);
      const edge = startingEdge(world);
      expect(edge, `${mapId} at ${size}`).toBeTruthy();
      // One ordinary road of the data's own type, nothing special stored on it.
      expect(edge!.typeId).toBe(STARTING_ROAD.typeId);
      expect(roadType(edge!.typeId)).toBeTruthy();
      // It ends at the start cell, where the player's first road will join it.
      const ends = [world.roads.nodes.get(edge!.from)!, world.roads.nodes.get(edge!.to)!];
      const atStart = ends.some((node) => {
        const cell = cellOf(world, node.x, node.z);
        return cell.x === world.start.x && cell.z === world.start.z;
      });
      expect(atStart, `${mapId} at ${size} reaches the start cell`).toBe(true);
      // Linked from day one, read from the live graph.
      expect(linkedEdgeIds(world).has(edge!.id)).toBe(true);
      // The road claims its cells, so terrain tools leave it alone like any other road.
      expect(edge!.cells.length).toBeGreaterThan(0);
      for (const index of edge!.cells) expect(world.roadCells.has(index)).toBe(true);
    }
  });

  it('costs the player nothing', () => {
    for (const mapId of MAPS.map((map) => map.id)) {
      const world = city(mapId);
      expect(world.treasury, mapId).toBe(startMoneyWithBonus(world.meta.mode, world.meta.startBonus ?? 0));
    }
  });

  it('is part of the city, not an undo step', () => {
    const world = city('green-valley');
    const bus = new CommandBus();
    // Nothing was recorded: the starting road is the map's, not the player's action.
    expect(bus.canUndo()).toBe(false);
    expect(world.roads.edges.size).toBeGreaterThan(0);
  });

  it('loads back linked, without a second starting road', () => {
    const world = city('tea-slopes');
    const saved = saveRoads(world);
    const edgesBefore = world.roads.edges.size;
    const reloaded = city('tea-slopes');
    restoreRoads(reloaded, saved);
    expect(reloaded.roads.edges.size).toBe(edgesBefore);
    const edge = startingEdge(reloaded);
    expect(edge).toBeTruthy();
    expect(linkedEdgeIds(reloaded).has(edge!.id)).toBe(true);
  });
});

describe('the "not linked to the city" warning (C-2.6)', () => {
  it('warns about a road drawn far from the network, and still lets it build', () => {
    const world = city('green-valley');
    const far = { x: world.start.x + 14, z: world.start.z + 10 };
    const plan = planRoad(world, 'street', far, { x: far.x + 3, z: far.z }, OPTIONS);
    expect(plan.allowed, plan.reasonKey ?? '').toBe(true);
    expect(roadTilesLinkToCity(world, plan.tiles)).toBe(false);
    build(world, plan);
    expect(world.roads.edges.size).toBeGreaterThan(1);
  });

  it('drops the warning as soon as the road joins the network', () => {
    const world = city('green-valley');
    const start = world.start;
    const joined = planRoad(world, 'street', start, { x: start.x + 4, z: start.z }, OPTIONS);
    expect(joined.allowed, joined.reasonKey ?? '').toBe(true);
    expect(roadTilesLinkToCity(world, joined.tiles)).toBe(true);
  });

  it('clears the warning once the joined road is on the map', () => {
    const world = city('green-valley');
    const start = world.start;
    build(world, planRoad(world, 'street', start, { x: start.x + 4, z: start.z }, OPTIONS));
    // A second road drawn off the first one is linked too, through the node they share.
    const branch = planRoad(world, 'street', { x: start.x + 4, z: start.z }, { x: start.x + 4, z: start.z + 4 }, OPTIONS);
    expect(branch.allowed, branch.reasonKey ?? '').toBe(true);
    expect(roadTilesLinkToCity(world, branch.tiles)).toBe(true);
  });

  it('unlinks the rest once the only link to the edge is bulldozed', () => {
    const world = city('green-valley');
    const start = world.start;
    const edge = startingEdge(world)!;
    // A road joined to the starting road, a few cells away from the edge.
    build(world, planRoad(world, 'street', start, { x: start.x + 5, z: start.z }, OPTIONS));
    const nearby = planRoad(world, 'street', { x: start.x + 5, z: start.z }, { x: start.x + 5, z: start.z + 4 }, OPTIONS);
    expect(roadTilesLinkToCity(world, nearby.tiles)).toBe(true);

    // Bulldoze only the road to the edge.
    const cells = edge.cells.map((index) => cellOfIndex(world, index));
    const box = {
      minX: Math.min(...cells.map((cell) => cell.x)),
      maxX: Math.max(...cells.map((cell) => cell.x)),
      minZ: Math.min(...cells.map((cell) => cell.z)),
      maxZ: Math.max(...cells.map((cell) => cell.z)),
    };
    const plan = planRoadBulldozeBox(world, box, { mode: 'sandbox', day: 1 });
    expect(plan.allowed, plan.reasonKey ?? '').toBe(true);
    new CommandBus().execute(bulldozeRoadCommand(world, plan)!);
    // The road near the start is still there, but nothing of it reaches the map edge any more.
    expect(world.roads.edges.size).toBeGreaterThan(0);
    const later = planRoad(world, 'street', { x: start.x + 5, z: start.z }, { x: start.x + 5, z: start.z + 4 }, OPTIONS);
    expect(roadTilesLinkToCity(world, later.tiles)).toBe(false);
  });

  it('does not warn just beside a linked road, where a new road would snap into it', () => {
    // Owner play-test, 2026-11-16: the pill warned while hovering the cell next to the starting
    // road, though a road started there joins it. Before a drag the shape is unknown, so the pill
    // looks one cell around the pointer; while dragging it uses the plan's own tiles.
    const world = city('green-valley');
    const edge = startingEdge(world)!;
    const roadCell = cellOfIndex(world, edge.cells[Math.floor(edge.cells.length / 2)]);
    const beside = [
      { x: roadCell.x + 1, z: roadCell.z },
      { x: roadCell.x - 1, z: roadCell.z },
      { x: roadCell.x, z: roadCell.z + 1 },
      { x: roadCell.x, z: roadCell.z - 1 },
    ].find((cell) => world.inBounds(cell.x, cell.z) && !world.roadCells.has(world.cellIndex(cell.x, cell.z)));
    expect(beside).toBeTruthy();
    if (!beside) return;
    expect(roadTilesLinkToCity(world, [beside], 1)).toBe(true);
    // With the exact tiles (the drag case) that same single cell is not linked yet.
    expect(roadTilesLinkToCity(world, [beside], 0)).toBe(false);
  });

  it('keeps the link through a roundabout', () => {
    const world = city('green-valley');
    const start = world.start;
    // Three arms at the start node: the starting road, one east and one south.
    build(world, planRoad(world, 'street', start, { x: start.x + 5, z: start.z }, OPTIONS));
    build(world, planRoad(world, 'street', start, { x: start.x, z: start.z + 5 }, OPTIONS));
    const nodeId = [...world.roads.nodes.values()].find((node) => {
      const cell = cellOf(world, node.x, node.z);
      return cell.x === start.x && cell.z === start.z;
    })!.id;
    const plan = planRoundabout(world, nodeId, 'small', 'grass', { money: null, mode: 'sandbox', residents: 0, day: 1 });
    expect(plan.allowed, plan.reasonKey ?? '').toBe(true);
    new CommandBus().execute(roundaboutCommand(world, plan)!);
    expect(world.roads.junctions.has(nodeId)).toBe(true);
    // A road off the eastern arm is still linked: every arm of a roundabout meets at its node.
    const off = planRoad(world, 'street', { x: start.x + 5, z: start.z }, { x: start.x + 5, z: start.z + 4 }, OPTIONS);
    expect(off.allowed, off.reasonKey ?? '').toBe(true);
    expect(roadTilesLinkToCity(world, off.tiles)).toBe(true);
  });
});
