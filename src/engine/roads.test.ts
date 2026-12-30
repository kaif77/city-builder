import { describe, expect, it } from 'vitest';
import { flatWorld, scenery } from '../test/worlds';
import { CommandBus } from './commands';
import { previewForTool } from './preview';
import {
  ROAD_MARKS,
  cheapestRoadStart,
  roadType,
  type RoadType,
  ROAD_RULES,
  ROAD_TYPES,
  cornerTile,
  gradeAlong,
  lineCells,
  planRoad,
  planRoadShape,
  planRoadStart,
  restoreRoads,
  roadCommand,
  saveRoads,
  segmentCells,
  slopeCostMult,
  snapAngleTile,
  snapPoint,
  type RoadPlanOptions,
} from './roads';
import { TerrainEditor } from './terrainEditor';
import { MODES } from './wizard';

const OPTS: RoadPlanOptions = { money: 100000, mode: 'classic', residents: 20000, day: 1 };

function build(world: ReturnType<typeof flatWorld>, type: string, a: [number, number], b: [number, number], options = OPTS) {
  const plan = planRoad(world, type, { x: a[0], z: a[1] }, { x: b[0], z: b[1] }, options);
  const command = roadCommand(world, plan);
  if (!command) throw new Error(`not allowed: ${plan.reasonKey}`);
  const bus = new CommandBus();
  bus.execute(command);
  return { plan, bus };
}

describe('road catalogue (data file)', () => {
  it('has every approved type with numbers from roads.json', () => {
    expect(ROAD_TYPES.map((type) => type.id)).toEqual([
      'street', 'oneWay1', 'oneWay2', 'pedestrian', 'curbParking', 'curbTrees', 'mainStreet',
      'boulevard', 'fourLane', 'avenue', 'highway', 'ramp',
    ]);
    const street = ROAD_TYPES[0];
    expect(street).toMatchObject({ lanes: 2, costPerTile: 65, upkeepPerTile: 0.5, maxGradePercent: 10, minRadiusMeters: 12, widthCells: 1 });
    const highway = ROAD_TYPES.find((type) => type.id === 'highway');
    expect(highway).toMatchObject({ costPerTile: 295, maxGradePercent: 6, minRadiusMeters: 120, unlockResidents: 10000, widthCells: 2 });
    expect(ROAD_RULES.snap.endMeters).toBe(6);
    expect(ROAD_RULES.minLengthMeters).toBe(8);
  });

  it('every type has icon data from the allowed set, and groups only in Streets', () => {
    for (const type of ROAD_TYPES) {
      expect(['asphalt', 'paving'], type.id).toContain(type.icon.surface);
      for (const mark of type.icon.marks) expect(ROAD_MARKS, `${type.id} ${mark}`).toContain(mark);
      if (type.tab === 'streets') expect(['twoWay', 'oneWay', 'people'], type.id).toContain(type.group);
      else expect(type.group, type.id).toBeUndefined();
      expect(type.icon.surface === 'paving', type.id).toBe(type.lanes === 0);
    }
  });

  it('wide types claim 2 cells and narrow types 1 (owner Q1 = b)', () => {
    for (const type of ROAD_TYPES) {
      const wide = ['boulevard', 'fourLane', 'avenue', 'highway'].includes(type.id);
      expect(type.widthCells, type.id).toBe(wide ? 2 : 1);
    }
  });
});

describe('road cells on the grid', () => {
  it('a narrow straight road claims one row of cells', () => {
    const { cells, outside } = segmentCells(32, 12, 20, 52, 20, 1);
    expect(outside).toBe(false);
    expect(cells.map((c) => `${c.x},${c.z}`)).toEqual(['1,2', '2,2', '3,2', '4,2', '5,2', '6,2']);
  });

  it('a wide road claims two rows, the same whichever way it was drawn', () => {
    const a = segmentCells(32, 12, 20, 52, 20, 2).cells;
    const b = segmentCells(32, 52, 20, 12, 20, 2).cells;
    expect(new Set(a.map((c) => c.z))).toEqual(new Set([2, 3]));
    expect(a).toEqual(b);
  });

  it('a diagonal road stays joined edge to edge', () => {
    const { cells } = segmentCells(32, 12, 12, 76, 76, 1);
    const key = new Set(cells.map((c) => `${c.x},${c.z}`));
    for (const cell of cells.slice(1)) {
      const touches = [`${cell.x - 1},${cell.z}`, `${cell.x},${cell.z - 1}`].some((k) => key.has(k));
      expect(touches).toBe(true);
    }
  });
});

