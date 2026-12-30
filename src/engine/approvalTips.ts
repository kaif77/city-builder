import tipData from '../data/approvalTips.json';
import balance from '../data/balance.json';
import crimeData from '../data/crime.json';
import transitData from '../data/transit.json';
import { APPROVAL, approvalReport, commuteCharge, landValueLift, type ApprovalReasonId, type ApprovalReport } from './approval';
import { BUDGET, collectTaxes, FUNDING, fundingApprovalOf, fundingCosts, FUNDING_SERVICES, taxApproval } from './budget';
import type { BuildingRecord } from './buildings';
import { needStatus } from './cityNeeds';
import { crimeOfBuilding, crimePenalty, crimeSources } from './crime';
import { DEATHCARE, deathcareReport } from './deathcare';
import { EDUCATION, educationApprovalBonus } from './education';
import { healthContext, healthDetail, healthPenalty, illnessCauses, sickInBuilding, type IllnessCause } from './health';
import type { Sentence } from './lotReason';
import { landValueOf } from './landValue';
import { isUnlocked } from './progression';
import { cityCoverage, serviceCard, type ServiceId } from './services';
import { smokeReport } from './smoke';
import { utilityChecklist } from './supplyInfo';
import { cityCommuteMinutes, trafficReport } from './traffic';
import { utilityCard, type UtilityCategoryId } from './utilities';
import type { TerrainWorld, TileCoord } from './world';

/**
 * "Raise your approval" (owner, 2026-12-28; play-test 130 and part 1 of 131).
 *
 * One tip for each thing that really costs the city approval today, with the place and two or three ways to
 * fix it. Every gain is worked out with the approval sum's own functions (`taxApproval`, `crimePenalty`,
 * `healthPenalty`, `pollutionShare`…), never with a second copy of a rule. A tip changes nothing: the screen
 * shows the place and opens the tool, and the player builds.
 */

export const TIPS = tipData;

export type GainSize = 'small' | 'medium' | 'large';

export type TipAction =
  | { kind: 'panel'; panel: 'budget' | 'transport' | 'zones' | 'roads' | 'disasters' }
  | { kind: 'service'; tab: ServiceId }
  | { kind: 'utility'; category: UtilityCategoryId };

/** What an option costs. `varies` when the game cannot know: a road's price depends on its length. */
export type TipCost = { kind: 'free' } | { kind: 'varies' } | { kind: 'coins'; once: number; daily: number };

export interface TipOption {
  /** Its words are `tip.do.<id>`, `tip.good.<id>` and `tip.bad.<id>`. */
  id: string;
  points: number;
  size: GainSize;
  cost: TipCost;
  action: TipAction;
  /** Residents needed before it can be built; left out when it can be built now. */
  unlockAt?: number;
}

export interface ApprovalTip {
  id: string;
  reason: ApprovalReasonId | 'education';
  title: Sentence;
  place: { x: number; z: number; tiles?: TileCoord[] } | null;
  options: TipOption[];
  /** The best option's gain, in approval points. */
  points: number;
  size: GainSize;
}

export interface TipList {
  tips: ApprovalTip[];
  /** Nothing costs approval: one thing that would still lift it. */
  next: ApprovalTip | null;
}

export function gainSize(points: number): GainSize {
  return points >= TIPS.largeFrom ? 'large' : points >= TIPS.mediumFrom ? 'medium' : 'small';
}

const FREE: TipCost = { kind: 'free' };
const VARIES: TipCost = { kind: 'varies' };

const spotOf = (building: BuildingRecord) => ({ x: building.x0, z: building.z0, tiles: building.cells });

/** The people-weighted average of something over the homes, and the home where it does the most. */
function overHomes(world: TerrainWorld, points: (home: BuildingRecord) => number): { gain: number; place: ApprovalTip['place'] } {
  let total = 0;
  let people = 0;
  let most = 0;
  let worst: BuildingRecord | null = null;
  for (const building of world.buildings) {
    if (building.residents <= 0) continue;
    people += building.residents;
    const amount = points(building) * building.residents;
    total += amount;
    if (amount > most) [most, worst] = [amount, building];
  }
  return { gain: people > 0 ? total / people : 0, place: worst ? spotOf(worst) : null };
}

