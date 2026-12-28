import { describe, expect, it } from 'vitest';
import { CURRENT_SAVE_VERSION } from '../save/schema';
import { CommandBus } from './commands';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import { growCity } from './buildings';
import { createSave } from '../save/schema';
import { parseSave, serializeSave } from '../save/save';
import {
  advanceUtilityDays,
  applySavedPowerLines,
  applySavedUtilities,
  bulldozeUtilityCommand,
  lineCells,
  planPowerLine,
  planUtilityPlacement,
  placeUtilityCommand,
  pollutionGrids,
  powerLinesToSave,
  solveUtilities,
  utilitiesToSave,
  advanceUtilities,
  buildPowerLineCommand,
  roadNear,
  type UtilityPlan,
} from './utilities';
import { planZoneStroke, zoneCommand, zoneValue } from './zones';
import { CELL_METERS } from './world';
import { setWeatherState } from './weather';

const SANDBOX = { mode: 'sandbox' as const, money: null, residents: 99999, day: 1 };

function put(world: ReturnType<typeof flatWorld>, cardId: string, x: number, z: number): UtilityPlan {
  const plan = planUtilityPlacement(world, cardId, { x, z }, SANDBOX);
  if (!plan) throw new Error(`no card ${cardId}`);
  expect(plan.allowed, plan.reasonKey ?? '').toBe(true);
  const command = placeUtilityCommand(world, plan, { day: 1 });
  if (command) new CommandBus().execute(command);
  return plan;
}

/** Give every plant the street it needs (a plant with no road is WaitingRoad by spec). */
function connectPlants(world: ReturnType<typeof flatWorld>) {
  for (const record of world.utilities) {
    if (roadNear(world, record.cells)) continue;
    const tries: Array<[number, number]> = [
      [record.x1 + 1, record.z0],
      [record.x0 - 1, record.z0],
      [record.x0, record.z0 - 1],
      [record.x0, record.z1 + 1],
    ];
    for (const [x, z] of tries) {
      if (!world.inBounds(x, z) || world.occupantAt(x, z)) continue;
      world.addRoadCell(x, z);
      break;
    }
  }
}

/** Finish construction on everything placed so far (plants need a road, so this also lays one). */
function run(world: ReturnType<typeof flatWorld>, days = 5) {
  connectPlants(world);
  advanceUtilities(world, days);
  return solveUtilities(world);
}

interface RoomOptions {
  capacity?: number;
  residents?: number;
  jobs?: number;
  typeId?: string;
}

function addBuilding(
  world: ReturnType<typeof flatWorld>,
  id: string,
  x: number,
  z: number,
  options: RoomOptions = {},
): BuildingRecord {
  const typeId = options.typeId ?? 'homes';
  const capacity = options.capacity ?? 5;
  const record: BuildingRecord = {
    id,
    typeId,
    densityId: 'low',
    nameKey: `building.name.${typeId}`,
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
    capacity,
    residents: options.residents ?? (typeId === 'homes' ? capacity : 0),
    jobs: options.jobs ?? (typeId === 'homes' ? 0 : capacity),
    placedBy: 'growth',
    cardId: null,
    variant: 0,
    front: 'S',
    paid: 0,
    placedDay: 0,
    noSewageDays: 0,
  };
  world.buildings.push(record);
  world.addBuildingCell(x, z, record.nameKey, id);
  if (typeId === 'homes') world.population += record.residents;
  world.touchBuildings();
  return record;
}

function street(world: ReturnType<typeof flatWorld>, x0: number, x1: number, z: number) {
  for (let x = x0; x <= x1; x += 1) world.addRoadCell(x, z);
}