describe('drawing a straight road', () => {
  it('builds a road, charges the cost and locks the ground (R: Preview -> Built)', () => {
    const world = flatWorld({ size: 32 });
    const before = world.treasury as number;
    const plan = planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS);
    expect(plan.allowed).toBe(true);
    expect(plan.lengthMeters).toBe(64);
    // 8 tiles of 65, flat ground, grass multiplier 1, classic mode.
    expect(plan.cost).toBeCloseTo(520, 2);
    const { bus } = build(world, 'street', [2, 5], [10, 5]);
    expect(world.treasury).toBeCloseTo(before - 520, 2);
    expect(world.roads.edges.size).toBe(1);
    expect(world.roads.nodes.size).toBe(2);
    for (const cell of plan.tiles) expect(world.roadCells.has(world.cellIndex(cell.x, cell.z))).toBe(true);
    expect(bus.undoCount).toBe(1);
  });

  it('terrain tools cannot move ground under a road (R-V22) and a canal cannot cut it (R-V23)', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 8], [10, 8]);
    const bus = new CommandBus();
    const editor = new TerrainEditor(world, bus);
    const options = { brushKey: 'M', strength: 50, soft: false };
    const preview = editor.preview({ x: 5, z: 8 }, 'lower', options);
    // P2-B-06: a brush centred on a road is red, with the reason.
    expect(preview).toMatchObject({ allowed: false, reasonKey: 'msg.terrain.heldBy' });
    expect(String(preview.reasonVars?.list)).toContain('road');
    const before = world.cellHeight(5, 8);
    editor.begin('lower', { x: 5, z: 8 }, options);
    editor.tick({ x: 5, z: 8 }, 1, false);
    editor.finish();
    expect(world.cellHeight(5, 8)).toBe(before);
    const canal = editor.preview({ x: 5, z: 14 }, 'canal', options, { x: 5, z: 2 });
    expect(canal).toMatchObject({ allowed: false, reasonKey: 'msg.terrain.canalRoad' });
  });

  it('undo gives the money back exactly and frees the cells; redo builds it again', () => {
    const world = flatWorld({ size: 32 });
    const before = world.treasury as number;
    const { plan, bus } = build(world, 'avenue', [2, 5], [12, 5]);
    expect(world.treasury).toBeLessThan(before);
    expect(bus.undo().ok).toBe(true);
    expect(world.treasury).toBe(before);
    expect(world.roads.edges.size).toBe(0);
    expect(world.roadCells.size).toBe(0);
    expect(bus.redo().ok).toBe(true);
    expect(world.treasury).toBeCloseTo(before - plan.cost, 2);
    expect(world.roads.edges.size).toBe(1);
    expect(world.roadCells.size).toBeGreaterThan(0);
  });

  it('refuses a road under 8 m with msg.roads.tooShort (R-V07)', () => {
    const world = flatWorld({ size: 32 });
    const plan = planRoad(world, 'street', { x: 4, z: 4 }, { x: 4, z: 4 }, OPTS);
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.roads.tooShort' });
  });

  it('a one-tile step (exactly 8 m) is long enough', () => {
    const world = flatWorld({ size: 32 });
    const plan = planRoad(world, 'street', { x: 4, z: 4 }, { x: 5, z: 4 }, OPTS);
    expect(plan.allowed).toBe(true);
  });

  it('refuses a road through scenery and names it (R-V05)', () => {
    const world = flatWorld({ size: 32, scenery: [scenery('stoneBarn', 6, 5)] });
    const plan = planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS);
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.place.blocked', reasonVars: { name: 'scenery.stoneBarn' } });
  });

  it('says "and n more" when several things are in the way (R-V04)', () => {
    const world = flatWorld({ size: 32, scenery: [scenery('stoneBarn', 5, 5), scenery('oldWell', 8, 5)] });
    const plan = planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS);
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.place.blockedMore', reasonVars: { n: 1 } });
  });

  it('refuses a protected building with msg.place.protected (R-V14)', () => {
    const world = flatWorld({ size: 32 });
    world.addBuildingCell(6, 5, 'scenery.watchtower', 'tower', true);
    const plan = planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS);
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.place.protected' });
  });

  it('builds a bridge over water instead of refusing (C-2.4)', () => {
    const world = flatWorld({ size: 32, water: [{ x: 6, z: 5 }] });
    const plan = planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS);
    expect(plan.allowed).toBe(true);
    expect(plan.structure).toBe('bridge');
    // Water level 9.5 m plus the 6 m clearance from structures.json.
    expect(plan.deckMeters).toBeCloseTo(15.5, 1);
    // 8 tiles at 65 Coins, plus two more tile-prices on the one water tile (bridge multiplier 3).
    expect(plan.cost).toBe(650);
  });

  it('refuses a wide road whose second row hits a building', () => {
    const world = flatWorld({ size: 32 });
    world.addBuildingCell(6, 6, 'map.blocker.building', 'b1');
    const plan = planRoad(world, 'avenue', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS);
    expect(plan.allowed).toBe(false);
    expect(plan.reasonKey).toBe('msg.place.blocked');
  });

  it('refuses a road that runs off the map (R-V10)', () => {
    const world = flatWorld({ size: 32 });
    const wide = planRoad(world, 'avenue', { x: 2, z: 31 }, { x: 10, z: 31 }, OPTS);
    expect(wide).toMatchObject({ allowed: false, reasonKey: 'msg.place.outOfBounds' });
    const gone = planRoad(world, 'street', { x: 2, z: 5 }, { x: 40, z: 5 }, OPTS);
    expect(gone).toMatchObject({ allowed: false, reasonKey: 'msg.place.outOfBounds' });
  });

  it('refuses when money is short and allows exactly enough (R-V11, R-V12)', () => {
    const world = flatWorld({ size: 32 });
    const short = planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, { ...OPTS, money: 519.99 });
    expect(short).toMatchObject({ allowed: false, reasonKey: 'msg.money.notEnough', reasonVars: { cost: 520 } });
    const exact = planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, { ...OPTS, money: 520 });
    expect(exact.allowed).toBe(true);
    world.treasury = 520;
    const command = roadCommand(world, exact);
    command?.do();
    expect(world.treasury).toBe(0);
  });

  it('Sandbox charges nothing (R-V24); Tough costs 1.25x (R-V25)', () => {
    const world = flatWorld({ size: 32, mode: 'sandbox' });
    expect(planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, { ...OPTS, mode: 'sandbox', money: null }).cost).toBe(0);
    const tough = planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, { ...OPTS, mode: 'tough' });
    expect(tough.cost).toBeCloseTo(650, 2);
  });

  it('refuses a locked type below its population, unlocks it in Sandbox (R-V13)', () => {
    const world = flatWorld({ size: 32 });
    const locked = planRoad(world, 'highway', { x: 2, z: 5 }, { x: 10, z: 5 }, { ...OPTS, residents: 9999 });
    expect(locked).toMatchObject({ allowed: false, reasonKey: 'msg.lock.population', reasonVars: { n: 10000 } });
    expect(planRoad(world, 'highway', { x: 2, z: 5 }, { x: 10, z: 5 }, { ...OPTS, residents: 10000 }).allowed).toBe(true);
    expect(planRoad(world, 'highway', { x: 2, z: 5 }, { x: 10, z: 5 }, { ...OPTS, mode: 'sandbox', residents: 0 }).allowed).toBe(true);
  });
});

