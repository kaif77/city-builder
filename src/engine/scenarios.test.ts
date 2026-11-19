import { describe, expect, it, beforeEach } from 'vitest';
import en from '../i18n/locales/en.json';
import {
  CAMPAIGNS,
  CHALLENGES,
  DAILY,
  DIFFICULTY_RULES,
  SCORING,
  advanceScenario,
  applySavedScenario,
  chooseFork,
  dateDaysAgo,
  goalIsMet,
  goalReading,
  newScenarioState,
  scenarioById,
  scenarioReport,
  scoreOf,
  seedFromDate,
  setApprovalReader,
  setCoverageReader,
  setNetReader,
  setTrafficReader,
  setUtilityReader,
  stagesOf,
  starsOf,
  startScenario,
  utcDateOf,
  type ScenarioState,
} from './scenarios';
import { forcedDisasterHours, loansBlocked, taxCapOf } from './scenarioRules';
import { setTaxRate } from './budget';
import { planLoan } from './loans';
import { flatWorld } from '../test/worlds';

/**
 * Campaigns, challenges and the Daily Challenge (game-modes.md §2 … §20) — Phase 12.
 * Every rule the spec states has a case here, including the four transitions of §20.
 */

const has = (key: string): boolean => {
  const walk = (node: unknown, parts: string[]): unknown => {
    let current: unknown = node;
    for (const part of parts) {
      if (!current || typeof current !== 'object') return undefined;
      current = (current as Record<string, unknown>)[part];
    }
    return current;
  };
  return typeof walk(en, key.split('.')) === 'string';
};

function world() {
  const w = flatWorld({ size: 16 });
  w.population = 0;
  w.treasury = 60000;
  return w;
}

beforeEach(() => {
  // Deterministic readings for the five functions the engine borrows from the screen.
  setApprovalReader(() => 60);
  setNetReader(() => 500);
  setTrafficReader(() => ({ jammedCells: 0, roadCells: 100 }));
  setCoverageReader(() => ({ byService: { education: { served: 80, uncovered: 20 } } }));
  setUtilityReader(() => ({ missing: { water: 0 }, dirtySources: [] }));
});