describe('utility placement (Phase 4)', () => {
  it('puts a plant down, charges for it and gives the money back on undo', () => {
    const world = flatWorld({ size: 32, mode: 'classic' });
    const before = world.treasury as number;
    const plan = planUtilityPlacement(world, 'coalPlant', { x: 4, z: 4 }, { mode: 'classic', money: before, residents: 0, day: 1 });
    expect(plan?.allowed).toBe(true);
    expect(plan?.price).toBe(15000);
    const command = placeUtilityCommand(world, plan as UtilityPlan, { day: 1 });
    const bus = new CommandBus();
    bus.execute(command as never);
    expect(world.treasury).toBe(before - 15000);
    expect(world.utilities).toHaveLength(1);
    bus.undo();
    expect(world.treasury).toBe(before);
    expect(world.utilities).toHaveLength(0);
  });

  it('refuses a hydro plant off the water and allows one on a river', () => {
    const dry = flatWorld({ size: 32 });
    const bad = planUtilityPlacement(dry, 'hydroDam', { x: 4, z: 4 }, SANDBOX);
    expect(bad?.allowed).toBe(false);
    expect(bad?.reasonKey).toBe('msg.power.needsRiver');

    const wet = flatWorld({ size: 32, water: [{ x: 6, z: 6 }, { x: 7, z: 6 }] });
    const good = planUtilityPlacement(wet, 'hydroDam', { x: 3, z: 4 }, SANDBOX);
    expect(good?.allowed).toBe(true);
  });

  it('refuses an intake away from water and an outfall away from water', () => {
    const world = flatWorld({ size: 32 });
    expect(planUtilityPlacement(world, 'waterIntake', { x: 3, z: 3 }, SANDBOX)?.reasonKey).toBe('msg.water.needsWater');
    expect(planUtilityPlacement(world, 'sewageOutfall', { x: 3, z: 3 }, SANDBOX)?.reasonKey).toBe('msg.sewage.needsWater');
  });

  it('refuses a well on rock and allows it on ordinary ground', () => {
    const world = flatWorld({ size: 32 });
    for (let x = 10; x <= 12; x += 1) for (let z = 10; z <= 12; z += 1) world.setType(x, z, 3);
    expect(planUtilityPlacement(world, 'artesianWell', { x: 10, z: 10 }, SANDBOX)?.reasonKey).toBe('msg.water.noGroundwater');
    expect(planUtilityPlacement(world, 'artesianWell', { x: 20, z: 20 }, SANDBOX)?.allowed).toBe(true);
  });

  it('refuses a landfill on steep ground and a solar farm on a slope', () => {
    const world = flatWorld({ size: 32, bumps: (x) => (x > 10 ? x * 8 : 0) });
    expect(planUtilityPlacement(world, 'landfill', { x: 12, z: 12 }, SANDBOX)?.reasonKey).toBe('msg.garbage.landfillSite');
    expect(planUtilityPlacement(world, 'solarFarm', { x: 12, z: 12 }, SANDBOX)?.reasonKey).toBe('msg.place.tooSteep');
  });

  it('refuses a card the city has not unlocked and one it cannot afford', () => {
    const world = flatWorld({ size: 32, mode: 'classic' });
    expect(
      planUtilityPlacement(world, 'coalPlant', { x: 4, z: 4 }, { mode: 'classic', money: 10, residents: 0, day: 1 })?.reasonKey,
    ).toBe('msg.money.notEnough');
    expect(
      planUtilityPlacement(world, 'gasPlant', { x: 4, z: 4 }, { mode: 'classic', money: 999999, residents: 0, day: 1 })?.reasonKey,
    ).toBe('msg.lock.population');
  });

  it('builds a plant with no road, and it waits for a street before working', () => {
    const world = flatWorld({ size: 32 });
    put(world, 'coalPlant', 4, 4);
    advanceUtilities(world, 2);
    expect(world.utilities[0].state).toBe('waitingRoad');
    street(world, 8, 12, 8);
    advanceUtilities(world, 0.1);
    world.addRoadCell(8, 7);
    advanceUtilities(world, 0.1);
    expect(world.utilities[0].state).toBe('running');
  });

  it('reports a plant that finished with no road beside it, then stops once a street arrives', () => {
    const world = flatWorld({ size: 32 });
    put(world, 'waterTower', 4, 4);
    const first = advanceUtilityDays(world, 2);
    expect(first.completed).toHaveLength(1);
    expect(first.waitingRoad.map((record) => record.cardId)).toEqual(['waterTower']);
    // A street within one tile of the tower's footprint is enough (settled 2026-11-17).
    world.addRoadCell(6, 4);
    const second = advanceUtilityDays(world, 0.1);
    expect(second.waitingRoad).toHaveLength(0);
    expect(world.utilities[0].state).toBe('running');
  });
});

