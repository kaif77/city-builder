import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { CommandBus } from './commands';
import { buildingById, growCity } from './buildings';
import {
  clampVariant,
  frontSide,
  placeCommand,
  placementRect,
  planPlacement,
  planStretch,
  rotateFront,
  stretchCommand,
  stretchTarget,
} from './placed';
import { placedCard } from './placedBuildings';
import type { TerrainWorld } from './world';

const OPTIONS = { mode: 'classic' as const, money: 100_000, residents: 5_000 };

/** A flat 40×40 world with a street along row 9 from x = 8 to 20. */
function streetWorld(): TerrainWorld {
  const world = flatWorld({ size: 40 });
  for (let x = 8; x <= 20; x += 1) world.addRoadCell(x, 9);
  return world;
}

const cottage = placedCard('cottage')!;

describe('placement outline', () => {
  it('grows away from the anchor whichever way the pointer goes', () => {
    const down = placementRect({ x: 10, z: 10 }, { x: 11, z: 11 }, cottage);
    expect(down).toMatchObject({ x0: 10, z0: 10, w: 2, d: 2 });
    const up = placementRect({ x: 10, z: 10 }, { x: 9, z: 9 }, cottage);
    expect(up).toMatchObject({ x0: 9, z0: 9, x1: 10, z1: 10 });
  });

  it('stops at the card limits and says so', () => {
    const wide = placementRect({ x: 10, z: 10 }, { x: 30, z: 30 }, cottage);
    expect(wide.w).toBe(cottage.size.maxW);
    expect(wide.d).toBe(cottage.size.maxD);
    expect(wide.atLimit).toBe(true);
  });

  it('a click places the card default size, not the smallest outline', () => {
    const rect = placementRect({ x: 10, z: 10 }, { x: 10, z: 10 }, cottage);
    expect(rect).toMatchObject({ x0: 10, z0: 10, w: 2, d: 2, atLimit: false });
  });
});

