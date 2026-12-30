import { emitFeed } from './feed';
import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import {
  ALREADY_BURNING_KEY,
  applySavedFires,
  douseMinutesFor,
  hasWater,
  engineReaches,
  fireReport,
  fireRiskOf,
  firesToSave,
  isBurning,
  rollFires,
  startFire,
  stepFires,
} from './fire';
import { layerView } from './layers';
import {
  SERVICE_RULES,
  advanceServiceDays,
  placeServiceCommand,
  planServicePlacement,
  type ServiceRecord,
} from './services';
import { utilityCard } from './utilities';
import type { ModeId, TerrainWorld } from './world';

/**
 * Fire and firefighting (Phase 6, piece P-6.5): `docs/specs/fire.md` §2, §4, §9, §15, §17, §19-§21,
 * with the Firefighters layer from `map-layers.md`.
 */

/** A flat world with a street along row 9, from x = 4 to the far side. */
function streetWorld(mode: ModeId = 'classic', size = 40): TerrainWorld {
  const world = flatWorld({ size, mode });
  for (let x = 4; x < size - 2; x += 1) world.addRoadCell(x, 9);
  return world;
}

/** A finished home with people in it, beside the street. */
function home(world: TerrainWorld, id: string, x: number, z: number, residents = 40): BuildingRecord {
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

/** A running plant of a kind, so a service building counts as supplied. */
function plant(world: TerrainWorld, cardId: string, x0: number, z0: number) {
  const card = utilityCard(cardId)!;
  const cells: Array<{ x: number; z: number }> = [];
  for (let z = z0; z < z0 + card.d; z += 1) {
    for (let x = x0; x < x0 + card.w; x += 1) cells.push({ x, z });
  }
  world.utilities.push({
    id: `u${world.nextUtilityId}`,
    cardId: card.id,
    categoryId: card.categoryId,
    nameKey: card.nameKey,
    x0,
    z0,
    x1: x0 + card.w - 1,
    z1: z0 + card.d - 1,
    cells,
    state: 'running',
    daysLeft: 0,
    builtDay: 1,
    paid: 0,
    stored: 0,
  });
  world.nextUtilityId += 1;
  world.touchUtilities();
}

/** A finished volunteer fire house beside the street, with power and water. */
function fireHouse(world: TerrainWorld): ServiceRecord {
  plant(world, 'windTurbine', 5, 5);
  plant(world, 'waterTower', 2, 3);
  const plan = planServicePlacement(world, 'volunteerFireHouse', { x: 3, z: 7 }, {
    mode: world.meta.mode,
    money: world.treasury,
    residents: 0,
    day: 1,
  })!;
  expect(plan.allowed).toBe(true);
  placeServiceCommand(world, plan, { day: 1 })!.do();
  advanceServiceDays(world, SERVICE_RULES.constructionDays);
  return world.services[0];
}

const never = () => 1;
const always = () => 0;

describe('fire', () => {
  it('rolls no risk in Sandbox, the base risk in Classic and 1.5× in Tough, and 2× for industry', () => {
    const sandbox = streetWorld('sandbox');
    const classic = streetWorld('classic');
    const tough = streetWorld('tough');
    const industry: BuildingRecord = { ...home(classic, 'i1', 8, 10), typeId: 'industry', residents: 0, jobs: 20 };
    classic.buildings = [...classic.buildings, industry];

    expect(fireRiskOf(sandbox, home(sandbox, 's1', 5, 10))).toBe(0);
    const base = fireRiskOf(classic, home(classic, 'h1', 5, 10));
    expect(base).toBeGreaterThan(0);
    expect(fireRiskOf(tough, home(tough, 't1', 5, 10))).toBeCloseTo(base * 1.5, 10);
    expect(fireRiskOf(classic, industry)).toBeCloseTo(base * 2, 10);

    // A Sandbox never catches, even with a roll that always says yes.
    expect(rollFires(sandbox, 1, { day: 2, random: always })).toHaveLength(0);
    expect(rollFires(classic, 1, { day: 2, random: always }).length).toBeGreaterThan(0);
  });

  it('empties a burning building at once and refuses a second fire on the same one', () => {
    const world = streetWorld();
    const record = home(world, 'h1', 5, 10, 40);
    expect(world.population).toBe(40);

    const fire = startFire(world, 'h1', { day: 3 })!;
    expect(fire).not.toBeNull();
    expect(isBurning(world, 'h1')).toBe(true);
    expect(record.residents).toBe(0);
    expect(world.population).toBe(0);
    // fire.md §3: the guard, and the one message it shows.
    expect(startFire(world, 'h1', { day: 3 })).toBeNull();
    expect(ALREADY_BURNING_KEY).toBe('msg.fire.alreadyBurning');
    // Sandbox: never.
    const sandbox = streetWorld('sandbox');
    home(sandbox, 's1', 5, 10);
    expect(startFire(sandbox, 's1', { day: 3 })).toBeNull();
  });

  it('full fire cover puts a fire out 15 minutes after the engines arrive, and nothing spreads', () => {
    const world = streetWorld();
    for (let index = 0; index < 4; index += 1) home(world, `h${index + 1}`, 5 + index, 10);
    fireHouse(world);
    startFire(world, 'h2', { day: 4 });

    const events = stepFires(world, 30, { day: 4, random: always });
    expect(events.spread).toHaveLength(0);
    expect(world.fires.filter((fire) => !fire.out)).toHaveLength(0);
    expect(events.out).toHaveLength(1);
    expect(events.ruined).toHaveLength(0);
  });

  it('without cover a neighbour catches once an hour, not before', () => {
    const world = streetWorld();
    home(world, 'h1', 5, 10);
    home(world, 'h2', 6, 10);
    startFire(world, 'h1', { day: 4 });

    expect(stepFires(world, 59, { day: 4, random: always }).spread).toHaveLength(0);
    const after = stepFires(world, 1, { day: 4, random: always });
    expect(after.spread.length).toBeGreaterThan(0);
    expect(isBurning(world, 'h2')).toBe(true);
  });

  it('three hours unextinguished burns a building to a ruin', () => {
    const world = streetWorld();
    const record = home(world, 'h1', 5, 10, 40);
    startFire(world, 'h1', { day: 4 });

    const events = stepFires(world, 180, { day: 4, random: never });
    expect(events.ruined).toHaveLength(1);
    expect(world.buildings.some((item) => item.id === record.id)).toBe(false);
    expect(world.fires).toHaveLength(0);
    expect(world.population).toBe(0);
    expect(world.ruins).toHaveLength(1);
    expect(world.ruins[0].nameKey).toBe('building.name.homes');
  });

  it('no water in the network doubles the time a fire takes to go out', () => {
    // Phase 4's water is a city-wide network: without a single tower nobody has a hydrant.
    const dry = streetWorld();
    home(dry, 'h1', 5, 10);
    expect(hasWater(dry, 'h1')).toBe(false);
    expect(douseMinutesFor(dry, 'h1')).toBe(30);

    const wet = streetWorld();
    home(wet, 'h1', 5, 10);
    plant(wet, 'waterTower', 12, 3);
    expect(hasWater(wet, 'h1')).toBe(true);
    expect(douseMinutesFor(wet, 'h1')).toBe(15);
  });

  it('saves a building even when a whole day arrives in one step', () => {
    // Found while playing: one big step burned a covered house to a ruin that the engines would
    // have saved. The day is burned in slices now, so the douse still comes first.
    const world = streetWorld();
    const record = home(world, 'h1', 5, 10);
    fireHouse(world);
    startFire(world, 'h1', { day: 4 });

    const events = stepFires(world, 1440, { day: 4, random: never });
    expect(events.ruined).toHaveLength(0);
    expect(events.out).toHaveLength(1);
    expect(world.ruins).toHaveLength(0);
    expect(world.buildings.some((item) => item.id === record.id)).toBe(true);
  });

  it('drops a fire whose building is gone instead of throwing', () => {
    const world = streetWorld();
    home(world, 'h1', 5, 10);
    startFire(world, 'h1', { day: 4 });
    world.buildings = world.buildings.filter((item) => item.id !== 'h1');

    expect(() => stepFires(world, 60, { day: 4, random: never })).not.toThrow();
    expect(world.fires).toHaveLength(0);
  });

  it('gives the people back after the repair day', () => {
    const world = streetWorld();
    const record = home(world, 'h1', 5, 10, 40);
    fireHouse(world);
    startFire(world, 'h1', { day: 4 });
    stepFires(world, 30, { day: 4, random: never });
    expect(record.residents).toBe(0);

    stepFires(world, 1440, { day: 5, random: never });
    expect(world.fires).toHaveLength(0);
    expect(record.residents).toBe(40);
    expect(world.population).toBe(40);
  });

  it('saves and loads the fires and the ruins, and skips junk', () => {
    const world = streetWorld();
    home(world, 'h1', 5, 10);
    startFire(world, 'h1', { day: 4 });
    stepFires(world, 180, { day: 4, random: never });

    const saved = firesToSave(world);
    const fresh = streetWorld();
    applySavedFires(fresh, saved);
    expect(fresh.fires).toHaveLength(0);
    expect(fresh.ruins).toHaveLength(1);
    expect(fresh.ruins[0]).toMatchObject({ x0: 5, z0: 10 });

    applySavedFires(fresh, null);
    expect(fresh.ruins).toHaveLength(0);
    applySavedFires(fresh, 'junk');
    applySavedFires(fresh, { fires: [null, 'x', { buildingId: 'h9' }], ruins: [{ x0: 1 }] });
    expect(fresh.fires).toHaveLength(1);
    expect(fresh.fires[0].buildingId).toBe('h9');
    expect(fresh.ruins).toHaveLength(0);
  });

  it('counts burning buildings and the ones no station reaches', () => {
    const world = streetWorld();
    home(world, 'h1', 5, 10);
    home(world, 'h2', 6, 10);
    expect(fireReport(world)).toMatchObject({ burning: 0, buildings: 2, uncovered: 2 });
    fireHouse(world);
    startFire(world, 'h1', { day: 4 });
    const report = fireReport(world);
    expect(report.burning).toBe(1);
    expect(report.uncovered).toBe(0);
    expect(report.pins).toEqual([{ x: 5, z: 10 }]);
  });

  it('gives the Firefighters layer a headline, a legend, a sentence and its build shortcut', () => {
    const world = streetWorld();
    home(world, 'h1', 5, 10);
    home(world, 'h2', 6, 10);
    startFire(world, 'h1', { day: 4 });

    const view = layerView(world, 'fire');
    expect(view.id).toBe('fire');
    expect(view.n).toBe(1);
    expect(view.total).toBe(2);
    expect(view.def.sentenceKey).toBe('layer.fire.sentence');
    expect(view.def.buildTab).toBe('fire');
    expect(view.def.buildLabelKey).toBe('layer.fire.build');
    expect(view.def.legend.length).toBeGreaterThanOrEqual(4);
    expect(view.pins).toEqual([{ x: 5, z: 10 }]);
    // The burning cell is painted at full strength, the one with no cover lighter.
    const res = view.res;
    const burning = Math.floor((5 / world.size) * res);
    const burningZ = Math.floor((10 / world.size) * res);
    expect(view.grid[burningZ * res + burning]).toBe(1);
    const uncovered = Math.floor((6 / world.size) * res);
    expect(view.grid[burningZ * res + uncovered]).toBeCloseTo(0.6, 5);
  });

  it('knows whether an engine can reach a fire, and the post does not promise one that cannot come', () => {
    const world = streetWorld();
    const house = home(world, 'h1', 5, 10);
    expect(engineReaches(world, house)).toBe(false);
    expect(emitFeed(world, { trigger: 'fire', variant: 'noEngine', day: 4, vars: { name: 'Homes' } })!.textKey).toBe('feed.post.fireNoEngine');
    expect(emitFeed(world, { trigger: 'ruin', variant: 'noEngine', day: 4, vars: { name: 'Homes' } })!.textKey).toBe('feed.post.ruinNoEngine');
    fireHouse(world);
    expect(engineReaches(world, house)).toBe(true);
  });
});
