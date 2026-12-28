import type { TFunction } from 'i18next';
import type { CityDate } from '../engine/calendar';
import type { CityWarning } from '../engine/cityWarnings';
import type { Sentence } from '../engine/lotReason';

/** Put a sentence from the engine into words: the names inside it are translated first. */
export function say(t: TFunction, line: Sentence): string {
  const names = Object.fromEntries(Object.entries(line.names ?? {}).map(([name, key]) => [name, t(key)]));
  return t(line.key, { ...line.vars, ...names });
}

/** "Show", or "Show 2 of 5" when the problem stands in several places and each click goes to the next. */
export function showLabel(t: TFunction, warning: CityWarning, step = 0): string {
  const places = warning.spots?.length ?? 0;
  return places > 1 ? t('messages.showNext', { at: (step % places) + 1, n: places }) : t('common.show');
}

/** Ends a text with a full stop, unless it has an end mark already, so another sentence can follow it. */
export function endSentence(text: string): string {
  return /[.!?…]$/.test(text) ? text : `${text}.`;
}

/** "18 February", or "18 Feb" where there is little room. */
export function dateText(t: TFunction, date: CityDate, short = false): string {
  return t('calendar.date', { day: date.dayOfMonth, month: t(`calendar.${short ? 'short' : 'month'}.${date.month}`) });
}