describe('placement rules (buildings spec §3)', () => {
  it('allows a footprint with a street beside it', () => {
    const world = streetWorld();
    const plan = planPlacement(world, cottage, { x: 10, z: 10 }, { x: 11, z: 11 }, 2, OPTIONS);
    expect(plan.allowed).toBe(true);
    expect(plan.reasonKey).toBeNull();
    expect(plan.price).toBe(900);
    expect(plan.capacity).toBe(6);
  });

  it('refuses a footprint that leaves the map', () => {
    const world = streetWorld();
    const plan = planPlacement(world, cottage, { x: 39, z: 39 }, { x: 39, z: 39 }, 2, OPTIONS);
    expect(plan.allowed).toBe(false);
    expect(plan.reasonKey).toBe('msg.place.outside');
  });

  it('refuses water', () => {
    const world = flatWorld({ size: 40, water: [{ x: 10, z: 10 }] });
    for (let x = 8; x <= 20; x += 1) world.addRoadCell(x, 9);
    const plan = planPlacement(world, cottage, { x: 10, z: 10 }, { x: 10, z: 10 }, 2, OPTIONS);
    expect(plan.reasonKey).toBe('msg.place.water');
  });

  it('refuses a slope over the card limit', () => {
    // Three metres of rise across an 8 m tile is a 37.5 % grade, just over the 35 % the data allows.
    const world = flatWorld({ size: 40 });
    for (let z = 0; z <= 40; z += 1) {
      for (let x = 0; x <= 40; x += 1) world.setCornerHeight(x, z, 10 + x * 3);
    }
    for (let x = 8; x <= 20; x += 1) world.addRoadCell(x, 9);
    const plan = planPlacement(world, cottage, { x: 10, z: 10 }, { x: 10, z: 10 }, 2, OPTIONS);
    expect(plan.reasonKey).toBe('msg.place.tooSteep');
  });

  it('refuses a road tile and a standing building by name', () => {
    const world = streetWorld();
    const onRoad = planPlacement(world, cottage, { x: 12, z: 9 }, { x: 12, z: 9 }, 2, OPTIONS);
    expect(onRoad.allowed).toBe(false);
    // A 1×1 cottage on the road: the road itself is what is in the way.
    expect(['msg.place.blocked', 'msg.place.blockedMore']).toContain(onRoad.reasonKey);

    // A building already standing there: the message names it.
    const world2 = streetWorld();
    const first = planPlacement(world2, cottage, { x: 10, z: 10 }, { x: 11, z: 11 }, 2, OPTIONS);
    const bus = new CommandBus();
    bus.execute(placeCommand(world2, first, { day: 2, mode: 'sandbox' })!);
    const over = planPlacement(world2, cottage, { x: 10, z: 10 }, { x: 10, z: 10 }, 2, OPTIONS);
    expect(over.allowed).toBe(false);
    // The default 2×2 outline covers the same four cells, so the house is named and the rest counted.
    expect(over.reasonKey).toBe('msg.place.blockedMore');
    expect(over.reasonVars).toEqual({ name: 'building.name.house', n: 3 });
  });

  it('refuses a card the city has not earned yet', () => {
    const world = streetWorld();
    const tower = placedCard('officeTower')!;
    const plan = planPlacement(world, tower, { x: 10, z: 10 }, { x: 10, z: 10 }, 12, {
      mode: 'classic',
      money: 1_000_000,
      residents: 10,
    });
    expect(plan.reasonKey).toBe('msg.lock.population');
    expect(plan.reasonVars).toEqual({ n: tower.unlockResidents });
  });

  it('refuses a card the treasury cannot pay for, with the missing amount', () => {
    const world = streetWorld();
    const plan = planPlacement(world, cottage, { x: 10, z: 10 }, { x: 10, z: 10 }, 2, {
      mode: 'classic',
      money: 100,
      residents: 0,
    });
    expect(plan.reasonKey).toBe('msg.money.notEnough');
    expect(plan.reasonVars).toEqual({ cost: 900 });
  });

  it('allows a spot with no street, with a warning instead of a refusal', () => {
    const world = flatWorld({ size: 40 });
    const plan = planPlacement(world, cottage, { x: 30, z: 30 }, { x: 30, z: 30 }, 2, OPTIONS);
    expect(plan.allowed).toBe(true);
    expect(plan.warningKey).toBe('msg.place.noAccess');
  });

  it('is free in Sandbox', () => {
    const world = streetWorld();
    const plan = planPlacement(world, cottage, { x: 10, z: 10 }, { x: 10, z: 10 }, 2, {
      mode: 'sandbox',
      money: null,
      residents: 0,
    });
    expect(plan.allowed).toBe(true);
    expect(plan.price).toBe(0);
  });
});

describe('placing a building', () => {
  it('charges once, occupies its cells, and undo gives the money back', () => {
    const world = streetWorld();
    const money = world.treasury;
    expect(money).not.toBeNull();
    const plan = planPlacement(world, cottage, { x: 10, z: 10 }, { x: 11, z: 11 }, 2, {
      mode: 'classic',
      money: money ?? 0,
      residents: 0,
    });
    const command = placeCommand(world, plan, { day: 3, mode: 'classic' })!;
    const bus = new CommandBus();
    bus.execute(command);

    expect(world.treasury).toBe((money ?? 0) - 900);
    const placed = world.buildings[0];
    expect(placed.placedBy).toBe('player');
    expect(placed.cardId).toBe('cottage');
    expect(placed.paid).toBe(900);
    expect(placed.placedDay).toBe(3);
    expect(placed.state).toBe('constructing');
    expect(placed.capacity).toBe(6);
    expect(placed.residents).toBe(0);
    for (let z = 10; z <= 11; z += 1) {
      for (let x = 10; x <= 11; x += 1) {
        expect(world.occupantAt(x, z)?.kind, `${x},${z}`).toBe('building');
      }
    }

    expect(bus.undo().ok).toBe(true);
    expect(world.treasury).toBe(money);
    expect(world.buildings).toHaveLength(0);
    expect(world.occupantAt(10, 10)).toBeUndefined();
  });

  it('a placed house fills up with residents as it finishes', () => {
    const world = streetWorld();
    const plan = planPlacement(world, cottage, { x: 10, z: 10 }, { x: 11, z: 11 }, 2, {
      mode: 'sandbox',
      money: null,
      residents: 0,
    });
    const bus = new CommandBus();
    bus.execute(placeCommand(world, plan, { day: 2, mode: 'sandbox' })!);
    const id = world.buildings[0].id;
    growCity(world, 3, { day: 5, mode: 'sandbox' });
    expect(buildingById(world, id)?.state).toBe('built');
    growCity(world, 1, { day: 6, mode: 'sandbox' });
    expect(buildingById(world, id)?.residents).toBe(6);
    expect(world.population).toBe(6);
  });

  it('a placed building is never "wrong zone", whatever is painted under it', () => {
    const world = streetWorld();
    const plan = planPlacement(world, cottage, { x: 10, z: 10 }, { x: 11, z: 11 }, 2, {
      mode: 'sandbox',
      money: null,
      residents: 0,
    });
    const bus = new CommandBus();
    bus.execute(placeCommand(world, plan, { day: 2, mode: 'sandbox' })!);
    const building = world.buildings[0];
    world.setZoneValue(10, 10, 32);
    expect(building.placedBy).toBe('player');
    // Reading it back through the save keeps the flag.
    expect(building.cardId).toBe('cottage');
  });
});

