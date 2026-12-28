import { beforeEach, describe, expect, it } from 'vitest';
import type { SaveData } from '../save/schema';
import { captureSave } from '../save/worldState';
import '../render/buildingMesh';
import { buildLandmarkMesh } from '../render/landmarkMesh';
import { flatWorld } from '../test/worlds';
import { bulldozeTarget } from './bulldoze';
import { BUILDERS, NAME_MOST, advanceProjects, applySavedBuilders, builtByLine, canSendSecond, carefulField, fastPrice, jobsOf, pauseProject, projectLines, projectStage, renameTeam, secondTeam, setBuilders, siteNote, speedCommand, starsOf, syncBuilders, teamsOf, teamsOn, waitsForTeam, workRate } from './builders';
import { landmarkBonuses, landmarkCommand, applySavedLandmarks, landmarksToSave, planLandmark, standing } from './landmarks';
import { dateOf } from './calendar';
import { growCity } from './buildings';
import { advanceServiceDays, applySavedServices, placeServiceCommand, planServicePlacement, servicesToSave } from './services';
import { advanceUtilityDays, placeUtilityCommand, planUtilityPlacement } from './utilities';
import { daysToNext } from './wear';
import type { TerrainWorld } from './world';
import { zoneValue } from './zones';

let world: TerrainWorld;
const options = () => ({ mode: world.meta.mode, money: world.treasury, residents: 50_000, day: 5 });
const flat = (mode: 'classic' | 'sandbox' = 'classic'): TerrainWorld => {
  const made = flatWorld({ size: 64, mode });
  made.treasury = mode === 'sandbox' ? null : 1_000_000;
  made.population = 500;
  for (let x = 0; x < 64; x += 1) for (const z of [10, 20, 30, 40]) made.addRoadCell(x, z);
  return made;
};
const clinic = (x: number, z = 8) => {
  placeServiceCommand(world, planServicePlacement(world, 'clinic', { x, z }, options())!, { day: 5 })!.do();
  syncBuilders(world);
  return world.services[world.services.length - 1];
};
const clinics = (n: number, z = 8) => Array.from({ length: n }, (_, at) => clinic(1 + at * 3, z));
const project = (cardId = 'theater', x = 20, z = 22) => {
  const plan = planLandmark(world, cardId, { x, z }, options())!;
  if (!plan.allowed) return plan;
  landmarkCommand(world, plan, 5)!.do();
  syncBuilders(world);
  return plan;
};
const team = (id: number) => world.builders.teams[id];

beforeEach(() => {
  world = flat();
  syncBuilders(world);
});

describe('names', () => {
  it('can be changed and given back, and never doubled', () => {
    expect(renameTeam(world, 0, '  Red   Boots ', ['Slow & Steady'])).toBe(true);
    expect(team(0).name).toBe('Red Boots');
    expect(renameTeam(world, 1, 'red boots', ['Red Boots'])).toBe(false);
    expect(team(1).name).toBeNull();
    renameTeam(world, 0, 'x'.repeat(60), []);
    expect(team(0).name).toHaveLength(NAME_MOST);
    expect(renameTeam(world, 0, ' ', [])).toBe(true);
    expect(team(0).name).toBeNull();
    expect(renameTeam(world, 99, 'Nobody', [])).toBe(false);
  });
});

describe('stars', () => {
  it('come with every ten jobs, three at most, and each saves a tenth of the time', () => {
    expect([0, 9, 10, 29, 30, 500].map((built) => starsOf({ built, bonus: 0 }))).toEqual([0, 0, 1, 2, 3, 3]);
    expect(starsOf({ built: 10, bonus: 1 })).toBe(2);
    const site = clinic(1);
    expect(workRate(world, site)).toBe(1);
    teamsOn(world, site.id)[0].built = 20;
    expect(1 / workRate(world, site)).toBeCloseTo(0.8);
    advanceServiceDays(world, 1);
    expect(site.daysLeft).toBeCloseTo(0.75);
  });
});

