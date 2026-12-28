import type { PostProcessorModule } from 'i18next';

/**
 * "1 floors" → "1 floor". Most counting messages are one English sentence with the number dropped in,
 * so the noun after a bare 1 is put right here, once, instead of in seventy message pairs. Messages
 * that need a different sentence for one thing use i18next's own `_one` / `_other` keys.
 */
const ONE: Record<string, string> = {
  people: 'person',
  children: 'child',
  cities: 'city',
  buses: 'bus',
  factories: 'factory',
  policies: 'policy',
};
const COUNTED = [
  'tiles', 'days', 'residents', 'cells', 'buildings', 'homes', 'places', 'points', 'jobs', 'floors', 'loans',
  'parks', 'visitors', 'ruins', 'minutes', 'pieces', 'pylons', 'streets', 'years', 'spaces', 'riders', 'months',
  'saves', 'letters', 'stages', 'roads', 'lanes', 'trees', 'tonnes', 'pupils', 'plots', 'likes', 'reposts',
  'advisors', 'signals', 'landmarks', 'cards', 'stops', 'lots', 'cars', 'trips', 'hours', 'seats', 'metres',
  'shops', 'offices', 'plants',
];
for (const noun of COUNTED) ONE[noun] = noun.slice(0, -1);

/** A lone 1: not the end of 21, 0.1, 1,001 or −1. */
const LONE_ONE = new RegExp(`(?<![\\d.,:/×-])1 (${Object.keys(ONE).join('|')})\\b`, 'g');

export function oneThing(text: string): string {
  return text.includes('1 ') ? text.replace(LONE_ONE, (_, noun: string) => `1 ${ONE[noun]}`) : text;
}

export const oneThingPlugin: PostProcessorModule = {
  type: 'postProcessor',
  name: 'oneThing',
  process: (value: string, _key, _options, translator: { language?: string }) =>
    typeof value === 'string' && (translator?.language ?? 'en').startsWith('en') ? oneThing(value) : value,
};
