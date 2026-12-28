import { describe, expect, it, beforeEach } from 'vitest';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import {
  COMMUTE_LIMIT_CELLS,
  bprFactor,
  jamLevel,
  resetTrafficCache,
  trafficAdviceKey,
  trafficLayerValue,
  trafficReport,
  travelMinutes,
} from './traffic';
import { TRAFFIC_RULES, carCapacity, cellMinutes, curbSpaces, roadPath, speedKph } from './roadWalk';
import { addStop, createLine, resetTransitReport, transitState } from './transit';
import { controlCapacityFactor, planControl, setControl, nodeCell } from './trafficControl';
import { setWeatherState } from './weather';
import type { TerrainWorld } from './world';

function street(world: TerrainWorld, fromX: number, toX: number, z: number): void {
  for (let x = fromX; x <= toX; x += 1) world.addRoadCell(x, z);
}

function home(world: TerrainWorld, id: string, x: number, z: number, residents: number): BuildingRecord {
  const record: BuildingRecord = {
    id,
    typeId: 'homes',
    densityId: 'low',
    nameKey: 'building.name.homes',
    form: 'house',
    zoneValue: 0,
    x0: x,
    z0: z,
    x1: x,
    z1: z,
    cells: [{ x, z }],
    floors: 1,
    level: 1,
    state: 'built',
    builtDay: 1,
    daysLeft: 0,
    moveInLeft: 0,
    capacity: residents,
    residents,
    jobs: 0,
    placedBy: 'growth',
    cardId: null,
    variant: 0,
    front: 'N',
    paid: 0,
    placedDay: 1,
    noSewageDays: 0,
  };
  world.buildings = [...world.buildings, record];
  world.population += residents;
  return record;
}

function workplace(world: TerrainWorld, id: string, x: number, z: number, jobs: number): BuildingRecord {
  const record = home(world, id, x, z, 0);
  record.typeId = 'shops';
  record.capacity = jobs;
  record.jobs = jobs;
  return record;
}

/** A long street with homes at the west end and the shops at the east end. */
function city(homes: number, perHome = 20): TerrainWorld {
  const world = flatWorld({ size: 40 });
  street(world, 2, 34, 6);
  for (let index = 0; index < homes; index += 1) {
    home(world, `h${index}`, 2, 5, perHome);
  }
  workplace(world, 'shop', 34, 5, homes * perHome);
  return world;
}

beforeEach(() => {
  resetTrafficCache();
  resetTransitReport();
});

describe('the weather in the solve (seasons-weather.md §19)', () => {
  it('takes road capacity away in a storm, and re-solves when the sky changes', () => {
    const world = city(120);
    setWeatherState(world, 'clear');
    const clear = trafficReport(world);
    setWeatherState(world, 'storm');
    const storm = trafficReport(world);
    // The solve is cached; the weather must be part of the key or the storm would never show.
    expect(storm).not.toBe(clear);
    expect(clear.worst).not.toBeNull();
    expect(storm.worst).not.toBeNull();
    if (clear.worst && storm.worst) {
      expect(storm.worst.capacity).toBeLessThan(clear.worst.capacity);
    }
    expect(storm.commuteMinutes).toBeGreaterThanOrEqual(clear.commuteMinutes);
  });
});

describe('the BPR congestion curve (traffic.md §2, answer 3a)', () => {
  it('leaves an empty road alone and makes a full one 15 % slower', () => {
    expect(bprFactor(0, 600)).toBe(1);
    expect(bprFactor(600, 600)).toBeCloseTo(1.15, 6);
  });

  it('follows 1 + 0.15 × (flow / capacity)⁴', () => {
    expect(bprFactor(1200, 600)).toBeCloseTo(1 + 0.15 * 16, 6);
    expect(bprFactor(300, 600)).toBeCloseTo(1 + 0.15 * 0.0625, 6);
  });

  it('treats a zero-capacity cell as jammed rather than dividing by zero', () => {
    expect(bprFactor(10, 0)).toBe(TRAFFIC_RULES.levels.jammed * 2);
  });

  it('names the four levels at the approved lines', () => {
    const levels = TRAFFIC_RULES.levels;
    expect(jamLevel(1)).toBe('clear');
    expect(jamLevel(levels.busy)).toBe('busy');
    expect(jamLevel(levels.slow)).toBe('slow');
    expect(jamLevel(levels.jammed)).toBe('jammed');
  });
});

