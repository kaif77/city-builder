import { describe, expect, it } from 'vitest';
import questions from '../i18n/locales/late/decisions.json';
import en from '../i18n/locales/en.json';
import { captureSave } from '../save/worldState';
import { flatWorld } from '../test/worlds';
import { approvalReport } from './approval';
import type { BuildingRecord } from './buildings';
import { advanceStores, applySavedStore, classesCommand, classesPrice, fullSchools, IDEAS, landfillFull, landfillParkCommand, storeCommand, storePrice, storeRoom } from './buildingIdeas';
import { cityWarnings } from './cityWarnings';
import { createClock } from './clock';
import { advanceCrimeDays, crimeAt } from './crime';
import { advanceDeathcareDays, buryAt, cemeteryFull, cemeteryOutlook, cemeteryPlots, closeCemetery, DEATHCARE, deathcareReport, extendCemeteryCommand, nextSpaceIn } from './deathcare';
import { decisionFactor, eventParks, isGoodEffect, joyFor } from './decisionEffects';
import { advanceDecisions, answerDecision, applySavedDecisions, DECISIONS } from './decisions';
import { advanceEducationDays, EDUCATION_LEVELS, educationReport } from './education';
import { fireRiskOf } from './fire';
import { applySavedServices, cityCoverage, serviceCard, servicesToSave, type ServiceRecord } from './services';
import { applySavedUtilities, solveUtilities, utilitiesToSave, utilityCard, type UtilityRecord } from './utilities';
import { setSeason, setWeatherState } from './weather';
import type { ModeId, TerrainWorld } from './world';

/** Each building's own idea (`docs/specs/building-ideas.md`, owner's design of 2026-12-28). */

function town(people = 2000, mode: ModeId = 'classic'): TerrainWorld {
  const world = flatWorld({ size: 90, mode });
  for (let x = 2; x < 88; x += 1) world.addRoadCell(x, 20);
  world.treasury = mode === 'sandbox' ? null : 500_000;
  world.builders.on = false;
  world.population = 0;
  if (people > 0) home(world, 'b1', 20, people);
  return world;
}
function home(world: TerrainWorld, id: string, x: number, residents: number, more: Partial<BuildingRecord> = {}): BuildingRecord {
  const record = {
    id, typeId: 'homes', densityId: 'low', defId: 'homes-low', nameKey: 'zone.homes', x0: x, z0: 19, x1: x, z1: 19, cells: [{ x, z: 19 }], floors: 2, level: 1, state: 'built', daysLeft: 0, builtDay: 1, capacity: residents,
    residents, jobs: 0, placedBy: 'growth', cardId: null, variant: 0, front: 'S', paid: 0, placedDay: 1, noSewageDays: 0, ...more,
  } as unknown as BuildingRecord;
  world.buildings = [...world.buildings, record];
  world.population += record.residents;
  world.touchBuildings();
  return record;
}
function plant(world: TerrainWorld, cardId: string, x: number, more: Partial<UtilityRecord> = {}): UtilityRecord {
  const card = utilityCard(cardId)!;
  const cells = [];
  for (let dz = 0; dz < card.d; dz += 1) for (let dx = 0; dx < card.w; dx += 1) cells.push({ x: x + dx, z: 21 + dz });
  const record: UtilityRecord = {
    id: `u${world.nextUtilityId}`, cardId, categoryId: card.categoryId, nameKey: card.nameKey, x0: x, z0: 21, x1: x + card.w - 1, z1: 21 + card.d - 1, cells, state: 'running', daysLeft: 0, builtDay: 1, paid: card.cost, stored: 0, wear: 0, ...more,
  };
  world.nextUtilityId += 1;
  world.utilities = [...world.utilities, record];
  for (const cell of cells) world.addBuildingCell(cell.x, cell.z, record.nameKey, record.id);
  world.touchUtilities();
  return record;
}
function service(world: TerrainWorld, cardId: string, x: number, more: Partial<ServiceRecord> = {}): ServiceRecord {
  const card = serviceCard(cardId)!;
  const record: ServiceRecord = { id: `s${world.nextServiceId}`, cardId, serviceId: card.serviceId, x0: x, z0: 21, x1: x + card.w - 1, z1: 21 + card.d - 1, daysLeft: 0, builtDay: 0, paid: card.cost, switchedOff: false, equipLevel: 0, ...more };
  world.nextServiceId += 1;
  world.services = [...world.services, record];
  world.touchServices();
  return record;
}
/** A town where services have power and water. */
function supplied(people = 2000, mode: ModeId = 'classic'): TerrainWorld {
  const world = town(people, mode);
  plant(world, 'coalPlant', 70);
  plant(world, 'waterTower', 78);
  plant(world, 'waterTower', 82);
  return world;
}
const warn = (world: TerrainWorld, id: string) => cityWarnings(world, 1).find((item) => item.id === id);