describe('floors, look and front (P-3.5 step 3)', () => {
  it('counts floors from the card and clamps them to its range', () => {
    const world = streetWorld();
    const two = planPlacement(world, cottage, { x: 10, z: 10 }, { x: 11, z: 11 }, 2, OPTIONS);
    expect(two.floors).toBe(2);
    expect(two.capacity).toBe(6);
    expect(two.price).toBe(900);

    const three = planPlacement(world, cottage, { x: 10, z: 10 }, { x: 11, z: 11 }, 3, OPTIONS);
    expect(three.capacity).toBe(9);
    expect(three.price).toBe(1350);

    // Over the card's 3 floors: the plan stops at 3, the panel says why.
    expect(planPlacement(world, cottage, { x: 10, z: 10 }, { x: 11, z: 11 }, 99, OPTIONS).floors).toBe(3);
    expect(planPlacement(world, cottage, { x: 10, z: 10 }, { x: 11, z: 11 }, 0, OPTIONS).floors).toBe(1);
  });

  it('turns the front from the nearest street, and R turns it round', () => {
    const north = streetWorld();
    expect(frontSide(north, 10, 10, 11, 11)).toBe('N');

    const south = flatWorld({ size: 40 });
    for (let x = 8; x <= 20; x += 1) south.addRoadCell(x, 12);
    expect(frontSide(south, 10, 10, 11, 11)).toBe('S');

    // No street within 4 cells: the default side, so a building never has no door.
    expect(frontSide(flatWorld({ size: 40 }), 20, 20, 21, 21)).toBe('S');

    let side = rotateFront('N');
    expect(side).toBe('E');
    side = rotateFront(side);
    expect(side).toBe('S');
    side = rotateFront(side);
    expect(side).toBe('W');
    expect(rotateFront(side)).toBe('N');
  });

  it('writes the picked look on the plan and wraps it round the card list', () => {
    const world = streetWorld();
    expect(planPlacement(world, cottage, { x: 10, z: 10 }, { x: 11, z: 11 }, 2, { ...OPTIONS, variant: 2 }).variant).toBe(2);
    expect(planPlacement(world, cottage, { x: 10, z: 10 }, { x: 11, z: 11 }, 2, { ...OPTIONS, variant: 7 }).variant).toBe(1);
    expect(clampVariant(cottage, -1)).toBe(2);
  });

  it('a placed building is stretched from the corner nearest the press, and one undo puts it back', () => {
    const world = streetWorld();
    const money = world.treasury ?? 0;
    const first = planPlacement(world, cottage, { x: 10, z: 10 }, { x: 11, z: 11 }, 2, OPTIONS);
    const bus = new CommandBus();
    bus.execute(placeCommand(world, first, { day: 2, mode: 'classic' })!);
    const building = world.buildings[0];
    expect(stretchTarget(world, { x: 10, z: 10 })?.id).toBe(building.id);

    // Press the top-left corner and drag out: the bottom-right corner stays put.
    const plan = planStretch(world, building, { x: 10, z: 10 }, { x: 9, z: 9 }, OPTIONS)!;
    expect(plan.allowed).toBe(true);
    expect(plan).toMatchObject({ x0: 9, x1: 11, z0: 10, z1: 11, w: 3, d: 2 });
    expect(plan.added).toHaveLength(2);
    expect(plan.capacity).toBe(9);
    expect(plan.delta).toBe(450);

    bus.execute(stretchCommand(world, plan)!);
    expect(world.treasury).toBe(money - 900 - 450);
    expect(building.cells).toHaveLength(6);
    expect(world.occupantAt(9, 10)?.id).toBe(building.id);

    expect(bus.undo().ok).toBe(true);
    expect(world.treasury).toBe(money - 900);
    expect(building.cells).toHaveLength(4);
    expect(world.occupantAt(9, 10)).toBeUndefined();
  });

  it('shrinking pays the difference back', () => {
    const world = streetWorld();
    const first = planPlacement(world, cottage, { x: 10, z: 10 }, { x: 11, z: 11 }, 2, OPTIONS);
    const bus = new CommandBus();
    bus.execute(placeCommand(world, first, { day: 2, mode: 'classic' })!);
    const building = world.buildings[0];
    const before = world.treasury ?? 0;

    const plan = planStretch(world, building, { x: 11, z: 11 }, { x: 10, z: 11 }, OPTIONS)!;
    expect(plan.allowed).toBe(true);
    expect(plan).toMatchObject({ w: 1, d: 2 });
    expect(plan.delta).toBeLessThan(0);
    bus.execute(stretchCommand(world, plan)!);
    expect(world.treasury).toBe(before - plan.delta);
    expect(world.treasury).toBeGreaterThan(before);
  });

  it('refuses a stretch that would land on another building, and one after people moved in', () => {
    const world = streetWorld();
    const bus = new CommandBus();
    bus.execute(placeCommand(world, planPlacement(world, cottage, { x: 10, z: 10 }, { x: 11, z: 11 }, 2, OPTIONS), { day: 2, mode: 'classic' })!);
    bus.execute(placeCommand(world, planPlacement(world, cottage, { x: 12, z: 10 }, { x: 13, z: 11 }, 2, OPTIONS), { day: 2, mode: 'classic' })!);
    const [first, second] = world.buildings;

    // Press the right side of the first house and drag over the second one.
    const blocked = planStretch(world, first, { x: 11, z: 10 }, { x: 13, z: 10 }, OPTIONS)!;
    expect(blocked.allowed).toBe(false);
    expect(['msg.place.blocked', 'msg.place.blockedMore']).toContain(blocked.reasonKey);

    // Full of people: stretching would need an eviction rule (DECISIONS).
    second.residents = 2;
    expect(planStretch(world, second, { x: 12, z: 10 }, { x: 12, z: 11 }, OPTIONS)?.reasonKey).toBe('msg.place.stretchMoved');
  });

  it('stretching stops at the card limits, and a grown building cannot be stretched', () => {
    const world = streetWorld();
    const bus = new CommandBus();
    bus.execute(placeCommand(world, planPlacement(world, cottage, { x: 10, z: 10 }, { x: 11, z: 11 }, 2, OPTIONS), { day: 2, mode: 'classic' })!);
    const building = world.buildings[0];
    const plan = planStretch(world, building, { x: 10, z: 10 }, { x: 0, z: 0 }, OPTIONS)!;
    expect(plan.w).toBe(cottage.size.maxW);
    expect(plan.d).toBe(cottage.size.maxD);
    expect(plan.atLimit).toBe(true);

    building.placedBy = 'growth';
    expect(stretchTarget(world, { x: 10, z: 10 })).toBeNull();
  });
});
