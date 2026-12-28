import policiesConfig from '../data/policies.json';
import { isUnlocked } from './progression';
import type { TerrainWorld } from './world';

/**
 * Policies and decrees (Phase 5, piece P-5.6).
 *
 * The rules are `docs/specs/policies.md` and every number is in `src/data/policies.json`. A policy
 * is a rule the city keeps: it is switched on and off, and its daily cost is taken at the midnight
 * close beside the upkeep. A decree is a one-day boost: it is paid once, its effect lasts the day it
 * was used, and the same decree cannot be used again for `cooldownDays`.
 *
 * What a policy's effect is allowed to do is honest about the game we have. Only the effects whose
 * systems exist today are wired: `approval`, `taxPoints` and `garbagePercent`. The rest of the
 * spec's numbers sit in the data with `built: false`, and the panel shows those rows greyed out
 * with the note in `laterKey` — a policy that promises a fire service the map does not have would
 * be a lie on the player's screen.
 *
 * Money only moves through `world.treasury`, and Sandbox (`treasury === null`) is free and
 * unpoliced: the panel has no policies tab there and every rule here refuses.
 */

export type PolicyKind = 'policy' | 'decree';
export type PolicyScope = 'city' | 'district';

/** Every effect a policy row can carry. Only the wired ones are applied (see `built`). */
export interface PolicyEffects {
  approval?: number;
  taxPoints?: number;
  garbagePercent?: number;
  transitRidership?: number;
  traffic?: number;
  fireRisk?: number;
  crime?: number;
  parkCapacity?: number;
  shopIncome?: number;
  noise?: number;
  landValue?: number;
}

export interface PolicyDef {
  id: string;
  kind: PolicyKind;
  scope: PolicyScope;
  nameKey: string;
  descriptionKey: string;
  /** Charged at every midnight close while the policy is on. */
  costPerDay: number;
  /** Charged once, when a decree is used. */
  costOnce: number;
  unlockResidents: number;
  effects: PolicyEffects;
  /** A district policy that forbids high density in its district (policies.md §4). */
  blocksHighDensity?: boolean;
  /** Ids this policy works against; both may be on, with a warning (policies.md §3). */
  conflictsWith?: string[];
  /** False while the systems its effect needs do not exist yet. It cannot be switched on. */
  built: boolean;
  /** The message that says what a not-built policy is waiting for. */
  laterKey?: string;
}

/**
 * What the city is running, exactly as it is saved (policies.md §10):
 * `policies{city[], districts{id:[]}}, decreeCooldowns{}`.
 */
export interface PolicyState {
  /** City policies that are on. */
  city: string[];
  /** District policies, keyed by district id — empty until Phase 7 has districts. */
  districts: Record<string, string[]>;
  /** Decrees whose one-day effect is running today. */
  active: string[];
  /** Decree id → the day it was last used. The cooldown counts from there. */
  cooldowns: Record<string, number>;
}

export const POLICIES = policiesConfig;
export const POLICY_LIST = policiesConfig.policies as PolicyDef[];
export const POLICY_COOLDOWN_DAYS = policiesConfig.cooldownDays;
export const DECREE_DAYS = policiesConfig.decreeDays;

const round2 = (value: number): number => Math.round(value * 100) / 100;

export function policyDef(id: string): PolicyDef | undefined {
  return POLICY_LIST.find((entry) => entry.id === id);
}

export function policyDefs(kind: PolicyKind): PolicyDef[] {
  return POLICY_LIST.filter((entry) => entry.kind === kind);
}

/** A city starts with no policy in force and no decree used (and so every decree ready). */
export function defaultPolicies(): PolicyState {
  return { city: [], districts: {}, active: [], cooldowns: {} };
}

function sandbox(world: TerrainWorld): boolean {
  return world.treasury === null;
}

/** The policy a district is running, or nothing until districts exist. */
export function districtPolicies(world: TerrainWorld, districtId: string): string[] {
  return world.economy.policies.districts[districtId] ?? [];
}

/** Every policy and decree in force today, in the order the data lists them. */
export function activePolicyIds(world: TerrainWorld): string[] {
  const state = world.economy.policies;
  const districts = Object.values(state.districts).flat();
  const ids = [...state.city, ...districts, ...state.active];
  return POLICY_LIST.filter((def) => ids.includes(def.id) && def.built).map((def) => def.id);
}

export interface PolicyEffectTotals {
  approval: number;
  taxPoints: number;
  garbagePercent: number;
}

