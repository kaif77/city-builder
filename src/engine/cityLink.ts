import { CELL_METERS, type TerrainWorld, type TileCoord } from './world';
import { planRoad, STARTING_ROAD, type RoadPlan } from './roads';

/**
 * The city link (C-2.6, owner decision 2026-11-15 "Q5" and its 2026-11-16 follow-up).
 *
 * A road is LINKED when it can be walked, through the road graph, to a road that reaches the map's
 * edge — where a road comes in from outside. Nothing about that is stored: the answer is read from
 * the live graph every time, so bulldozing the only link unlinks the roads beyond it, and a loaded
 * save answers exactly as the city it was saved from did.
 *
 * The map's road entrance (`edgeConnections` kind `road`) is the anchor. It says WHICH edge the
 * road comes in on; the starting road leaves it on the start cell's own row (or column), so the
 * first thing a player sees is one straight run from the edge into their new city.
 */

/** A node stands on the map's outer ring of cells, where a road leaves the map. */
function onBorder(world: TerrainWorld, x: number, z: number): boolean {
  return x <= 0 || z <= 0 || x >= world.size - 1 || z >= world.size - 1;
}

function borderNode(world: TerrainWorld, x: number, z: number): boolean {
  return onBorder(world, Math.floor(x / CELL_METERS), Math.floor(z / CELL_METERS));
}

/**
 * Ids of every road joined to the map edge, following junctions and roundabouts (all their arms
 * meet at one node). Built from the live graph in one pass, so it is cheap enough to ask per frame.
 */
export function linkedEdgeIds(world: TerrainWorld): Set<string> {
  const byNode = new Map<string, string[]>();
  const linked = new Set<string>();
  const queue: string[] = [];
  for (const edge of world.roads.edges.values()) {
    for (const nodeId of [edge.from, edge.to]) {
      const list = byNode.get(nodeId);
      if (list) list.push(edge.id);
      else byNode.set(nodeId, [edge.id]);
    }
    const from = world.roads.nodes.get(edge.from);
    const to = world.roads.nodes.get(edge.to);
    const touchesEdge = (from ? borderNode(world, from.x, from.z) : false) || (to ? borderNode(world, to.x, to.z) : false);
    if (touchesEdge) {
      linked.add(edge.id);
      queue.push(edge.id);
    }
  }
  while (queue.length > 0) {
    const edge = world.roads.edges.get(queue.pop() as string);
    if (!edge) continue;
    for (const nodeId of [edge.from, edge.to]) {
      for (const nextId of byNode.get(nodeId) ?? []) {
        if (linked.has(nextId)) continue;
        linked.add(nextId);
        queue.push(nextId);
      }
    }
  }
  return linked;
}

/**
 * Would a road claiming these cells join the linked network? It joins by touching a linked road —
 * its node at a junction, its end snapped into one, or its band shared with one. A city with no
 * linked road at all has nothing to link to, so it never warns.
 *
 * `reachCells` widens the look by that many cells around each tile. It is used BEFORE a drag, when
 * the shape is not known yet: a road started beside a linked road snaps into it as soon as it is
 * drawn, so the pill must not warn there (owner play-test, 2026-11-16). While dragging, the plan's
 * own tiles are exact and the reach stays 0.
 */
export function roadTilesLinkToCity(world: TerrainWorld, tiles: TileCoord[], reachCells = 0): boolean {
  const linked = linkedEdgeIds(world);
  // An empty city has nothing to link to yet; a city whose only roads never reach the map edge is
  // exactly what the warning is for.
  if (world.roads.edges.size === 0) return true;
  for (const tile of tiles) {
    for (let dz = -reachCells; dz <= reachCells; dz += 1) {
      for (let dx = -reachCells; dx <= reachCells; dx += 1) {
        const x = tile.x + dx;
        const z = tile.z + dz;
        if (!world.inBounds(x, z)) continue;
        for (const edgeId of world.roads.edgesAtCell(world.cellIndex(x, z))) {
          if (linked.has(edgeId)) return true;
        }
      }
    }
  }
  return false;
}

/** The cells a road would leave the map from: one per road entrance, on the start cell's row. */
function entranceCells(world: TerrainWorld, start: TileCoord): TileCoord[] {
  const cells: TileCoord[] = [];
  const last = world.size - 1;
  for (const connection of world.edgeConnections) {
    if (connection.kind !== 'road') continue;
    if (connection.x <= 0) cells.push({ x: 0, z: start.z });
    else if (connection.x >= last) cells.push({ x: last, z: start.z });
    else if (connection.z <= 0) cells.push({ x: start.x, z: 0 });
    else cells.push({ x: start.x, z: last });
  }
  return cells;
}

/**
 * Every edge this city could be entered from, the map's own road entrance first and then the rest
 * nearest first. A map's named entrance can be cut off by a cliff or a lake wide enough that no
 * bridge fits (tea-slopes, twin-lakes and coral-bay all have one); a city that starts unlinked would
 * then be stuck with the warning for ever, so the road comes in on the nearest edge it can.
 */
function candidateCells(world: TerrainWorld, start: TileCoord): TileCoord[] {
  const last = world.size - 1;
  const ring: TileCoord[] = [
    { x: 0, z: start.z },
    { x: last, z: start.z },
    { x: start.x, z: 0 },
    { x: start.x, z: last },
  ];
  const distance = (cell: TileCoord) => Math.hypot(cell.x - start.x, cell.z - start.z);
  const ordered = ring.sort((a, b) => distance(a) - distance(b));
  const seen = new Set<string>();
  const cells: TileCoord[] = [];
  for (const cell of [...entranceCells(world, start), ...ordered]) {
    const key = `${cell.x},${cell.z}`;
    if (seen.has(key)) continue;
    seen.add(key);
    cells.push(cell);
  }
  return cells;
}

/**
 * Build the road a new city starts with: one ordinary edge from the map's road entrance to the
 * start cell. It costs nothing and is not an undo step — it is part of the city, not a player's
 * action. The run follows the ground like any road, is bridged over water like any road and may
 * use the steep override, so a map with a river between the edge and the start still opens linked.
 */
export function addStartingRoad(world: TerrainWorld): RoadPlan | null {
  const start: TileCoord = { x: world.start.x, z: world.start.z };
  for (const from of candidateCells(world, start)) {
    if (from.x === start.x && from.z === start.z) continue;
    const plan = planRoad(
      world,
      STARTING_ROAD.typeId,
      from,
      start,
      { money: null, mode: 'sandbox', residents: world.population, day: 1 },
      null,
      { steepOverride: true },
    );
    if (!plan.allowed || !plan.change) continue;
    world.roads.apply(plan.change);
    // The trees under it go with it, exactly as they would for a road the player drew.
    if (plan.trees.length > 0) {
      const gone = new Set(plan.trees);
      const kept = world.trees.filter((tree) => !gone.has(tree));
      world.trees.length = 0;
      world.trees.push(...kept);
    }
    return plan;
  }
  return null;
}
