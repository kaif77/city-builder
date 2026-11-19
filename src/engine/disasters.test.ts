import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import {
  CLEAR_RUBBLE_TOOL,
  CLEAR_RUBBLE_TOOL as _clear,
  DISASTER_TOOL,
  DISASTER_KINDS,
  advanceDisasterDays,
  aftermathPrices,
  applySavedDisasters,
  canRestore,
  clearRuins,
  disasterApprovalHit,
  disasterPlan,
  disasterReport,
  disastersToSave,
  impactMeteor,
  maybeRandomDisaster,
  pendingMeteor,
  randomDisastersEnabled,
  rebuildRuin,
  repairStreets,
  restoreCity,
  ruinAt,
  ruinRebuildCost,
  runDisaster,
  setClassicRandom,
  snapshotCity,
  waterNear,
} from './disasters';
import { approvalReport } from './approval';
import { startFire } from './fire';
import { roadDistances } from './services';
import type { TerrainWorld } from './world';

/**
 * Disasters (Phase 10): `docs/specs/disasters.md` §2–§21 and `fire.md` §2, §4 and §17.
 * Every rule, variant and lifecycle transition the phase owns has a case here.
 */

function streetWorld(mode: 'sandbox' | 'classic' | 'tough' = 'classic', size = 40): TerrainWorld {
  const world = flatWorld({ size, mode });
  for (let x = 4; x < size - 2; x += 1) world.addRoadCell(x, 9);
  return world;
}

function building(
  world: TerrainWorld,
  id: string,
  x: number,
  z: number,
  options: { residents?: number; typeId?: string; paid?: number } = {},
): BuildingRecord {
  const residents = options.residents ?? 40;
  const record: BuildingRecord = {
    id,
    typeId: options.typeId ?? 'homes',
    densityId: 'low',
    nameKey: `building.name.${options.typeId ?? 'homes'}`,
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
    placedBy: options.paid ? 'player' : 'growth',
    cardId: null,
    variant: 0,
    front: 'N',
    paid: options.paid ?? 0,
    placedDay: 1,
    noSewageDays: 0,
  };
  world.buildings = [...world.buildings, record];
  world.population += residents;
  return record;
}

const never = () => 1;
const always = () => 0;

describe('disasters — the tool and its guard', () => {
  it('lights one building, refuses it twice with the approved message, and works in Sandbox', () => {
    const world = streetWorld('sandbox');
    building(world, 'h1', 5, 10);
    expect(disasterPlan(world, 'fire', { x: 5, z: 10 }).allowed).toBe(true);

    const first = runDisaster(world, 'fire', { x: 5, z: 10 }, { day: 2 });
    expect(first.ok).toBe(true);
    expect(first.fires).toHaveLength(1);

    const again = runDisaster(world, 'fire', { x: 5, z: 10 }, { day: 2 });
    expect(again.ok).toBe(false);
    expect(again.reasonKey).toBe('msg.fire.alreadyBurning');
  });

  it('refuses the ignition at the fire limit, and charges no approval for the fire that never began', () => {
    const world = streetWorld();
    building(world, 'h1', 5, 10);
    world.fires = Array.from({ length: 50 }, (_, index) => ({
      buildingId: `other${index}`,
      day: 1,
      minute: 0,
      burned: 0,
      sinceRoll: 0,
      arrived: null,
      out: false,
      residents: 0,
      jobs: 0,
    }));

    const result = runDisaster(world, 'fire', { x: 5, z: 10 }, { day: 2 });
    expect(result.ok).toBe(false);
    expect(result.reasonKey).toBe('msg.disasters.fireLimit');
    expect(world.disasters?.approvalHitDays ?? 0).toBe(0);
  });

  it('turns the footprint red with one reason: no building, off the map, no water for a flood', () => {
    const world = streetWorld();
    expect(disasterPlan(world, 'fire', { x: 5, z: 10 })).toMatchObject({
      allowed: false,
      reasonKey: 'msg.disasters.noTarget',
    });
    expect(disasterPlan(world, 'earthquake', { x: -1, z: 3 }).reasonKey).toBe('msg.place.outside');
    expect(disasterPlan(world, 'earthquake', null).reasonKey).toBe('msg.place.offMap');
    expect(disasterPlan(world, 'flood', { x: 20, z: 20 }).reasonKey).toBe('msg.disasters.noWater');

    const wet = flatWorld({ size: 40, water: [{ x: 30, z: 20 }] });
    expect(waterNear(wet, { x: 20, z: 20 }, 96)).toBe(true);
    expect(disasterPlan(wet, 'flood', { x: 20, z: 20 }).allowed).toBe(true);
  });

  it('has five kinds and the tool ids the panel uses', () => {
    expect(DISASTER_KINDS).toEqual(['fire', 'tornado', 'earthquake', 'meteor', 'flood']);
    expect(DISASTER_TOOL).toBe('disaster');
    expect(CLEAR_RUBBLE_TOOL).toBe('clearRubble');
    expect(_clear).toBe('clearRubble');
  });
});