/** What every rule in force adds up to today. The panel and the simulation both read this one. */
export function policyEffects(world: TerrainWorld): PolicyEffectTotals {
  let approval = 0;
  let taxPoints = 0;
  let garbagePercent = 0;
  for (const id of activePolicyIds(world)) {
    const def = policyDef(id);
    if (!def) continue;
    approval += def.effects.approval ?? 0;
    taxPoints += def.effects.taxPoints ?? 0;
    garbagePercent += def.effects.garbagePercent ?? 0;
  }
  return { approval: round2(approval), taxPoints: round2(taxPoints), garbagePercent: round2(garbagePercent) };
}

/** The percentage one of the city's own policies adds to something, 0 while it is off. */
export function cityPolicyPercent(world: TerrainWorld, id: string, effect: keyof PolicyEffects): number {
  return world.economy.policies.city.includes(id) ? (policyDef(id)?.effects[effect] ?? 0) : 0;
}

/** The numbers a policy's own sentence needs: its effects without their sign, and a decree's days. */
export function policyEffectVars(def: PolicyDef): Record<string, number> {
  const vars: Record<string, number> = { days: DECREE_DAYS, cooldown: POLICY_COOLDOWN_DAYS };
  for (const [name, value] of Object.entries(def.effects)) vars[name] = Math.abs(value ?? 0);
  return vars;
}

/** The flat approval points the city's policies and running decrees are worth (P-5.4 folds it in). */
export function policyApproval(world: TerrainWorld): number {
  return policyEffects(world).approval;
}

/** Tax points a running decree takes off (or adds to) every slider. */
export function policyTaxShift(world: TerrainWorld): number {
  return policyEffects(world).taxPoints;
}

/** The share of its usual rubbish a city makes: 1 with no recycling, 0.75 with it. */
export function garbageShare(world: TerrainWorld): number {
  const percent = policyEffects(world).garbagePercent;
  return Math.max(0, 1 + percent / 100);
}

/** What the city pays for its policies at this midnight close. */
export function policiesDailyCost(world: TerrainWorld): number {
  if (sandbox(world)) return 0;
  let cost = 0;
  for (const id of activePolicyIds(world)) {
    const def = policyDef(id);
    if (def?.kind === 'policy') cost += def.costPerDay;
  }
  return round2(cost);
}

/**
 * Is the policy usable? Its own population gate, or the city's unlock list (P-7.4) — a city that
 * shrinks keeps what it already earned.
 */
export function policyUnlocked(world: TerrainWorld, def: PolicyDef): boolean {
  return isUnlocked(world, `policy:${def.id}`, def.unlockResidents);
}

export interface PolicyResult {
  ok: boolean;
  reasonKey?: string;
  reasonVars?: Record<string, string | number>;
  /** For a policy: true when it is now on. */
  on?: boolean;
  /** For a decree: what the city paid once. */
  amount?: number;
}

/**
 * Why a policy or decree cannot be touched right now, in the spec's order (§3): Sandbox, a row
 * whose systems do not exist yet, a district row before Phase 7, the population, the cooldown,
 * the money. Null means it can be used.
 */
function refusal(world: TerrainWorld, def: PolicyDef, day: number): PolicyResult | null {
  if (sandbox(world)) return { ok: false, reasonKey: 'msg.policies.sandbox' };
  if (!def.built) return { ok: false, reasonKey: def.laterKey ?? 'msg.policies.later' };
  if (def.scope === 'district') return { ok: false, reasonKey: 'msg.policies.district' };
  if (!policyUnlocked(world, def)) {
    return { ok: false, reasonKey: 'msg.lock.population', reasonVars: { n: def.unlockResidents } };
  }
  if (def.kind === 'decree') {
    const left = cooldownDaysLeft(world, def, day);
    if (left > 0) return { ok: false, reasonKey: 'msg.policies.cooldown', reasonVars: { days: left } };
    const treasury = world.treasury ?? 0;
    if (treasury < def.costOnce) {
      return { ok: false, reasonKey: 'msg.money.notEnough', reasonVars: { cost: round2(def.costOnce - treasury) } };
    }
  }
  return null;
}

/** Days before a decree can be used again; 0 when it is ready (Ready ─▶ Cooldown 30 days ─▶ Ready). */
export function cooldownDaysLeft(world: TerrainWorld, def: PolicyDef, day: number): number {
  const used = world.economy.policies.cooldowns[def.id];
  if (!Number.isFinite(used)) return 0;
  return Math.max(0, POLICY_COOLDOWN_DAYS - (day - used));
}

/** Is this policy on today? */
export function policyOn(world: TerrainWorld, id: string): boolean {
  const state = world.economy.policies;
  if (state.city.includes(id)) return true;
  return Object.values(state.districts).some((ids) => ids.includes(id));
}

/**
 * Switch a city policy on or off. A toggle is a setting, not an undoable build (§11), and the
 * daily cost only starts (or stops) at the next close.
 */
