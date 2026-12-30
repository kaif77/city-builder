import { describe, expect, it } from 'vitest';
import en from '../i18n/locales/en.json';
import { captureSave } from '../save/worldState';
import { flatWorld } from '../test/worlds';
import { approvalReport } from './approval';
import { approvalTips } from './approvalTips';
import type { BuildingRecord } from './buildings';
import { growCity } from './buildings';
import {
  advanceNeeds, applySavedNeeds, growthPace, lossAfter, loudestNeed, NEED_RULES, NEEDS, needStatus, needsPenalty, refuseNeed, type NeedId, type NeedState,
} from './cityNeeds';
import { cityWarnings } from './cityWarnings';
import { createClock } from './clock';
import { demandReasons } from './demandPace';
import { TALK, sayThanks, speakUp, voicesOf, whatPeopleFeel } from './residents';
import { serviceCard, type ServiceRecord } from './services';
import { addStop, createLine, setLinePaused } from './transit';
import type { UtilityRecord } from './utilities';
import type { ModeId, TerrainWorld } from './world';

/** City needs, and low approval slows growth (`docs/specs/city-needs.md`, owner's designs of 2026-12-28). */

function town(people: number, mode: ModeId = 'classic'): TerrainWorld {
  const world = flatWorld({ size: 60, mode });
  for (let x = 2; x < 58; x += 1) world.addRoadCell(x, 9);
  for (const id of ['u1', 'u2']) {
    const power = id === 'u1';
    world.utilities.push({
      id, cardId: power ? 'gasPlant' : 'waterworks', categoryId: power ? 'power' : 'water', nameKey: 'x', x0: 30, z0: 10, x1: 30, z1: 10, cells: [{ x: 30, z: 10 }],
      state: 'running', daysLeft: 0, builtDay: 1, paid: 0, stored: 0,
    } as UtilityRecord);
  }
  world.touchUtilities();
  settle(world, people);
  return world;
}

/** One big home on the street with everybody in it. */
function settle(world: TerrainWorld, people: number): void {
  const home = {
    id: 'b1', typeId: 'homes', densityId: 'low', nameKey: 'x', x0: 20, z0: 8, x1: 20, z1: 8, cells: [{ x: 20, z: 8 }], state: 'built', residents: people, jobs: 0, capacity: people,
    placedBy: 'player', noSewageDays: 0, moveInLeft: 0, level: 1, builtDay: 1,
  } as unknown as BuildingRecord;
  world.buildings = [home];
  world.education = [{ buildingId: 'b1', at: [0, Math.round(people * 0.08), Math.round(people * 0.05), 0], graduated: 0, progress: [0, 0, 0, 0] } as never];
  world.population = people;
  world.touchBuildings();
}

function build(world: TerrainWorld, cardId: string, x: number, change: Partial<ServiceRecord> = {}): ServiceRecord {
  const card = serviceCard(cardId)!;
  const record: ServiceRecord = {
    id: `s${world.services.length + 1}`, cardId, serviceId: card.serviceId, x0: x, z0: 10, x1: x + card.w - 1, z1: 10 + card.d - 1, daysLeft: 0, builtDay: 1, paid: 0, switchedOff: false, equipLevel: 0, ...change,
  };
  world.services = [...world.services, record];
  world.touchServices();
  return record;
}
const need = (world: TerrainWorld, id: NeedId) => needStatus(world, true).find((item) => item.def.id === id)!;
const kept = (world: TerrainWorld, id: NeedId) => world.needs.find((item) => item.id === id);