describe('the cemetery', () => {
  it('starts with 20 spaces, gains one every 5 days, and one still being built gains none', () => {
    const world = supplied(0);
    const yard = service(world, 'cemetery', 30);
    const site = service(world, 'cemetery', 36, { daysLeft: 3 });
    expect(cemeteryPlots(yard)).toEqual({ used: 0, capacity: 20 });
    advanceDeathcareDays(world, 4, { day: 5 });
    expect(cemeteryPlots(yard).capacity).toBe(20);
    expect(nextSpaceIn(yard)).toBe(1);
    advanceDeathcareDays(world, 1, { day: 6 });
    expect(cemeteryPlots(yard).capacity).toBe(21);
    for (let day = 0; day < 10; day += 1) advanceDeathcareDays(world, 1, { day });
    expect(cemeteryPlots(yard).capacity).toBe(23);
    expect(cemeteryPlots(site).capacity).toBe(20);
  });

  it('keeps up with about 9,000 people and slowly fills with more', () => {
    const world = town(9000);
    service(world, 'cemetery', 30);
    expect(cemeteryOutlook(world).daysLeft).toBeNull();
    world.population = 18_000;
    expect(cemeteryOutlook(world).daysLeft).toBeGreaterThan(80);
    expect(cemeteryOutlook(world).daysLeft).toBeLessThan(130);
  });

  it('fills, takes nobody until a space opens, then takes one', () => {
    const world = supplied(100);
    const yard = service(world, 'cemetery', 30, { plotsUsed: 20 });
    expect(cemeteryFull(yard)).toBe(true);
    buryAt(world, 'b1', 3);
    advanceDeathcareDays(world, 4, { day: 2 });
    expect(world.deathcare[0].waiting).toBe(3);
    advanceDeathcareDays(world, 1, { day: 3 });
    expect(world.deathcare[0].waiting).toBe(2);
    expect(yard.plotsUsed).toBe(21);
  });

  it('two share: when the first is full the second takes over', () => {
    const world = supplied(100);
    const first = service(world, 'cemetery', 30, { plotsUsed: 19 });
    const second = service(world, 'cemetery', 36);
    buryAt(world, 'b1', 3);
    advanceDeathcareDays(world, 1, { day: 2 });
    expect([first.plotsUsed, second.plotsUsed]).toEqual([20, 2]);
  });

  it('warns at 5 left with the days, stays under Needs you now while full, and says nothing before', () => {
    const world = supplied(20_000);
    const yard = service(world, 'cemetery', 30, { plotsUsed: 14 });
    expect(warn(world, 'cemeteryLow')).toBeUndefined();
    yard.plotsUsed = 15;
    expect(warn(world, 'cemeteryLow')).toMatchObject({ level: 'soon', key: 'warn.cemeteryLow.days', vars: { free: 5, n: 21 }, fix: { panel: 'service', id: yard.id } });
    yard.plotsUsed = 20;
    expect(warn(world, 'cemeteryLow')).toBeUndefined();
    expect(warn(world, 'cemeteryFull')).toMatchObject({ level: 'now', vars: { days: 5 } });
  });

  it('each choice ends the warning: another, more ground, a crematorium, a memorial park', () => {
    const full = () => {
      const world = supplied(2000);
      const yard = service(world, 'cemetery', 30, { plotsUsed: 20 });
      expect(warn(world, 'cemeteryFull')).toBeDefined();
      return { world, yard };
    };
    const a = full();
    service(a.world, 'cemetery', 36);
    expect(warn(a.world, 'cemeteryFull')).toBeUndefined();
    const b = full();
    extendCemeteryCommand(b.world, b.yard)!.do();
    expect(cemeteryPlots(b.yard).capacity).toBe(20 + DEATHCARE.extendSpaces);
    expect(warn(b.world, 'cemeteryFull')).toBeUndefined();
    const c = full();
    service(c.world, 'crematorium', 40);
    expect(warn(c.world, 'cemeteryFull')).toBeUndefined();
    buryAt(c.world, 'b1', 2);
    advanceDeathcareDays(c.world, 1, { day: 2 });
    expect(c.world.deathcare).toEqual([]);
    const d = full();
    closeCemetery(d.world, d.yard.id);
    expect(warn(d.world, 'cemeteryFull')).toBeUndefined();
    advanceDeathcareDays(d.world, 10, { day: 2 });
    expect(cemeteryPlots(d.yard).capacity).toBe(20);
  });

  it('can be extended three times, costs money, and can be undone only while the new ground is empty', () => {
    const world = supplied(100);
    const yard = service(world, 'cemetery', 30);
    const before = world.treasury!;
    const first = extendCemeteryCommand(world, yard)!;
    first.do();
    expect(world.treasury).toBe(before - DEATHCARE.extendCost);
    expect(first.canUndo!()).toEqual({ ok: true });
    first.undo();
    expect(world.treasury).toBe(before);
    expect(cemeteryPlots(yard).capacity).toBe(20);
    first.do();
    yard.plotsUsed = 21;
    expect(first.canUndo!().ok).toBe(false);
    extendCemeteryCommand(world, yard)!.do();
    extendCemeteryCommand(world, yard)!.do();
    expect(extendCemeteryCommand(world, yard)).toBeNull();
    world.treasury = 10;
    yard.extended = 0;
    expect(extendCemeteryCommand(world, yard)).toBeNull();
  });

  it('is free to extend without end in Sandbox', () => {
    const world = supplied(100, 'sandbox');
    const yard = service(world, 'cemetery', 30, { extended: 9 });
    extendCemeteryCommand(world, yard)!.do();
    expect(yard.extended).toBe(10);
  });

  it('saves and loads its spaces; one from an older save with many graves has room again', () => {
    const world = supplied(100);
    service(world, 'cemetery', 30, { spaces: 27, spaceDays: 3, extended: 1, plotsUsed: 6 });
    const saved = JSON.parse(JSON.stringify(servicesToSave(world)));
    const fresh = town(100);
    applySavedServices(fresh, saved);
    expect(fresh.services[0]).toMatchObject({ spaces: 27, spaceDays: 3, extended: 1, plotsUsed: 6 });
    delete saved[0].spaces;
    saved[0].plotsUsed = 340;
    applySavedServices(fresh, saved);
    expect(cemeteryPlots(fresh.services[0])).toEqual({ used: 340, capacity: 340 + DEATHCARE.oldSaveSpare });
    expect(warn(fresh, 'cemeteryLow')).toBeUndefined();
    expect(deathcareReport(fresh).cemeteries[0].capacity).toBe(360);
  });
});

