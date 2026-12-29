import { decisionKey, joyFor } from './decisionEffects';
import { decisionApproval } from './decisions';
import { neighbourhoodMood } from './neighbourhoods';
import balance from '../data/balance.json';
import sewageData from '../data/sewage.json';
import { needsKey, needsPenalty } from './cityNeeds';
import { crimeOfBuilding, crimePenalty } from './crime';
import { disasterApprovalHit } from './disasters';
import { deathcarePenalty } from './deathcare';
import { educationApprovalBonus } from './education';
import { healthPenalty, sickInBuilding } from './health';
import { taxApproval, taxZoneOf } from './budget';
import { fundingApproval } from './funding';
import { FAILURE } from './ladder';
import { ensureLandValue, landValueGeneration, landValueOf } from './landValue';
import { cityCommuteMinutes } from './traffic';
import { populationReport } from './population';
import { policyApproval } from './policies';
import { heritageApprovalPenalty } from './districts';
import { landmarkApproval } from './landmarks';
import { pollutionShare } from './smoke';
import { pollutionGrids, utilityCard, type PollutionState } from './utilities';
import type { BuildingRecord } from './buildings';
import type { TerrainWorld } from './world';

/**
 * Approval — the city's mood (Phase 5, piece P-5.4).
 *
 * The rules are `docs/specs/approval.md` §2 and §19: approval is the weighted average of every
 * building's happiness, and a building's happiness is a base plus the components the has table
 * gives, clamped to 0–100. The weights are the people themselves: a tower with 200 residents
 * counts ten times a row of 20.
 *
 * What is real today:
 *
 * - **taxes** — the building's own zone slider through the approved curve (+6 at 0 %, −25 at 30 %),
 * - **funding cuts** — `budget.json → funding`, −13 when every service is at 0 %,
 * - **pollution** — the Phase 4 air (wind east, fades over 400 m) and noise grids, −15 at full,
 * - **sewage** — −10 while a building has gone without it (`sewage.md` §2),
 * - **crime** — up to −10 from the crime grid (P-6.4, `approval.md` §19).
 *
 * What is still a placeholder until its phase owns it: **commute** (traffic, Phase 11), **health**
 * and **land value** (Phases 6–7), service **coverage** bonuses (Phase 6), **decrees** (P-5.6) and
 * **disaster aftermath** (Phase 10). They add nothing today.
 *
 * Approval is derived, never stored, and never undoable (approval.md §11).
 */

export const APPROVAL = balance.approval;

export type ApprovalReasonId =
  | 'taxes'
  | 'funding'
  | 'pollution'
  | 'sewage'
  | 'crime'
  | 'health'
  | 'deathcare'
  | 'needs'
  | 'decisions'
  | 'district'
  | 'landValue'
  | 'commute'
  | 'disaster';
export const APPROVAL_REASONS: readonly ApprovalReasonId[] = [
  'taxes',
  'funding',
  'pollution',
  'sewage',
  'crime',
  'health',
  'deathcare',
  'needs',
  'decisions',
  'district',
  'landValue',
  'commute',
  'disaster',
];

export interface ApprovalGripe {
  id: ApprovalReasonId;
  /** How many approval points this complaint costs the city (always negative). */
  amount: number;
}

export interface ApprovalReport {
  /** 0–100, or null when nobody lives or works here yet (the HUD shows "—"). */
  approval: number | null;
  /** Each complaint's contribution, averaged over the city and weighted by people. */
  reasons: Record<ApprovalReasonId, number>;
  /** The worst complaints, most unhappy first — at most `balance.approval.gripes`. */
  gripes: ApprovalGripe[];
  /** The people the average was weighed by (residents plus jobs). */
  people: number;
}

const round1 = (value: number): number => Math.round(value * 10) / 10;

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function emptyReasons(): Record<ApprovalReasonId, number> {
  return {
    taxes: 0,
    funding: 0,
    pollution: 0,
    sewage: 0,
    crime: 0,
    health: 0,
    deathcare: 0,
    needs: 0,
    decisions: 0,
    district: 0,
    landValue: 0,
    commute: 0,
    disaster: 0,
  };
}

/**
 * Land value at the building's own door (P-7.5, approval.md §19): nothing below `from`, the full
 * `approvalAtFull` lift at `full` and above, and a straight line in between.
 */
export function landValueLift(world: TerrainWorld, building: BuildingRecord): number {
  const rules = APPROVAL.landValue;
  const value = landValueOf(world, building);
  const share = clamp((value - rules.from) / (rules.full - rules.from), 0, 1);
  return round1(share * rules.approvalAtFull);
}

