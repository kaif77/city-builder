import type { i18n as I18n } from 'i18next';
import animals from './locales/late/animals.json';
import decision from './locales/late/decisions.json';
import fun from './locales/late/fun.json';
import signs from './locales/late/signs.json';
import living from './locales/late/living.json';
import surprises from './locales/late/surprises.json';
import tour from './locales/late/tour.json';

/** English texts the first screen does not need. They load right after it, so the main language file stays small. */
export function addLateTexts(i18n: I18n): void {
  if (!i18n.exists('fun.crew.poke.1')) i18n.addResourceBundle('en', 'translation', { ...fun, ...animals, ...surprises, ...signs, ...living, ...tour, decision }, true, false);
}