describe('the power store', () => {
  /** A town whose plant makes `spare` MW more than it needs. */
  const powered = (use: number) => {
    const world = town(0);
    const gas = plant(world, 'gasPlant', 30);
    home(world, 'big', 20, 1);
    const one = solveUtilities(world).power.demand;
    world.buildings[0].capacity = use / one;
    world.touchBuildings();
    return { world, gas };
  };
  it('is an add-on for one power plant, paid once and undone', () => {
    const { world, gas } = powered(30);
    expect(storeCommand(world, plant(world, 'landfill', 60))).toBeNull();
    const before = world.treasury!;
    const command = storeCommand(world, gas)!;
    command.do();
    expect(world.treasury).toBe(before - storePrice(world, gas));
    expect(storeCommand(world, gas)).toBeNull();
    command.undo();
    expect(gas.store).toBeUndefined();
    expect(world.treasury).toBe(before);
  });

  it('fills with spare power, never past its room', () => {
    const { world, gas } = powered(30);
    storeCommand(world, gas)!.do();
    advanceStores(world, 1);
    expect(gas.store!.charge).toBeCloseTo(60 * IDEAS.powerStore.fillShare, 5);
    for (let day = 0; day < 20; day += 1) advanceStores(world, 24);
    expect(gas.store!.charge).toBeCloseTo(storeRoom(gas), 5);
  });

  it('keeps the lights on in the snow until it is empty', () => {
    const { world, gas } = powered(58);
    storeCommand(world, gas)!.do();
    gas.store!.charge = 30;
    setWeatherState(world, 'snow');
    const cold = solveUtilities(world).power;
    expect(cold.demand).toBeGreaterThan(cold.supply);
    expect(cold.waiting).toEqual(['big']);
    advanceStores(world, 1);
    expect(solveUtilities(world).power.waiting).toEqual([]);
    expect(gas.store!.giving).toBeGreaterThan(0);
    for (let hour = 0; hour < 12; hour += 1) advanceStores(world, 1);
    expect(gas.store!.charge).toBeCloseTo(0, 5);
    expect(solveUtilities(world).power.waiting).toEqual(['big']);
  });

  it('stops giving when there is enough again, and loads with its charge', () => {
    const { world, gas } = powered(58);
    storeCommand(world, gas)!.do();
    gas.store!.charge = 200;
    setWeatherState(world, 'snow');
    advanceStores(world, 1);
    setWeatherState(world, 'clear');
    advanceStores(world, 1);
    expect(gas.store!.giving).toBe(0);
    const fresh = town(0);
    applySavedUtilities(fresh, JSON.parse(JSON.stringify(utilitiesToSave(world))));
    expect(fresh.utilities[0].store!.charge).toBeCloseTo(gas.store!.charge, 5);
    applySavedStore({ charge: 1e9 }, fresh.utilities[0]);
    expect(fresh.utilities[0].store!.charge).toBe(storeRoom(gas));
  });
});