/**
 * The commute as a mood (approval.md §19): a short one is worth `approvalFree`, the 60-minute limit
 * is worth `approvalFull`, and everything between is a straight line. One number for the whole
 * city — the average the people model already measures — so every building reads the same law.
 */
export function commuteCharge(minutes: number, employed = 1): number {
  // Nobody drives to work yet, so there is no commute to be pleased or cross about.
  if (employed <= 0) return 0;
  const rules = APPROVAL.commute;
  if (minutes <= rules.freeMinutes) return rules.approvalFree;
  const share = clamp((minutes - rules.freeMinutes) / (rules.fullMinutes - rules.freeMinutes), 0, 1);
  return round1(rules.approvalFree + (rules.approvalFull - rules.approvalFree) * share);
}

/** Would the pollution grids show anything at all? A brand-new city skips the work. */
function hasPollutionSource(world: TerrainWorld): boolean {
  for (const building of world.buildings) {
    if (building.state === 'built' && building.typeId === 'industry') return true;
  }
  for (const record of world.utilities) {
    if (record.state !== 'running') continue;
    const card = utilityCard(record.cardId);
    if ((card?.airPollution ?? 0) > 0) return true;
  }
  // Roads make noise, so a paved city needs the grid even without any industry.
  return world.roadCells.size > 0;
}

/** One value out of a pollution grid at a cell (the grid is coarser than the map). */
function sampleGrid(state: PollutionState, world: TerrainWorld, grid: Float32Array, x: number, z: number): number {
  const res = state.res;
  const gx = Math.min(res - 1, Math.max(0, Math.floor((x * res) / world.size)));
  const gz = Math.min(res - 1, Math.max(0, Math.floor((z * res) / world.size)));
  return grid[gz * res + gx];
}

/**
 * The pollution at one building as a share of the full charge: whichever is worse, the smog it
 * sits in (a home at `smogThreshold` is "in smog" for the air layer) or the noise at its door. The
 * spec gives one −15 line, not two, so the worse of the two is charged once.
 */
function pollutionShareOf(
  state: PollutionState | null,
  world: TerrainWorld,
  building: BuildingRecord,
): number {
  if (!state) return 0;
  const x = (building.x0 + building.x1 + 1) / 2;
  const z = (building.z0 + building.z1 + 1) / 2;
  // A quiet street is not pollution: noise only counts once it passes the annoyance line. The same sum
  // tells the card who is to blame (`smoke.ts`).
  return pollutionShare(sampleGrid(state, world, state.air, x, z), sampleGrid(state, world, state.noise, x, z));
}

/** The pollution complaint for one building, in approval points (0 to `approvalAtFull`). */
function pollutionPenalty(state: PollutionState | null, world: TerrainWorld, building: BuildingRecord): number {
  const penalty = APPROVAL.pollution.approvalAtFull * pollutionShareOf(state, world, building);
  // No pollution is 0, not −0 (so the panel and the tests read a plain zero).
  return penalty === 0 ? 0 : round1(penalty);
}

/**
 * How dirty the city's air and streets are, 0–1, weighted by the people who live and work there:
 * the same "worse of smog and noise" rule the approval charge uses, read once for the demand bars
 * (P-7.1: homes demand falls with pollution). One law, one place — `pollutionShareOf`.
 */
export function cityPollutionShare(world: TerrainWorld): number {
  if (!hasPollutionSource(world)) return 0;
  const state = pollutionGrids(world);
  let weight = 0;
  let total = 0;
  for (const building of world.buildings) {
    // Residents only (owner, play-test 20k question 1): a factory in its own smoke has no opinion.
    const people = building.residents;
    if (people <= 0) continue;
    total += pollutionShareOf(state, world, building) * people;
    weight += people;
  }
  return weight === 0 ? 0 : clamp(total / weight, 0, 1);
}

/** One building's happiness and the components that made it (approval.md §19). */
export interface BuildingHappiness {
  happiness: number;
  reasons: Record<ApprovalReasonId, number>;
}

export function buildingHappiness(world: TerrainWorld, building: BuildingRecord, pollution = true): BuildingHappiness {
  const grid = pollution && hasPollutionSource(world) ? pollutionGrids(world) : null;
  const people = populationReport(world);
  return buildingHappinessWithGrid(world, building, grid, cityCommuteMinutes(world), people.employed);
}

/** Every lived-in home with its mood. The city-wide sums are read once, so a big city takes no longer than a blink. */
export function homesHappiness(world: TerrainWorld): Array<{ home: BuildingRecord } & BuildingHappiness> {
  const grid = hasPollutionSource(world) ? pollutionGrids(world) : null;
  const { employed } = populationReport(world);
  const commute = cityCommuteMinutes(world);
  return world.buildings.filter((item) => item.state === 'built' && item.residents > 0).map((home) => ({ home, ...buildingHappinessWithGrid(world, home, grid, commute, employed) }));
}

