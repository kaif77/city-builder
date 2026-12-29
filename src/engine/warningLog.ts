import messages from '../data/messages.json';
import type { CityWarning, WarningId } from './cityWarnings';

/**
 * What the news panel sorts into "Needs you now" and "Fixed today" (owner design 2026-12-28, "City talk").
 * Only a real fix moves a problem over: closing its message does not, and a problem that comes back leaves
 * "Fixed today" again.
 */
export interface WarningLog {
  /** Each problem that stands now, with the game hour it began. */
  open: { warning: CityWarning; since: number }[];
  fixed: { warning: CityWarning; at: number }[];
}

export const emptyWarningLog = (): WarningLog => ({ open: [], fixed: [] });

/** A forecast that came true, or a full road that is only a little better, is not solved. */
const SAME_PROBLEM: Partial<Record<WarningId, WarningId[]>> = {
  roadFilling: ['roadNearFull'],
  roadNearFull: ['roadFilling'],
  coldTomorrow: ['noPower'],
};

/** `warnings` comes worst first; within that order the problem that has lasted longest stays ahead of its equals. */
export function stepWarningLog(log: WarningLog, warnings: readonly CityWarning[], hour: number): WarningLog {
  const now = new Set<WarningId>(warnings.map((item) => item.id));
  const since = new Map(log.open.map((item) => [item.warning.id, item.since]));
  const turnedInto = (id: WarningId): boolean => (SAME_PROBLEM[id] ?? []).some((other) => now.has(other));
  const gone = log.open.filter((item) => !now.has(item.warning.id) && !turnedInto(item.warning.id)).map((item) => ({ warning: item.warning, at: hour }));
  const justFixed = new Set(gone.map((item) => item.warning.id));
  const kept = log.fixed.filter((item) => hour - item.at < messages.fixedStaysHours && !now.has(item.warning.id) && !justFixed.has(item.warning.id));
  return {
    open: warnings.map((warning) => ({ warning, since: since.get(warning.id) ?? hour })),
    fixed: [...gone, ...kept],
  };
}

/** A warning about a building or a spot of road stands there (building-signs.md §2); what people ask for is about the whole city. */
export const standsOnMap = (warning: CityWarning): boolean => warning.spot !== null && !warning.id.startsWith('need');

/** The warnings to show on the map: not the ones the player closed a short while ago. */
export function warningsOnMap(warnings: readonly CityWarning[], closedUntil: Partial<Record<WarningId, number>>, hour: number, most: number): { shown: CityWarning[]; more: number } {
  const due = warnings.filter((item) => hour >= (closedUntil[item.id] ?? 0));
  return { shown: due.slice(0, most), more: Math.max(0, due.length - most) };
}

/** How long a pop-up stays: a text too long to read in the short time gets the long one. */
export function popupSeconds(text: string): number {
  return text.length > messages.popupLongFromLetters ? messages.popupLongSeconds : messages.popupSeconds;
}

export interface NewsCards {
  /** Real milliseconds each card has been readable. */
  read: Record<string, number>;
  done: Set<string>;
}

/** One tick of the news cards: the first few that have not had their time yet; the rest wait their turn. */
export function stepNewsCards(state: NewsCards, ids: readonly string[], ms: number): { state: NewsCards; shown: string[] } {
  const waiting = ids.filter((id) => !state.done.has(id));
  const read = { ...state.read };
  const done = new Set(state.done);
  for (const id of waiting.slice(0, messages.newsCardsShown)) {
    read[id] = (read[id] ?? 0) + ms;
    if (read[id] >= messages.newsCardSeconds * 1000) done.add(id);
  }
  return { state: { read, done }, shown: ids.filter((id) => !done.has(id)).slice(0, messages.newsCardsShown) };
}