describe('bigger classes', () => {
  const crowded = () => {
    const world = supplied(6000);
    const school = service(world, 'primarySchool', 24);
    advanceEducationDays(world, 1, { day: 1 });
    home(world, 'b2', 26, 6000);
    home(world, 'b3', 40, 6000);
    // Every child is of primary age, and the farthest home finds no place.
    world.education = [['b1', 1000], ['b2', 650], ['b3', 400]].map(([id, n]) => ({ buildingId: String(id), at: [0, Number(n), 0, 0], progress: [0, 0, 0, 0], graduated: 0 }));
    world.touchEducation();
    return { world, school };
  };
  it('a full school with children waiting is said in time, and bigger classes give them a place', () => {
    const { world, school } = crowded();
    expect(cityCoverage(world).byBuilding[school.id].load).toBeGreaterThanOrEqual(IDEAS.biggerClasses.warnFrom);
    expect(fullSchools(world)).toEqual([school]);
    expect(warn(world, 'schoolFull')).toMatchObject({ level: 'soon', fix: { panel: 'service', id: school.id } });
    const before = world.treasury!;
    const command = classesCommand(world, school)!;
    command.do();
    expect(world.treasury).toBe(before - classesPrice({ ...world, treasury: before } as TerrainWorld, school));
    expect(educationReport(world).byLevel[1].served).toBe(2050);
    expect(warn(world, 'schoolFull')).toBeUndefined();
    command.undo();
    expect(school.bigClasses).toBeUndefined();
    expect(world.treasury).toBe(before);
  });
  it('make every school year longer, and going back is free', () => {
    const { world, school } = crowded();
    classesCommand(world, school)!.do();
    const paid = world.treasury!;
    advanceEducationDays(world, 1, { day: 2 });
    expect(world.education.find((item) => item.buildingId === 'b1')!.progress[1]).toBeCloseTo(IDEAS.biggerClasses.speed, 5);
    classesCommand(world, school)!.do();
    expect(world.treasury).toBe(paid);
    advanceEducationDays(world, 1, { day: 3 });
    expect(world.education.find((item) => item.buildingId === 'b1')!.progress[1]).toBeCloseTo(IDEAS.biggerClasses.speed + 1, 5);
    expect(EDUCATION_LEVELS[1].cardId).toBe('primarySchool');
  });
  it('are saved', () => {
    const { world, school } = crowded();
    school.bigClasses = true;
    const fresh = town(0);
    applySavedServices(fresh, JSON.parse(JSON.stringify(servicesToSave(world))));
    expect(fresh.services[0].bigClasses).toBe(true);
  });
});

describe('a full landfill', () => {
  it('becomes a park on the same ground, for part of the price, and back with undo', () => {
    const world = town(100);
    const tip = plant(world, 'landfill', 30, { stored: 10_000 });
    expect(landfillFull(tip)).toBe(false);
    expect(landfillParkCommand(world, tip, 3)).toBeNull();
    tip.stored = 30_000;
    const command = landfillParkCommand(world, tip, 3)!;
    command.do();
    expect(world.utilities).toEqual([]);
    expect(world.services[0]).toMatchObject({ serviceId: 'parks', x0: tip.x0, z1: tip.z1 });
    expect(world.occupantAt(31, 22)?.id).toBe(world.services[0].id);
    command.undo();
    expect(world.services).toEqual([]);
    expect(world.occupantAt(31, 22)?.id).toBe(tip.id);
  });
});