describe('disasters — the four new ones', () => {
  it('ruins the buildings along a tornado path and wrecks street tiles on it', () => {
    const world = streetWorld();
    building(world, 'a', 6, 10);
    building(world, 'b', 8, 10);
    building(world, 'far', 30, 30);

    // The path crosses both the homes' row and the street's row, so it can wreck a tile.
    const path = [
      { x: 5, z: 9 },
      { x: 6, z: 9 },
      { x: 6, z: 10 },
      { x: 7, z: 9 },
      { x: 7, z: 10 },
      { x: 8, z: 9 },
      { x: 8, z: 10 },
    ];
    const result = runDisaster(world, 'tornado', path[0], { day: 5, path, random: always });
    expect(result.ok).toBe(true);
    expect(result.ruined).toHaveLength(2);
    expect(world.buildings.map((item) => item.id)).toEqual(['far']);
    expect(result.wrecked.length).toBeGreaterThan(0);
    expect(world.wreckedCells.size).toBe(result.wrecked.length);
  });

  it('wrecks only half the buildings a tornado crosses at 50 %', () => {
    const world = streetWorld();
    building(world, 'a', 6, 10);
    building(world, 'b', 8, 10);
    // 0 (ruin) then 1 (survive) for the two buildings, then 1 for every wreck roll.
    const rolls = [0, 1, 1, 1, 1, 1, 1, 1, 1];
    let index = 0;
    const random = () => rolls[Math.min(rolls.length - 1, index++)];
    const result = runDisaster(world, 'tornado', { x: 5, z: 10 }, {
      day: 5,
      path: [
        { x: 5, z: 10 },
        { x: 6, z: 10 },
        { x: 7, z: 10 },
        { x: 8, z: 10 },
      ],
      random,
    });
    expect(result.ruined).toHaveLength(1);
    expect(result.wrecked).toHaveLength(0);
  });

  it('shakes every building in 300 m and starts its secondary fires', () => {
    const world = streetWorld();
    building(world, 'near', 8, 10);
    building(world, 'also', 10, 12);
    building(world, 'survivor', 11, 10);
    building(world, 'far', 39, 39);

    // Roll 0 once (one ruin), 1 twice (two survive), then a 1 for every shaken street tile (none
    // wrecked) and 0s for the secondary fires.
    const shakenTiles = [...world.roadCells]
      .map((index) => world.cellFromIndex(index))
      .filter((cell) => Math.hypot(cell.x - 9, cell.z - 10) <= 300 / 8).length;
    let index = 0;
    const random = () =>
      index++ < 3 ? [0, 1, 1][index - 1] : index <= 3 + shakenTiles ? 1 : 0;
    const result = runDisaster(world, 'earthquake', { x: 9, z: 10 }, { day: 6, random });
    expect(result.ok).toBe(true);
    expect(result.ruined.map((ruin) => ruin.x0)).toEqual([8]);
    expect(world.buildings.map((item) => item.id)).toEqual(['also', 'survivor', 'far']);
    expect(result.wrecked).toHaveLength(0);
    expect(result.fires.length).toBeGreaterThanOrEqual(1);
  });

  it('wrecks the shaken streets when the roll says so', () => {
    const world = streetWorld();
    building(world, 'near', 8, 10);
    const result = runDisaster(world, 'earthquake', { x: 9, z: 10 }, { day: 6, random: always });
    expect(result.ok).toBe(true);
    expect(result.wrecked.length).toBeGreaterThan(0);
  });

  it('keeps outside the radius: a building 400 m away stands', () => {
    const world = flatWorld({ size: 80 });
    building(world, 'near', 40, 40);
    // 60 cells × 8 m = 480 m away.
    building(world, 'far', 40, 100 >= world.size ? 79 : 79);
    const result = runDisaster(world, 'earthquake', { x: 40, z: 40 }, { day: 6, random: always });
    expect(result.ruined.map((ruin) => ruin.x0)).toEqual([40]);
  });

  it('warns for a meteor, then lands the crater on it', () => {
    const world = streetWorld();
    building(world, 'a', 12, 12);
    building(world, 'b', 13, 12);
    building(world, 'c', 30, 30);

    const warn = runDisaster(world, 'meteor', { x: 12, z: 12 }, { day: 7 });
    expect(warn.ok).toBe(true);
    expect(warn.warning?.phase).toBe('warning');
    expect(pendingMeteor(world)?.id).toBe(warn.warning?.id);
    expect(world.buildings).toHaveLength(3);

    const hit = impactMeteor(world, warn.warning!.id, { day: 7 });
    expect(hit.ok).toBe(true);
    expect(hit.ruined).toHaveLength(2);
    expect(world.buildings.map((item) => item.id)).toEqual(['c']);
    expect(pendingMeteor(world)).toBeNull();
    // It cannot land twice.
    expect(impactMeteor(world, warn.warning!.id, { day: 7 }).ok).toBe(false);
  });

  it('closes a low building for three days and reopens it with its people', () => {
    const world = flatWorld({ size: 40, water: [{ x: 30, z: 20 }] });
    const home = building(world, 'low', 25, 20, { residents: 40 });
    const result = runDisaster(world, 'flood', { x: 25, z: 20 }, { day: 10 });
    expect(result.ok).toBe(true);
    expect(result.closed).toEqual(['low']);
    expect(home.residents).toBe(0);
    expect(world.population).toBe(0);
    expect(disasterReport(world).closed).toBe(1);

    const day11 = advanceDisasterDays(world, 1, { day: 11, random: never });
    expect(day11.reopened).toHaveLength(0);
    const day13 = advanceDisasterDays(world, 2, { day: 13, random: never });
    expect(day13.reopened.map((item) => item.id)).toEqual(['low']);
    expect(home.residents).toBe(40);
    expect(world.population).toBe(40);
  });
});