describe('grade (follow-terrain)', () => {
  function sloped(riseOverRun: number) {
    const world = flatWorld({ size: 32 });
    for (let z = 0; z <= 32; z += 1) {
      for (let x = 0; x <= 32; x += 1) world.setCornerHeight(x, z, 10 + x * 8 * riseOverRun);
    }
    return world;
  }

  it('measures the steepest stretch as a percentage', () => {
    expect(gradeAlong(sloped(0.05), 20, 20, 100, 20)).toBeCloseTo(5, 1);
    expect(gradeAlong(flatWorld({ size: 32 }), 20, 20, 100, 20)).toBe(0);
  });

  it('refuses a road steeper than the type allows (R-V01)', () => {
    const world = sloped(0.12);
    const plan = planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS);
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.roads.tooSteep' });
    expect(plan.gradePercent).toBeCloseTo(12, 0);
  });

  it('each type has its own limit: 9 % is fine for a street, too steep for a highway', () => {
    const world = sloped(0.09);
    expect(planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS).allowed).toBe(true);
    expect(planRoad(world, 'highway', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS).reasonKey).toBe('msg.roads.tooSteep');
  });

  it('steeper ground costs more (slope multiplier table)', () => {
    expect(slopeCostMult(0)).toBe(1);
    expect(slopeCostMult(5)).toBe(1.15);
    expect(slopeCostMult(8)).toBe(1.35);
    const flat = planRoad(flatWorld({ size: 32 }), 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS).cost;
    const hill = planRoad(sloped(0.05), 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS).cost;
    expect(hill).toBeCloseTo(flat * 1.15, 1);
  });
});

