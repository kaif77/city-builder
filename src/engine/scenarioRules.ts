import scenariosData from '../data/scenarios.json';

/**
 * The rules a scenario or challenge puts on the rest of the city — Phase 12, P-12.4.
 *
 * This file is deliberately tiny and imports **nothing but the data**: `loans.ts` and `budget.ts`
 * both read it, and those two sit under `scenarios.ts`, so a heavier import would make a circle.
 * The scenario state itself lives in `scenarios.ts`; here we only read the two named rules that
 * change another system's answer.
 */

export interface ScenarioRuleDef {
  id: string;
  labelKey: string;
  blockKey?: string;
  taxCap?: number;
  everyHours?: number;
}

export interface ScenarioRuleState {
  id: string;
  kind: string;
}

/** The scenario block of a world, as this module needs it (structural, so no import cycle). */
interface WorldLike {
  scenario?: { rule?: string | null } | null;
}

const RULES = new Map<string, ScenarioRuleDef>();
for (const challenge of scenariosData.challenges) {
  if (challenge.rule) RULES.set(challenge.rule.id, challenge.rule as ScenarioRuleDef);
}

export function ruleDef(id: string | null | undefined): ScenarioRuleDef | null {
  if (!id) return null;
  return RULES.get(id) ?? null;
}

/** Is this rule in force in the city right now? */
export function ruleInForce(world: WorldLike, id: string): boolean {
  return world.scenario?.rule === id;
}

/** `noLoans`: the bank will not lend in this challenge. */
export function loansBlocked(world: WorldLike): boolean {
  return ruleInForce(world, 'noLoans');
}

/** `taxCap`: the highest rate any slider may reach. Null when there is no cap. */
export function taxCapOf(world: WorldLike): number | null {
  const def = ruleDef(world.scenario?.rule ?? null);
  if (!def || def.id !== 'taxCap') return null;
  return Number.isFinite(Number(def.taxCap)) ? Number(def.taxCap) : null;
}

/** `forcedDisasters`: one is forced every this many game hours. Null when off. */
export function forcedDisasterHours(world: WorldLike): number | null {
  const def = ruleDef(world.scenario?.rule ?? null);
  if (!def || def.id !== 'forcedDisasters') return null;
  return Number.isFinite(Number(def.everyHours)) && Number(def.everyHours) > 0 ? Number(def.everyHours) : null;
}
