import { beforeEach, describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { previewForTool } from './preview';
import type { TerrainWorld } from './world';
import {
  BUS_STOP_TOOL,
  LINE_PICK_TOOL,
  addStop,
  planStop,
  resetTransitReport,
  transitEditCommand,
  transitState,
} from './transit';
import {
  TRAFFIC_CONTROL_TOOL,
  controlCommand,
  controlCost,
  controlsAt,
  controlPrice,
  planControl,
  setControl,
} from './trafficControl';
import { resetTrafficCache } from './traffic';

function street(world: TerrainWorld, fromX: number, toX: number, z: number): void {
  for (let x = fromX; x <= toX; x += 1) world.addRoadCell(x, z);
}

function busWorld(): TerrainWorld {
  const world = flatWorld({ size: 30 });
  street(world, 2, 24, 6);
  world.population = 2_000;
  world.treasury = 5_000;
  return world;
}

/** A three-arm junction in the road graph, so the control tool has something to stand on. */
function junctionWorld(): { world: TerrainWorld; nodeId: string } {
  const world = flatWorld({ size: 30 });
  world.population = 2_000;
  world.treasury = 5_000;
  const centre = { id: 'centre', x: 64, y: 10, z: 64 };
  const arms = [
    { id: 'west', x: 8, y: 10, z: 64 },
    { id: 'east', x: 120, y: 10, z: 64 },
    { id: 'south', x: 64, y: 10, z: 120 },
  ];
  const edge = (id: string, other: string, cell: number) => ({
    id,
    from: 'centre',
    to: other,
    typeId: 'street',
    curve: null,
    profile: 'follow' as const,
    levels: [],
    structure: null,
    surface: 'asphalt',
    sideL: 'auto' as const,
    sideR: 'auto' as const,
    builtDay: 1,
    cells: [cell],
  });
  world.roads.apply({
    addNodes: [centre, ...arms],
    removeNodes: [],
    addEdges: [
      edge('e-west', 'west', world.cellIndex(4, 8)),
      edge('e-east', 'east', world.cellIndex(9, 8)),
      edge('e-south', 'south', world.cellIndex(8, 9)),
    ],
    removeEdges: [],
  });
  return { world, nodeId: 'centre' };
}

beforeEach(() => {
  resetTransitReport();
  resetTrafficCache();
});

describe('the bus-stop tool preview (P-11.4)', () => {
  it('is green on a road and red without a road or the money', () => {
    const world = busWorld();
    const good = previewForTool(BUS_STOP_TOOL, { x: 6, z: 6 }, world, {
      money: world.treasury,
      mode: 'classic',
      residents: world.population,
    });
    expect(good.allowed).toBe(true);
    expect(good.busStop?.price).toBe(350);

    const offRoad = previewForTool(BUS_STOP_TOOL, { x: 6, z: 12 }, world, {
      money: world.treasury,
      mode: 'classic',
      residents: world.population,
    });
    expect(offRoad.allowed).toBe(false);
    expect(offRoad.reasonKey).toBe('msg.transit.needsRoad');

    const broke = previewForTool(BUS_STOP_TOOL, { x: 6, z: 6 }, world, {
      money: 10,
      mode: 'classic',
      residents: world.population,
    });
    expect(broke.allowed).toBe(false);
    expect(broke.reasonKey).toBe('msg.place.money');
  });

  it('is red until the city has a thousand people, and free in Sandbox', () => {
    const world = busWorld();
    world.population = 400;
    expect(planStop(world, { x: 6, z: 6 }, { money: 5000, mode: 'classic', residents: 400 })).toEqual({
      allowed: false,
      reasonKey: 'msg.lock.population',
      reasonVars: { n: 1000 },
      cost: 350,
      cell: world.cellIndex(6, 6),
    });
    expect(planStop(world, { x: 6, z: 6 }, { money: 0, mode: 'sandbox', residents: 400 }).allowed).toBe(true);
  });

  it('offers nothing off the map', () => {
    const world = busWorld();
    const result = previewForTool(BUS_STOP_TOOL, null, world, { mode: 'classic' });
    expect(result.allowed).toBe(false);
    expect(result.reasonKey).toBe('msg.place.offMap');
  });
});

describe('claiming stops for a new line', () => {
  it('is green on a stop and close beside one (play-test 53), red further away', () => {
    const world = busWorld();
    const stop = addStop(world, { x: 6, z: 6 }, 1);
    expect(stop).toBeTruthy();
    const on = previewForTool(LINE_PICK_TOOL, { x: 6, z: 6 }, world);
    expect(on.allowed).toBe(true);
    const off = previewForTool(LINE_PICK_TOOL, { x: 12, z: 6 }, world);
    expect(off.allowed).toBe(false);
    expect(off.reasonKey).toBe('msg.transit.needsStop');
  });
});

describe('the traffic-control tool preview (P-11.3)', () => {
  it('is green on a junction and red on a plain road cell', () => {
    const { world } = junctionWorld();
    const on = previewForTool(TRAFFIC_CONTROL_TOOL, { x: 8, z: 8 }, world, { controlType: 'signal' });
    expect(on.allowed).toBe(true);
    expect(on.control?.arms).toBe(3);
    const off = previewForTool(TRAFFIC_CONTROL_TOOL, { x: 2, z: 2 }, world, { controlType: 'signal' });
    expect(off.allowed).toBe(false);
    expect(off.reasonKey).toBe('msg.control.needsJunction');
  });

  it('names the refusal when every arm already carries a control', () => {
    const { world, nodeId } = junctionWorld();
    setControl(world, nodeId, 'e-west', 'stop');
    setControl(world, nodeId, 'e-east', 'stop');
    setControl(world, nodeId, 'e-south', 'stop');
    const result = previewForTool(TRAFFIC_CONTROL_TOOL, { x: 8, z: 8 }, world, { controlType: 'stop' });
    expect(result.allowed).toBe(false);
    expect(result.reasonKey).toBe('msg.control.already');
    expect(controlsAt(world, nodeId)).toHaveLength(3);
  });
});

describe('traffic controls cost their junctions.md §19 price (P-11.3)', () => {
  it('reads 800 for a signal and 50 for each sign', () => {
    expect(controlCost('signal')).toBe(800);
    expect(controlCost('stop')).toBe(50);
    expect(controlCost('giveWay')).toBe(50);
    expect(controlCost('noLeftTurn')).toBe(50);
  });

  it('refuses a signal the city cannot afford, but allows a sign', () => {
    const { world, nodeId } = junctionWorld();
    const poor = planControl(world, nodeId, 'e-west', 'signal', { money: 400, mode: 'classic', residents: 2_000 });
    expect(poor.allowed).toBe(false);
    expect(poor.reasonKey).toBe('msg.place.money');
    const sign = planControl(world, nodeId, 'e-west', 'stop', { money: 400, mode: 'classic', residents: 2_000 });
    expect(sign.allowed).toBe(true);
    expect(sign.cost).toBe(50);
  });

  it('locks signals and no-left-turns until 1,000 residents', () => {
    const { world, nodeId } = junctionWorld();
    const signal = planControl(world, nodeId, 'e-west', 'signal', { money: 5_000, mode: 'classic', residents: 500 });
    expect(signal.reasonKey).toBe('msg.lock.population');
    const turn = planControl(world, nodeId, 'e-west', 'noLeftTurn', { money: 5_000, mode: 'classic', residents: 500 });
    expect(turn.reasonKey).toBe('msg.lock.population');
    const stop = planControl(world, nodeId, 'e-west', 'stop', { money: 5_000, mode: 'classic', residents: 500 });
    expect(stop.allowed).toBe(true);
  });

  it('charges on Set, refunds on Remove, and undo restores the money exactly', () => {
    const { world, nodeId } = junctionWorld();
    const money = world.treasury as number;
    const set = controlCommand(world, nodeId, 'e-west', 'signal', { mode: 'classic' });
    set.do();
    expect(world.treasury).toBe(money - 800);
    expect(controlsAt(world, nodeId)).toHaveLength(1);

    set.undo();
    expect(world.treasury).toBe(money);
    expect(controlsAt(world, nodeId)).toHaveLength(0);

    set.do();
    expect(world.treasury).toBe(money - 800);

    const remove = controlCommand(world, nodeId, 'e-west', null, { mode: 'classic' });
    remove.do();
    expect(controlsAt(world, nodeId)).toHaveLength(0);
    expect(world.treasury).toBe(money);
    expect(remove.moneyDelta).toBe(-800);

    remove.undo();
    expect(controlsAt(world, nodeId)).toHaveLength(1);
    expect(world.treasury).toBe(money - 800);
  });

  it('moves no money and shows Free in Sandbox', () => {
    const { world, nodeId } = junctionWorld();
    world.treasury = null;
    world.meta.mode = 'sandbox';
    expect(controlPrice(world, 'signal')).toBe(0);
    const command = controlCommand(world, nodeId, 'e-west', 'signal', { mode: 'sandbox' });
    command.do();
    expect(world.treasury).toBeNull();
    expect(command.moneyDelta).toBe(0);
    const plan = planControl(world, nodeId, 'e-east', 'signal', { money: null, mode: 'sandbox', residents: 0 });
    expect(plan.allowed).toBe(true);
    expect(plan.cost).toBe(0);
  });
});

describe('a transit edit is one undo step', () => {
  it('puts a stop and its price back exactly', () => {
    const world = busWorld();
    const money = world.treasury;
    const command = transitEditCommand(world, 'traffic.panel.placeStop', () => {
      addStop(world, { x: 6, z: 6 }, 3);
      if (world.treasury !== null) world.treasury -= 350;
    });
    expect(transitState(world).stops).toHaveLength(1);
    expect(world.treasury).toBe((money as number) - 350);
    expect(command.moneyDelta).toBe(350);

    command.undo();
    expect(transitState(world).stops).toHaveLength(0);
    expect(world.treasury).toBe(money);

    command.do();
    expect(transitState(world).stops).toHaveLength(1);
    expect(world.treasury).toBe((money as number) - 350);
  });

  it('restores the stops of a line that was deleted', () => {
    const world = busWorld();
    const a = addStop(world, { x: 6, z: 6 }, 1)!;
    const b = addStop(world, { x: 20, z: 6 }, 1)!;
    const command = transitEditCommand(world, 'traffic.panel.newLine', () => {
      transitState(world).lines.push({
        id: 'line-1',
        mode: 'bus',
        stops: [a.id, b.id],
        vehicles: 2,
        color: '#2f7fd6',
        fare: 2,
        paused: false,
        builtDay: 1,
      });
    });
    expect(transitState(world).lines).toHaveLength(1);
    command.undo();
    expect(transitState(world).lines).toHaveLength(0);
    expect(transitState(world).stops).toHaveLength(2);
  });
});