function buildingHappinessWithGrid(
  world: TerrainWorld,
  building: BuildingRecord,
  grid: PollutionState | null,
  /** The city's average commute in minutes, read once for the whole report (P-7.5). */
  commuteMinutes: number,
  /** How many people actually commute; with none, the commute line is neutral. */
  employed = 0,
  /** What the city's graduates are worth, the same for everybody: added up once for the whole report. */
  education = educationApprovalBonus(world),
): BuildingHappiness {
  const reasons = emptyReasons();
  reasons.taxes = taxApproval(world.economy.taxRates[taxZoneOf(building)]);
  reasons.funding = fundingApproval(world.economy.funding);
  reasons.pollution = pollutionPenalty(grid, world, building);
  reasons.sewage = building.noSewageDays > 0 ? -sewageData.noSewage.happinessPenalty : 0;
  // Crime is read at the building's own door (P-6.4): a safe street and a rough one differ.
  reasons.crime = crimePenalty(crimeOfBuilding(world, building.x0, building.x1, building.z0, building.z1));
  // Illness is read at the building's own people (P-6.6): a sick street and a healthy one differ.
  const people = building.residents;
  reasons.health = people > 0 ? healthPenalty(sickInBuilding(world, building.id) / people) : 0;
  // A body nobody has collected for three days costs the home 15 happiness (P-6.8).
  reasons.deathcare = deathcarePenalty(world, building.id);
  // What people have asked for and still go without. Never on top of the line that already says the same.
  reasons.needs = needsPenalty(world, reasons);
  // What the player decided, and what this neighbourhood wants (city-decisions.md): both can be a plus.
  reasons.decisions = decisionApproval(world) + joyFor(world, building);
  reasons.district = neighbourhoodMood(world, building);
  // Good ground is worth real points, and a long drive to work costs them (P-7.5).
  reasons.landValue = landValueLift(world, building);
  reasons.commute = commuteCharge(commuteMinutes, employed);
  // A disaster's aftermath costs everyone 10 points for three days (disasters.md §7, Phase 10).
  reasons.disaster = disasterApprovalHit(world);
  // Policies and running decrees are worth flat points to everyone (P-5.6). They are not a gripe,
  // so they are added to the mood rather than to a complaint line.
  // The failure ladder's second warning costs everyone a few points (P-5.8, owner decision); it
  // lifts by itself on the first close back out of the red, because it reads the budget's state.
  const ladder = world.economy.warning === 'second' ? FAILURE.secondWarningApproval : 0;
  // Revoking a heritage district costs everyone 3 points for that one day (Phase 13).
  const heritage = heritageApprovalPenalty(world);
  const happiness = clamp(
    APPROVAL.base +
      reasons.taxes +
      reasons.funding +
      reasons.pollution +
      reasons.sewage +
      reasons.crime +
      reasons.health +
      reasons.deathcare +
      reasons.needs +
      reasons.decisions +
      reasons.district +
      reasons.landValue +
      reasons.commute +
      education +
      policyApproval(world) +
      heritage +
      ladder +
      landmarkApproval(world),
    APPROVAL.min,
    APPROVAL.max,
  );
  return { happiness: round1(happiness), reasons };
}

interface CacheEntry {
  world: TerrainWorld;
  key: string;
  report: ApprovalReport;
}

let cache: CacheEntry | null = null;

/** Anything that can move the mood: the world, the tax sliders, the funding sliders. */
function cacheKey(world: TerrainWorld): string {
  const rates = world.economy.taxRates;
  const funding = world.economy.funding;
  const fundingKey = Object.keys(funding)
    .sort()
    .map((id) => `${id}=${funding[id]}`)
    .join(',');
  const policies = world.economy.policies;
  const policyKey = [
    [...policies.city].sort().join('+'),
    Object.keys(policies.districts)
      .sort()
      .map((id) => `${id}>${[...(policies.districts[id] ?? [])].sort().join('+')}`)
      .join(','),
    [...policies.active].sort().join('+'),
  ].join('|');
  // The ladder moves the mood without touching a slider, so the memo has to hear about it.
  const ladderKey = world.economy.warning;
  // Land value is read by every building and refreshed once a day without a world revision, so the
  // grid is built here first and the key carries the generation that was actually used.
  ensureLandValue(world);
  const landKey = landValueGeneration();
  return [
    world.revision,
    world.buildingRevision,
    world.utilityRevision,
    world.population,
    rates.homes,
    rates.shops,
    rates.offices,
    rates.industry,
    fundingKey,
    policyKey,
    ladderKey,
    world.crimeRevision,
    world.healthRevision,
    world.educationRevision,
    world.deathcareRevision,
    landKey,
    world.roads.version,
    world.transitVersion,
    world.trafficControlVersion,
    world.wreckedCells.size,
    needsKey(world),
    decisionApproval(world),
    decisionKey(world),
    world.serviceRevision,
  ].join(':');
}