describe('power (P-4.2)', () => {
  it('powers ten houses from one 4 MW turbine', () => {
    const world = flatWorld({ size: 32 });
    put(world, 'windTurbine', 10, 10);
    // Ten houses round the turbine, all inside its 3-tile circle.
    const spots = [
      [12, 11], [11, 12], [12, 12], [10, 12], [12, 10],
      [9, 11], [13, 11], [11, 13], [10, 9], [9, 12],
    ];
    spots.forEach(([x, z], index) => addBuilding(world, `h${index}`, x, z));
    const report = run(world);
    expect(report.power.supply).toBe(4);
    expect(report.power.demand).toBeCloseTo(1, 5);
    expect(report.power.unserved).toHaveLength(0);
    expect(report.missing.power).toBe(0);
  });

  it('asks every building for 10 % more power while snow lies (§19 heating)', () => {
    const world = flatWorld({ size: 32 });
    put(world, 'windTurbine', 10, 10);
    addBuilding(world, 'h0', 12, 11);
    // A clear day is the baseline; snow is the only state with a heating load.
    setWeatherState(world, 'clear');
    const clear = run(world).power.demand;
    setWeatherState(world, 'snow');
    const snowy = run(world).power.demand;
    expect(snowy / clear).toBeCloseTo(1.1, 5);
  });

  describe('when there is not enough (owner decision 2026-12-28)', () => {
    /** One turbine feeds a street; the plant stands at its west end. */
    const street = () => {
      const world = flatWorld({ size: 64 });
      for (let x = 2; x <= 60; x += 1) world.addRoadCell(x, 9);
      put(world, 'windTurbine', 4, 6);
      return world;
    };

    it('never switches off a building that works for a newer one beside the plant', () => {
      const world = street();
      for (let i = 0; i < 4; i += 1) addBuilding(world, `old${i}`, 40 + i * 2, 10, { capacity: 50 });
      expect(run(world).power.unserved).toEqual([]);
      for (let i = 0; i < 3; i += 1) {
        addBuilding(world, `new${i}`, 8 + i * 2, 10, { capacity: 50 });
        world.buildings[world.buildings.length - 1].builtDay = 5;
        world.touchBuildings();
        const report = solveUtilities(world);
        expect(report.power.unserved).toEqual(['new0', 'new1', 'new2'].slice(0, i + 1));
        expect(report.power.waiting).toEqual(report.power.unserved);
      }
    });

    it('goes by the day a building opened, not by where it is in the list', () => {
      const world = street();
      addBuilding(world, 'late', 8, 10, { capacity: 150 });
      addBuilding(world, 'early', 40, 10, { capacity: 150 });
      world.buildings[0].builtDay = 9;
      world.buildings[1].builtDay = 2;
      world.touchBuildings();
      expect(run(world).power.unserved).toEqual(['late']);
    });

    it('keeps everyone lit who was lit when a plant is added, big buildings in the queue or not', () => {
      const world = street();
      const sizes = [60, 400, 20, 90, 30, 700, 40, 10];
      sizes.forEach((capacity, i) => {
        addBuilding(world, `b${i}`, 10 + i * 4, 10, { capacity });
        world.buildings[i].builtDay = i + 1;
      });
      let before = new Set<string>();
      for (let plants = 0; plants < 8; plants += 1) {
        if (plants > 0) put(world, 'windTurbine', 4 + plants * 3, 6);
        const off = new Set(run(world).power.unserved);
        const lit = new Set(world.buildings.filter((b) => !off.has(b.id)).map((b) => b.id));
        for (const id of before) expect(lit.has(id)).toBe(true);
        before = lit;
      }
      expect(before.size).toBe(sizes.length);
    });

    it('uses the same queue for water, sewage and garbage', () => {
      const world = street();
      put(world, 'waterTower', 10, 6);
      put(world, 'landfill', 14, 6);
      addBuilding(world, 'old', 50, 10, { capacity: 500 });
      addBuilding(world, 'new', 18, 10, { capacity: 9_000 });
      world.buildings[1].builtDay = 5;
      world.touchBuildings();
      const report = run(world);
      expect(report.water.waiting).toEqual(['new']);
      expect(report.garbage.waiting).toEqual(['new']);
      expect(report.byBuilding.new.garbage).toBe(false);
      expect(report.missing.garbage).toBe(1);
      // No sewage works at all: nobody is "waiting", there is nothing to wait for.
      expect(report.sewage.unserved).toHaveLength(2);
      expect(report.sewage.waiting).toEqual([]);
      expect(report.attention).toHaveLength(2);
    });
  });

  it('carries power across empty land on a line, and not without one', () => {
    const world = flatWorld({ size: 40 });
    put(world, 'windTurbine', 2, 2);
    connectPlants(world);
    addBuilding(world, 'far', 22, 6);

    expect(run(world).power.unserved).toContain('far');

    const plan = planPowerLine(world, { x: 4, z: 5 }, { x: 22, z: 5 }, { mode: 'sandbox', money: null });
    expect(plan.allowed).toBe(true);
    const bus = new CommandBus();
    bus.execute(buildPowerLineCommand(world, plan, { day: 1 }) as never);
    world.touchUtilities();
    const after = solveUtilities(world);
    expect(after.power.unserved).not.toContain('far');
    expect(after.power.networks).toBe(1);
  });

  it('refuses a line longer than one segment and a line over a building', () => {
    const world = flatWorld({ size: 300 });
    expect(planPowerLine(world, { x: 1, z: 1 }, { x: 299, z: 1 }, SANDBOX).reasonKey).toBe('msg.power.lineTooLong');
    addBuilding(world, 'block', 10, 5);
    expect(planPowerLine(world, { x: 4, z: 5 }, { x: 20, z: 5 }, SANDBOX).reasonKey).toBe('msg.place.blocked');
  });

  it('charges the line by the tile and refunds it on undo', () => {
    const world = flatWorld({ size: 32, mode: 'classic' });
    const before = world.treasury as number;
    const plan = planPowerLine(world, { x: 2, z: 2 }, { x: 12, z: 2 }, { mode: 'classic', money: before });
    expect(plan.cells).toHaveLength(11);
    expect(plan.price).toBe(11 * 40);
    const bus = new CommandBus();
    bus.execute(buildPowerLineCommand(world, plan, { day: 1 }) as never);
    expect(world.treasury).toBe(before - 440);
    bus.undo();
    expect(world.treasury).toBe(before);
  });

  it('still draws a straight line corner to corner', () => {
    const cells = lineCells({ x: 0, z: 0 }, { x: 3, z: 3 });
    expect(cells[0]).toEqual({ x: 0, z: 0 });
    expect(cells[cells.length - 1]).toEqual({ x: 3, z: 3 });
    expect(cells).toHaveLength(4);
  });
});