describe('questions about one kind of building', () => {
  const ask = (world: TerrainWorld, id: string, option: string, place = { id: 'b1', x: 20.5, z: 19.5, nameKey: 'zone.homes' }) => {
    world.decisions = { ...world.decisions, effects: [], open: { id, who: 'resident_june', left: 3, scale: 2, place } };
    expect(answerDecision(world, option)).toBe(true);
    const wait = world.decisions.effects[0].wait;
    advanceDecisions(world, wait);
  };
  it('have words for every option, result and effect', () => {
    for (const def of DECISIONS) {
      const words = questions[def.id as 'winterFlu'] as Record<string, unknown> & { result: Record<string, string> };
      expect(words.title && words.ask).toBeTruthy();
      for (const option of def.options) {
        expect(words[option.id], `${def.id}.${option.id}`).toBeTruthy();
        expect(words.result[option.id], `${def.id}.${option.id}`).toBeTruthy();
        for (const effect of option.does ?? []) {
          expect((en.decision.does as Record<string, Record<string, string>>)[effect.kind][isGoodEffect(effect) ? 'good' : 'bad'], effect.kind).toBeTruthy();
        }
      }
    }
  });
  it('work only while they last, and never in Sandbox', () => {
    const world = supplied();
    ask(world, 'winterFlu', 'staff');
    expect(decisionFactor(world, 'ill')).toBe(0.6);
    advanceDecisions(world, 10);
    expect(decisionFactor(world, 'ill')).toBe(1);
    ask(world, 'winterFlu', 'no');
    expect(decisionFactor(world, 'ill')).toBe(1);
  });
  it('the police focus lowers crime at homes and raises it at shops', () => {
    const at = (option: string | null) => {
      const world = supplied(0);
      home(world, 'h', 10, 300);
      home(world, 's', 60, 0, { typeId: 'shops', jobs: 300 } as Partial<BuildingRecord>);
      if (option) ask(world, 'policeFocus', option);
      advanceCrimeDays(world, 60);
      return [crimeAt(world, 10.5, 19.5), crimeAt(world, 60.5, 19.5)];
    };
    const [none, homes] = [at(null), at('homes')];
    expect(homes[0]).toBeLessThan(none[0]);
    expect(homes[1]).toBeGreaterThan(none[1]);
  });
  it('safety visits count around their place, leaflets everywhere', () => {
    const world = supplied();
    const far = home(world, 'far', 70, 10);
    const [here, there] = [fireRiskOf(world, world.buildings[0], false), fireRiskOf(world, far, false)];
    ask(world, 'safetyVisits', 'visit');
    expect(fireRiskOf(world, world.buildings[0], false)).toBeCloseTo(here * 0.4, 9);
    expect(fireRiskOf(world, far, false)).toBe(there);
    ask(world, 'safetyVisits', 'leaflets');
    expect(fireRiskOf(world, far, false)).toBeCloseTo(there * 0.85, 9);
  });
  it('a concert cheers up the neighbours and brings cars', () => {
    const world = supplied();
    const far = home(world, 'far', 70, 10);
    const before = approvalReport(world).approval;
    ask(world, 'parkEvent', 'music', { id: 's9', x: 24, z: 22, nameKey: 'service.building.park' });
    expect(joyFor(world, world.buildings[0])).toBe(8);
    expect(joyFor(world, far)).toBe(0);
    expect(eventParks(world)).toEqual(['s9']);
    expect(decisionFactor(world, 'traffic')).toBe(1.1);
    expect(approvalReport(world).approval!).toBeGreaterThanOrEqual(before!);
  });
  it('saving water lowers what the city needs, wells raise what it has', () => {
    const world = supplied();
    const { demand, supply } = solveUtilities(world).water;
    ask(world, 'dryRiver', 'save');
    expect(solveUtilities(world).water.demand).toBeCloseTo(demand * 0.85, 1);
    ask(world, 'dryRiver', 'wells');
    expect(solveUtilities(world).water.supply).toBeCloseTo(supply * 1.15, 1);
  });
  it('are asked only in their season and where the building stands', () => {
    const asked = (world: TerrainWorld) => {
      const seen = new Set<string>();
      for (let day = 0; day < 400; day += 1) {
        const { asked: id } = advanceDecisions(world);
        if (id) seen.add(id);
      }
      return seen;
    };
    const summer = supplied();
    setSeason(summer, 'summer');
    service(summer, 'clinic', 30);
    expect(asked(summer)).not.toContain('winterFlu');
    const winter = supplied();
    setSeason(winter, 'winter');
    service(winter, 'clinic', 30);
    service(winter, 'park', 34);
    const list = asked(winter);
    expect(list).toContain('winterFlu');
    expect(list).toContain('parkEvent');
    expect(list).not.toContain('dryRiver');
    expect(list).not.toContain('fullBuses');
  });
  it('keep their place in a save', () => {
    const world = supplied();
    ask(world, 'safetyVisits', 'visit');
    const saved = JSON.parse(JSON.stringify(captureSave(world, createClock())));
    const fresh = town();
    applySavedDecisions(fresh, saved.world?.decisions ?? saved.decisions ?? world.decisions);
    expect(fresh.decisions.effects[0].place).toMatchObject({ id: 'b1', x: 20.5 });
  });
});