export function togglePolicy(world: TerrainWorld, id: string): PolicyResult {
  const def = policyDef(id);
  if (!def || def.kind !== 'policy') return { ok: false, reasonKey: 'msg.policies.unknown' };
  const state = world.economy.policies;
  const on = state.city.includes(id);
  // Turning a policy off is always allowed: a player must be able to stop paying for it even if
  // the city has since shrunk below the population it needed.
  if (!on) {
    const blocked = refusal(world, def, 0);
    if (blocked) return blocked;
  } else if (sandbox(world)) {
    return { ok: false, reasonKey: 'msg.policies.sandbox' };
  }
  state.city = on ? state.city.filter((entry) => entry !== id) : [...state.city, id];
  return { ok: true, on: !on };
}

/**
 * Switch one of a district's own policies on or off (Phase 13, `districts.md` §2). The city-wide
 * rows go through `togglePolicy`; this one only touches a `scope: 'district'` row and keeps the
 * same guards — Sandbox, a row whose systems do not exist yet, and its population gate.
 */
export function toggleDistrictPolicy(world: TerrainWorld, districtId: number, id: string): PolicyResult {
  const def = policyDef(id);
  if (!def || def.kind !== 'policy') return { ok: false, reasonKey: 'msg.policies.unknown' };
  if (def.scope !== 'district') return { ok: false, reasonKey: 'msg.policies.cityOnly' };
  const key = String(districtId);
  const state = world.economy.policies;
  const current = state.districts[key] ?? [];
  const on = current.includes(id);
  if (!on) {
    if (sandbox(world)) return { ok: false, reasonKey: 'msg.policies.sandbox' };
    if (!def.built) return { ok: false, reasonKey: def.laterKey ?? 'msg.policies.later' };
    if (!policyUnlocked(world, def)) {
      return { ok: false, reasonKey: 'msg.lock.population', reasonVars: { n: def.unlockResidents } };
    }
  } else if (sandbox(world)) {
    return { ok: false, reasonKey: 'msg.policies.sandbox' };
  }
  state.districts[key] = on ? current.filter((entry) => entry !== id) : [...current, id];
  return { ok: true, on: !on };
}

/**
 * Use a decree: pay it once, put its effect in force for the day, and start its cooldown.
 * A decree is not undoable once used (§11), so this moves the treasury directly, like the close.
 */
export function useDecree(world: TerrainWorld, id: string, day: number): PolicyResult {
  const def = policyDef(id);
  if (!def || def.kind !== 'decree') return { ok: false, reasonKey: 'msg.policies.unknown' };
  const blocked = refusal(world, def, day);
  if (blocked) return blocked;
  const state = world.economy.policies;
  if (world.treasury !== null && def.costOnce > 0) world.treasury = round2(world.treasury - def.costOnce);
  if (!state.active.includes(id)) state.active = [...state.active, id];
  state.cooldowns[id] = day;
  return { ok: true, amount: def.costOnce };
}

/**
 * The close's part: a decree's one day is over, so it stops being in force. Called after the money
 * is taken, so the day the decree was used is the day it paid for.
 */
export function expireDecrees(world: TerrainWorld): string[] {
  const state = world.economy.policies;
  const expired = [...state.active];
  if (expired.length === 0) return expired;
  state.active = [];
  return expired;
}

export interface PolicyConflict {
  a: string;
  b: string;
}

/**
 * Policies that work against each other while both are in force (§3: still allowed, but the panel
 * warns). The ids in `conflictsWith` may name something that is not a policy — the spec's own
 * example is a high-rise ban against high-density zoning, a zone rather than a policy — so any id
 * passed in is enough for the pair to be reported.
 */
export function conflictsAmong(ids: readonly string[]): PolicyConflict[] {
  const out: PolicyConflict[] = [];
  for (const def of POLICY_LIST) {
    if (!ids.includes(def.id)) continue;
    for (const other of def.conflictsWith ?? []) {
      if (!ids.includes(other)) continue;
      const exists = out.some((pair) => (pair.a === def.id && pair.b === other) || (pair.a === other && pair.b === def.id));
      if (!exists) out.push({ a: def.id, b: other });
    }
  }
  return out;
}

/** The conflicts in force today (none until Phase 7's districts bring the spec's pair). */
export function policyConflicts(world: TerrainWorld): PolicyConflict[] {
  return conflictsAmong(activePolicyIds(world));
}

// ---------------------------------------------------------------------------
// What the panel shows
// ---------------------------------------------------------------------------

