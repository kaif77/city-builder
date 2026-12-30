import { beforeEach, describe, expect, it } from 'vitest';
import type { SaveData } from '../save/schema';
import { captureSave } from '../save/worldState';
import { flatWorld } from '../test/worlds';
import { bulldozeTarget, bulldozeTargetCommand } from './bulldoze';
import { emptyBuilders } from './buildersState';
import { applySavedBuilders, BUILDERS, advanceBuilders, cancelWorkCommand, daysToStart, jobsOf, lineNote, moveUp, notBegun, privateBuilders, setBuilders, siteNote, syncBuilders, teamCount, teamNameKey, teamsOf, waitsForTeam } from './builders';
import { growCity } from './buildings';
import { createClock } from './clock';
import { placeCommand, planPlacement } from './placed';
import { PLACED_CARDS } from './placedBuildings';
import { rebuildRuin } from './disasters';
import { advanceServiceDays, equipServiceCommand, placeServiceCommand, planServiceEquip, planServicePlacement } from './services';
import { advanceUtilityDays, placeUtilityCommand, planUtilityPlacement } from './utilities';
import { WEAR, repairCommand, replaceCommand, replaceOptions } from './wear';
import type { TerrainWorld } from './world';

let world: TerrainWorld;
const options = () => ({ mode: world.meta.mode, money: world.treasury, residents: 50_000, day: 5 });
const flat = (mode: 'classic' | 'sandbox' = 'classic'): TerrainWorld => {
  const made = flatWorld({ size: 64, mode });
  made.treasury = mode === 'sandbox' ? null : 1_000_000;
  made.population = 500;
  for (let x = 0; x < 64; x += 1) for (const z of [10, 20, 30, 40]) made.addRoadCell(x, z);
  return made;
};
/** Clinics in a row beside the first street, as many as asked. */
const clinics = (n: number, z = 8) => {
  const ids: string[] = [];
  for (let i = 0; i < n; i += 1) {
    const plan = planServicePlacement(world, 'clinic', { x: 1 + ids.length * 3, z }, options())!;
    expect(plan.reasonKey).toBeNull();
    placeServiceCommand(world, plan, { day: 5 })!.do();
    syncBuilders(world);
    ids.push(world.services[world.services.length - 1].id);
  }
  return ids;
};

beforeEach(() => {
  world = flat();
  syncBuilders(world);
});