function option(id: string, points: number, cost: TipCost, action: TipAction, unlockAt?: number): TipOption {
  return { id, points, size: gainSize(points), cost, action, ...(unlockAt ? { unlockAt } : {}) };
}

function build(world: TerrainWorld, id: string, points: number, cardId: string): TipOption {
  const service = serviceCard(cardId);
  const utility = service ? undefined : utilityCard(cardId);
  const card = (service ?? utility)!;
  const action: TipAction = service ? { kind: 'service', tab: service.serviceId } : { kind: 'utility', category: utility!.categoryId };
  const locked = !isUnlocked(world, cardId, card.unlockResidents) ? card.unlockResidents : undefined;
  return option(id, points, { kind: 'coins', once: card.cost, daily: card.upkeep }, action, locked);
}

/** Options that can be built now come first, then the biggest gain. A tip with nothing to offer is no tip. */
function tip(id: string, reason: ApprovalTip['reason'], title: Sentence, place: ApprovalTip['place'], options: TipOption[]): ApprovalTip | null {
  const useful = options.filter((item) => item.points >= TIPS.minOption).sort((a, b) => Number(Boolean(a.unlockAt)) - Number(Boolean(b.unlockAt)) || b.points - a.points);
  const points = Math.max(0, ...useful.map((item) => item.points));
  // The best way must be worth it; a lesser second way is still a choice (131, part 1).
  if (points < TIPS.minGain) return null;
  return { id, reason, title, place, options: useful.slice(0, 3), points, size: gainSize(points) };
}

const busUnlock = (world: TerrainWorld): number | undefined => {
  const { unlockResidents } = transitData.modes.bus;
  return isUnlocked(world, 'transit.bus', unlockResidents) ? undefined : unlockResidents;
};
const busLine = (world: TerrainWorld, points: number) => option('busLine', points, VARIES, { kind: 'panel', panel: 'transport' }, busUnlock(world));

function taxTip(world: TerrainWorld): ApprovalTip | null {
  const rate = world.economy.taxRates.homes;
  if (rate <= BUDGET.taxes.defaultRate) return null;
  const income = collectTaxes(world).byZone.homes;
  const lower = (id: string, to: number) => {
    const cost = Math.round(income * (1 - to / rate));
    return { ...option(id, taxApproval(to) - taxApproval(rate), { kind: 'coins', once: 0, daily: cost } as TipCost, { kind: 'panel', panel: 'budget' }) };
  };
  const step = Math.max(BUDGET.taxes.defaultRate, rate - TIPS.taxStep);
  const options = [lower('taxDefault', BUDGET.taxes.defaultRate)];
  if (step > BUDGET.taxes.defaultRate) options.push(lower('taxStep', step));
  else options.push(lower('taxLow', Math.max(BUDGET.taxes.minRate, BUDGET.taxes.defaultRate - TIPS.taxStep)));
  return tip('taxes', 'taxes', { key: 'tip.title.taxes', vars: { rate } }, null, options);
}

function fundingTips(world: TerrainWorld): Array<ApprovalTip | null> {
  const costs = fundingCosts(world);
  return FUNDING_SERVICES.filter((service) => service.built).map((service) => {
    const lost = -fundingApprovalOf(world.economy.funding, service.id);
    if (lost <= 0) return null;
    const cost = costs[service.id];
    const upTo = (percent: number) => (cost ? Math.max(0, Math.round((cost.base * percent) / FUNDING.max - cost.cost)) : 0);
    return tip(`funding:${service.id}`, 'funding', { key: 'tip.title.funding', names: { service: service.nameKey } }, null, [
      option('fund', lost, { kind: 'coins', once: 0, daily: upTo(FUNDING.max) }, { kind: 'panel', panel: 'budget' }),
      option('fundEnough', lost, { kind: 'coins', once: 0, daily: upTo(FUNDING.grumbleBelow) }, { kind: 'panel', panel: 'budget' }),
    ]);
  });
}