describe('what people ask for', () => {
  it('begins at the approved sizes, one resident earlier it does not', () => {
    const sizes: Record<NeedId, number> = { school: 500, clinic: 500, police: 1000, fire: 1000, cemetery: 2000, park: 2000, highSchool: 3000, bus: 5000 };
    expect(NEEDS.map((item) => item.id).sort()).toEqual(Object.keys(sizes).sort());
    for (const [id, from] of Object.entries(sizes) as [NeedId, number][]) {
      expect(needStatus(town(from - 1)).some((item) => item.def.id === id), id).toBe(false);
      expect(needStatus(town(from)).find((item) => item.def.id === id)).toMatchObject({ light: 'red', state: 'none' });
      const small = town(from - 1);
      advanceNeeds(small, 30);
      expect(kept(small, id)).toBeUndefined();
    }
  });

  it('is green, amber or red by who it reaches', () => {
    const world = town(1000);
    // Ten homes of 100, because one home of 1,000 never fits into a clinic of 580 places.
    world.buildings = Array.from({ length: 10 }, (_, index) => ({ ...world.buildings[0], id: `b${index + 1}`, x0: 12 + index, x1: 12 + index, cells: [{ x: 12 + index, z: 8 }], residents: 100, capacity: 100 }));
    world.touchBuildings();
    const states: Array<[Partial<ServiceRecord>, NeedState]> = [[{ daysLeft: 3 }, 'building'], [{ switchedOff: true }, 'closed'], [{}, 'part']];
    for (const [change, state] of states) {
      world.services = [];
      build(world, 'clinic', 22, change);
      expect(need(world, 'clinic').state).toBe(state);
    }
    build(world, 'medicalCentre', 26);
    expect(need(world, 'clinic')).toMatchObject({ state: 'met', light: 'green' });
  });

  it('counts a building that reaches almost nobody as missing', () => {
    const world = town(9000);
    build(world, 'clinic', 22);
    expect(need(world, 'clinic')).toMatchObject({ state: 'far', light: 'red' });
    expect(need(world, 'clinic').share).toBeLessThan(NEED_RULES.missingBelow);
  });

  it('a full cemetery is closed, a crematorium will do, and no pupils need no school', () => {
    const world = town(3000);
    const yard = build(world, 'cemetery', 22);
    expect(need(world, 'cemetery').light).toBe('green');
    yard.plotsUsed = serviceCard('cemetery')!.capacity;
    expect(need(world, 'cemetery').state).toBe('closed');
    build(world, 'crematorium', 28);
    expect(need(world, 'cemetery').light).toBe('green');
    world.education = [{ buildingId: 'b1', at: [0, 0, 0, 0], graduated: 0, progress: [0, 0, 0, 0] } as never];
    world.touchBuildings();
    expect(need(world, 'school').light).toBe('green');
  });

  it('a running bus line answers the last one', () => {
    const world = town(5000);
    expect(need(world, 'bus').state).toBe('none');
    const stops = [addStop(world, { x: 10, z: 9 }), addStop(world, { x: 40, z: 9 })];
    const line = createLine(world, stops.map((stop) => stop!.id))!;
    expect(need(world, 'bus').light).toBe('green');
    setLinePaused(world, line.id, true);
    expect(need(world, 'bus')).toMatchObject({ state: 'closed', light: 'red' });
  });
});

