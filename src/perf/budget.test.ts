import { describe, expect, it } from 'vitest';
import budgets from '../data/perf-budgets.json';
import { engineTickBudget, limitFor, runTestCity, withinBudget } from './budget';

describe('performance budgets', () => {
  it('allows up to 10% over budget and fails beyond it', () => {
    const atLimit = withinBudget(4.4, 4, 10);
    expect(atLimit.pass).toBe(true);
    expect(atLimit.limitMs).toBeCloseTo(4.4);

    const over = withinBudget(4.5, 4, 10);
    expect(over.pass).toBe(false);
    expect(over.overBudgetPercent).toBeCloseTo(12.5);
  });

  it('has budgets for every supported map size', () => {
    expect(engineTickBudget(128)).toBe(budgets.engineTickMs['128' as keyof typeof budgets.engineTickMs]);
    expect(engineTickBudget(256)).toBe(6);
    expect(engineTickBudget(384)).toBe(8);
  });

  it('uses the tolerance from perf-budgets.json', () => {
    expect(limitFor(12)).toBeCloseTo(13.2);
  });

  it('runs a test city that stays inside its tick budget', () => {
    const result = runTestCity(50);
    expect(result.samples).toHaveLength(50);
    expect(result.maxMs).toBeLessThanOrEqual(result.budget.limitMs);
    expect(result.budget.pass).toBe(true);
  });
});