function smokeTips(world: TerrainWorld): Array<ApprovalTip | null> {
  const report = smokeReport(world);
  const zones: TipAction = { kind: 'panel', panel: 'zones' };
  const away = (points: number) => option('moveHomes', points, FREE, zones);
  const trees = (points: number) => option('trees', points * TIPS.treesCut, VARIES, { kind: 'service', tab: 'parks' });
  const tips = report.sources.map((source): ApprovalTip | null => {
    const place = { x: Math.floor(source.x), z: Math.floor(source.z), tiles: source.tiles };
    const vars = { n: source.count, homes: source.homes };
    const title: Sentence = { key: `tip.title.smoke.${source.kind}`, vars, names: { name: source.nameKey } };
    if (source.kind === 'factories') return tip(source.id, 'pollution', title, place, [option('moveFactories', source.points, VARIES, zones), away(source.points), trees(source.points)]);
    if (source.kind === 'traffic') return tip(source.id, 'pollution', title, place, [busLine(world, source.points * TIPS.busFumesCut), away(source.points), trees(source.points)]);
    if (source.kind === 'roads') return tip(source.id, 'pollution', title, place, [option('quietRoad', source.points, VARIES, { kind: 'panel', panel: 'roads' }), away(source.points)]);
    const power = utilityCard(world.utilities.find((record) => `u:${record.id}` === source.id)?.cardId ?? '')?.categoryId === 'power';
    const clean = power ? [build(world, 'windInstead', source.points, 'windTurbine'), build(world, 'solarInstead', source.points, 'solarFarm')] : [build(world, 'landfillInstead', source.points, 'landfill'), away(source.points)];
    return tip(source.id, 'pollution', title, place, [...clean, trees(source.points)]);
  });
  // So much smoke from so many places that closing any one of them changes nothing (play-test 114).
  const alone = report.sources.reduce((sum, source) => sum + source.points, 0);
  if (report.overloaded > 0 && alone < -report.points * TIPS.aloneShare) {
    const top = [...report.sources].sort((a, b) => b.homes - a.homes)[0];
    tips.push(
      tip('smoke:many', 'pollution', { key: 'tip.title.smoke.many', vars: { homes: report.overloaded, n: report.sources.length } }, { x: Math.floor(top.x), z: Math.floor(top.z), tiles: top.tiles }, [
        option('moveHomes', -report.smokePoints, FREE, zones),
        option('moveFactories', -report.smokePoints, VARIES, zones),
      ]),
    );
  }
  return tips;
}

function sewageTip(world: TerrainWorld, lost: number): ApprovalTip | null {
  if (lost <= 0) return null;
  const row = utilityChecklist(world).rows.find((item) => item.kind === 'sewage');
  const { place } = overHomes(world, (home) => (home.noSewageDays > 0 ? 1 : 0));
  if (row?.broken && row.short <= 0) {
    const cell = row.broken.gap.tiles[0];
    return tip('sewage:gap', 'sewage', { key: 'tip.title.sewageGap', vars: { n: row.broken.buildings } }, { x: cell.x, z: cell.z, tiles: row.broken.gap.tiles }, [
      option('joinRoad', lost, VARIES, { kind: 'panel', panel: 'roads' }),
      build(world, 'ownOutfall', lost, 'sewageOutfall'),
    ]);
  }
  return tip('sewage', 'sewage', { key: 'tip.title.sewage', vars: { n: row?.missing ?? 0 } }, place, [
    build(world, 'outfall', lost, 'sewageOutfall'),
    build(world, 'smallTreatment', lost, 'smallTreatment'),
  ]);
}