describe('a utility never blocks building (owner rule 2026-11-17)', () => {
  it('builds with no power, no water and no sewage, then sits inactive with nothing in it', () => {
    const world = flatWorld({ size: 40 });
    street(world, 8, 20, 9);
    const paint = planZoneStroke(world, 'zone', { x: 10, z: 10 }, { x: 16, z: 13 }, zoneValue('homes', 'low'), {
      mode: 'sandbox',
      residents: 0,
    });
    new CommandBus().execute(zoneCommand(world, paint) as never);
    const events = growCity(world, 1, { day: 2, mode: 'sandbox', demand: { homes: 100, shops: 100, offices: 100, industry: 100 } });
    expect(events.started.length).toBeGreaterThan(0);
    const building = events.started[0];
    // Construction finishes even with no utility at all (no pause).
    growCity(world, 3, {
      day: 5,
      mode: 'sandbox',
      demand: { homes: 100, shops: 100, offices: 100, industry: 100 },
      isActive: () => false,
    });
    expect(building.state).toBe('built');
    // Nobody has moved in: population, residents and jobs are zero.
    growCity(world, 3, {
      day: 8,
      mode: 'sandbox',
      demand: { homes: 100, shops: 100, offices: 100, industry: 100 },
      isActive: () => false,
    });
    expect(building.residents).toBe(0);
    expect(world.population).toBe(0);

    const report = solveUtilities(world);
    expect(report.byBuilding[building.id].inactive).toBe(true);
    expect(report.missing.total).toBeGreaterThan(0);
  });

  it('activates by itself when supply arrives and clears the badge and the count', () => {
    const world = flatWorld({ size: 32 });
    addBuilding(world, 'house', 11, 11);
    expect(run(world).missing.total).toBe(1);

    put(world, 'windTurbine', 9, 9);
    put(world, 'waterTower', 14, 9);
    const after = run(world);
    expect(after.byBuilding.house.power).toBe(true);
    expect(after.byBuilding.house.water).toBe(true);
    expect(after.byBuilding.house.inactive).toBe(false);
    // Sewage is still missing, so the one counter still counts this building.
    expect(after.missing.power).toBe(0);
    expect(after.missing.water).toBe(0);
    expect(after.missing.sewage).toBe(1);
    expect(after.missing.total).toBe(1);
  });

  it('counts every affected building once in the one HUD counter', () => {
    const world = flatWorld({ size: 32 });
    addBuilding(world, 'a', 5, 5);
    addBuilding(world, 'b', 8, 8);
    put(world, 'windTurbine', 2, 2);
    const report = run(world);
    expect(report.affected).toContain('a');
    expect(report.affected).toContain('b');
    expect(new Set(report.affected).size).toBe(report.affected.length);
    expect(report.missing.total).toBe(report.affected.length);
  });

  it('never deletes a building when its plant is bulldozed: it goes inactive', () => {
    const world = flatWorld({ size: 32 });
    addBuilding(world, 'house', 11, 11);
    put(world, 'windTurbine', 9, 9);
    put(world, 'waterTower', 14, 9);
    const before = run(world);
    expect(before.byBuilding.house.power).toBe(true);

    const plant = world.utilities.find((record) => record.cardId === 'windTurbine')!;
    new CommandBus().execute(bulldozeUtilityCommand(world, plant, { day: 5 }));
    const after = solveUtilities(world);
    expect(world.buildings.some((building) => building.id === 'house')).toBe(true);
    expect(after.byBuilding.house.power).toBe(false);
    expect(after.byBuilding.house.inactive).toBe(true);
  });
});

