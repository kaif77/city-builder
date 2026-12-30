import data from '../data/cityNeeds.json';
import type { ApprovalReasonId } from './approval';
import { cemeteryFull } from './deathcare';
import type { Sentence } from './lotReason';
import { cityCoverage, schoolLines, type ServiceId, type ServiceRecord } from './services';
import { transitReport } from './transit';
import type { TerrainWorld } from './world';

/**
 * City needs (`docs/specs/city-needs.md`): what people ask for as their city grows, and what it costs to leave
 * it out. The player may refuse and live with it. A need is met by what stands and works, so nothing is ticked
 * off by hand: `needStatus` reads the city, `advanceNeeds` counts the days.
 */

export type NeedId = 'school' | 'clinic' | 'police' | 'fire' | 'cemetery' | 'park' | 'highSchool' | 'bus';

export interface NeedDef {
  id: NeedId;
  from: number;
  kind: 'school' | 'coverage' | 'bus';
  service: ServiceId | null;
  cards: string[];
  sharedWith?: ApprovalReasonId;
}

export const NEED_RULES = data;
export const NEEDS = data.needs as NeedDef[];

/** What the city remembers about one need. Only needs somebody asked for, or was refused, are kept. */
export interface NeedRecord {
  id: NeedId;
  /** Days it has been missing. */
  days: number;
  /** Approval points it costs now, 0 to `mostPerNeed`. */
  loss: number;
  /** The player asked people to stop asking. It still costs approval. */
  refused: boolean;
}

/** `none`: not built. `closed`: built but shut. `far`: open, but it reaches almost nobody. */
export type NeedState = 'met' | 'part' | 'building' | 'none' | 'closed' | 'far';

export interface NeedStatus {
  def: NeedDef;
  /** The city is big enough for people to ask. */
  asked: boolean;
  state: NeedState;
  light: 'green' | 'amber' | 'red';
  /** Share of the people (or pupils) who are served, 0 to 1. */
  share: number;
  /** A building that answers it, to show on the map. */
  building: ServiceRecord | null;
  days: number;
  loss: number;
  refused: boolean;
}

const LIGHT: Record<NeedState, NeedStatus['light']> = { met: 'green', part: 'amber', building: 'amber', none: 'red', closed: 'red', far: 'red' };

function stateOf(world: TerrainWorld, def: NeedDef): { state: NeedState; share: number; building: ServiceRecord | null } {
  if (def.kind === 'bus') {
    const lines = transitReport(world).lines;
    const runs = lines.some((line) => line.status === 'active');
    return { state: runs ? 'met' : lines.length > 0 ? 'closed' : 'none', share: runs ? 1 : 0, building: null };
  }
  const report = cityCoverage(world);
  // Any building of the service serves people; the named cards are the ones the button offers.
  const own = world.services.filter((record) => (def.kind === 'school' ? def.cards.includes(record.cardId) : record.serviceId === def.service));
  const open = own.filter((record) => report.byBuilding[record.id]?.blocked === 'ok' && !cemeteryFull(record));
  let share = 0;
  if (def.kind === 'school') {
    const line = schoolLines(world, report).find((item) => item.cardId === def.cards[0]);
    // Nobody of that age lives here yet, so nobody goes without.
    share = line && line.need > 0 ? line.served / line.need : 1;
    if (own.length === 0 && share === 1) return { state: 'met', share, building: null };
  } else if (report.people > 0) {
    share = Math.max(0, 1 - (report.uncoveredPeople[def.service as string] ?? report.people) / report.people);
  }
  const building = open[0] ?? own[0] ?? null;
  if (open.length > 0) {
    if (share < data.missingBelow) return { state: 'far', share, building };
    return { state: share >= data.metFrom ? 'met' : 'part', share, building };
  }
  if (own.some((record) => record.daysLeft > 0)) return { state: 'building', share: 0, building };
  return { state: own.length > 0 ? 'closed' : 'none', share: 0, building };
}

/** Every need with where it stands. Needs the city is too small for are left out unless asked for with `all`. */
export function needStatus(world: TerrainWorld, all = false): NeedStatus[] {
  return NEEDS.filter((def) => all || world.population >= def.from).map((def) => {
    const kept = world.needs.find((item) => item.id === def.id);
    const { state, share, building } = stateOf(world, def);
    return { def, asked: world.population >= def.from, state, light: LIGHT[state], share, building, days: kept?.days ?? 0, loss: kept?.loss ?? 0, refused: kept?.refused === true };
  });
}

/** What a need costs after so many days without it. */
export function lossAfter(days: number): number {
  if (days < data.costAfterDays) return 0;
  return Math.min(data.mostPerNeed, data.firstPoints + Math.floor((days - data.costAfterDays) / data.daysPerPoint));
}