describe('road rules the model reads (answer 5a)', () => {
  it('makes a street cell one commute minute and a highway cell 40/90 of one', () => {
    expect(cellMinutes('street')).toBeCloseTo(1, 6);
    expect(cellMinutes('highway')).toBeCloseTo(40 / 90, 6);
    expect(speedKph('highway')).toBe(90);
  });

  it('takes the capacity and the kerb spaces from data, not code', () => {
    expect(carCapacity('highway')).toBe(4000);
    expect(carCapacity('street')).toBe(600);
    expect(curbSpaces('curbParking')).toBe(14);
    expect(curbSpaces('highway')).toBe(0);
  });

  it('lets no car onto the people-only paving', () => {
    const world = flatWorld({ size: 20 });
    world.roads.apply({
      addNodes: [
        { id: 'a', x: 8, y: 10, z: 8 },
        { id: 'b', x: 24, y: 10, z: 8 },
      ],
      removeNodes: [],
      addEdges: [
        {
          id: 'e',
          from: 'a',
          to: 'b',
          typeId: 'pedestrian',
          curve: null,
          profile: 'follow',
          levels: [],
          structure: null,
          surface: 'asphalt',
          sideL: 'auto',
          sideR: 'auto',
          builtDay: 1,
          cells: [world.cellIndex(1, 1)],
        },
      ],
      removeEdges: [],
    });
    const report = trafficReport(world);
    expect(report.roadCells).toBe(0);
  });
});

describe('the commute the city reads (traffic.md §2, answer 4a)', () => {
  it('puts 10 % fewer cars on the street once transit is free (policies.md §19)', () => {
    const world = city(2);
    const before = trafficReport(world);
    const flow = (report: typeof before) => Math.max(...report.flows.values());
    const most = flow(before);
    world.economy.policies.city = ['freeTransit'];
    expect(flow(trafficReport(world)) / most).toBeCloseTo(0.9, 5);
  });

  it('is the free-flow minutes of the route when nothing else drives', () => {
    const world = city(1);
    const report = trafficReport(world);
    expect(report.roadCells).toBeGreaterThan(30);
    // 32 street cells between the home and the shop, one minute each.
    expect(report.commuteMinutes).toBeGreaterThan(28);
    expect(report.commuteMinutes).toBeLessThan(36);
    expect(report.jammedCells).toBe(0);
    expect(report.failedTrips).toBe(0);
  });

  it('rises when the same road carries more cars than it can take', () => {
    const quiet = trafficReport(city(1, 20));
    resetTrafficCache();
    const busy = trafficReport(city(60, 20));
    expect(busy.commuteMinutes).toBeGreaterThan(quiet.commuteMinutes);
    expect(busy.jammedCells).toBeGreaterThan(0);
  });

  it('between two maps the busy one has the higher worst flow', () => {
    const quiet = trafficReport(city(2));
    resetTrafficCache();
    const busy = trafficReport(city(80));
    expect(busy.worst!.flow).toBeGreaterThan(quiet.worst!.flow);
  });

  it('reports a home with no street as a failed trip (§4)', () => {
    const world = flatWorld({ size: 40 });
    street(world, 2, 20, 6);
    home(world, 'cut', 30, 20, 12);
    const factory = workplace(world, 'shop', 20, 5, 500);
    // Industry takes people with no schooling, so the home really is trying to get to work.
    factory.typeId = 'industry';
    const report = trafficReport(world);
    expect(report.failedTrips).toBe(12);
    expect(report.byHome.cut.failed).toBe(true);
    expect(trafficAdviceKey(report)).toBe('traffic.advice.disconnected');
  });

  it('walks a trip shorter than the walk limit instead of driving (answer 15a)', () => {
    const world = flatWorld({ size: 20 });
    street(world, 2, 12, 6);
    home(world, 'near', 4, 5, 30);
    workplace(world, 'corner', 10, 5, 10);
    const report = trafficReport(world);
    expect(report.walkTrips).toBeGreaterThan(0);
    expect(report.byHome.near.walk).toBe(true);
    expect(report.trips).toBe(0);
  });

  it('counts a Tough city with 20 % more trips (answer 15a)', () => {
    const classic = trafficReport(city(20));
    resetTrafficCache();
    const tough = flatWorld({ size: 40, mode: 'tough' });
    street(tough, 2, 34, 6);
    for (let index = 0; index < 20; index += 1) home(tough, `h${index}`, 2, 5, 20);
    workplace(tough, 'shop', 34, 5, 400);
    resetTrafficCache();
    const heavy = trafficReport(tough);
    expect(heavy.trips).toBeGreaterThan(classic.trips);
    expect(heavy.trips / classic.trips).toBeCloseTo(1.2, 1);
  });

  it('keeps the approved 60-cell limit', () => {
    expect(COMMUTE_LIMIT_CELLS).toBe(60);
  });
});