/**
 * The city's mood: weighted building happiness, the complaint behind it, and the top gripes.
 * Cached per change, because the HUD asks four times a second and the pollution grid is not free.
 */
export function approvalReport(world: TerrainWorld): ApprovalReport {
  const key = cacheKey(world);
  if (cache && cache.world === world && cache.key === key) return cache.report;

  const grid = hasPollutionSource(world) ? pollutionGrids(world) : null;
  // One commute number for the city, and one line per building, so nothing is measured twice.
  const crowd = populationReport(world);
  // The reported commute is the **congested** one (traffic.md §2; DECISIONS 2026-11-19, answer 4a). The
  // job model above keeps its free-flow measure, so a jam makes people crosser without costing a job.
  const commuteMinutes = cityCommuteMinutes(world);
  // An educated city approves of you a little more (P-6.7). A lift, not a complaint: it is added
  // to the mood like a policy, and it is always derived from the graduates, never stored.
  const education = educationApprovalBonus(world);
  const totals = emptyReasons();
  let weight = 0;
  let happiness = 0;

  for (const building of world.buildings) {
    // Residents only (owner, play-test 20k question 1): a factory in its own smoke has no opinion.
    const people = building.residents;
    if (people <= 0) continue;
    const happinessOf = buildingHappinessWithGrid(world, building, grid, commuteMinutes, crowd.employed, education);
    totals.taxes += happinessOf.reasons.taxes * people;
    totals.funding += happinessOf.reasons.funding * people;
    totals.pollution += happinessOf.reasons.pollution * people;
    totals.sewage += happinessOf.reasons.sewage * people;
    totals.crime += happinessOf.reasons.crime * people;
    totals.health += happinessOf.reasons.health * people;
    totals.deathcare += happinessOf.reasons.deathcare * people;
    totals.needs += happinessOf.reasons.needs * people;
    totals.decisions += happinessOf.reasons.decisions * people;
    totals.district += happinessOf.reasons.district * people;
    totals.landValue += happinessOf.reasons.landValue * people;
    totals.commute += happinessOf.reasons.commute * people;
    totals.disaster += happinessOf.reasons.disaster * people;
    weight += people;
    happiness += happinessOf.happiness * people;
  }

  if (weight === 0) {
    // Nobody lives here yet: the HUD shows "—" (approval.md §4).
    const report: ApprovalReport = { approval: null, reasons: emptyReasons(), gripes: [], people: 0 };
    cache = { world, key, report };
    return report;
  }

  const reasons = emptyReasons();
  for (const id of APPROVAL_REASONS) reasons[id] = round1(totals[id] / weight);
  const approval = Math.round(clamp(happiness / weight, APPROVAL.min, APPROVAL.max));
  const gripes = APPROVAL_REASONS.filter((id) => reasons[id] < 0)
    .sort((a, b) => reasons[a] - reasons[b])
    .slice(0, APPROVAL.gripes)
    .map((id) => ({ id, amount: reasons[id] }));
  const report: ApprovalReport = { approval, reasons, gripes, people: weight };
  cache = { world, key, report };
  return report;
}

/** The approval line that lost the most points between two reports, or null when no line fell by a full point. */
export function biggestFall(
  before: Record<ApprovalReasonId, number>,
  after: Record<ApprovalReasonId, number>,
): ApprovalReasonId | null {
  let worst: ApprovalReasonId | null = null;
  let fall = APPROVAL.causeFallPoints;
  for (const id of APPROVAL_REASONS) {
    const lost = before[id] - after[id];
    if (lost >= fall && (worst === null || lost > fall)) {
      worst = id;
      fall = lost;
    }
  }
  return worst;
}

/** The number the HUD shows, or null when the city is empty. */
export function approvalOf(world: TerrainWorld): number | null {
  return approvalReport(world).approval;
}

/** The top gripes in plain terms (approval.md §2), worst first. */
export function approvalBreakdown(world: TerrainWorld): ApprovalGripe[] {
  return approvalReport(world).gripes;
}

/** Test hook: drop the memo so a probe starts from the world as it stands. */
export function resetApprovalCache(): void {
  cache = null;
}