describe('teams and the line', () => {
  it('starts with five teams, each with its own name', () => {
    expect(teamsOf(world)).toHaveLength(5);
    expect(new Set(Array.from({ length: BUILDERS.maxTeams }, (_, id) => teamNameKey({ id }))).size).toBe(BUILDERS.maxTeams);
  });

  it('gives five buildings a team and lets the sixth wait, then starts it when one is done', () => {
    const ids = clinics(6);
    expect(world.builders.queue).toEqual([ids[5]]);
    advanceServiceDays(world, 1);
    expect(world.services.map((item) => item.daysLeft)).toEqual([1, 1, 1, 1, 1, 2]);
    expect(daysToStart(world, ids[5])).toBe(1);
    advanceServiceDays(world, 1);
    expect(teamsOf(world).reduce((sum, team) => sum + team.built, 0)).toBe(5);
    advanceServiceDays(world, 1);
    expect(world.services[5].daysLeft).toBe(1);
    expect(world.builders.queue).toEqual([]);
  });

  it('says it will wait before the click, and refuses when ten wait already', () => {
    clinics(5);
    const next = planServicePlacement(world, 'clinic', { x: 1, z: 18 }, options())!;
    expect(next).toMatchObject({ allowed: true, warningKey: 'msg.builders.waits' });
    clinics(10, 18);
    expect(planServicePlacement(world, 'clinic', { x: 40, z: 28 }, options())).toMatchObject({ allowed: false, reasonKey: 'msg.builders.full' });
    expect(planUtilityPlacement(world, 'waterTower', { x: 40, z: 28 }, options())).toMatchObject({ allowed: false, reasonKey: 'msg.builders.full' });
    // Small green places need no team, so they are never refused for that.
    expect(planServicePlacement(world, 'pocketPark', { x: 40, z: 28 }, options())).toMatchObject({ allowed: true });
    expect(lineNote(world, 'tree')).toBeUndefined();
  });

  it('builds parks and trees without a team', () => {
    placeServiceCommand(world, planServicePlacement(world, 'park', { x: 1, z: 8 }, options())!, { day: 5 })!.do();
    syncBuilders(world);
    expect(jobsOf(world)).toEqual([]);
    advanceServiceDays(world, 2);
    expect(world.services[0].daysLeft).toBe(0);
  });

  it('moves a waiting building up, and gives all the money back when it is called off', () => {
    const ids = clinics(7);
    expect(moveUp(world, ids[6])).toBe(true);
    expect(world.builders.queue).toEqual([ids[6], ids[5]]);
    expect(moveUp(world, ids[6])).toBe(false);
    const waiting = world.services[6];
    const target = bulldozeTarget(world, { x: waiting.x0, z: waiting.z0 }, 9)!;
    expect(target.refund).toBe(waiting.paid);
    const command = bulldozeTargetCommand(world, target, 9)!;
    const before = world.treasury!;
    command.do();
    syncBuilders(world);
    expect(world.treasury).toBe(before + waiting.paid);
    expect(world.builders.queue).toEqual([ids[5]]);
    command.undo();
    syncBuilders(world);
    expect(world.treasury).toBe(before);
    expect(world.builders.queue).toEqual([ids[5], ids[6]]);
    // One that is being built keeps the usual rule: half after the first day.
    expect(bulldozeTarget(world, { x: world.services[0].x0, z: world.services[0].z0 }, 9)!.refund).toBe(world.services[0].paid / 2);
  });

  it('frees the team when a site is undone', () => {
    const plan = planServicePlacement(world, 'clinic', { x: 1, z: 8 }, options())!;
    const command = placeServiceCommand(world, plan, { day: 5 })!;
    command.do();
    syncBuilders(world);
    expect(teamsOf(world).filter((team) => team.job)).toHaveLength(1);
    command.undo();
    syncBuilders(world);
    expect(teamsOf(world).filter((team) => team.job)).toHaveLength(0);
    expect(teamsOf(world)[0].built).toBe(0);
  });

  it('covers homes placed by hand and plants too', () => {
    const cottage = PLACED_CARDS.find((card) => card.typeId === 'homes')!;
    placeCommand(world, planPlacement(world, cottage, { x: 1, z: 8 }, { x: 1, z: 8 }, cottage.floors.default, options()), { day: 5, mode: 'classic' })!.do();
    placeUtilityCommand(world, planUtilityPlacement(world, 'waterTower', { x: 10, z: 8 }, options())!, { day: 5 })!.do();
    syncBuilders(world);
    expect(jobsOf(world).map((job) => job.kind)).toEqual(['build', 'build']);
    growCity(world, 0.4, { day: 5, mode: 'classic' });
    expect(world.buildings[0].state === 'built' || world.buildings[0].daysLeft > 0).toBe(true);
  });

  it('lets a new village build everything at once', () => {
    world.population = 0;
    const ids = clinics(8);
    expect(world.builders.queue).toEqual([]);
    expect(world.builders.helped).toEqual(ids);
    world.population = 200;
    advanceServiceDays(world, 1);
    expect(world.services.every((item) => item.daysLeft === 1)).toBe(true);
  });

  it('never works in Sandbox, and stops and starts with the setting', () => {
    const ids = clinics(7);
    setBuilders(world, false);
    expect(waitsForTeam(world, ids[6])).toBe(false);
    advanceServiceDays(world, 1);
    expect(world.services.every((item) => item.daysLeft <= 1)).toBe(true);
    setBuilders(world, true);
    expect(world.builders.queue).toEqual([]);
    world = flat('sandbox');
    clinics(8);
    expect(world.builders.queue).toEqual([]);
    expect(siteNote(world, world.services[0].id)).toMatchObject({ key: 'builders.note.plain' });
  });
});

