import data from '../data/decisions.json';
import type { TerrainWorld } from './world';

/**
 * What an answered question changes in the city besides money and approval (`city-decisions.md`, "What an answer
 * can do"): a flu that is milder, streets the police watch, fewer fires in one place. Kept apart from
 * `decisions.ts`, so the engines that read it do not depend on the questions.
 */
export type EffectKind = 'ill' | 'crimeHomes' | 'crimeShops' | 'crimeIndustry' | 'fireHere' | 'fireAll' | 'joyHere' | 'traffic' | 'seats' | 'riders' | 'waterUse' | 'waterMade';
export interface OptionEffect {
  kind: EffectKind;
  value: number;
}
/** A place the question is about. */
export interface DecisionPlace {
  id: string;
  x: number;
  z: number;
  nameKey: string;
}
const DOES = new Map<string, OptionEffect[]>();
for (const def of data.decisions) for (const option of def.options) if ('does' in option) DOES.set(`${def.id}:${option.id}`, option.does as OptionEffect[]);

/** More seats and more water are good news, as is a happier street; more of anything else is not. */
export const isGoodEffect = ({ kind, value }: OptionEffect): boolean => kind === 'joyHere' || (['seats', 'waterMade', 'riders'].includes(kind) ? value > 1 : value < 1);
export const optionEffects = (id: string, option: string): OptionEffect[] => DOES.get(`${id}:${option}`) ?? [];

function each(world: TerrainWorld, kind: EffectKind, take: (value: number, place: DecisionPlace | undefined) => void): void {
  if (world.meta.mode === 'sandbox') return;
  for (const effect of world.decisions.effects) {
    if (effect.wait > 0 || effect.left <= 0) continue;
    for (const item of optionEffects(effect.id, effect.option)) if (item.kind === kind) take(item.value, effect.place);
  }
}

/** The factor an answer has today; 1 when nobody decided anything about it. */
export function decisionFactor(world: TerrainWorld, kind: EffectKind): number {
  let factor = 1;
  each(world, kind, (value) => (factor *= value));
  return factor;
}

const isNear = (place: DecisionPlace | undefined, item: { x0: number; z0: number; x1: number; z1: number }) =>
  !!place && Math.hypot((item.x0 + item.x1 + 1) / 2 - place.x, (item.z0 + item.z1 + 1) / 2 - place.z) <= data.placeTiles;

export function fireFactor(world: TerrainWorld, building: { x0: number; z0: number; x1: number; z1: number }): number {
  let factor = decisionFactor(world, 'fireAll');
  each(world, 'fireHere', (value, place) => {
    if (isNear(place, building)) factor *= value;
  });
  return factor;
}

/** Approval points for the people beside a park with an event. */
export function joyFor(world: TerrainWorld, building: { x0: number; z0: number; x1: number; z1: number }): number {
  let points = 0;
  each(world, 'joyHere', (value, place) => {
    if (isNear(place, building)) points = Math.max(points, value);
  });
  return points;
}

/** The parks with an event today. */
export const eventParks = (world: TerrainWorld): string[] => {
  const ids: string[] = [];
  each(world, 'joyHere', (_value, place) => void (place && ids.push(place.id)));
  return ids;
};

/** Changes whenever an answer starts or stops working: for everything that is worked out once and kept. */
export const decisionKey = (world: TerrainWorld): string =>
  world.decisions.effects.map((effect) => (effect.wait > 0 || effect.left <= 0 ? '' : `${effect.id}:${effect.option}${effect.place?.id ?? ''}`)).join();