describe('snapping', () => {
  it('snaps to a road end, so two roads share one node', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 5], [10, 5]);
    const snap = snapPoint(world, { x: 10, z: 5 });
    expect(snap.kind).toBe('node');
    build(world, 'street', [10, 5], [10, 12]);
    expect(world.roads.nodes.size).toBe(3);
    expect(world.roads.edges.size).toBe(2);
  });

  it('a click next to a road end (on its width) still joins the end', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'avenue', [2, 5], [10, 5]);
    expect(snapPoint(world, { x: 10, z: 6 }).kind).toBe('node');
  });

  it('snaps to a road side and splits the road there', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 5], [14, 5]);
    expect(snapPoint(world, { x: 8, z: 5 }).kind).toBe('side');
    const { bus } = build(world, 'street', [8, 5], [8, 12]);
    expect(world.roads.edges.size).toBe(3);
    expect(world.roads.nodes.size).toBe(4);
    bus.undo();
    expect(world.roads.edges.size).toBe(1);
    expect(world.roads.nodes.size).toBe(2);
  });

  it('a road started on the empty cell beside a road end joins it (the 8 m cell beats the 6 m reach)', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 5], [8, 5]);
    // The next cell along is empty ground, and its centre is 8 m from the road end.
    expect(world.roads.edgesAtCell(world.cellIndex(9, 5))).toHaveLength(0);
    const snap = snapPoint(world, { x: 9, z: 5 });
    expect(snap.kind).toBe('node');
    expect(snap.x).toBe(68); // the centre of cell 8: (8 + 0.5) × 8 m
  });

  it('two cells away from a road end stays free ground', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 5], [8, 5]);
    expect(snapPoint(world, { x: 10, z: 5 }).kind).toBe('free');
  });

  it('filling a one-cell gap from the empty cell joins both roads into one chain', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 5], [8, 5]);   // road A ends at the centre of cell 8
    build(world, 'street', [10, 5], [16, 5]); // road B starts at the centre of cell 10
    expect(world.roads.edgesAtCell(world.cellIndex(9, 5))).toHaveLength(0);
    expect(world.roads.edges.size).toBe(2);

    // Dragging from the empty cell onto road B fills the gap and joins A as well.
    const { plan } = build(world, 'street', [9, 5], [10, 5]);
    expect(Math.round(plan.lengthMeters)).toBe(16);
    expect(world.roads.edges.size).toBe(3);
    expect(world.roads.nodes.size).toBe(4);
    expect(world.roadCells.has(world.cellIndex(9, 5))).toBe(true);

    // Walk the graph: all three pieces (and so both roads) are reachable from one end.
    const edges = [...world.roads.edges.values()];
    const byNode = new Map<string, string[]>();
    for (const edge of edges) {
      byNode.set(edge.from, [...(byNode.get(edge.from) ?? []), edge.to]);
      byNode.set(edge.to, [...(byNode.get(edge.to) ?? []), edge.from]);
    }
    const seen = new Set([edges[0].from]);
    const queue = [edges[0].from];
    while (queue.length > 0) {
      const id = queue.shift() as string;
      for (const next of byNode.get(id) ?? []) {
        if (seen.has(next)) continue;
        seen.add(next);
        queue.push(next);
      }
    }
    expect(seen.size).toBe(4);
  });

  it('free ground is not snapped', () => {
    const world = flatWorld({ size: 32 });
    expect(snapPoint(world, { x: 4, z: 4 })).toMatchObject({ kind: 'free', x: 36, z: 36 });
  });

  it('finishing the far half of a crossing completes the junction (C-2.3)', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 5], [20, 5]);
    build(world, 'street', [10, 5], [10, 12]);
    expect(world.roads.edges.size).toBe(3); // the road row split in two, plus the stub
    build(world, 'street', [10, 2], [10, 5]);
    expect(world.roads.edges.size).toBe(4); // the stub is finished: a full four-arm crossing
    const crossing = [...world.roads.nodes.values()].find((node) => world.roads.edgesAtNode(node.id).length === 4);
    expect(crossing).toBeDefined();
  });
});

describe('hover preview (green and red, before any click)', () => {
  const world = flatWorld({ size: 24, scenery: [scenery('stoneBarn', 6, 6)], water: [{ x: 17, z: 3 }] });
  world.addBuildingCell(6, 9, 'scenery.watchtower', 'tower', true);
  const opts = { roadType: 'street', money: 100000, mode: 'classic' as const, residents: 20000 };

  it('H-01 green square on free flat ground', () => {
    const result = previewForTool('road', { x: 2, z: 2 }, world, opts);
    expect(result).toMatchObject({ allowed: true, reasonKey: null, tiles: [{ x: 2, z: 2 }] });
  });

  it('H-02 red off the map; no tile gives red too', () => {
    expect(previewForTool('road', null, world, opts)).toMatchObject({ allowed: false, reasonKey: 'msg.place.outOfBounds' });
    expect(planRoadStart(world, 'street', { x: 99, z: 2 }, { money: 1, mode: 'classic', residents: 0, day: 1 }).reasonKey).toBe('msg.place.outOfBounds');
  });

  it('H-04 / H-05 red over scenery and protected buildings, with the name', () => {
    expect(previewForTool('road', { x: 6, z: 6 }, world, opts)).toMatchObject({
      allowed: false, reasonKey: 'msg.place.blocked', reasonVars: { name: 'scenery.stoneBarn' },
    });
    expect(previewForTool('road', { x: 6, z: 9 }, world, opts).reasonKey).toBe('msg.place.protected');
  });

  it('green over water, with the bridge price (C-2.4)', () => {
    const result = previewForTool('road', { x: 17, z: 3 }, world, opts);
    expect(result.allowed).toBe(true);
    expect(result.road?.structure).toBe('bridge');
    expect(result.road?.cost).toBe(195);
  });

  it('H-09 / H-10 money below the least a street can cost is red, exactly enough is green (P2-B-07: one number everywhere)', () => {
    // Least = 65 x cheapest ground (0.9) = 58.5 -> 59, the same for every tile, in the pill and the toast.
    expect(cheapestRoadStart(roadType('street') as RoadType, 'classic')).toBe(59);
    for (const tile of [{ x: 2, z: 2 }, { x: 9, z: 3 }]) {
      const red = previewForTool('road', tile, world, { ...opts, money: 58 });
      expect(red).toMatchObject({ allowed: false, reasonKey: 'msg.money.notEnough', reasonVars: { cost: 59 } });
    }
    expect(previewForTool('road', { x: 2, z: 2 }, world, { ...opts, money: 59 }).allowed).toBe(true);
  });

  it('H-11 locked type is red with the population needed', () => {
    const result = previewForTool('road', { x: 2, z: 2 }, world, { ...opts, roadType: 'avenue', residents: 100 });
    expect(result).toMatchObject({ allowed: false, reasonKey: 'msg.lock.population', reasonVars: { n: 4000 } });
  });

  it('H-13 Sandbox is green with a zero price', () => {
    const result = previewForTool('road', { x: 2, z: 2 }, world, { ...opts, mode: 'sandbox', money: null, residents: 0 });
    expect(result.allowed).toBe(true);
    expect(result.road?.cost).toBe(0);
  });

  it('H-20 while dragging: too short is red, a long clear drag is green with a price', () => {
    // P2-B-10: pressed but not moved is still the start square (green), not a "too short" error.
    const pressed = previewForTool('road', { x: 2, z: 2 }, world, { ...opts, dragStart: { x: 2, z: 2 } });
    expect(pressed).toMatchObject({ allowed: true, road: { dragging: false } });
    // A drag that ends inside the minimum length is still too short.
    const short = planRoad(world, 'street', { x: 2, z: 2 }, { x: 2, z: 2 }, { ...opts, day: 1 });
    expect(short).toMatchObject({ allowed: false, reasonKey: 'msg.roads.tooShort' });
    const ok = previewForTool('road', { x: 8, z: 2 }, world, { ...opts, dragStart: { x: 2, z: 2 } });
    expect(ok.allowed).toBe(true);
    expect(ok.tiles).toHaveLength(7);
    expect(ok.road).toMatchObject({ dragging: true, lengthMeters: 48 });
    expect(Number.isInteger(ok.road?.cost)).toBe(true);
    expect(ok.road?.cost).toBe(390);
  });

  it('the whole ghost turns red when a house is in the way', () => {
    const result = previewForTool('road', { x: 10, z: 6 }, world, { ...opts, dragStart: { x: 2, z: 6 } });
    expect(result.allowed).toBe(false);
    expect(result.reasonKey).toBe('msg.place.blocked');
    expect(result.tiles.length).toBeGreaterThan(5);
  });

  it('a hover or drag preview changes nothing (no cost, no cells)', () => {
    const quiet = flatWorld({ size: 24 });
    const treasury = quiet.treasury;
    previewForTool('road', { x: 8, z: 2 }, quiet, { ...opts, dragStart: { x: 2, z: 2 } });
    expect(quiet.treasury).toBe(treasury);
    expect(quiet.roads.edges.size).toBe(0);
    expect(quiet.roadCells.size).toBe(0);
  });
});