function crimeTip(world: TerrainWorld): ApprovalTip | null {
  const covered = cityCoverage(world).coveredBy;
  const policed = (home: BuildingRecord) => (covered[home.id] ?? []).some((id) => serviceCard(world.services.find((item) => item.id === id)?.cardId)?.serviceId === 'police');
  const crime = (home: BuildingRecord) => crimeOfBuilding(world, home.x0, home.x1, home.z0, home.z1);
  const wonBack = (home: BuildingRecord, cut: number) => crimePenalty(crime(home) * (1 - cut)) - crimePenalty(crime(home));
  const police = overHomes(world, (home) => (policed(home) ? 0 : wonBack(home, crimeData.police.cut)));
  // A park takes away the "nobody cares for this street" part of the crime, police or not.
  const parkCut = crimeData.weights.lowValue / (crimeData.weights.unemployment + crimeData.weights.density + crimeData.weights.lowValue);
  const parks = overHomes(world, (home) => wonBack(home, parkCut));
  // Fewer people without work, police or not (the first of the three sources in `crime.ts`).
  const idle = crimeSources(world).unemployment * crimeData.weights.unemployment;
  const work = overHomes(world, (home) => wonBack(home, idle / (idle + crimeData.weights.density + crimeData.weights.lowValue)));
  return tip('crime', 'crime', { key: police.gain >= TIPS.minGain ? 'tip.title.crime' : 'tip.title.crimeCovered' }, police.place ?? parks.place, [
    build(world, 'policePost', police.gain, 'policePost'),
    build(world, 'policeStation', police.gain, 'policeStation'),
    build(world, 'parkCrime', parks.gain, 'pocketPark'),
    option('jobsCrime', work.gain, FREE, { kind: 'panel', panel: 'zones' }),
  ]);
}

function healthTip(world: TerrainWorld, day: number): ApprovalTip | null {
  const detail = healthDetail(world, day);
  if (!detail.cause) return null;
  const cause: IllnessCause = detail.cause;
  const context = healthContext(world, day);
  const share = (home: BuildingRecord) => sickInBuilding(world, home.id) / home.residents;
  const wonBack = (home: BuildingRecord, left: number) => healthPenalty(share(home) * left) - healthPenalty(share(home));
  const clinic = overHomes(world, (home) => (context.covered.has(home.id) ? 0 : wonBack(home, balance.health.treatedShare)));
  const cleared = overHomes(world, (home) => {
    const causes = illnessCauses(world, home, context);
    const all = Object.values(causes).reduce((sum, value) => sum + value, 0);
    return all > 0 ? wonBack(home, 1 - causes[cause] / all) : 0;
  });
  const cures: Record<IllnessCause, TipOption[]> = {
    smoke: [option('clearSmoke', cleared.gain, VARIES, { kind: 'panel', panel: 'zones' }), option('moveHomes', cleared.gain, FREE, { kind: 'panel', panel: 'zones' })],
    dirtyWater: [build(world, 'cleanWater', cleared.gain, 'smallTreatment'), option('moveHomes', cleared.gain, FREE, { kind: 'panel', panel: 'zones' })],
    garbage: [build(world, 'collectRubbish', cleared.gain, 'landfill'), build(world, 'recycleRubbish', cleared.gain, 'recyclingCentre')],
    age: [],
    base: [],
  };
  return tip(`health:${cause}`, 'health', { key: `tip.title.health.${cause}`, vars: { n: detail.sick } }, cures[cause].length > 0 ? cleared.place : clinic.place, [
    ...cures[cause],
    build(world, 'clinic', clinic.gain, 'clinic'),
    build(world, 'medicalCentre', clinic.gain, 'medicalCentre'),
  ]);
}

function deathcareTip(world: TerrainWorld, lost: number): ApprovalTip | null {
  if (lost <= 0) return null;
  const report = deathcareReport(world);
  const open = report.cemeteries.filter((item) => !item.closed);
  const cause = open.length === 0 ? 'none' : open.every((item) => item.used >= item.capacity) ? 'full' : 'far';
  const { place } = overHomes(world, (home) => {
    const record = world.deathcare.find((item) => item.buildingId === home.id);
    return record && record.uncoveredDays >= DEATHCARE.uncollectedDays ? 1 : 0;
  });
  return tip(`deathcare:${cause}`, 'deathcare', { key: `tip.title.deathcare.${cause}`, vars: { n: report.complaining } }, place, [
    build(world, 'cemetery', lost, 'cemetery'),
    build(world, 'crematorium', lost, 'crematorium'),
  ]);
}