describe('two teams on one job', () => {
  it('take 40 % less time, not half, and both count the building', () => {
    const site = clinic(1);
    const job = () => jobsOf(world).find((item) => item.id === site.id)!;
    expect(canSendSecond(world, job())).toBe(true);
    expect(secondTeam(world, site.id, true)).toBe(true);
    expect(canSendSecond(world, job())).toBe(false);
    expect(1 / workRate(world, site)).toBeCloseTo(0.6);
    expect(job().left).toBeCloseTo(1.2);
    expect(siteNote(world, site.id)).toMatchObject({ key: 'builders.note.build2', names: { team2: 'builders.team.slowSteady.1' } });
    advanceServiceDays(world, 1.2);
    expect(site.daysLeft).toBe(0);
    expect(site.by).toHaveLength(2);
    expect(teamsOf(world).filter((item) => item.built === 1)).toHaveLength(2);
  });
  it('needs a free team, and a team called back starts what waits', () => {
    const sites = clinics(4);
    expect(secondTeam(world, sites[0].id, true)).toBe(true);
    const late = clinic(20);
    expect(waitsForTeam(world, late.id)).toBe(true);
    expect(secondTeam(world, sites[1].id, true)).toBe(false);
    expect(secondTeam(world, late.id, true)).toBe(false);
    expect(secondTeam(world, sites[0].id, false)).toBe(true);
    expect(teamsOn(world, late.id)).toHaveLength(1);
    expect(secondTeam(world, sites[0].id, false)).toBe(false);
  });
});

describe('fast, normal or careful', () => {
  it('fast costs 40 % more and saves 30 %; careful costs nothing and takes 30 % longer; undo gives the money back', () => {
    const site = clinic(1);
    const before = world.treasury!;
    const { paid } = site;
    const fast = speedCommand(world, site.id, 'fast')!;
    fast.do();
    expect(world.treasury).toBe(before - Math.round(paid * 0.4));
    expect(site.paid).toBe(paid + Math.round(paid * 0.4));
    expect(1 / workRate(world, site)).toBeCloseTo(0.7);
    const careful = speedCommand(world, site.id, 'careful')!;
    expect(careful.moneyDelta).toBe(Math.round(paid * 0.4));
    careful.do();
    expect(world.treasury).toBe(before);
    expect(1 / workRate(world, site)).toBeCloseTo(1.3);
    careful.undo();
    fast.undo();
    expect(site.speed).toBeUndefined();
    expect(world.treasury).toBe(before);
    expect(speedCommand(world, site.id, 'normal')).toBeNull();
  });
  it('is open until a quarter is done, and fast needs the money', () => {
    const site = clinic(1);
    world.treasury = fastPrice(world, { id: site.id, paid: site.paid }) - 1;
    expect(speedCommand(world, site.id, 'fast')).toBeNull();
    expect(speedCommand(world, site.id, 'careful')).not.toBeNull();
    advanceServiceDays(world, 0.6);
    expect(speedCommand(world, site.id, 'careful')).toBeNull();
  });
  it('never goes below a third of the normal time', () => {
    const site = clinic(1);
    speedCommand(world, site.id, 'fast')!.do();
    secondTeam(world, site.id, true);
    for (const item of teamsOn(world, site.id)) item.built = 40;
    expect(1 / workRate(world, site)).toBeCloseTo(1 / 3);
  });
  it('can be careful by itself, but not for what helpers build', () => {
    world.builders.careful = true;
    expect(clinic(1).speed).toBe('careful');
    world = flat();
    world.population = 20;
    world.builders.careful = true;
    expect(clinic(1).speed).toBeUndefined();
  });
  it('makes the ground near careful buildings worth more, up to a limit, once they stand', () => {
    const sites = [...clinics(5), clinic(1, 11), clinic(4, 11), clinic(7, 11)];
    for (const site of sites) site.speed = 'careful';
    expect(carefulField(world).size).toBe(0);
    for (const site of sites) site.daysLeft = 0;
    const field = carefulField(world);
    expect(Math.max(...field.values())).toBe(BUILDERS.careful.most);
    expect(field.get(world.cellIndex(sites[4].x1 + 3, sites[4].z0))).toBe(1);
    expect(field.has(world.cellIndex(sites[4].x1 + 4, sites[4].z0))).toBe(false);
  });
  it('makes a careful plant wear out a quarter more slowly', () => {
    const place = (x: number) => {
      placeUtilityCommand(world, planUtilityPlacement(world, 'gasPlant', { x, z: 7 }, options())!, { day: 5 })!.do();
      syncBuilders(world);
      return world.utilities[world.utilities.length - 1];
    };
    const plant = place(4);
    world.population = 5_000;
    advanceUtilityDays(world, 5);
    expect(plant.state).toBe('running');
    const normal = daysToNext(world, plant)!;
    plant.speed = 'careful';
    expect(daysToNext(world, plant)! / normal).toBeCloseTo(1 / 0.75, 1);
  });
});