describe('road graph saving', () => {
  it('saves and restores nodes, edges and locked cells', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 5], [14, 5]);
    build(world, 'avenue', [8, 5], [8, 14]);
    const saved = JSON.parse(JSON.stringify(saveRoads(world)));
    const cellsBefore = [...world.roadCells].sort((a, b) => a - b);
    expect(saved.edges.every((edge: Record<string, unknown>) => !('cells' in edge))).toBe(true);

    const other = flatWorld({ size: 32 });
    restoreRoads(other, saved);
    expect(other.roads.edges.size).toBe(world.roads.edges.size);
    expect(other.roads.nodes.size).toBe(world.roads.nodes.size);
    expect([...other.roadCells].sort((a, b) => a - b)).toEqual(cellsBefore);
    // New ids never clash with restored ones.
    expect(other.roads.edges.has(other.roads.newEdgeId())).toBe(false);
    expect(other.roads.nodes.has(other.roads.newNodeId())).toBe(false);
  });

  it('records the fields later steps need (curve, profile, levels, surface, sides, build day)', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 5], [10, 5]);
    const edge = saveRoads(world).edges[0];
    expect(edge).toMatchObject({ typeId: 'street', curve: null, profile: 'follow', levels: [], surface: 'asphalt', sideL: 'auto', sideR: 'auto', builtDay: 1 });
  });
});