/** The missing thing that costs the most. Several at once are fixed one after the other. */
function needTip(world: TerrainWorld, lost: number): ApprovalTip | null {
  if (lost <= 0) return null;
  const costly = needStatus(world).filter((item) => item.loss > 0);
  if (costly.length === 0) return null;
  const worst = costly.reduce((most, item) => (item.loss > most.loss ? item : most));
  const points = Math.min(lost, worst.loss);
  const options = worst.def.kind === 'bus' ? [busLine(world, points)] : worst.def.cards.map((cardId) => build(world, cardId, points, cardId));
  return tip(`needs:${worst.def.id}`, 'needs', { key: 'tip.title.needs', names: { why: `needs.why.${worst.def.id}` } }, null, options);
}

function surroundingsTip(world: TerrainWorld): ApprovalTip | null {
  const rules = APPROVAL.landValue;
  const covered = cityCoverage(world).coveredBy;
  const isPark = (id: string) => serviceCard(world.services.find((item) => item.id === id)?.cardId)?.serviceId === 'parks';
  const lift = (home: BuildingRecord, extra: number) => {
    const raised = Math.min(1, Math.max(0, (landValueOf(world, home) + extra - rules.from) / (rules.full - rules.from)));
    return Math.max(0, raised * rules.approvalAtFull - landValueLift(world, home));
  };
  const bare = (home: BuildingRecord) => !(covered[home.id] ?? []).some(isPark);
  const withPark = (cardId: string) => overHomes(world, (home) => (bare(home) ? lift(home, serviceCard(cardId)?.landValue ?? 0) : 0));
  const park = withPark('park');
  return tip('landValue', 'landValue', { key: 'tip.title.landValue' }, park.place, [
    build(world, 'pocketPark', withPark('pocketPark').gain, 'pocketPark'),
    build(world, 'park', park.gain, 'park'),
    build(world, 'townSquare', withPark('townSquare').gain, 'townSquare'),
  ]);
}

function driveTip(world: TerrainWorld): ApprovalTip | null {
  const minutes = cityCommuteMinutes(world);
  const now = commuteCharge(minutes, minutes > 0 ? 1 : 0);
  if (minutes <= APPROVAL.commute.freeMinutes) return null;
  const traffic = trafficReport(world);
  const shorter = (cut: number) => commuteCharge(minutes * (1 - cut)) - now;
  const jam = traffic.jammedCells > 0 && traffic.worst;
  const cell = jam ? world.cellFromIndex(jam.cell) : null;
  return tip(jam ? 'commute:jam' : 'commute:far', 'commute', { key: jam ? 'tip.title.commuteJam' : 'tip.title.commuteFar', vars: { n: Math.round(minutes) } }, cell ? { ...cell, tiles: [cell] } : null, [
    ...(jam ? [option('widen', shorter(TIPS.driveCut.widen), VARIES, { kind: 'panel', panel: 'roads' })] : []),
    busLine(world, shorter(TIPS.driveCut.bus)),
    option('jobsNear', shorter(TIPS.driveCut.jobsNear), FREE, { kind: 'panel', panel: 'zones' }),
  ]);
}

function disasterTip(world: TerrainWorld, lost: number): ApprovalTip | null {
  if (lost <= 0) return null;
  const rate = world.economy.taxRates.homes;
  const eased = Math.max(BUDGET.taxes.minRate, rate - TIPS.taxStep);
  const relief = Math.round(collectTaxes(world).byZone.homes * (rate > 0 ? 1 - eased / rate : 0));
  return tip('disaster', 'disaster', { key: 'tip.title.disaster', vars: { n: world.disasters?.approvalHitDays ?? 0 } }, null, [
    option('waitDisaster', lost, FREE, { kind: 'panel', panel: 'disasters' }),
    option('taxRelief', taxApproval(eased) - taxApproval(rate), { kind: 'coins', once: 0, daily: relief }, { kind: 'panel', panel: 'budget' }),
  ]);
}