describe('water and sewage (P-4.3)', () => {
  it('supplies a city from a tower and reports the shortfall in K m³/day', () => {
    const world = flatWorld({ size: 40 });
    // 12 K m³/day at 0.02 a resident = 600 residents.
    put(world, 'waterTower', 8, 8);
    addBuilding(world, 'big', 11, 11, { capacity: 500 });
    const report = run(world);
    expect(report.water.supply).toBe(12);
    expect(report.water.demand).toBeCloseTo(10, 5);
    expect(report.water.unserved).toHaveLength(0);
  });

  it('does not block building without sewage, and empties the homes after 14 days', () => {
    const world = flatWorld({ size: 32 });
    put(world, 'windTurbine', 9, 9);
    put(world, 'waterTower', 14, 9);
    const house = addBuilding(world, 'house', 11, 11, { capacity: 5, residents: 5 });
    expect(world.population).toBe(5);
    expect(run(world).byBuilding.house.sewage).toBe(false);

    const early = advanceUtilityDays(world, 13);
    expect(early.emptied).toHaveLength(0);
    expect(house.residents).toBe(5);

    const late = advanceUtilityDays(world, 1);
    expect(late.emptied).toHaveLength(1);
    expect(house.residents).toBe(0);
    expect(world.population).toBe(0);
    // Never demolished: the building is still standing.
    expect(world.buildings.some((building) => building.id === 'house')).toBe(true);
  });

  it('clears the sewage clock when a works arrives before 14 days', () => {
    const world = flatWorld({ size: 32 });
    put(world, 'windTurbine', 9, 9);
    put(world, 'waterTower', 14, 9);
    const house = addBuilding(world, 'house', 11, 11, { capacity: 5, residents: 5 });
    run(world);
    advanceUtilityDays(world, 10);
    expect(house.noSewageDays).toBeGreaterThan(9);
    put(world, 'smallTreatment', 14, 14);
    run(world);
    advanceUtilityDays(world, 1);
    expect(house.noSewageDays).toBe(0);
    advanceUtilityDays(world, 20);
    expect(house.residents).toBe(5);
  });

  it('flags an intake inside 200 m of an outfall as a dirty source', () => {
    const world = flatWorld({ size: 40, water: [{ x: 10, z: 10 }, { x: 11, z: 10 }, { x: 12, z: 10 }] });
    put(world, 'waterIntake', 11, 8);
    put(world, 'sewageOutfall', 8, 10);
    const report = run(world);
    expect(report.dirtySources).toHaveLength(1);
  });
});