describe('the pressure rises slowly', () => {
  it('asks from day 1, reminds from day 5, costs 1 from day 10 and never more than 4', () => {
    expect([9, 10, 14, 15, 20, 25, 400].map(lossAfter)).toEqual([0, 1, 1, 2, 3, 4, 4]);
    const world = town(500);
    build(world, 'primarySchool', 22);
    const warned = () => cityWarnings(world, 1).some((item) => item.id === 'needClinic');
    expect(warned()).toBe(false);
    advanceNeeds(world);
    expect(loudestNeed(world)).toBe('clinic');
    expect(whatPeopleFeel(world, 1).some((item) => item.rule.id === 'needClinic')).toBe(true);
    advanceNeeds(world, 3);
    expect(warned()).toBe(false);
    advanceNeeds(world);
    expect(cityWarnings(world, 1).find((item) => item.id === 'needClinic')).toMatchObject({ level: 'soon', fix: { panel: 'services', tab: 'health' } });
    advanceNeeds(world, 4);
    expect(kept(world, 'clinic')).toMatchObject({ days: 9, loss: 0 });
    advanceNeeds(world);
    expect(kept(world, 'clinic')).toMatchObject({ days: 10, loss: 1 });
    advanceNeeds(world, 200);
    expect(kept(world, 'clinic')!.loss).toBe(4);
  });

  it('costs 10 together at most, in the approval people see', () => {
    const world = town(6000);
    const before = approvalReport(world).approval!;
    advanceNeeds(world, 60);
    expect(world.needs).toHaveLength(8);
    expect(needsPenalty(world, {})).toBe(-10);
    const report = approvalReport(world);
    expect(report.reasons.needs).toBe(-10);
    expect(before - report.approval!).toBe(10);
  });

  it('never counts twice with crime, illness or waiting bodies: only the larger one', () => {
    const world = town(1000);
    world.needs = [{ id: 'police', days: 30, loss: 4, refused: false }, { id: 'fire', days: 30, loss: 4, refused: false }];
    expect(needsPenalty(world, { crime: 0 })).toBe(-8);
    expect(needsPenalty(world, { crime: -3 })).toBe(-5);
    expect(needsPenalty(world, { crime: -9 })).toBe(-4);
    world.needs = [{ id: 'clinic', days: 30, loss: 4, refused: false }, { id: 'cemetery', days: 30, loss: 4, refused: false }];
    expect(needsPenalty(world, { health: -6, deathcare: -15 })).toBe(0);
  });

  it('is forgiven within two days once it is there, starts again when it is lost, and waits while it is built', () => {
    const world = town(500);
    build(world, 'primarySchool', 22);
    advanceNeeds(world, 40);
    const clinic = build(world, 'clinic', 26, { daysLeft: 3 });
    advanceNeeds(world);
    expect(kept(world, 'clinic')).toMatchObject({ days: 0, loss: 2 });
    clinic.daysLeft = 0;
    world.touchServices();
    advanceNeeds(world);
    expect(kept(world, 'clinic')).toBeUndefined();
    expect(sayThanks(world, { id: 'needClinic', spot: null }, { day: 1, minute: 0 })?.textKey).toContain('voices.thanks.clinic.');
    world.services = world.services.filter((item) => item !== clinic);
    world.touchServices();
    advanceNeeds(world);
    expect(kept(world, 'clinic')).toMatchObject({ days: 1, loss: 0 });
  });

  it('a refused need is quiet, still costs approval, and can be allowed again', () => {
    const world = town(500);
    build(world, 'primarySchool', 22);
    advanceNeeds(world, 5);
    refuseNeed(world, 'clinic', true);
    expect(loudestNeed(world)).toBeNull();
    advanceNeeds(world, 300);
    expect(cityWarnings(world, 1).some((item) => item.id === 'needClinic')).toBe(false);
    expect(need(world, 'clinic')).toMatchObject({ refused: true, loss: 4 });
    refuseNeed(world, 'clinic', false);
    expect(cityWarnings(world, 1).some((item) => item.id === 'needClinic')).toBe(true);
  });

  it('is only advice in Sandbox', () => {
    const world = town(6000, 'sandbox');
    advanceNeeds(world, 100);
    expect(world.needs).toEqual([]);
    expect(needStatus(world)).toHaveLength(8);
  });

  it('gives a tip with the ways to solve it', () => {
    const world = town(1000);
    build(world, 'primarySchool', 22);
    build(world, 'medicalCentre', 26);
    build(world, 'policeStation', 32);
    advanceNeeds(world, 40);
    const tip = approvalTips(world, 41).tips.find((item) => item.reason === 'needs')!;
    expect(tip.id).toBe('needs:fire');
    expect(tip.options.map((item) => item.id)).toContain('volunteerFireHouse');
  });

  it('is saved, an older save starts at the first step, and junk is repaired', () => {
    const world = town(1000);
    world.meta.mapId = 'green-valley';
    advanceNeeds(world, 12);
    refuseNeed(world, 'police', true);
    const copy = flatWorld();
    applySavedNeeds(copy, captureSave(world, createClock()).needs);
    expect([...copy.needs].sort((a, b) => a.id.localeCompare(b.id))).toEqual([...world.needs].sort((a, b) => a.id.localeCompare(b.id)));
    applySavedNeeds(copy, undefined);
    expect(copy.needs).toEqual([]);
    applySavedNeeds(copy, [{ id: 'castle', days: 5 }, null, { id: 'clinic', days: 'x', loss: 99 }]);
    expect(copy.needs).toEqual([{ id: 'clinic', days: 0, loss: 4, refused: false }]);
  });

  it('every need has all its words, and only one missing thing is talked about at a time', () => {
    for (const { id, cards } of NEEDS) {
      const big = `need${id[0].toUpperCase()}${id.slice(1)}`;
      for (const block of [en.needs.name, en.needs.good, en.needs.why]) expect(block).toHaveProperty(id);
      expect(en.voices.thanks).toHaveProperty((TALK.thanks as Record<string, string>)[big]);
      expect(en.voices.say).toHaveProperty(big);
      for (const card of cards) expect(en.tip.do).toHaveProperty(card);
    }
    const world = town(6000);
    advanceNeeds(world, 3);
    expect(whatPeopleFeel(world, 3).filter((item) => item.rule.need)).toHaveLength(1);
    for (let i = 0; i < 6; i += 1) speakUp(world, { day: 3, minute: i });
    expect(voicesOf(world).filter((item) => item.topic.startsWith('need'))).toHaveLength(1);
  });
});