describe('scenario data', () => {
  it('holds three campaigns of three stages, four challenges and one daily', () => {
    expect(CAMPAIGNS).toHaveLength(3);
    expect(CHALLENGES).toHaveLength(4);
    for (const campaign of CAMPAIGNS) {
      expect(stagesOf(campaign)).toHaveLength(3);
      expect(campaign.startMoney).toBeGreaterThan(0);
      expect(campaign.fork?.options.length).toBeGreaterThanOrEqual(2);
    }
    for (const challenge of CHALLENGES) {
      expect(challenge.rule?.id).toBeTruthy();
      expect(stagesOf(challenge)).toHaveLength(1);
    }
    expect(DAILY.goals.length).toBeGreaterThan(0);
  });

  it('gives every player-facing string a real English key', () => {
    const keys: string[] = [];
    const collect = (def: { nameKey: string; descKey: string; coverKey?: string }) => {
      keys.push(def.nameKey, def.descKey);
      if (def.coverKey) keys.push(def.coverKey);
    };
    for (const campaign of CAMPAIGNS) {
      collect(campaign);
      for (const stage of stagesOf(campaign)) keys.push(stage.titleKey, stage.introKey);
      if (campaign.fork) {
        keys.push(campaign.fork.promptKey);
        for (const option of campaign.fork.options) {
          keys.push(option.labelKey, option.descKey);
          if (option.stagePatch?.introKey) keys.push(option.stagePatch.introKey);
          if (option.stagePatch?.titleKey) keys.push(option.stagePatch.titleKey);
        }
      }
    }
    for (const challenge of CHALLENGES) {
      collect(challenge);
      if (challenge.rule) keys.push(challenge.rule.labelKey);
    }
    keys.push(DAILY.nameKey, DAILY.descKey);
    const missing = keys.filter((key) => !has(key));
    expect(missing).toEqual([]);
  });

  it('gives every goal a translated sentence and a known type', () => {
    const types = new Set([
      'budgetPositiveFor',
      'treasuryAtLeast',
      'netPerDayAtLeast',
      'debtBelow',
      'approvalAtLeast',
      'populationAtLeast',
      'trafficJamBelow',
      'waterOkFor',
      'noAbandoned',
      'avgTaxAtMost',
      'serviceCoverageAtLeast',
    ]);
    const goals = [
      ...CAMPAIGNS.flatMap((campaign) => stagesOf(campaign).flatMap((stage) => [...stage.goals, ...(stage.bonuses ?? [])])),
      ...CHALLENGES.flatMap((challenge) => stagesOf(challenge).flatMap((stage) => [...stage.goals, ...(stage.bonuses ?? [])])),
      ...(DAILY.goals as Array<{ type: string }>),
      ...(DAILY.bonuses as Array<{ type: string }>),
    ];
    for (const goal of goals) {
      expect(types.has(goal.type)).toBe(true);
      expect(has(`scenario.goal.${goal.type}`)).toBe(true);
    }
  });

  it('keeps every id unique', () => {
    const ids = [...CAMPAIGNS, ...CHALLENGES].map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('the daily seed', () => {
  it('is the same for everyone on the same UTC date, and different the next day', () => {
    expect(seedFromDate('2026-11-19')).toBe(seedFromDate('2026-11-19'));
    expect(seedFromDate('2026-11-19')).not.toBe(seedFromDate('2026-11-20'));
  });

  it('formats the UTC date and steps back a day at a time', () => {
    const now = new Date('2026-11-19T23:30:00Z');
    expect(utcDateOf(now)).toBe('2026-11-19');
    expect(dateDaysAgo(now, 1)).toBe('2026-11-18');
    expect(dateDaysAgo(now, 6)).toBe('2026-11-13');
  });
});

describe('starting a scenario', () => {
  it('sets the runner, the purse and the mode', () => {
    const w = world();
    expect(startScenario(w, 'river-bend', { day: 1 })).toBe(true);
    expect(w.meta.mode).toBe('scenario');
    expect(w.treasury).toBe(60000);
    expect(w.scenario?.kind).toBe('campaign');
    expect(w.scenario?.stage).toBe(0);
    expect(w.scenario?.status).toBe('playing');
  });

  it('charges Advanced prices at 0.7 of the story purse', () => {
    const w = world();
    startScenario(w, 'river-bend', { day: 1, difficulty: 'advanced' });
    expect(w.treasury).toBe(Math.round(60000 * DIFFICULTY_RULES.advanced.costMult));
    expect(w.meta.difficulty).toBe('advanced');
  });

  it('refuses an unknown id and leaves the city alone', () => {
    const w = world();
    expect(startScenario(w, 'no-such-scenario', { day: 1 })).toBe(false);
    expect(w.scenario).toBeNull();
  });

  it('builds a daily with its own date and seed', () => {
    const w = world();
    startScenario(w, DAILY.id, { day: 1, date: '2026-11-19' });
    expect(w.scenario?.kind).toBe('daily');
    expect(w.scenario?.daily?.date).toBe('2026-11-19');
    expect(w.scenario?.daily?.seed).toBe(seedFromDate('2026-11-19'));
  });
});

describe('reading the city for a goal', () => {
  it('reads each type from its own system', () => {
    const w = world();
    w.population = 1234;
    w.economy.taxRates = { homes: 8, shops: 8, offices: 8, industry: 8 };
    expect(goalReading(w, { type: 'populationAtLeast', value: 1 })).toBe(1234);
    expect(goalReading(w, { type: 'treasuryAtLeast', value: 1 })).toBe(60000);
    expect(goalReading(w, { type: 'approvalAtLeast', value: 1 })).toBe(60);
    expect(goalReading(w, { type: 'netPerDayAtLeast', value: 1 })).toBe(500);
    expect(goalReading(w, { type: 'budgetPositiveFor', value: 1 })).toBe(1);
    expect(goalReading(w, { type: 'avgTaxAtMost', value: 1 })).toBe(8);
    expect(goalReading(w, { type: 'noAbandoned', value: 0 })).toBe(0);
    expect(goalReading(w, { type: 'debtBelow', value: 0 })).toBe(0);
    expect(goalReading(w, { type: 'trafficJamBelow', value: 5 })).toBe(0);
    expect(goalReading(w, { type: 'waterOkFor', value: 1 })).toBe(1);
    expect(goalReading(w, { type: 'serviceCoverageAtLeast', value: 50, service: 'education' })).toBe(80);
  });

  it('reads down for at-most goals and up for the rest', () => {
    expect(goalIsMet('avgTaxAtMost', 8, 10)).toBe(true);
    expect(goalIsMet('avgTaxAtMost', 12, 10)).toBe(false);
    expect(goalIsMet('noAbandoned', 1, 0)).toBe(false);
    expect(goalIsMet('populationAtLeast', 120, 120)).toBe(true);
    expect(goalIsMet('populationAtLeast', 119, 120)).toBe(false);
  });
});

describe('the runner', () => {
  const stageOneCampaign = 'river-bend';

  it('clears nothing until every goal is true', () => {
    const w = world();
    startScenario(w, stageOneCampaign, { day: 1 });
    w.population = 120;
    // Net is positive, so only the 24-hour hold stands in the way.
    const first = advanceScenario(w, 1);
    expect(first.events).toHaveLength(0);
    expect(w.scenario?.holds['0:1']).toBe(1);
    const rest = advanceScenario(w, 23);
    expect(rest.events.map((event) => event.kind)).toContain('stageCleared');
    expect(w.scenario?.stage).toBe(1);
  });

  it('resets a hold the moment the goal breaks', () => {
    const w = world();
    startScenario(w, stageOneCampaign, { day: 1 });
    w.population = 120;
    advanceScenario(w, 10);
    expect(w.scenario?.holds['0:1']).toBe(10);
    setNetReader(() => -1);
    advanceScenario(w, 1);
    expect(w.scenario?.holds['0:1']).toBe(0);
  });

  it('records a bonus goal without blocking the stage', () => {
    const w = world();
    startScenario(w, stageOneCampaign, { day: 1 });
    w.population = 0;
    w.treasury = 60000;
    advanceScenario(w, 1);
    expect(w.scenario?.bonuses).toContain('0:0');
    expect(w.scenario?.stage).toBe(0);
  });

  it('marks a stage inside its par hours and reports the stars', () => {
    const w = world();
    startScenario(w, stageOneCampaign, { day: 1 });
    w.population = 120;
    advanceScenario(w, 24);
    expect(w.scenario?.parMarks[0]).toBe(true);
    expect(w.scenario?.stage).toBe(1);
    const report = scenarioReport(w);
    expect(report?.stageIndex).toBe(1);
    expect(report?.stars).toBe(0);
    expect(report?.hoursLeft).toBe(168);
  });

  it('runs a whole campaign to a clear and gives it the clear star', () => {
    const w = world();
    startScenario(w, stageOneCampaign, { day: 1 });
    w.population = 5000;
    w.treasury = 500000;
    setApprovalReader(() => 70);
    setCoverageReader(() => ({ byService: { education: { served: 100, uncovered: 0 } } }));
    let cleared = false;
    for (let hour = 0; hour < 200 && !cleared; hour += 1) {
      const step = advanceScenario(w, 1);
      if (step.events.some((event) => event.kind === 'campaignCleared')) cleared = true;
      if (w.scenario?.forkOpen) chooseFork(w, 'mill');
    }
    expect(cleared).toBe(true);
    expect(w.scenario?.status).toBe('cleared');
    expect(w.scenario?.fork).toBe('mill');
    const stars = starsOf(scenarioById(stageOneCampaign)!, w.scenario!);
    expect(stars).toBeGreaterThanOrEqual(1);
  });

  it('offers the fork only after its stage and pays the branch money once', () => {
    const w = world();
    startScenario(w, stageOneCampaign, { day: 1 });
    w.population = 600;
    advanceScenario(w, 24);
    expect(w.scenario?.stage).toBe(1);
    expect(w.scenario?.forkOpen).toBe(false);
    // The fork sits between the second and the last stage (`fork.stage` is 1).
    advanceScenario(w, 1);
    expect(w.scenario?.forkOpen).toBe(true);
    expect(scenarioReport(w)?.fork?.options).toHaveLength(2);
    const before = w.treasury as number;
    expect(chooseFork(w, 'resort')).toBe(true);
    expect(w.treasury).toBe(before + 25000);
    expect(w.scenario?.forkOpen).toBe(false);
    expect(chooseFork(w, 'resort')).toBe(false);
    // The branch's own stage replaces the default one.
    expect(w.scenario?.stageIds[2]).toBe('the-resort');
  });

  it('fails an Advanced stage at its deadline and only loses the star in Casual', () => {
    const advanced = world();
    startScenario(advanced, stageOneCampaign, { day: 1, difficulty: 'advanced' });
    advanced.population = 0;
    const events = advanceScenario(advanced, 96);
    expect(events.events.some((event) => event.kind === 'failed')).toBe(true);
    expect(advanced.scenario?.status).toBe('failed');

    const casual = world();
    startScenario(casual, stageOneCampaign, { day: 1, difficulty: 'casual' });
    casual.population = 0;
    advanceScenario(casual, 100);
    expect(casual.scenario?.status).toBe('playing');
    expect(casual.scenario?.overtime).toContain(0);
    expect(scenarioReport(casual)?.overtime).toBe(true);
  });

  it('does nothing after the end and for a city with no scenario', () => {
    const w = world();
    expect(advanceScenario(w, 5).events).toHaveLength(0);
    startScenario(w, stageOneCampaign, { day: 1, difficulty: 'advanced' });
    advanceScenario(w, 200);
    expect(w.scenario?.status).toBe('failed');
    expect(advanceScenario(w, 5).events).toHaveLength(0);
  });
});

describe('stars and the daily score', () => {
  const def = scenarioById('river-bend')!;

  function state(overrides: Partial<ScenarioState> = {}): ScenarioState {
    return { ...newScenarioState(def, { day: 1 }), ...overrides };
  }

  it('gives one star for a clear, a second for every bonus and a third for every par', () => {
    expect(starsOf(def, state({ status: 'playing' }))).toBe(0);
    expect(starsOf(def, state({ status: 'cleared' }))).toBe(1);
    expect(starsOf(def, state({ status: 'cleared', bonuses: ['0:0', '1:0', '1:1', '2:0'] }))).toBe(2);
    expect(
      starsOf(def, state({ status: 'cleared', bonuses: ['0:0', '1:0', '1:1', '2:0'], parMarks: [true, true, true] })),
    ).toBe(3);
  });

  it('adds the daily score exactly as the spec writes it', () => {
    const w = world();
    w.population = 1000;
    w.treasury = 50000;
    const s = state({ status: 'cleared', bonuses: ['0:0'], hours: 20 });
    const score = scoreOf(def, s, w, 2);
    const stage = stagesOf(def)[0];
    const expected = Math.floor(
      SCORING.pointsPerGoal * stage.goals.length +
        SCORING.pointsPerBonus * 1 +
        1000 / SCORING.populationDivisor +
        SCORING.pointsPerHourLeft * ((stage.hours ?? 0) - 20) +
        50000 / SCORING.treasuryDivisor +
        SCORING.starBonus * 2,
    );
    expect(score).toBe(expected);
    expect(score).toBeGreaterThan(0);
  });
});

describe('challenge rules', () => {
  it('closes the bank under `noLoans`', () => {
    const w = world();
    startScenario(w, 'no-credit', { day: 1 });
    expect(loansBlocked(w)).toBe(true);
    const plan = planLoan(w, 'small');
    expect(plan.allowed).toBe(false);
    expect(plan.reasonKey).toBe('msg.scenario.locked');
  });

  it('caps every slider under `taxCap`', () => {
    const w = world();
    startScenario(w, 'flat-purse', { day: 1 });
    expect(taxCapOf(w)).toBe(12);
    expect(setTaxRate(w, 'homes', 25)).toBe(12);
  });

  it('forces a disaster every its own number of hours', () => {
    const w = world();
    startScenario(w, 'storm-season', { day: 1 });
    expect(forcedDisasterHours(w)).toBe(96);
    const events = advanceScenario(w, 97).events.filter((event) => event.kind === 'forcedDisaster');
    expect(events).toHaveLength(1);
  });

  it('leaves free play and other challenges alone', () => {
    const w = world();
    expect(loansBlocked(w)).toBe(false);
    expect(taxCapOf(w)).toBeNull();
    startScenario(w, 'rush-hour', { day: 1 });
    expect(loansBlocked(w)).toBe(false);
    expect(taxCapOf(w)).toBeNull();
  });
});

describe('saving and loading the runner', () => {
  it('round-trips a fork, its bonuses and its holds', () => {
    const w = world();
    startScenario(w, 'river-bend', { day: 3 });
    w.population = 120;
    advanceScenario(w, 24);
    chooseFork(w, 'mill');
    const saved = JSON.parse(JSON.stringify(w.scenario));
    const loaded = world();
    applySavedScenario(loaded, saved);
    expect(loaded.scenario).toEqual(w.scenario);
    expect(loaded.scenario?.stageIds[2]).toBe('the-mill');
  });

  it('treats junk as no scenario and an unknown id as Classic with a notice', () => {
    const junk = world();
    applySavedScenario(junk, { id: 42 });
    expect(junk.scenario).toBeNull();

    const unknown = world();
    unknown.meta.mode = 'scenario';
    applySavedScenario(unknown, { id: 'gone', stage: 0 });
    expect(unknown.scenario).toBeNull();
    expect(unknown.meta.mode).toBe('classic');
  });

  it('clamps a stage index that no longer exists', () => {
    const w = world();
    applySavedScenario(w, { id: 'river-bend', stage: 99, startedDay: 1 });
    expect(w.scenario?.stage).toBe(2);
  });
});