describe('C-2.2a: a refused drag marks only the bad cells', () => {
  it('a house in the way: only its cell is bad, the whole drag stays on show, the reason names the house', () => {
    const world = flatWorld({ size: 32, scenery: [scenery('stoneBarn', 6, 5)] });
    const plan = planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS);
    expect(plan.allowed).toBe(false);
    expect(plan.badTiles).toEqual([{ x: 6, z: 5 }]);
    expect(plan.tiles.length).toBeGreaterThan(plan.badTiles?.length ?? 0);
    expect(plan.tiles).toContainEqual({ x: 2, z: 5 });
    const result = previewForTool('road', { x: 10, z: 5 }, world, { roadType: 'street', money: 100000, mode: 'classic', residents: 0, dragStart: { x: 2, z: 5 } });
    expect(result.badTiles).toEqual([{ x: 6, z: 5 }]);
    expect(result.road?.dragging).toBe(true);
  });

  it('two houses: both cells are bad', () => {
    const world = flatWorld({ size: 32, scenery: [scenery('stoneBarn', 5, 5), scenery('oldWell', 8, 5)] });
    const plan = planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS);
    expect(plan.badTiles).toEqual([{ x: 5, z: 5 }, { x: 8, z: 5 }]);
  });

  it('water: a span longer than the type allows marks the wet cells bad', () => {
    const water = Array.from({ length: 15 }, (_, i) => ({ x: 6 + i, z: 5 }));
    const world = flatWorld({ size: 32, water });
    const plan = planRoad(world, 'street', { x: 2, z: 5 }, { x: 26, z: 5 }, OPTS);
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.roads.spanTooLong' });
    expect(new Set(plan.badTiles?.map((cell) => `${cell.x},${cell.z}`))).toEqual(
      new Set(water.map((cell) => `${cell.x},${cell.z}`)),
    );
  });

  it('green case unchanged: an allowed drag has no bad tiles', () => {
    const world = flatWorld({ size: 32 });
    const plan = planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS);
    expect(plan.allowed).toBe(true);
    expect(plan.badTiles).toBeUndefined();
  });

  it('not enough money is the whole drag, not single cells', () => {
    const world = flatWorld({ size: 32 });
    const plan = planRoad(world, 'street', { x: 2, z: 5 }, { x: 20, z: 5 }, { ...OPTS, money: 10 });
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.money.notEnough' });
    expect(plan.badTiles).toBeUndefined();
  });

  it('a crossing builds a junction: the crossed road is split and both halves kept (C-2.3)', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [2, 5], [20, 5]);
    build(world, 'street', [10, 2], [10, 12]);
    // The road row is cut at the crossing: two halves, plus the two new stretches.
    expect(world.roads.edges.size).toBe(4);
    const crossing = [...world.roads.nodes.values()].find((node) => world.roads.edgesAtNode(node.id).length === 4);
    expect(crossing).toBeDefined();
    const mixed = flatWorld({ size: 32, scenery: [scenery('stoneBarn', 10, 8)] });
    build(mixed, 'street', [2, 5], [20, 5]);
    expect(planRoad(mixed, 'street', { x: 10, z: 2 }, { x: 10, z: 12 }, OPTS)).toMatchObject({
      reasonKey: 'msg.place.blocked', reasonVars: { name: 'scenery.stoneBarn' },
    });
  });
});

const L: RoadPlanOptions & { shape: 'straight' | 'free'; snapAngle: boolean } = { ...OPTS, shape: 'straight', snapAngle: false };
const key = (cells: Array<{ x: number; z: number }>) => cells.map((c) => `${c.x},${c.z}`);

describe('C-2.2.1: clean diagonal cell band', () => {
  it('a 45° road is a thin staircase: every cell touches the next along an edge, one cell per step', () => {
    const cells = lineCells(12, 12, 52, 52);
    expect(key(cells)).toEqual(['1,1', '2,1', '2,2', '3,2', '3,3', '4,3', '4,4', '5,4', '5,5', '6,5', '6,6']);
    for (let i = 1; i < cells.length; i += 1) {
      expect(Math.abs(cells[i].x - cells[i - 1].x) + Math.abs(cells[i].z - cells[i - 1].z)).toBe(1);
    }
  });

  it('the band is the same whichever way the road is drawn, for several angles', () => {
    for (const [bx, bz] of [[52, 52], [76, 28], [28, 76], [100, 20], [20, 100]]) {
      const forward = key(lineCells(12, 12, bx, bz)).sort();
      const back = key(lineCells(bx, bz, 12, 12)).sort();
      expect(back).toEqual(forward);
    }
  });

  it('a steep slope stays edge-joined and has no more cells than its steps', () => {
    const cells = lineCells(12, 12, 28, 100);
    for (let i = 1; i < cells.length; i += 1) {
      expect(Math.abs(cells[i].x - cells[i - 1].x) + Math.abs(cells[i].z - cells[i - 1].z)).toBe(1);
    }
    expect(cells.length).toBe(Math.abs(3 - 1) + Math.abs(12 - 1) + 1);
  });

  it('an axis road is one cell wide, a wide diagonal road stays joined and keeps both rows', () => {
    expect(new Set(lineCells(12, 20, 52, 20).map((c) => c.z)).size).toBe(1);
    const wide = segmentCells(32, 12, 12, 100, 100, 2).cells;
    expect(wide.length).toBeGreaterThan(lineCells(12, 12, 100, 100).length);
  });
});

describe('C-2.2.1: Shift snaps the direction to 15° steps', () => {
  const start = { x: 5, z: 5 };
  it('a near-horizontal drag lands exactly on the row', () => {
    expect(snapAngleTile(start, { x: 15, z: 6 })).toEqual({ x: 15, z: 5 });
  });
  it('a near-diagonal drag lands on the 45° line', () => {
    const end = snapAngleTile(start, { x: 14, z: 16 });
    expect(end.x - start.x).toBe(end.z - start.z);
  });
  it('30° steps land on an exact 15° multiple within a tile of rounding', () => {
    const end = snapAngleTile({ x: 0, z: 0 }, { x: 17, z: 9 });
    const angle = (Math.atan2(end.z, end.x) * 180) / Math.PI;
    expect(Math.abs(angle - 30)).toBeLessThan(4);
  });
  it('the step comes from roads.json, and a zero drag stays put', () => {
    expect(ROAD_RULES.snap.angleStepDeg).toBe(15);
    expect(snapAngleTile(start, start)).toEqual(start);
  });
  it('planRoadShape with snapAngle builds one straight line at the snapped angle, even in Straight mode', () => {
    const world = flatWorld({ size: 32 });
    const plan = planRoadShape(world, 'street', { x: 5, z: 5 }, { x: 15, z: 6 }, { ...L, snapAngle: true });
    expect(plan.allowed).toBe(true);
    expect(plan.legLengths).toBeUndefined();
    expect(plan.change?.addEdges).toHaveLength(1);
    expect(new Set(plan.tiles.map((t) => t.z))).toEqual(new Set([5]));
  });
});