function schoolTip(world: TerrainWorld): ApprovalTip | null {
  const missing = EDUCATION.approval.atFull - educationApprovalBonus(world);
  return tip('education', 'education', { key: 'tip.title.education' }, null, [
    build(world, 'primarySchool', missing, 'primarySchool'),
    build(world, 'highSchool', missing, 'highSchool'),
  ]);
}

let kept: { world: TerrainWorld; key: string; report: ApprovalReport; list: TipList } | null = null;

/** Everything the player could do for approval, biggest gain first. Only an open Approval card asks. */
export function approvalTips(world: TerrainWorld, day: number): TipList {
  const report = approvalReport(world);
  if (report.approval === null) return { tips: [], next: null };
  // `approvalReport` hands back the same object until something that matters to it changes.
  const key = `${day}:${world.serviceRevision}`;
  if (kept && kept.world === world && kept.key === key && kept.report === report) return kept.list;
  const lost = (id: ApprovalReasonId) => Math.max(0, -report.reasons[id]);
  const surroundings = surroundingsTip(world);
  const tips = [
    taxTip(world),
    ...fundingTips(world),
    ...smokeTips(world),
    sewageTip(world, lost('sewage')),
    crimeTip(world),
    healthTip(world, day),
    deathcareTip(world, lost('deathcare')),
    needTip(world, lost('needs')),
    driveTip(world),
    disasterTip(world, lost('disaster')),
  ]
    .filter((item): item is ApprovalTip => item !== null)
    .sort((a, b) => b.points - a.points || a.id.localeCompare(b.id));
  const list = { tips: surroundings && tips.length > 0 ? [...tips, surroundings].sort((a, b) => b.points - a.points) : tips, next: tips.length > 0 ? null : (surroundings ?? schoolTip(world)) };
  kept = { world, key, report, list };
  return list;
}

/** A tip the player has seen, and what its line stood at when it was first shown. */
export interface SeenTip {
  tip: ApprovalTip;
  before: number;
  /** The day it left the list because the cause was gone; null while it is still open. */
  doneDay: number | null;
}
export type SeenTips = Map<string, SeenTip>;

const lineOf = (world: TerrainWorld, reason: ApprovalTip['reason']): number =>
  reason === 'education' ? educationApprovalBonus(world) : approvalReport(world).reasons[reason];

/**
 * Remember the tips on show, and tell which are finished. The real gain is read off the tip's own approval
 * line, so a tax change on the same day is not credited to a clinic. Two tips on one line share its gain by
 * their size. A finished tip whose line has not moved yet has a gain of 0: crime and illness fall over days.
 */
export function trackTips(world: TerrainWorld, seen: SeenTips, tips: readonly ApprovalTip[], day: number): Array<{ tip: ApprovalTip; gained: number }> {
  const open = new Set(tips.map((item) => item.id));
  for (const item of tips) {
    const old = seen.get(item.id);
    if (!old || old.doneDay !== null) seen.set(item.id, { tip: item, before: lineOf(world, item.reason), doneDay: null });
    else old.tip = item;
  }
  for (const [id, item] of seen) {
    if (!open.has(id) && item.doneDay === null) item.doneDay = day;
    if (item.doneDay !== null && day - item.doneDay >= TIPS.keepDays) seen.delete(id);
  }
  const done = [...seen.values()].filter((item) => item.doneDay !== null);
  return done.map((item) => {
    const mates = done.filter((other) => other.tip.reason === item.tip.reason);
    const all = mates.reduce((sum, other) => sum + other.tip.points, 0);
    const change = lineOf(world, item.tip.reason) - Math.min(...mates.map((other) => other.before));
    return { tip: item.tip, gained: Math.max(0, Math.round((change * item.tip.points * 10) / all) / 10) };
  });
}