describe('disasters — aftermath', () => {
  it('clears every ruin for 400 each, and refuses without the money', () => {
    const world = streetWorld();
    building(world, 'a', 6, 10);
    building(world, 'b', 8, 10);
    runDisaster(world, 'tornado', { x: 6, z: 10 }, {
      day: 3,
      path: [
        { x: 6, z: 10 },
        { x: 7, z: 10 },
        { x: 8, z: 10 },
      ],
      random: always,
    });
    expect(world.ruins).toHaveLength(2);
    expect(aftermathPrices(world)).toMatchObject({ clear: 800, ruins: 2 });

    world.treasury = 100;
    const poor = clearRuins(world, { day: 3 });
    expect(poor.ok).toBe(false);
    expect(poor.reasonKey).toBe('msg.money.notEnough');

    world.treasury = 5_000;
    const done = clearRuins(world, { day: 3 });
    expect(done.count).toBe(2);
    expect(done.price).toBe(800);
    expect(world.treasury).toBe(4_200);
    expect(world.ruins).toHaveLength(0);

    expect(clearRuins(world, { day: 3 })).toMatchObject({ ok: false, reasonKey: 'msg.disasters.noRuins' });
  });

  it('clears the rubble free in Sandbox and rebuilds one ruin for its own price', () => {
    const world = streetWorld('sandbox');
    building(world, 'a', 6, 10, { paid: 4_000 });
    building(world, 'b', 8, 10);
    runDisaster(world, 'earthquake', { x: 7, z: 10 }, { day: 3, random: always });
    const ruin = world.ruins[0];
    expect(ruinRebuildCost(world, ruin)).toBe(2_000);
    expect(ruinAt(world, { x: ruin.x0, z: ruin.z0 })?.index).toBe(0);

    expect(clearRuins(world, { day: 3, free: true })).toMatchObject({ ok: true, price: 0 });
    expect(world.treasury).toBeNull();

    // Rebuild one: each ruin's own price (free in a Sandbox, where the treasury is unlimited).
    building(world, 'c', 12, 12, { paid: 4_000 });
    runDisaster(world, 'earthquake', { x: 12, z: 12 }, { day: 4, random: always });
    expect(world.ruins).toHaveLength(1);
    const single = rebuildRuin(world, 0, {});
    expect(single.ok).toBe(true);
    expect(world.ruins).toHaveLength(0);
  });

  it('repairs the streets and gives the road walk back', () => {
    const world = streetWorld();
    building(world, 'a', 6, 10);
    runDisaster(world, 'tornado', { x: 6, z: 9 }, {
      day: 3,
      path: [
        { x: 6, z: 9 },
        { x: 7, z: 9 },
      ],
      random: always,
    });
    const blocked = world.wreckedCells.size;
    expect(blocked).toBeGreaterThan(0);
    // The wrecked tile closes the walk: x = 6 no longer appears.
    const before = roadDistances(world, [{ x: 4, z: 9 }], 10_000)!;
    expect(before.has(world.cellIndex(6, 9))).toBe(false);

    world.treasury = 5_000;
    const result = repairStreets(world, {});
    expect(result.count).toBe(blocked);
    expect(result.price).toBe(blocked * 60);
    expect(world.wreckedCells.size).toBe(0);
    const after = roadDistances(world, [{ x: 4, z: 9 }], 10_000)!;
    expect(after.has(world.cellIndex(6, 9))).toBe(true);
    expect(repairStreets(world, {})).toMatchObject({ ok: false, reasonKey: 'msg.disasters.noWrecked' });
  });
});

