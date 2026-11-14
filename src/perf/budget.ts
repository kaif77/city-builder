import budgets from '../data/perf-budgets.json';

export interface BudgetResult {
  pass: boolean;
  measuredMs: number;
  budgetMs: number;
  limitMs: number;
  overBudgetPercent: number;
}

const TOLERANCE = budgets.tolerancePercent;

export function limitFor(budgetMs: number, tolerancePercent = TOLERANCE): number {
  return budgetMs * (1 + tolerancePercent / 100);
}

/** CI fails when the test city exceeds a budget by more than the tolerance. */
export function withinBudget(
  measuredMs: number,
  budgetMs: number,
  tolerancePercent = TOLERANCE,
): BudgetResult {
  const limitMs = limitFor(budgetMs, tolerancePercent);
  return {
    pass: measuredMs <= limitMs,
    measuredMs,
    budgetMs,
    limitMs,
    overBudgetPercent: budgetMs === 0 ? 0 : ((measuredMs - budgetMs) / budgetMs) * 100,
  };
}

export function engineTickBudget(mapSize: number): number {
  const table = budgets.engineTickMs as Record<string, number>;
  return table[String(mapSize)] ?? table['384'];
}

/**
 * A small deterministic workload standing in for one engine tick.
 * Real city simulation arrives in later phases; this protects the harness.
 */
export function simulateTestCityTick(tick: number, size: number): number {
  let sum = 0;
  for (let i = 0; i < size * size; i += 1) {
    sum += ((i * 31 + tick * 17) % 97) * 0.5;
  }
  return sum;
}

export interface TestCityResult {
  samples: number[];
  maxMs: number;
  averageMs: number;
  budget: BudgetResult;
}

export function runTestCity(samples = budgets.testCity.tickSamples): TestCityResult {
  const size = budgets.testCity.currentMapSize;
  const times: number[] = [];
  for (let tick = 0; tick < samples; tick += 1) {
    const start = performance.now();
    simulateTestCityTick(tick, size);
    times.push(performance.now() - start);
  }
  const maxMs = Math.max(...times);
  const averageMs = times.reduce((a, b) => a + b, 0) / times.length;
  return { samples: times, maxMs, averageMs, budget: withinBudget(maxMs, budgets.testCity.maxTickMs) };
}