export interface PolicyRowView {
  id: string;
  nameKey: string;
  descriptionKey: string;
  /** What it does, in numbers. */
  effect: { key: string; vars: Record<string, number> };
  costPerDay: number;
  on: boolean;
  built: boolean;
  laterKey?: string;
  unlocked: boolean;
  unlockResidents: number;
  /** Set when the row cannot be switched on. */
  reasonKey?: string;
  reasonVars?: Record<string, string | number>;
}

export interface DecreeView {
  id: string;
  nameKey: string;
  descriptionKey: string;
  /** What it does, in numbers. */
  effect: { key: string; vars: Record<string, number> };
  costOnce: number;
  built: boolean;
  laterKey?: string;
  unlocked: boolean;
  unlockResidents: number;
  cooldownLeft: number;
  cooldownDays: number;
  active: boolean;
  /** Set when the decree cannot be used today. */
  reasonKey?: string;
  reasonVars?: Record<string, string | number>;
}

export interface PoliciesReport {
  policies: PolicyRowView[];
  decrees: DecreeView[];
  dailyCost: number;
  conflicts: PolicyConflict[];
  /** True while districts do not exist: the panel says so instead of listing district rows. */
  districtHidden: boolean;
  sandbox: boolean;
}

export function policiesReport(world: TerrainWorld, day: number): PoliciesReport {
  const city = POLICY_LIST.filter((def) => def.kind === 'policy' && def.scope === 'city');
  const decrees = policyDefs('decree');
  const policies: PolicyRowView[] = city.map((def) => {
    const blocked = refusal(world, def, day);
    return {
      id: def.id,
      nameKey: def.nameKey,
      descriptionKey: def.descriptionKey,
      effect: { key: `policy.${def.id}.effect`, vars: policyEffectVars(def) },
      costPerDay: def.costPerDay,
      on: policyOn(world, def.id),
      built: def.built,
      laterKey: def.laterKey,
      unlocked: policyUnlocked(world, def),
      unlockResidents: def.unlockResidents,
      reasonKey: blocked?.reasonKey,
      reasonVars: blocked?.reasonVars,
    };
  });
  return {
    policies,
    decrees: decrees.map((def) => {
      const blocked = refusal(world, def, day);
      return {
        id: def.id,
        nameKey: def.nameKey,
        descriptionKey: def.descriptionKey,
        effect: { key: `policy.${def.id}.effect`, vars: policyEffectVars(def) },
        costOnce: def.costOnce,
        built: def.built,
        laterKey: def.laterKey,
        unlocked: policyUnlocked(world, def),
        unlockResidents: def.unlockResidents,
        cooldownLeft: cooldownDaysLeft(world, def, day),
        cooldownDays: POLICY_COOLDOWN_DAYS,
        active: world.economy.policies.active.includes(def.id),
        reasonKey: blocked?.reasonKey,
        reasonVars: blocked?.reasonVars,
      };
    }),
    dailyCost: policiesDailyCost(world),
    conflicts: policyConflicts(world),
    districtHidden: POLICY_LIST.some((def) => def.scope === 'district'),
    sandbox: sandbox(world),
  };
}

// ---------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------

/**
 * A save's policy block. Unknown ids are dropped (§15) rather than kept as rules nothing can run;
 * a policy whose systems do not exist yet is dropped too, because it could not have been on.
 */
export function loadPolicies(raw: unknown): PolicyState {
  const state = defaultPolicies();
  if (!raw || typeof raw !== 'object') return state;
  const item = raw as Record<string, unknown>;
  const known = (id: unknown): id is string => {
    const def = typeof id === 'string' ? policyDef(id) : undefined;
    return Boolean(def && def.built);
  };
  if (Array.isArray(item.city)) state.city = [...new Set(item.city.filter(known))];
  if (item.districts && typeof item.districts === 'object') {
    for (const [id, list] of Object.entries(item.districts as Record<string, unknown>)) {
      if (!Array.isArray(list)) continue;
      state.districts[id] = [...new Set(list.filter(known))];
    }
  }
  if (Array.isArray(item.active)) {
    state.active = [...new Set(item.active.filter(known))].filter((id) => policyDef(id)?.kind === 'decree');
  }
  if (item.cooldowns && typeof item.cooldowns === 'object') {
    for (const [id, day] of Object.entries(item.cooldowns as Record<string, unknown>)) {
      if (policyDef(id)?.kind !== 'decree') continue;
      const value = Number(day);
      if (Number.isFinite(value)) state.cooldowns[id] = Math.max(0, Math.floor(value));
    }
  }
  return state;
}

export function policiesToSave(world: TerrainWorld): PolicyState {
  const state = world.economy.policies;
  return {
    city: [...state.city],
    districts: Object.fromEntries(Object.entries(state.districts).map(([id, list]) => [id, [...list]])),
    active: [...state.active],
    cooldowns: { ...state.cooldowns },
  };
}