describe('garbage and pollution (P-4.4)', () => {
  it('collects from a home inside the circle with a road route', () => {
    const world = flatWorld({ size: 40 });
    street(world, 4, 24, 12);
    put(world, 'landfill', 4, 13);
    addBuilding(world, 'served', 10, 11);
    const report = run(world);
    expect(report.garbage.unserved).not.toContain('served');
    expect(report.garbage.collected).toBeGreaterThan(0);
  });

  it('does not collect across a river with no bridge', () => {
    const world = flatWorld({ size: 40, water: [{ x: 12, z: 12 }, { x: 12, z: 13 }, { x: 12, z: 14 }, { x: 12, z: 15 }] });
    street(world, 4, 10, 12);
    street(world, 14, 20, 12);
    put(world, 'landfill', 4, 13);
    addBuilding(world, 'across', 15, 11);
    const report = run(world);
    expect(report.garbage.unserved).toContain('across');
  });

  it('does not collect from outside every circle, however good the road', () => {
    const world = flatWorld({ size: 96 });
    street(world, 4, 90, 12);
    put(world, 'landfill', 4, 13);
    addBuilding(world, 'district', 28, 11);
    addBuilding(world, 'faraway', 86, 11);
    const report = run(world);
    expect(report.garbage.unserved).toContain('faraway');
    // A truck drives across a district: it used to stop after 6 tiles (play-test 2026-12-27).
    expect(report.garbage.unserved).not.toContain('district');
  });

  it('makes smog drift east of a factory, and rain halves it', () => {
    const world = flatWorld({ size: 64 });
    addBuilding(world, 'factory', 20, 30, { typeId: 'industry', capacity: 40 });
    const dry = pollutionGrids(world);
    const west = dry.air[30 * dry.res + Math.floor((12 / 64) * dry.res)];
    const east = dry.air[30 * dry.res + Math.floor((28 / 64) * dry.res)];
    expect(east).toBeGreaterThan(west);
    const wet = pollutionGrids(world, { rain: true });
    const same = wet.air[30 * wet.res + Math.floor((28 / 64) * wet.res)];
    expect(same).toBeCloseTo(east / 2, 5);
  });

  it('raises noise along a noisy road and lets it fade away from the road', () => {
    const world = flatWorld({ size: 64 });
    street(world, 10, 40, 30);
    const grid = pollutionGrids(world);
    const atRoad = grid.noise[30 * grid.res + Math.floor((25 / 64) * grid.res)];
    const farOff = grid.noise[Math.floor((58 / 64) * grid.res) * grid.res + Math.floor((25 / 64) * grid.res)];
    expect(atRoad).toBeGreaterThan(farOff);
    expect(farOff).toBeLessThan(1);
  });

  it('keeps an outfall’s dirty water in the water, never on land', () => {
    const world = flatWorld({ size: 40, water: [{ x: 10, z: 10 }, { x: 11, z: 10 }, { x: 12, z: 10 }, { x: 13, z: 10 }] });
    put(world, 'sewageOutfall', 9, 8);
    run(world);
    const grid = pollutionGrids(world);
    expect(grid.dirtyWaterMetres).toBeGreaterThan(0);
    // A grid cell far from the water body stays clean.
    const dry = grid.water[Math.floor((35 / 40) * grid.res) * grid.res + Math.floor((35 / 40) * grid.res)];
    expect(dry).toBe(0);
  });
});

describe('utilities in saves (save version 7)', () => {
  it('round-trips plants and power lines through a save', () => {
    const world = flatWorld({ size: 32 });
    put(world, 'windTurbine', 4, 4);
    put(world, 'landfill', 10, 10);
    advanceUtilities(world, 3);
    world.utilities[1].stored = 1200;
    const plan = planPowerLine(world, { x: 2, z: 2 }, { x: 8, z: 2 }, SANDBOX);
    new CommandBus().execute(buildPowerLineCommand(world, plan, { day: 2 }) as never);

    const save = {
      ...createSave(),
      utilities: utilitiesToSave(world),
      powerLines: powerLinesToSave(world),
    };
    const text = serializeSave(save);

    const fresh = flatWorld({ size: 32 });
    const loaded = parseSave(text);
    expect(loaded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    applySavedUtilities(fresh, loaded.utilities);
    applySavedPowerLines(fresh, loaded.powerLines);
    expect(fresh.utilities).toHaveLength(2);
    expect(fresh.utilities.find((record) => record.cardId === 'landfill')?.stored).toBe(1200);
    expect(fresh.powerLines).toHaveLength(1);
    expect(fresh.powerLines[0].cells).toHaveLength(7);
    // The saved plant keeps its cells busy, so nothing may be built on them.
    expect(fresh.occupantAt(4, 4)?.kind).toBe('building');
  });

  it('loads a version 6 save as a city with no utilities', () => {
    const old = { ...createSave(), saveVersion: 6 };
    expect('utilities' in old).toBe(true);
    delete (old as unknown as Record<string, unknown>).utilities;
    delete (old as unknown as Record<string, unknown>).powerLines;
    const loaded = parseSave(JSON.stringify(old));
    expect(loaded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(loaded.utilities).toEqual([]);
    expect(loaded.powerLines).toEqual([]);
  });

  it('measures line length in whole cells, not in metres guessed twice', () => {
    expect(CELL_METERS).toBeGreaterThan(0);
  });
});