describe('low approval slows growth', () => {
  const mood = (world: TerrainWorld, ...days: number[]) => {
    world.economy.history = days.map((approval, index) => ({ day: index + 1, approval })) as never;
    return growthPace(world);
  };
  const hard = (people = 2000) => {
    const world = town(people);
    world.meta.difficulty = 'advanced';
    return world;
  };

  it('follows the approved table on both sides of each line', () => {
    const world = hard();
    for (const [approval, pace] of [[100, 1.1], [60, 1.1], [59, 1], [45, 1], [44, 0.5], [35, 0.5], [34, 0.25], [25, 0.25], [24, 0.05], [0, 0.05]]) {
      expect(mood(world, approval, approval, approval).pace, String(approval)).toBe(pace);
    }
  });

  it('begins at 2,000 residents, never goes below half on Casual, and leaves Sandbox alone', () => {
    expect(mood(hard(1999), 20, 20, 20)).toEqual({ pace: 1, approval: null });
    expect(mood(hard(2000), 20, 20, 20).pace).toBe(0.05);
    expect(mood(town(2000), 20, 20, 20).pace).toBe(0.5);
    expect(mood(town(2000), 70, 70, 70).pace).toBe(1.1);
    expect(mood(town(2000, 'tough'), 20, 20, 20).pace).toBe(0.05);
    expect(mood(town(2000, 'sandbox'), 20, 20, 20).pace).toBe(1);
  });

  it('reads three days, so one bad day changes nothing, and a slow city recovers', () => {
    const world = hard();
    expect(mood(world, 50, 50, 38).pace).toBe(1);
    expect(mood(world, 50, 38, 38).pace).toBe(0.5);
    expect(mood(world, 38, 38, 38, 48, 48, 48).pace).toBe(1);
    expect(mood(world).pace).toBe(1);
  });

  it('slows people moving in, not the bar and not the workplaces, and nobody leaves', () => {
    const arrivals = (...days: number[]) => {
      const world = hard();
      mood(world, ...days);
      const home = world.buildings[0];
      home.capacity = 4000;
      const works = { ...home, id: 'b2', typeId: 'industry', residents: 0, jobs: 0, capacity: 1000, x0: 24, x1: 24, cells: [{ x: 24, z: 8 }] } as BuildingRecord;
      world.buildings = [home, works];
      world.touchBuildings();
      growCity(world, 1, { day: 5, mode: 'classic', demand: { homes: 50, shops: 50, industry: 50, offices: 50 } });
      return { people: home.residents - 2000, jobs: works.jobs };
    };
    const normal = arrivals(50, 50, 50);
    expect(normal.people).toBeGreaterThan(100);
    expect(arrivals(40, 40, 40).people).toBeCloseTo(normal.people / 2, -1);
    expect(arrivals(70, 70, 70).people).toBeCloseTo(normal.people * 1.1, -1);
    const worst = arrivals(10, 10, 10);
    expect(worst.people).toBeGreaterThan(0);
    expect(worst.people).toBeLessThan(normal.people / 10);
    expect(worst.jobs).toBe(normal.jobs);
  });

  it('is said with its number, a way to the tips, and beside the Homes bar', () => {
    const world = hard();
    mood(world, 42, 42, 42);
    expect(cityWarnings(world, 4).find((item) => item.id === 'slowGrowth')).toMatchObject({ key: 'growth.half', vars: { approval: 42, good: 45 }, fix: { panel: 'approval' } });
    expect(demandReasons(world, 'homes')).toContainEqual(expect.objectContaining({ up: false, key: 'growth.half' }));
    mood(world, 65, 65, 65);
    expect(cityWarnings(world, 4).some((item) => item.id === 'slowGrowth')).toBe(false);
    expect(demandReasons(world, 'homes')).toContainEqual(expect.objectContaining({ up: true, key: 'growth.fast' }));
  });
});