describe('built by', () => {
  it('keeps the name of the day, also after the team is renamed', () => {
    renameTeam(world, 0, 'Red Boots', []);
    const site = clinic(1);
    world.builders.day = 9;
    advanceServiceDays(world, 2);
    renameTeam(world, 0, 'Blue Boots', []);
    expect(builtByLine(world, site)).toMatchObject({ key: 'builders.by.1', vars: { team: 'Red Boots', year: dateOf(world, 9).year }, names: { season: `builders.season.${dateOf(world, 9).season}` } });
  });
  it('names the private builders for zones, and leaves the line out when nobody knows', () => {
    for (let x = 2; x < 6; x += 1) for (let z = 21; z < 25; z += 1) world.setZoneValue(x, z, zoneValue('homes', 'low'));
    for (let day = 6; day < 12; day += 1) growCity(world, 1, { day, mode: 'classic', demand: { homes: 100, shops: 100, offices: 100, industry: 100 } as never });
    const home = world.buildings.find((item) => item.state === 'built')!;
    expect(builtByLine(world, home)?.key).toBe('builders.by.private');
    expect(builtByLine(world, {})).toBeNull();
  });
  it('is saved with the building', () => {
    const site = clinic(1);
    site.speed = 'careful';
    advanceServiceDays(world, 3);
    const saved = JSON.parse(JSON.stringify(servicesToSave(world)));
    applySavedServices(world, saved);
    expect(world.services[0]).toMatchObject({ speed: 'careful', by: ['builders.team.earlyBirds.1'] });
    applySavedServices(world, [{ ...saved[0], speed: 'warp', by: 7, byDay: 'x' }]);
    expect(world.services[0].speed).toBeUndefined();
    expect(world.services[0].by).toBeUndefined();
  });
});

