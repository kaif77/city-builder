import { describe, expect, it } from 'vitest';
import questions from '../i18n/locales/late/decisions.json';
import { captureSave } from '../save/worldState';
import { flatWorld } from '../test/worlds';
import { approvalReport } from './approval';
import type { BuildingRecord } from './buildings';
import { cityWarnings } from './cityWarnings';
import { createClock } from './clock';
import {
  advanceDecisions, answerDecision, applySavedDecisions, DECISION_RULES, decisionApproval, decisionDef, decisionMoney, DECISIONS, setDecisionPace,
} from './decisions';
import { neighbourhoods } from './neighbourhoods';
import { bandedHomeKind } from './neighbourhoodKind';
import type { ModeId, TerrainWorld } from './world';

/** City decisions and what neighbourhoods want (`docs/specs/city-decisions.md`, owner's design of 2026-12-28). */

function town(people = 2000, mode: ModeId = 'classic'): TerrainWorld {
  const world = flatWorld({ size: 60, mode });
  world.population = people;
  world.treasury = mode === 'sandbox' ? null : 100_000;
  world.buildings = [home('b1', 20, 8, people)];
  world.touchBuildings();
  return world;
}
const home = (id: string, x: number, z: number, people: number, densityId = 'low') =>
  ({ id, typeId: 'homes', densityId, nameKey: 'x', x0: x, z0: z, x1: x, z1: z, cells: [{ x, z }], state: 'built', residents: people, jobs: 0, capacity: people, noSewageDays: 0, level: 1 }) as unknown as BuildingRecord;
function untilAsked(world: TerrainWorld): number {
  for (let day = 1; day <= 40; day += 1) if (advanceDecisions(world).asked) return day;
  return -1;
}
const open = (world: TerrainWorld, id: string) => {
  world.decisions = { ...world.decisions, open: { id, who: 'resident_june', left: 3, scale: 2 } };
};

describe('somebody asks', () => {
  it('every 5 to 7 days, 12 to 14 when relaxed, never when off', () => {
    const world = town();
    untilAsked(world);
    for (const [pace, from, to] of [['normal', 5, 7], ['relaxed', 12, 14]] as const) {
      setDecisionPace(world, pace);
      for (let round = 0; round < 6; round += 1) {
        const { options } = decisionDef(world.decisions.open?.id ?? 'cityRun')!;
        if (world.decisions.open) answerDecision(world, options[options.length - 1].id);
        const days = untilAsked(world);
        expect(days).toBeGreaterThanOrEqual(from);
        expect(days).toBeLessThanOrEqual(to);
      }
    }
    setDecisionPace(world, 'off');
    expect(world.decisions.open).toBeNull();
    expect(untilAsked(world)).toBe(-1);
  });

  it('not in a village, in Sandbox, or while something burns; and only about what the city has', () => {
    expect(untilAsked(town(499))).toBe(-1);
    expect(untilAsked(town(500))).toBeGreaterThan(0);
    expect(untilAsked(town(5000, 'sandbox'))).toBe(-1);
    const world = town();
    world.fires = [{ buildingId: 'b1', out: false } as never];
    expect(untilAsked(world)).toBe(-1);
    world.fires = [];
    const seen = new Set<string>();
    for (let i = 0; i < 40; i += 1) {
      untilAsked(world);
      const id = world.decisions.open!.id;
      expect(decisionDef(id)!.when).toBeUndefined();
      expect([...seen].slice(-1)[0]).not.toBe(id);
      seen.delete(id);
      seen.add(id);
      world.decisions.open = null;
      world.decisions.next = 1;
    }
    expect(seen.size).toBe(DECISIONS.filter((def) => !def.when).length);
  });

  it('is in Needs you now until it is answered, and says when the last day comes', () => {
    const world = town();
    open(world, 'cityRun');
    const line = () => cityWarnings(world, 1).find((item) => item.id === 'decision');
    expect(line()).toMatchObject({ level: 'now', key: 'warn.decision.open', fix: { panel: 'decision' } });
    advanceDecisions(world, 2);
    expect(line()?.key).toBe('warn.decision.last');
    answerDecision(world, 'no');
    expect(line()).toBeUndefined();
  });
});

