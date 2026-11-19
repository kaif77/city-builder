import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { checkCityEnding, failedSinceDay, failureRule, isMonthEnd, monthsLeft } from './cityEnding';

function city(mode: 'classic' | 'tough' | 'sandbox' | 'scenario' = 'classic') {
  const world = flatWorld();
  world.meta.mode = mode;
  return world;
}

describe("the city's failure ladder (game-modes.md §19, answer 16a)", () => {
  it('reads the floor and the months from data', () => {
    expect(failureRule('classic')).toMatchObject({ failureMonths: 12, failureApproval: 35 });
    expect(failureRule('tough')).toMatchObject({ failureMonths: 6, failureApproval: 35 });
    expect(failureRule('sandbox').failureMonths).toBeNull();
    expect(failureRule('scenario').failureMonths).toBeNull();
  });

  it('takes its reading only on a month’s last day', () => {
    expect(isMonthEnd(30)).toBe(true);
    expect(isMonthEnd(60)).toBe(true);
    expect(isMonthEnd(29)).toBe(false);
    expect(isMonthEnd(1)).toBe(false);
    const world = city();
    expect(checkCityEnding(world, 29, 10)).toBeNull();
    expect(world.lowApprovalMonths).toBe(0);
  });

  it('counts twelve low months in Classic before the takeover', () => {
    const world = city();
    for (let month = 1; month <= 11; month += 1) {
      expect(checkCityEnding(world, month * 30, 20)).toBeNull();
    }
    expect(world.lowApprovalMonths).toBe(11);
    const ending = checkCityEnding(world, 360, 20);
    expect(ending).toMatchObject({ kind: 'takeover', day: 360, months: 12 });
    expect(world.ending).toEqual(ending);
    expect(monthsLeft(world)).toBe(0);
    expect(failedSinceDay(ending!)).toBe(30);
  });

  it('takes over after six months in Tough', () => {
    const world = city('tough');
    for (let month = 1; month <= 5; month += 1) checkCityEnding(world, month * 30, 34);
    expect(checkCityEnding(world, 180, 34)).toMatchObject({ months: 6 });
  });

  it('breaks the run as soon as a month is healthy', () => {
    const world = city();
    checkCityEnding(world, 30, 10);
    checkCityEnding(world, 60, 10);
    expect(world.lowApprovalMonths).toBe(2);
    expect(checkCityEnding(world, 90, 70)).toBeNull();
    expect(world.lowApprovalMonths).toBe(0);
  });

  it('never takes an empty city, a Sandbox city or a scenario', () => {
    const empty = city();
    expect(checkCityEnding(empty, 30, null)).toBeNull();
    expect(empty.lowApprovalMonths).toBe(0);
    for (const mode of ['sandbox', 'scenario'] as const) {
      const world = city(mode);
      for (let month = 1; month <= 24; month += 1) checkCityEnding(world, month * 30, 1);
      expect(world.ending).toBeNull();
    }
  });

  it('stops counting once the city has ended', () => {
    const world = city('tough');
    for (let month = 1; month <= 6; month += 1) checkCityEnding(world, month * 30, 5);
    expect(world.ending).not.toBeNull();
    const kept = { ...world.ending! };
    expect(checkCityEnding(world, 210, 5)).toEqual(kept);
    expect(world.lowApprovalMonths).toBe(6);
  });
});