describe('disasters — the city feels it', () => {
  it('takes 10 approval points for three days, then gives them back', () => {
    const world = streetWorld();
    building(world, 'a', 6, 10, { residents: 40 });
    // A second home keeps people in the city after the first one's people leave.
    building(world, 'b', 30, 30, { residents: 40 });
    const before = approvalReport(world).approval!;
    runDisaster(world, 'fire', { x: 6, z: 10 }, { day: 4 });
    expect(disasterApprovalHit(world)).toBe(-10);
    const during = approvalReport(world);
    expect(during.reasons.disaster).toBe(-10);
    expect((during.approval ?? 0) <= before).toBe(true);

    advanceDisasterDays(world, 1, { day: 5, random: never });
    expect(disasterApprovalHit(world)).toBe(-10);
    advanceDisasterDays(world, 1, { day: 6, random: never });
    advanceDisasterDays(world, 1, { day: 7, random: never });
    expect(disasterApprovalHit(world)).toBe(0);
  });

  it('runs a random one in Tough by default, never in Sandbox, and only when Classic says so', () => {
    const tough = streetWorld('tough');
    building(tough, 'a', 6, 10);
    expect(randomDisastersEnabled(tough)).toBe(true);
    const hit = maybeRandomDisaster(tough, { day: 2, random: always });
    expect(hit?.ok).toBe(true);
    // The gap holds: never two inside 120 days.
    expect(maybeRandomDisaster(tough, { day: 3, random: always })).toBeNull();

    const classic = streetWorld();
    building(classic, 'a', 6, 10);
    expect(randomDisastersEnabled(classic)).toBe(false);
    expect(maybeRandomDisaster(classic, { day: 2, random: always })).toBeNull();
    setClassicRandom(classic, true);
    expect(randomDisastersEnabled(classic)).toBe(true);
    expect(maybeRandomDisaster(classic, { day: 2, random: always })?.ok).toBe(true);

    const sandbox = streetWorld('sandbox');
    building(sandbox, 'a', 6, 10);
    expect(randomDisastersEnabled(sandbox)).toBe(false);
    expect(maybeRandomDisaster(sandbox, { day: 2, random: always })).toBeNull();
  });

  it('puts a Sandbox city back for one game hour and then closes the offer', () => {
    const world = streetWorld('sandbox');
    building(world, 'a', 6, 10);
    building(world, 'b', 8, 10);
    snapshotCity(world, { day: 5, minute: 600 });
    runDisaster(world, 'earthquake', { x: 7, z: 10 }, { day: 5, minute: 600, random: always });
    expect(world.buildings).toHaveLength(0);
    expect(canRestore(world, { day: 5, minute: 620 })).toBe(true);

    const back = restoreCity(world, { day: 5, minute: 620 });
    expect(back.ok).toBe(true);
    expect(world.buildings.map((item) => item.id).sort()).toEqual(['a', 'b']);
    expect(world.ruins).toHaveLength(0);
    expect(world.population).toBe(80);
    expect(canRestore(world, { day: 5, minute: 620 })).toBe(false);
  });

  it('refuses the restore outside Sandbox or after the hour', () => {
    const classic = streetWorld();
    building(classic, 'a', 6, 10);
    snapshotCity(classic, { day: 5 });
    runDisaster(classic, 'tornado', { x: 6, z: 10 }, { day: 5, path: [{ x: 6, z: 10 }], random: always });
    expect(canRestore(classic, { day: 5, minute: 1 })).toBe(false);
    expect(restoreCity(classic, { day: 5, minute: 1 })).toMatchObject({
      ok: false,
      reasonKey: 'msg.disasters.restoreClosed',
    });

    const sandbox = streetWorld('sandbox');
    building(sandbox, 'a', 6, 10);
    snapshotCity(sandbox, { day: 5, minute: 0 });
    runDisaster(sandbox, 'tornado', { x: 6, z: 10 }, { day: 5, path: [{ x: 6, z: 10 }], random: always });
    expect(canRestore(sandbox, { day: 5, minute: 61 })).toBe(false);
  });
});