/** The day tick. Sandbox is free of it: the list is there, but nobody minds. */
export function advanceNeeds(world: TerrainWorld, days = 1): void {
  if (world.meta.mode === 'sandbox') {
    if (world.needs.length > 0) world.needs = [];
    return;
  }
  const now = needStatus(world, true);
  for (let passed = 0; passed < days; passed += 1) {
    world.needs = now
      .map(({ def, asked, light }): NeedRecord => {
        const kept = world.needs.find((item) => item.id === def.id) ?? { id: def.id, days: 0, loss: 0, refused: false };
        if (asked && light === 'red') return { ...kept, days: kept.days + 1, loss: Math.max(kept.loss, lossAfter(kept.days + 1)) };
        // While it is being built, or once it is there, what was lost comes back within two days.
        return { ...kept, days: 0, loss: Math.max(0, kept.loss - data.mostPerNeed / data.fadeDays) };
      })
      .filter((item) => item.days > 0 || item.loss > 0 || item.refused);
  }
}

export function refuseNeed(world: TerrainWorld, id: NeedId, refused: boolean): void {
  const kept = world.needs.find((item) => item.id === id) ?? { id, days: 0, loss: 0, refused };
  world.needs = [...world.needs.filter((item) => item.id !== id), { ...kept, refused }].filter((item) => item.days > 0 || item.loss > 0 || item.refused);
}

/**
 * What missing things cost one home, as a negative number. Crime, illness and an uncollected body already lower
 * the same mood, so for those only the larger of the two counts, never both.
 */
export function needsPenalty(world: TerrainWorld, reasons: Partial<Record<ApprovalReasonId, number>>): number {
  let lost = 0;
  for (const item of world.needs) {
    if (item.loss <= 0) continue;
    const shared = NEEDS.find((def) => def.id === item.id)?.sharedWith;
    lost += Math.max(0, item.loss - (shared ? Math.abs(Math.min(0, reasons[shared] ?? 0)) : 0));
  }
  return lost > 0 ? -Math.min(data.mostTogether, lost) : 0;
}

/** Anything the approval sum has to hear about. */
export const needsKey = (world: TerrainWorld): string => world.needs.map((item) => `${item.id}${item.loss}`).join(',');

/** The one need people talk about now: the one that has been missing the longest. */
export function loudestNeed(world: TerrainWorld): NeedId | null {
  const waiting = world.needs.filter((item) => item.days > 0 && !item.refused);
  return waiting.length > 0 ? waiting.reduce((most, item) => (item.days > most.days ? item : most)).id : null;
}

export function applySavedNeeds(world: TerrainWorld, raw: unknown): void {
  const list = Array.isArray(raw) ? raw : [];
  world.needs = NEEDS.flatMap((def): NeedRecord[] => {
    const item = list.find((entry) => entry && typeof entry === 'object' && (entry as NeedRecord).id === def.id) as Partial<NeedRecord> | undefined;
    if (!item) return [];
    const days = Number(item.days);
    const loss = Number(item.loss);
    return [{
      id: def.id,
      days: Number.isFinite(days) ? Math.max(0, Math.floor(days)) : 0,
      loss: Number.isFinite(loss) ? Math.min(data.mostPerNeed, Math.max(0, loss)) : 0,
      refused: item.refused === true,
    }];
  });
}

// ---------------------------------------------------------------------------
// The pace of growth
// ---------------------------------------------------------------------------

export interface GrowthPace {
  /** How fast people move in; 1 is normal. */
  pace: number;
  /** The average approval of the last days, or null when it does not matter yet. */
  approval: number | null;
}

/** Low approval slows moving in. It reads the last closed days, so one bad day changes little and a save keeps it. */
export function growthPace(world: TerrainWorld): GrowthPace {
  const rules = data.growth;
  if (world.meta.mode === 'sandbox' || world.population < rules.fromResidents) return { pace: 1, approval: null };
  const days = world.economy.history.filter((item) => typeof item.approval === 'number').slice(-rules.averageDays);
  if (days.length === 0) return { pace: 1, approval: null };
  const approval = Math.round(days.reduce((sum, item) => sum + (item.approval as number), 0) / days.length);
  const step = rules.steps.find((item) => approval >= item.from) ?? rules.steps[rules.steps.length - 1];
  const casual = world.meta.difficulty === 'casual' && world.meta.mode !== 'tough';
  return { pace: casual ? Math.max(rules.casualLeast, step.pace) : step.pace, approval };
}

/** The words for a pace that is not normal, or null. */
export function growthSentence(world: TerrainWorld): (Sentence & { slow: boolean }) | null {
  const { pace, approval } = growthPace(world);
  if (approval === null || pace === 1) return null;
  const how = pace > 1 ? 'fast' : pace >= 0.5 ? 'half' : pace >= 0.25 ? 'quarter' : 'stopped';
  return { key: `growth.${how}`, vars: { approval, percent: Math.round(Math.abs(pace - 1) * 100), good: data.growth.steps[1].from }, slow: pace < 1 };
}