describe('parking (traffic.md §2, answer 6a)', () => {
  it('adds walking minutes and a small approval dip only when spaces run short', () => {
    const roomy = trafficReport(city(1, 4));
    expect(roomy.parking.short).toBe(0);
    expect(roomy.parking.walkMinutes).toBe(0);
    resetTrafficCache();
    const tight = trafficReport(city(40, 20));
    expect(tight.parking.short).toBeGreaterThan(0);
    expect(tight.parking.walkMinutes).toBeGreaterThan(0);
    expect(tight.parking.walkMinutes).toBeLessThanOrEqual(TRAFFIC_RULES.parking.maxShortageWalkMinutes);
    expect(tight.parking.approval).toBe(TRAFFIC_RULES.parking.shortageApproval);
  });
});

describe('buses take cars off the road (answer 10a)', () => {
  it('lowers the car trips once a line serves the homes', () => {
    const world = city(40);
    const before = trafficReport(world);
    addStop(world, { x: 3, z: 6 });
    addStop(world, { x: 33, z: 6 });
    const state = transitState(world);
    createLine(world, state.stops.map((stop) => stop.id));
    resetTransitReport();
    resetTrafficCache();
    const after = trafficReport(world);
    expect(after.bus.share).toBeGreaterThan(0);
    expect(after.trips).toBeLessThan(before.trips);
  });
});

describe('the traffic layer and the advice line (traffic.md §2, answer 16a)', () => {
  it('leaves a cell with no road out of the layer', () => {
    const world = city(1);
    expect(trafficLayerValue(world, world.cellIndex(0, 0))).toBe(-1);
    expect(trafficLayerValue(world, world.cellIndex(20, 6))).toBeGreaterThanOrEqual(0);
  });

  it('advises on a clear city, a busy one and a jammed one', () => {
    const clear = trafficReport(city(1));
    expect(trafficAdviceKey(clear)).toBe('traffic.advice.clear');
    resetTrafficCache();
    const heavy = trafficReport(city(80));
    expect(['traffic.advice.busy', 'traffic.advice.jammed', 'traffic.advice.parking']).toContain(
      trafficAdviceKey(heavy),
    );
  });

  it('measures a drive between two road cells and refuses one with no road', () => {
    const world = city(4);
    const a = world.cellIndex(2, 6);
    const b = world.cellIndex(34, 6);
    expect(travelMinutes(world, a, b)).toBeGreaterThan(20);
    expect(travelMinutes(world, a, world.cellIndex(2, 30))).toBeNull();
  });
});