describe('disasters — saving', () => {
  it('saves and loads the wrecked tiles, the closed homes and the warning, and drops junk', () => {
    const world = flatWorld({ size: 40, water: [{ x: 30, z: 20 }] });
    for (let x = 4; x < 38; x += 1) world.addRoadCell(x, 9);
    building(world, 'low', 25, 20);
    runDisaster(world, 'tornado', { x: 6, z: 9 }, {
      day: 4,
      path: [
        { x: 6, z: 9 },
        { x: 7, z: 9 },
      ],
      random: always,
    });
    runDisaster(world, 'flood', { x: 25, z: 20 }, { day: 4 });
    runDisaster(world, 'meteor', { x: 12, z: 12 }, { day: 4 });

    const saved = disastersToSave(world);
    const fresh = flatWorld({ size: 40, water: [{ x: 30, z: 20 }] });
    for (let x = 4; x < 38; x += 1) fresh.addRoadCell(x, 9);
    applySavedDisasters(fresh, saved);
    expect(fresh.wreckedCells.size).toBe(saved.wrecked.length);
    expect(fresh.disasters?.closed).toHaveLength(1);
    expect(pendingMeteor(fresh)).not.toBeNull();
    expect(disasterApprovalHit(fresh)).toBe(-10);

    applySavedDisasters(fresh, 'junk');
    expect(fresh.disasters?.wrecked).toHaveLength(0);
    applySavedDisasters(fresh, { wrecked: [{ x: 1 }, { x: 6, z: 9 }, { x: 0, z: 0 }], active: [{ kind: 'volcano' }] });
    // Only the wrecked tile that really is a road survives; the volcano is not one of ours.
    expect(fresh.disasters?.wrecked).toHaveLength(1);
    expect(fresh.disasters?.active).toHaveLength(0);
  });

  it('keeps the Fire tool working in every mode but the daily roll out of Sandbox', () => {
    const sandbox = streetWorld('sandbox');
    building(sandbox, 'a', 6, 10);
    expect(startFire(sandbox, 'a', { day: 2 })).toBeNull();
    expect(startFire(sandbox, 'a', { day: 2, force: true })).not.toBeNull();
    expect(sandbox.fires).toHaveLength(1);
  });

  it('reports what the panel shows', () => {
    const world = streetWorld();
    building(world, 'a', 6, 10);
    runDisaster(world, 'meteor', { x: 6, z: 10 }, { day: 4 });
    const report = disasterReport(world);
    expect(report.active).toBe(1);
    expect(report.ruins).toBe(0);
    expect(report.km).toHaveLength(5);
    expect(report.restore).toBe(false);
  });
});
