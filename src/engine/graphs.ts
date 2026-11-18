import type { DayRecord } from './budget';
import type { TerrainWorld } from './world';

/**
 * The city's three long-term graphs (`city-info-feed.md` §2) — Phase 8.
 *
 * One source per line, and no second copy of anything:
 *
 * - **population** and **money** read `budget.economy.history[]`, the record the midnight close
 *   already writes (P-5.7);
 * - **approval** reads the optional `approval` number the close writes into the same record
 *   (owner decision 2026-11-18). An older city's history has no such number, so those days are
 *   skipped rather than drawn as zero — the graph starts on the first day played after Phase 8.
 */

export interface GraphPoint {
  day: number;
  value: number;
}

export interface CityGraphs {
  population: GraphPoint[];
  money: GraphPoint[];
  approval: GraphPoint[];
}

/** Days the graphs can draw: the whole saved history, oldest first. */
export function historyDays(world: TerrainWorld): DayRecord[] {
  return world.economy.history;
}

export function populationSeries(world: TerrainWorld): GraphPoint[] {
  return historyDays(world).map((record) => ({ day: record.day, value: record.population ?? 0 }));
}

export function moneySeries(world: TerrainWorld): GraphPoint[] {
  return historyDays(world).map((record) => ({ day: record.day, value: record.treasury }));
}

/**
 * The approval line. A day without a stored approval is left out entirely (not drawn as a gap at
 * zero), because before Phase 8 the close never knew the city's mood.
 */
export function approvalSeries(world: TerrainWorld): GraphPoint[] {
  const points: GraphPoint[] = [];
  for (const record of historyDays(world)) {
    if (typeof record.approval !== 'number' || !Number.isFinite(record.approval)) continue;
    points.push({ day: record.day, value: record.approval });
  }
  return points;
}

export function cityGraphs(world: TerrainWorld): CityGraphs {
  return {
    population: populationSeries(world),
    money: moneySeries(world),
    approval: approvalSeries(world),
  };
}

/** True when the approval graph has nothing to draw yet — the panel says so in plain words. */
export function approvalWaiting(world: TerrainWorld): boolean {
  return approvalSeries(world).length === 0;
}
