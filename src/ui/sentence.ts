import type { TFunction } from 'i18next';
import type { Sentence } from '../engine/lotReason';

/** Put a sentence from the engine into words: the names inside it are translated first. */
export function say(t: TFunction, line: Sentence): string {
  const names = Object.fromEntries(Object.entries(line.names ?? {}).map(([name, key]) => [name, t(key)]));
  return t(line.key, { ...line.vars, ...names });
}