describe('more teams', () => {
  it.each([[999, 5], [1000, 6], [4000, 7], [10_000, 8], [25_000, 9], [60_000, 9]])('%i residents have %i teams, and keep them', (people, teams) => {
    world.population = people;
    advanceBuilders(world);
    expect(teamCount(world)).toBe(teams);
    world.population = 10;
    advanceBuilders(world);
    expect(teamCount(world)).toBe(teams);
  });

  it('gets three from a working yard, at most two yards, and never more than fifteen', () => {
    world.population = 30_000;
    advanceBuilders(world);
    for (const x of [1, 10]) placeServiceCommand(world, planServicePlacement(world, 'buildersYard', { x, z: 8 }, options())!, { day: 5 })!.do();
    expect(teamCount(world)).toBe(9);
    advanceServiceDays(world, 2);
    expect(teamCount(world)).toBe(15);
    expect(planServicePlacement(world, 'buildersYard', { x: 20, z: 8 }, options())).toMatchObject({ allowed: false, reasonKey: 'msg.builders.yards' });
    world.services[0].switchedOff = true;
    expect(teamCount(world)).toBe(12);
  });

  it('lets a team finish its job when its yard closes', () => {
    placeServiceCommand(world, planServicePlacement(world, 'buildersYard', { x: 1, z: 8 }, options())!, { day: 5 })!.do();
    advanceServiceDays(world, 2);
    clinics(8, 18);
    expect(world.builders.queue).toEqual([]);
    world.services[0].switchedOff = true;
    syncBuilders(world);
    expect(teamsOf(world)).toHaveLength(8);
    advanceServiceDays(world, 2);
    syncBuilders(world);
    expect(teamsOf(world)).toHaveLength(5);
  });
});

describe('extensions, repairs and ruins', () => {
  it('takes a team and a day for an extension, which can be called off while it waits', () => {
    const [id] = clinics(1);
    advanceServiceDays(world, 2);
    const equip = () => equipServiceCommand(world, planServiceEquip(world, id, { mode: 'classic', money: world.treasury })!)!;
    const command = equip();
    command.do();
    syncBuilders(world);
    expect(world.services[0]).toMatchObject({ equipLevel: 0, work: { kind: 'upgrade', left: 1 } });
    expect(planServiceEquip(world, id, { mode: 'classic', money: 1e9 })).toMatchObject({ allowed: false, reasonKey: 'msg.builders.extending' });
    command.undo();
    expect(world.services[0].work).toBeUndefined();
    command.do();
    advanceServiceDays(world, 1);
    expect(world.services[0].equipLevel).toBe(1);
    command.undo();
    expect(world.services[0].equipLevel).toBe(0);
    clinics(5, 18);
    const before = world.treasury!;
    equip().do();
    syncBuilders(world);
    const off = cancelWorkCommand(world, world.services[0])!;
    off.do();
    expect(world.treasury).toBe(before);
    off.undo();
    expect(world.services[0].work).toBeDefined();
  });

  it('puts a repair before everything else that waits, but after what is being done', () => {
    placeUtilityCommand(world, planUtilityPlacement(world, 'coalPlant', { x: 1, z: 7 }, options())!, { day: 1 })!.do();
    advanceUtilityDays(world, 1);
    const plant = world.utilities[0];
    const ids = clinics(7, 18);
    plant.wear = WEAR.poorFrom;
    repairCommand(world, [plant])!.do();
    syncBuilders(world);
    expect(world.builders.queue).toEqual([plant.id, ids[5], ids[6]]);
    expect(cancelWorkCommand(world, plant)).not.toBeNull();
    advanceServiceDays(world, 2);
    advanceUtilityDays(world, 0.25);
    expect(plant.wear).toBe(WEAR.poorFrom);
    advanceUtilityDays(world, 0.25);
    expect(plant).toMatchObject({ wear: 0, state: 'running' });
  });

  it('puts a replaced plant and a rebuilt ruin first, with the usual refund', () => {
    placeUtilityCommand(world, planUtilityPlacement(world, 'coalPlant', { x: 1, z: 7 }, options())!, { day: 1 })!.do();
    advanceUtilityDays(world, 1);
    clinics(6, 18);
    const plant = world.utilities[0];
    const option = replaceOptions(world, plant, options()).find((item) => item.plan.allowed)!;
    replaceCommand(world, plant, option.plan, 5)!.do();
    syncBuilders(world);
    const fresh = world.utilities[0].id;
    expect(world.builders.queue[0]).toBe(fresh);
    expect(notBegun(world, fresh)).toBe(false);
    const was = { ...home(40, 28) };
    world.ruins = [{ x0: 40, z0: 28, x1: 40, z1: 28, nameKey: 'zone.type.homes', day: 1, was } as never];
    rebuildRuin(world, 0, {});
    syncBuilders(world);
    expect(world.builders.queue.slice(0, 2)).toEqual([fresh, world.buildings[world.buildings.length - 1].id]);
  });
});