describe('traffic control changes what a junction carries (P-11.3)', () => {
  function junction(): { world: TerrainWorld; nodeId: string } {
    const world = flatWorld({ size: 30 });
    // A real city with the signal's 1,000 residents and money for the 800 price.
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

  it('finds the junction on its map cell', () => {
    const { world, nodeId } = junction();
    expect(junctionAt(nodeId, world)).toBe(world.cellIndex(8, 8));
  });

  it('allows a signal on a three-arm junction', () => {
    const { world, nodeId } = junction();
    expect(planControl(world, nodeId, 'e-west', 'signal').allowed).toBe(true);
  });

  it('refuses a control at a node that does not exist', () => {
    const { world } = junction();
    expect(planControl(world, 'no-such-node', 'e-west', 'stop').reasonKey).toBe('msg.control.needsJunction');
  });

  it('refuses a signal where only two arms meet', () => {
    const world = flatWorld({ size: 30 });
    world.roads.apply({
      addNodes: [
        { id: 'a', x: 16, y: 10, z: 16 },
        { id: 'b', x: 40, y: 10, z: 16 },
        { id: 'c', x: 16, y: 10, z: 40 },
      ],
      removeNodes: [],
      addEdges: [
        {
          id: 'e1',
          from: 'a',
          to: 'b',
          typeId: 'street',
          curve: null,
          profile: 'follow',
          levels: [],
          structure: null,
          surface: 'asphalt',
          sideL: 'auto',
          sideR: 'auto',
          builtDay: 1,
          cells: [world.cellIndex(2, 2)],
        },
        {
          id: 'e2',
          from: 'a',
          to: 'c',
          typeId: 'street',
          curve: null,
          profile: 'follow',
          levels: [],
          structure: null,
          surface: 'asphalt',
          sideL: 'auto',
          sideR: 'auto',
          builtDay: 1,
          cells: [world.cellIndex(2, 3)],
        },
      ],
      removeEdges: [],
    });
    // Two arms: a stop sign is allowed, a three-way signal is not.
    expect(planControl(world, 'a', 'e1', 'signal').reasonKey).toBe('msg.control.needsArms');
    expect(planControl(world, 'a', 'e1', 'stop').allowed).toBe(true);
  });

  it('refuses any control on a bridge span (Phase 2 REVIEW, answer 8a)', () => {
    const { world } = junction();
    const edge = world.roads.edges.get('e-west')!;
    edge.structure = 'bridge';
    expect(planControl(world, 'centre', 'e-west', 'signal').reasonKey).toBe('msg.control.onBridge');
  });

  it('raises a junction cell for a signal and lowers it for a stop', () => {
    const { world, nodeId } = junction();
    const cell = nodeCell(world, nodeId)!;
    expect(controlCapacityFactor(world, cell)).toBe(1);
    setControl(world, nodeId, 'e-west', 'signal');
    setControl(world, nodeId, 'e-east', 'signal');
    const signalled = controlCapacityFactor(world, cell);
    expect(signalled).toBeCloseTo((1 + TRAFFIC_RULES.controls.signalBonus) ** 2, 6);
    setControl(world, nodeId, 'e-west', 'stop');
    const mixed = controlCapacityFactor(world, cell);
    expect(mixed).toBeLessThan(signalled);
  });

  it('refuses a second control on an arm that already has one', () => {
    const { world, nodeId } = junction();
    setControl(world, nodeId, 'e-west', 'signal');
    expect(planControl(world, nodeId, 'e-west', 'stop').reasonKey).toBe('msg.control.taken');
  });
});

function junctionAt(nodeId: string, world: TerrainWorld): number | null {
  return nodeCell(world, nodeId);
}

describe('the road walk itself', () => {
  it('returns the cells of the shortest drive and null when there is none', () => {
    const world = flatWorld({ size: 20 });
    street(world, 5, 9, 5);
    const path = roadPath(world, world.cellIndex(5, 5), world.cellIndex(9, 5));
    expect(path).toEqual([5, 6, 7, 8, 9].map((x) => world.cellIndex(x, 5)));
    expect(roadPath(world, world.cellIndex(5, 5), world.cellIndex(5, 15))).toBeNull();
  });
});
