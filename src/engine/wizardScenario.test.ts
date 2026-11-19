import { describe, expect, it } from 'vitest';
import { CAMPAIGNS, CHALLENGES, DAILY, dailyDef } from './scenarios';
import {
  canSwitchMode,
  defaultWizardState,
  scenarioChoices,
  scenarioStageCount,
  selectDaily,
  selectScenario,
  setTab,
  startMoneyOf,
  toNewCityConfig,
} from './wizard';

/** The wizard's three tabs (game-modes.md §5) — Phase 12, P-12.6. */

describe('the wizard’s scenario tabs', () => {
  it('starts on free play with the three modes', () => {
    const state = defaultWizardState();
    expect(state.tab).toBe('free');
    expect(state.mode).toBe('classic');
    expect(state.scenario).toBeUndefined();
  });

  it('lists every campaign and challenge from the data', () => {
    const { campaigns, challenges } = scenarioChoices();
    expect(campaigns).toHaveLength(CAMPAIGNS.length);
    expect(challenges).toHaveLength(CHALLENGES.length);
  });

  it('switching to free play drops the scenario and restores Classic', () => {
    const chosen = selectScenario(defaultWizardState(), CAMPAIGNS[0]);
    expect(chosen.mode).toBe('scenario');
    const free = setTab(chosen, 'free');
    expect(free.scenario).toBeUndefined();
    expect(free.dailyDate).toBeUndefined();
    expect(free.mode).toBe('classic');
    expect(free.step).toBe(1);
  });

  it('picking a campaign fixes its map, size, money and difficulty', () => {
    const state = selectScenario(defaultWizardState(), CAMPAIGNS[2]);
    expect(state.mapId).toBe(CAMPAIGNS[2].mapId);
    expect(state.size).toBe(CAMPAIGNS[2].size);
    expect(state.difficulty).toBe(CAMPAIGNS[2].difficultyDefault ?? 'casual');
    expect(startMoneyOf(state)).toBe(CAMPAIGNS[2].startMoney);
    expect(scenarioStageCount(CAMPAIGNS[2].id)).toBe(3);
  });

  it('free play keeps the map’s start bonus, and a scenario ignores it', () => {
    // Twin Lakes pays a 10 % hard-map bonus: Tough's 50,000 reads as 55,000 (regression, 2026-11-19).
    const tough = { ...defaultWizardState(), mode: 'tough' as const, mapId: 'twin-lakes' };
    expect(startMoneyOf(tough)).toBe(55_000);
    expect(startMoneyOf({ ...tough, mode: 'classic' })).toBe(110_000);
    expect(startMoneyOf({ ...tough, mode: 'sandbox' })).toBeNull();
    // A scenario's purse is its own, whatever map it runs on.
    const chosen = selectScenario(defaultWizardState(), CAMPAIGNS[0]);
    expect(startMoneyOf(chosen)).toBe(CAMPAIGNS[0].startMoney);
  });

  it('picking the daily fixes its own purse and carries the date', () => {
    const state = selectDaily(defaultWizardState(), '2026-11-19');
    expect(state.dailyDate).toBe('2026-11-19');
    expect(state.difficulty).toBe('casual');
    expect(startMoneyOf(state)).toBe(DAILY.startMoney);
    expect(state.mapId).toBe(dailyDef().mapId);
  });

  it('carries the choice into the new-city config and nowhere else', () => {
    const state = selectScenario({ ...defaultWizardState(), cityName: 'Rivertown' }, CHALLENGES[1]);
    const config = toNewCityConfig(state);
    expect(config.scenario).toEqual({ id: CHALLENGES[1].id, kind: 'challenge' });
    expect(config.dailyDate).toBeUndefined();
    expect(toNewCityConfig(defaultWizardState())).not.toHaveProperty('scenario');
  });

  it('allows Classic → Sandbox only, and says why the other way is refused', () => {
    expect(canSwitchMode('classic', 'sandbox')).toEqual({ ok: true });
    expect(canSwitchMode('sandbox', 'classic')).toEqual({ ok: false, reasonKey: 'msg.modes.noDowngrade' });
    expect(canSwitchMode('sandbox', 'tough')).toEqual({ ok: false, reasonKey: 'msg.modes.noDowngrade' });
    expect(canSwitchMode('tough', 'sandbox')).toEqual({ ok: true });
    expect(canSwitchMode('classic', 'classic')).toEqual({ ok: true });
  });

  it('leaves the free-play money alone', () => {
    const classic = defaultWizardState();
    expect(startMoneyOf(classic)).toBe(100000);
    expect(startMoneyOf({ ...classic, mode: 'tough' })).toBe(50000);
    expect(startMoneyOf({ ...classic, mode: 'sandbox' })).toBeNull();
  });
});