const home = (x: number, z: number) => ({
  id: `b${x}${z}`, typeId: 'homes', densityId: 'low', nameKey: 'zone.type.homes', form: 'house', zoneValue: 17, x0: x, z0: z, x1: x, z1: z, cells: [{ x, z }], floors: 1, level: 1,
  state: 'constructing' as const, builtDay: 0, daysLeft: 1, moveInLeft: 0, capacity: 4, residents: 0, jobs: 0, placedBy: 'growth' as const, cardId: null, variant: 0, front: 'S' as const, paid: 0, placedDay: 0, noSewageDays: 0,
});

describe('private builders', () => {
  it('has ten sites, and one more for every thousand residents', () => {
    expect(privateBuilders(world).most).toBe(10);
    world.population = 5200;
    expect(privateBuilders(world).most).toBe(15);
  });

  it('is the only limit on zones: never more sites at once than builders', () => {
    for (let x = 0; x < 60; x += 1) for (const z of [9, 11, 19, 21]) world.setZoneValue(x, z, 17);
    const demand = { homes: 100, shops: 100, offices: 100, industry: 100 } as never;
    let most = 0;
    for (let i = 0; i < 40; i += 1) {
      growCity(world, 0.1, { day: 5, mode: 'classic', demand });
      most = Math.max(most, privateBuilders(world).busy);
      expect(privateBuilders(world).busy).toBeLessThanOrEqual(privateBuilders(world).most);
    }
    // Ten, and one more once the first people have moved in and the city passes a thousand.
    expect(most).toBeGreaterThanOrEqual(10);
    // The player's own sites take none of theirs.
    expect(teamsOf(world).every((team) => !team.job)).toBe(true);
  });
});

describe('saves', () => {
  it('keeps the teams, the line and the work', () => {
    const ids = clinics(7);
    world.builders.teams[1].name = 'Ann and friends';
    world.builders.teams[1].built = 12;
    const saved = JSON.parse(JSON.stringify(captureSave(world, createClock({ day: 5 })))) as SaveData;
    const before = structuredClone(world.builders);
    world.builders = emptyBuilders();
    applySavedBuilders(world, saved.builders);
    expect(world.builders).toEqual(before);
    expect(waitsForTeam(world, ids[6])).toBe(true);
  });

  it('lets an older city finish what it had begun, with the teams it has earned', () => {
    clinics(8);
    world.population = 4500;
    applySavedBuilders(world, undefined);
    const back = world;
    expect(back.builders.queue).toEqual([]);
    expect(back.builders.helped).toHaveLength(8);
    advanceServiceDays(back, 1);
    expect(back.services.every((item) => item.daysLeft === 1)).toBe(true);
    expect(teamCount(back)).toBe(7);
  });

  it('survives junk', () => {
    applySavedBuilders(world, { on: 'x', teams: [{ job: 'nope', built: -4, name: '   ' }, null, 7], queue: [4, 'gone'], milestones: 99 });
    const back = world;
    expect(back.builders.queue).toEqual([]);
    expect(back.builders.teams.every((team) => team.job === null && team.built === 0 && team.name === null)).toBe(true);
    expect(back.builders.milestones).toBe(4);
  });
});