describe('big projects', () => {
  const grow = () => {
    world.builders.milestones = 3;
    syncBuilders(world);
  };
  it('need a city with eight teams', () => {
    expect(project()).toMatchObject({ allowed: false, reasonKey: 'msg.builders.project', reasonVars: { need: 8, n: 5 } });
    grow();
    expect(project()).toMatchObject({ allowed: true });
  });
  it('take three teams ten days in four stages, and bring nothing before they stand', () => {
    grow();
    project();
    const record = world.landmarks[0];
    expect(teamsOn(world, record.id)).toHaveLength(3);
    expect(standing(world)).toHaveLength(0);
    expect(landmarkBonuses(world).approval).toBe(0);
    const stages: number[] = [];
    const meshes = new Set<number>();
    for (let day = 1; day < 10; day += 1) {
      stages.push(...advanceProjects(world, 1).stages.map((item) => projectStage(item)!));
      meshes.add(Math.max(...buildLandmarkMesh(world).positions.filter((_, at) => at % 3 === 1)));
    }
    expect(stages).toEqual([1, 2, 3]);
    expect(meshes.size).toBe(4);
    expect(advanceProjects(world, 1).finished).toEqual([record]);
    expect(record.left).toBeUndefined();
    expect(landmarkBonuses(world).approval).toBeGreaterThan(0);
    expect(record.by).toHaveLength(3);
    expect(projectLines(world, record)).toEqual([{ key: 'builders.project.plaque' }]);
    for (const id of [0, 1, 2]) expect(team(id)).toMatchObject({ bonus: 1, built: 1, gold: false, job: null });
  });
  it('gives a gold helmet, only for looks, to a team that had three stars already', () => {
    grow();
    team(0).built = 30;
    project();
    const pace = workRate(world, world.landmarks[0], 'project');
    while (world.landmarks[0].left) advanceProjects(world, 1);
    expect(team(0)).toMatchObject({ gold: true, bonus: 0 });
    expect(team(1)).toMatchObject({ gold: false, bonus: 1 });
    team(0).job = world.landmarks[0].id;
    expect(workRate(world, world.landmarks[0], 'project')).toBeCloseTo(pace);
  });
  it('waits until all three teams have come, and they come one by one', () => {
    grow();
    clinics(7);
    project();
    const record = world.landmarks[0];
    expect(teamsOn(world, record.id)).toHaveLength(1);
    expect(siteNote(world, record.id)).toMatchObject({ key: 'builders.note.gathers', vars: { here: 1, n: 3 } });
    advanceProjects(world, 1);
    expect(record.left).toBe(10);
    advanceServiceDays(world, 2);
    syncBuilders(world);
    expect(teamsOn(world, record.id)).toHaveLength(3);
  });
  it('can be paused: the teams are free at once, the stage stays, and it goes on later', () => {
    grow();
    project();
    const record = world.landmarks[0];
    for (let day = 0; day < 3; day += 1) advanceProjects(world, 1);
    pauseProject(world, record.id, true);
    expect(teamsOf(world).every((item) => !item.job)).toBe(true);
    advanceProjects(world, 5);
    expect(projectStage(record)).toBe(1);
    expect(projectLines(world, record)).toEqual([{ key: 'builders.project.paused', vars: { n: 2, of: 4 } }]);
    clinics(8);
    pauseProject(world, record.id, false);
    expect(waitsForTeam(world, record.id)).toBe(true);
    // Work was done on it, so it is not empty ground: only half the money would come back.
    expect(bulldozeTarget(world, { x: 20, z: 22 }, 9)!.refund).toBeLessThan(record.paid);
    advanceServiceDays(world, 2);
    syncBuilders(world);
    expect(teamsOn(world, record.id)).toHaveLength(3);
  });
  it('lets a repair go first', () => {
    grow();
    clinics(8);
    project();
    const plant = { x: 40, z: 7 };
    placeUtilityCommand(world, planUtilityPlacement(world, 'gasPlant', plant, options())!, { day: 5 })!.do();
    const record = world.utilities[0];
    record.state = 'running';
    record.daysLeft = 0;
    record.work = { kind: 'repair', left: 1, total: 1, paid: 1 };
    syncBuilders(world);
    expect(world.builders.queue[0]).toBe(record.id);
  });
  it('goes on without teams when they are switched off, and stands at once in Sandbox', () => {
    grow();
    project();
    setBuilders(world, false);
    expect(advanceProjects(world, 10).finished).toHaveLength(1);
    expect(world.landmarks[0].by).toBeUndefined();
    world = flat('sandbox');
    project();
    expect(world.landmarks[0].left).toBeUndefined();
  });
  it('is saved with its days, its pause and its plaque, and older landmarks simply stand', () => {
    grow();
    project();
    const record = world.landmarks[0];
    advanceProjects(world, 4);
    team(4).gold = true;
    const save = JSON.parse(JSON.stringify(captureSave(world, { day: 5, minute: 0 } as never))) as SaveData;
    applySavedLandmarks(world, save.landmarks);
    applySavedBuilders(world, save.builders);
    expect(world.landmarks[0].left).toBe(6);
    expect(teamsOn(world, record.id)).toHaveLength(3);
    expect(team(4).gold).toBe(true);
    pauseProject(world, record.id, true);
    applySavedLandmarks(world, landmarksToSave(world));
    expect(world.landmarks[0].paused).toBe(true);
    applySavedLandmarks(world, [{ id: 'l1', cardId: 'theater', x0: 20, z0: 22, builtDay: 1, paid: 5 }]);
    expect(standing(world)).toHaveLength(1);
    expect(projectLines(world, world.landmarks[0])).toEqual([]);
  });
});