describe('C-2.2.1: Straight is an L of two grid legs', () => {
  it('the longer leg goes first and the corner is on the grid', () => {
    expect(cornerTile({ x: 2, z: 3 }, { x: 12, z: 8 })).toEqual({ x: 12, z: 3 });
    expect(cornerTile({ x: 2, z: 3 }, { x: 6, z: 13 })).toEqual({ x: 2, z: 13 });
    expect(cornerTile({ x: 2, z: 3 }, { x: 12, z: 3 })).toBeNull();
  });

  it('a drag already on a grid line is one straight road, no legs', () => {
    const world = flatWorld({ size: 32 });
    const plan = planRoadShape(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, L);
    expect(plan.allowed).toBe(true);
    expect(plan.legLengths).toBeUndefined();
    expect(plan.change?.addEdges).toHaveLength(1);
  });

  it('a corner tighter than the road is wide runs straight into it, instead of curling', () => {
    const world = flatWorld({ size: 32 });
    // A short four-lane drag that ends one cell off its line (a long one is a slip, `roadIntent.test.ts`): the second leg is 8 m, less than the road is
    // wide, so it cannot be rounded. It used to curl round an 8 m arc and read as a circle at the
    // end of the road (owner report 2026-11-16).
    const plan = planRoadShape(world, 'fourLane', { x: 2, z: 10 }, { x: 7, z: 11 }, L);
    expect(plan.allowed).toBe(true);
    expect(plan.curve).toBeUndefined();
    expect(plan.change?.addEdges.filter((edge) => edge.curve)).toHaveLength(0);
    const command = roadCommand(world, plan);
    expect(command).not.toBeNull();
    if (command) new CommandBus().execute(command);
    expect(world.roads.edges.size).toBe(2);
    expect([...world.roads.edges.values()].some((edge) => edge.curve)).toBe(false);
  });

  it('still rounds a corner that has room for the road width', () => {
    const world = flatWorld({ size: 32 });
    const plan = planRoadShape(world, 'fourLane', { x: 2, z: 10 }, { x: 12, z: 16 }, L);
    expect(plan.allowed).toBe(true);
    expect(plan.curve?.turnDegrees).toBe(90);
    expect(plan.curve?.radius ?? 0).toBeGreaterThanOrEqual(roadType('fourLane')?.widthCells ?? 2);
    expect(plan.change?.addEdges.filter((edge) => edge.curve)).toHaveLength(1);
  });

  it('a diagonal drag is two legs with a rounded corner, priced and undone as one road', () => {
    const world = flatWorld({ size: 32 });
    const before = world.treasury as number;
    const plan = planRoadShape(world, 'street', { x: 2, z: 3 }, { x: 12, z: 8 }, L);
    expect(plan.allowed).toBe(true);
    expect(plan.legLengths).toEqual([80, 40]);
    // The corner is cut by the street's minimum radius (12 m): a little shorter than 80 + 40.
    expect(plan.lengthMeters).toBeLessThan(120);
    expect(plan.lengthMeters).toBeGreaterThan(110);
    expect(plan.change?.addNodes).toHaveLength(4);
    expect(plan.change?.addEdges).toHaveLength(3);
    expect(plan.change?.addEdges.filter((edge) => edge.curve)).toHaveLength(1);
    expect(plan.curve).toMatchObject({ turnDegrees: 90, radius: 12 });
    expect(plan.cost).toBeCloseTo((plan.lengthMeters / 8) * (roadType('street')?.costPerTile ?? 0), -1);
    const command = roadCommand(world, plan);
    expect(command).not.toBeNull();
    const bus = new CommandBus();
    if (command) bus.execute(command);
    expect(world.treasury).toBe(before - plan.cost);
    expect(world.roads.edges.size).toBe(3);
    expect(world.roads.nodes.size).toBe(4);
    bus.undo();
    expect(world.roads.edges.size).toBe(0);
    expect(world.roads.nodes.size).toBe(0);
    expect(world.treasury).toBe(before);
    bus.redo();
    expect(world.roads.edges.size).toBe(3);
    expect(world.treasury).toBe(before - plan.cost);
  });

  it('the L claims its corner cell once and every leg cell', () => {
    const world = flatWorld({ size: 32 });
    const plan = planRoadShape(world, 'street', { x: 2, z: 3 }, { x: 8, z: 6 }, L);
    expect(key(plan.tiles)).toContain('8,3');
    expect(plan.tiles).toHaveLength(new Set(key(plan.tiles)).size);
  });

  it('a house on the second leg: only its cell is red, the first leg stays neutral', () => {
    const world = flatWorld({ size: 32, scenery: [scenery('stoneBarn', 12, 6)] });
    const plan = planRoadShape(world, 'street', { x: 2, z: 3 }, { x: 12, z: 8 }, L);
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.place.blocked' });
    expect(plan.badTiles).toEqual([{ x: 12, z: 6 }]);
    expect(plan.tiles.length).toBeGreaterThan(10);
  });

  it('water on either leg is bridged, not refused (C-2.4)', () => {
    const world = flatWorld({ size: 32, water: [{ x: 6, z: 3 }, { x: 12, z: 7 }] });
    const plan = planRoadShape(world, 'street', { x: 2, z: 3 }, { x: 12, z: 8 }, L);
    expect(plan.allowed).toBe(true);
    expect(plan.structure).toBe('bridge');
  });

  it('money is checked on the whole L, not leg by leg', () => {
    const world = flatWorld({ size: 32 });
    const legCost = planRoad(world, 'street', { x: 2, z: 3 }, { x: 12, z: 3 }, OPTS).cost;
    const plan = planRoadShape(world, 'street', { x: 2, z: 3 }, { x: 12, z: 8 }, { ...L, money: legCost + 5 });
    expect(plan).toMatchObject({ allowed: false, reasonKey: 'msg.money.notEnough' });
    expect(plan.reasonVars?.cost).toBeGreaterThan(legCost + 5);
    expect(plan.badTiles).toBeUndefined();
  });

  it('Free mode draws the same drag as one straight line at its own angle', () => {
    const world = flatWorld({ size: 32 });
    const plan = planRoadShape(world, 'street', { x: 2, z: 3 }, { x: 12, z: 8 }, { ...L, shape: 'free' });
    expect(plan.allowed).toBe(true);
    expect(plan.legLengths).toBeUndefined();
    expect(plan.change?.addEdges).toHaveLength(1);
    expect(plan.lengthMeters).toBeCloseTo(Math.hypot(80, 40), 5);
  });

  it('an L whose corner lands on the side of a road builds a T junction there (C-2.3)', () => {
    const world = flatWorld({ size: 32 });
    build(world, 'street', [12, 2], [12, 7]);
    const plan = planRoadShape(world, 'street', { x: 2, z: 5 }, { x: 12, z: 9 }, L);
    expect(plan.allowed).toBe(true);
    const command = roadCommand(world, plan);
    expect(command).not.toBeNull();
    new CommandBus().execute(command as NonNullable<typeof command>);
    // The first leg runs straight to the corner (no rounding) and cuts the road column there;
    // the second leg runs along the column, which is already road, and on past its end.
    expect(world.roads.edges.size).toBe(4); // the road column split in two, the first leg, the new end
    const junction = [...world.roads.nodes.values()].find((node) => world.roads.edgesAtNode(node.id).length === 3);
    expect(junction).toBeDefined();
    expect(junction && Math.abs(junction.x - 100) < 1 && Math.abs(junction.z - 44) < 1).toBe(true);
  });

  it('the hover preview carries the leg lengths and the same red cells while dragging', () => {
    const world = flatWorld({ size: 32, scenery: [scenery('stoneBarn', 12, 6)] });
    const base = { roadType: 'street', money: 100000, mode: 'classic' as const, residents: 0, dragStart: { x: 2, z: 3 }, roadShape: 'straight' as const };
    const red = previewForTool('road', { x: 12, z: 8 }, world, base);
    expect(red.allowed).toBe(false);
    expect(red.badTiles).toEqual([{ x: 12, z: 6 }]);
    const clear = flatWorld({ size: 32 });
    const green = previewForTool('road', { x: 12, z: 8 }, clear, base);
    expect(green.allowed).toBe(true);
    expect(green.road?.legLengths).toEqual([80, 40]);
    expect(green.road?.turnDegrees).toBe(90);
    expect(green.badTiles).toBeUndefined();
    const free = previewForTool('road', { x: 12, z: 8 }, clear, { ...base, roadShape: 'free' });
    expect(free.road?.legLengths).toBeUndefined();
    const shift = previewForTool('road', { x: 12, z: 8 }, clear, { ...base, snapAngle: true });
    expect(shift.road?.legLengths).toBeUndefined();
  });
});

describe('C-2.2.1: one shared Tough price number', () => {
  it('roads and terrain both read the Tough multiplier from modes.json (1.25)', () => {
    expect(MODES.tough.buildCostMult).toBe(1.25);
    expect(MODES.classic.buildCostMult).toBe(1);
    expect(MODES.sandbox.buildCostMult).toBe(0);
    const world = flatWorld({ size: 32 });
    const classic = planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, OPTS);
    const tough = planRoad(world, 'street', { x: 2, z: 5 }, { x: 10, z: 5 }, { ...OPTS, mode: 'tough' });
    expect(tough.cost).toBeCloseTo(classic.cost * 1.25, 0);
  });
});