describe('the answer', () => {
  it('every option does exactly what its card says, once its days have come', () => {
    for (const def of DECISIONS) {
      for (const option of def.options) {
        const world = town();
        world.decisions.pace = 'off';
        open(world, def.id);
        expect(answerDecision(world, option.id)).toBe(true);
        const paid = decisionMoney(option.now ?? 0, 2);
        const daily = decisionMoney(option.perDay ?? 0, 2);
        expect(world.treasury).toBe(100_000 + paid);
        let points = 0;
        let result = 0;
        for (let day = 1; day <= option.after + option.days + 3; day += 1) {
          if (advanceDecisions(world).results.length > 0) result = day;
          if (day < option.after) expect(decisionApproval(world)).toBe(0);
          if (decisionApproval(world) !== 0) points += 1;
        }
        expect(result, `${def.id}.${option.id}`).toBe(option.after);
        expect(points).toBe(option.approval ? option.days : 0);
        expect(world.treasury).toBe(100_000 + paid + daily * option.days);
        expect(world.decisions.effects).toEqual([]);
      }
    }
  });

  it('no option is best at everything, and none can ruin a city', () => {
    for (const def of DECISIONS) {
      const score = def.options.map((option) => ({ mood: (option.approval ?? 0) * option.days, money: (option.now ?? 0) + (option.perDay ?? 0) * option.days }));
      for (const one of score) {
        const beaten = score.filter((other) => other !== one && one.mood > other.mood && one.money > other.money);
        expect(beaten.length, def.id).toBeLessThan(score.length - 1);
      }
      for (const option of def.options) {
        expect(Math.abs(option.approval ?? 0)).toBeLessThanOrEqual(3);
        expect(Math.abs(option.now ?? 0)).toBeLessThanOrEqual(1000);
      }
    }
  });

  it('is refused without the money, and no answer is a mild no for a few days', () => {
    const world = town();
    open(world, 'streetFair');
    world.treasury = 100;
    expect(answerDecision(world, 'pay')).toBe(false);
    expect(answerDecision(world, 'nonsense')).toBe(false);
    expect(world.decisions.open).not.toBeNull();
    expect(advanceDecisions(world, 3).ignored).toBe('streetFair');
    expect(decisionApproval(world)).toBe(-1);
    advanceDecisions(world, DECISION_RULES.noAnswer.days);
    expect(decisionApproval(world)).toBe(0);
  });

  it('counts in approval, at most 4 either way', () => {
    const world = town();
    const before = approvalReport(world).approval!;
    const effect = { id: 'streetFair', option: 'pay', wait: 0, left: 5, approval: 3, perDay: 0 };
    world.decisions = { ...world.decisions, effects: [effect, { ...effect }] };
    expect(approvalReport(world).reasons.decisions).toBe(4);
    expect(approvalReport(world).approval).toBe(before + 4);
  });

  it('is saved with an open question, and junk or an older save is repaired', () => {
    const world = town();
    open(world, 'oldOak');
    world.decisions.effects = [{ id: 'cityRun', option: 'center', wait: 1, left: 6, approval: 2, perDay: -80 }];
    const saved = JSON.parse(JSON.stringify(captureSave(world, createClock()).decisions));
    const copy = town();
    applySavedDecisions(copy, saved);
    expect(copy.decisions).toEqual(world.decisions);
    applySavedDecisions(copy, undefined);
    expect(copy.decisions).toMatchObject({ pace: 'normal', open: null, effects: [] });
    applySavedDecisions(copy, { open: { id: 'castle' }, effects: [{ id: 'x' }, null], pace: 7, next: 'z' });
    expect(copy.decisions).toMatchObject({ pace: 'normal', open: null, effects: [] });
  });

  it('every question, answer and result has words', () => {
    const words = questions as unknown as Record<string, Record<string, unknown>>;
    for (const def of DECISIONS) {
      expect(words[def.id].title && words[def.id].ask).toBeTruthy();
      for (const option of def.options) {
        expect(words[def.id][option.id]).toBeTruthy();
        expect((words[def.id].result as Record<string, string>)[option.id]).toBeTruthy();
      }
    }
  });
});

describe('neighbourhoods want different things', () => {
  const rules = DECISION_RULES.neighbourhoods;
  it('who lives there follows the ground and the size of the homes', () => {
    expect(bandedHomeKind(rules.richerFromLandValue, 0, rules)).toBe('richer');
    expect(bandedHomeKind(rules.richerFromLandValue - 1, rules.workersFromShare, rules)).toBe('workers');
    expect(bandedHomeKind(30, rules.workersFromShare - 0.01, rules)).toBe('families');
  });

  function quarter(densityId: string, people = 400): TerrainWorld {
    const world = town(people);
    world.buildings = [home('b1', 20, 8, people / 2, densityId), home('b2', 22, 8, people / 2, densityId)];
    world.districts = [{ id: 1, name: 'Old Town', color: '#c8423a', styleId: 'x', taxOverrides: {}, heritage: false, revokedOn: -1 }];
    for (let x = 15; x < 30; x += 1) for (let z = 4; z < 12; z += 1) world.districtCells[world.cellIndex(x, z)] = 1;
    world.touch();
    world.touchBuildings();
    return world;
  }

  it('workers want work close by: with it their mood rises, without it it falls', () => {
    const world = quarter('high');
    expect(neighbourhoods(world).get(1)).toMatchObject({ kind: 'workers', wishes: [{ id: 'jobs', met: false }], points: rules.none });
    const works = { ...home('w', 25, 8, 0), typeId: 'industry', residents: 0, jobs: 400 * rules.jobsPerPerson } as BuildingRecord;
    world.buildings = [...world.buildings, works];
    world.touchBuildings();
    expect(neighbourhoods(world).get(1)).toMatchObject({ points: rules.met });
    expect(approvalReport(world).reasons.district).toBe(rules.met);
  });

  it('families with quiet but no school feel neither; small or unpainted areas have no wish', () => {
    const world = quarter('low');
    expect(neighbourhoods(world).get(1)).toMatchObject({ kind: 'families', wishes: [{ id: 'school', met: false }, { id: 'quiet', met: true }], points: 0 });
    expect(neighbourhoods(quarter('low', rules.fromPeople - 2)).size).toBe(0);
    expect(neighbourhoods(town()).size).toBe(0);
  });
});
