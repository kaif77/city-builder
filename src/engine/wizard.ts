import balance from '../data/balance.json';
import mapsData from '../data/maps.json';
import modesData from '../data/modes.json';
import stylesData from '../data/styles.json';
import type { DifficultyId, ModeId } from './world';
import type { CustomMap } from './mapEditor';
import { CHALLENGES, CAMPAIGNS, DAILY, dailyDef, scenarioById, stagesOf, type ScenarioDef } from './scenarios';

export type WizardStep = 1 | 2 | 3;
/** The wizard's three tabs (game-modes.md §5): free play, campaigns, challenges. */
export type WizardTab = 'free' | 'scenarios' | 'challenges';

/** What the player picked on the Scenarios or Challenges tab. */
export interface ScenarioChoice {
  id: string;
  kind: 'campaign' | 'challenge';
}

export interface ModeDef {
  id: ModeId;
  labelKey: string;
  descKey: string;
  startMoney: number | null;
  /** One build-price multiplier shared by terrain tools and roads (owner decision 2026-11-15). */
  buildCostMult: number;
  unlockAll: boolean;
  /**
   * Months of low approval before the city is taken over (`game-modes.md`): 12 in Classic, 6 in
   * Tough, null in Sandbox. Data only until Phase 12/14 builds the ending; money never reads it
   * (P-5.8's ladder warns and blocks, and that is all money may do).
   */
  failureMonths?: number | null;
}

export interface NewCityConfig {
  mapId: string;
  size: number;
  cityName: string;
  styleId: string;
  mode: ModeId;
  difficulty: DifficultyId;
  startYear: number;
  /** False when the city starts without builder teams (builder-teams.md §9). */
  builders?: boolean;
  /** Set when the city starts a campaign or challenge; absent in free play. */
  scenario?: ScenarioChoice;
  /** The Daily Challenge's UTC date, when that is what is being started. */
  dailyDate?: string;
  /** A player-made map the city starts on (map-editor.md §7); `mapId` is its id too. */
  customMap?: CustomMap;
  /** The library card's picture, so the loading screen can show what is being built. */
  customThumbnail?: string;
}

export interface WizardState extends NewCityConfig {
  step: WizardStep;
  tab: WizardTab;
}

export const MODES = modesData as Record<ModeId, ModeDef>;
export const DIFFICULTIES: DifficultyId[] = ['casual', 'advanced'];
export const START_YEAR_MIN = 1900;
export const START_YEAR_MAX = 2000;
export const NAME_MAX = 32;
export const DEFAULT_STYLE_ID = 'american-hometown';
export const DIFFICULTY_KEYS: Record<DifficultyId, string> = {
  casual: 'difficulty.casual',
  advanced: 'difficulty.advanced',
};

export interface MapSummary {
  id: string;
  sizes: number[];
  seed: number;
  /** Scenario that must be finished first (Scenarios only); none of the v1 maps are locked. */
  lockedBy?: string;
}

export const MAP_SUMMARIES: MapSummary[] = (mapsData.maps as MapSummary[]).map((map) => ({
  id: map.id,
  sizes: map.sizes,
  seed: map.seed,
  lockedBy: map.lockedBy,
}));

/** Why a map cannot be picked, or null when it can. */
export function mapLock(map: MapSummary | undefined): ValidationResult | null {
  if (!map) return { ok: false, reasonKey: 'msg.wizard.mapMissing' };
  if (map.lockedBy) return { ok: false, reasonKey: 'msg.lock.scenario', vars: { scenario: map.lockedBy } };
  return null;
}

interface StyleSummary {
  id: string;
  nameKey: string;
  descKey: string;
}

export const STYLE_OPTIONS = (stylesData.styles as StyleSummary[]).map((style) => ({
  id: style.id,
  nameKey: style.nameKey,
  descKey: style.descKey,
}));

const NAME_PREFIXES = [
  'wizard.cityName.prefix.0',
  'wizard.cityName.prefix.1',
  'wizard.cityName.prefix.2',
  'wizard.cityName.prefix.3',
  'wizard.cityName.prefix.4',
  'wizard.cityName.prefix.5',
];

const NAME_SUFFIXES = [
  'wizard.cityName.suffix.0',
  'wizard.cityName.suffix.1',
  'wizard.cityName.suffix.2',
  'wizard.cityName.suffix.3',
  'wizard.cityName.suffix.4',
  'wizard.cityName.suffix.5',
];

export function nameKeysForMap(mapId: string): { prefixKey: string; suffixKey: string } {
  const map = MAP_SUMMARIES.find((item) => item.id === mapId) ?? MAP_SUMMARIES[0];
  const seed = map?.seed ?? 1;
  return {
    prefixKey: NAME_PREFIXES[seed % NAME_PREFIXES.length],
    suffixKey: NAME_SUFFIXES[Math.floor(seed / 7) % NAME_SUFFIXES.length],
  };
}

/** Default city name as an i18n key pair; the wizard joins the two translated parts. */
export function defaultNameKeys(mapId: string): { prefixKey: string; suffixKey: string } {
  return nameKeysForMap(mapId);
}

export function sizeOptions(mapId: string): number[] {
  return MAP_SUMMARIES.find((map) => map.id === mapId)?.sizes ?? [balance.game.defaultMapSize];
}

export function defaultSize(mapId: string): number {
  return sizeOptions(mapId)[0] ?? balance.game.defaultMapSize;
}

export function clampStartYear(year: number): number {
  if (!Number.isFinite(year)) return balance.game.startYear;
  return Math.min(START_YEAR_MAX, Math.max(START_YEAR_MIN, Math.round(year)));
}

export function defaultWizardState(mapId = MAP_SUMMARIES[0]?.id ?? 'green-valley'): WizardState {
  return {
    step: 1,
    tab: 'free',
    mapId,
    size: defaultSize(mapId),
    cityName: '',
    styleId: DEFAULT_STYLE_ID,
    mode: 'classic',
    difficulty: 'casual',
    startYear: balance.game.startYear,
  };
}

/** Everything the pickers draw: campaigns and challenges with their own covers and money. */
export function scenarioChoices(): { campaigns: ScenarioDef[]; challenges: ScenarioDef[] } {
  return { campaigns: CAMPAIGNS, challenges: CHALLENGES };
}

/** Switch tabs. Picking a scenario fixes the map, the size and the money. */
export function setTab(state: WizardState, tab: WizardTab): WizardState {
  const next: WizardState = { ...state, tab, step: 1 };
  if (tab === 'free') {
    const free: WizardState = { ...next };
    delete free.scenario;
    delete free.dailyDate;
    return { ...free, mode: state.mode === 'scenario' ? 'classic' : state.mode };
  }
  return next;
}

/** Choose a campaign or challenge. Its map, size, money and difficulty come from its data. */
export function selectScenario(state: WizardState, def: ScenarioDef): WizardState {
  const size = def.size;
  return {
    ...state,
    scenario: { id: def.id, kind: def.kind === 'challenge' ? 'challenge' : 'campaign' },
    dailyDate: undefined,
    mode: 'scenario',
    mapId: def.mapId,
    size,
    difficulty: def.difficultyDefault ?? 'casual',
  };
}

/** Choose today's Daily Challenge. */
export function selectDaily(state: WizardState, date: string): WizardState {
  const def = dailyDef();
  return {
    ...state,
    scenario: undefined,
    dailyDate: date,
    mode: 'scenario',
    mapId: def.mapId,
    size: def.size,
    difficulty: 'casual',
  };
}

/**
 * The one mode switch the game allows (game-modes.md §21): Classic → Sandbox, one way, confirmed.
 * Sandbox → Classic is refused with the spec's own message, and so is every other combination.
 */
export function canSwitchMode(from: ModeId, to: ModeId): ValidationResult {
  if (from === to) return { ok: true };
  if (from !== 'sandbox' && to === 'sandbox') return { ok: true };
  return { ok: false, reasonKey: 'msg.modes.noDowngrade' };
}

/** The money the summary shows: a scenario's own purse, or the mode's. */
export function startMoneyOf(state: WizardState): number | null {
  if (state.dailyDate) return DAILY.startMoney;
  if (state.scenario) return scenarioById(state.scenario.id)?.startMoney ?? startMoneyForMode(state.mode);
  // Free play still adds the map's hard-map bonus (maps-new-city aspect 8). A scenario brings its own
  // purse and replaces it the moment it starts, so only this branch reads the bonus.
  const base = startMoneyForMode(state.mode);
  if (base === null) return null;
  const map = (mapsData.maps as Array<{ id: string; startBonus?: number }>).find((item) => item.id === state.mapId);
  return Math.round(base * (1 + Math.max(0, map?.startBonus ?? 0)));
}

export interface ValidationResult {
  ok: boolean;
  reasonKey?: string;
  vars?: Record<string, string | number>;
}

export function validateCityName(name: string): ValidationResult {
  const trimmed = name.trim();
  if (trimmed.length === 0) return { ok: false, reasonKey: 'msg.city.nameEmpty' };
  if ([...trimmed].length > NAME_MAX) {
    return { ok: false, reasonKey: 'msg.city.nameLong', vars: { max: NAME_MAX } };
  }
  return { ok: true };
}

export function validateSize(mapId: string, size: number): ValidationResult {
  return sizeOptions(mapId).includes(size)
    ? { ok: true }
    : { ok: false, reasonKey: 'msg.wizard.sizeNotOffered' };
}

/** The sizes a wizard state offers: a custom map offers exactly its own. */
export function sizesOf(state: Pick<WizardState, 'mapId' | 'customMap'>): number[] {
  return state.customMap ? [state.customMap.size] : sizeOptions(state.mapId);
}

/** Pick a player-made map; its size is the map's own and cannot be chosen again. */
export function setCustomMap(state: WizardState, map: CustomMap, thumbnail = ''): WizardState {
  return { ...state, mapId: map.id, customMap: map, customThumbnail: thumbnail, size: map.size };
}

export function startMoneyForMode(mode: ModeId): number | null {
  return MODES[mode]?.startMoney ?? null;
}

export function modeIsFree(mode: ModeId): boolean {
  return MODES[mode]?.buildCostMult === 0;
}

export function modeUnlocksAll(mode: ModeId): boolean {
  return MODES[mode]?.unlockAll ?? false;
}

export function storageHasRoom(estimate?: { usage?: number; quota?: number } | null): boolean {
  if (!estimate || !estimate.quota || estimate.quota <= 0) return true;
  const usage = estimate.usage ?? 0;
  return usage < estimate.quota * 0.99;
}

export async function browserStorageHasRoom(): Promise<boolean> {
  try {
    const storage = navigator.storage;
    if (!storage?.estimate) return true;
    return storageHasRoom(await storage.estimate());
  } catch {
    return true;
  }
}

/** Wizard lifecycle: Closed → Map → City → Start → Loading → Playing / back to Map on error. */
export interface StepResult {
  state: WizardState;
  errorKey?: string;
  errorVars?: Record<string, string | number>;
}

export function nextStep(state: WizardState, maps: MapSummary[] = MAP_SUMMARIES): StepResult {
  if (state.step === 1) {
    if (state.customMap) return { state: { ...state, step: 2, size: state.customMap.size } };
    const lock = mapLock(maps.find((map) => map.id === state.mapId));
    if (lock) return { state, errorKey: lock.reasonKey, errorVars: lock.vars };
    const size = sizeOptions(state.mapId).includes(state.size) ? state.size : defaultSize(state.mapId);
    return { state: { ...state, step: 2, size } };
  }
  if (state.step === 2) {
    const name = validateCityName(state.cityName);
    if (!name.ok) return { state, errorKey: name.reasonKey, errorVars: name.vars };
    const size = state.customMap
      ? state.size === state.customMap.size
        ? ({ ok: true } as const)
        : ({ ok: false, reasonKey: 'msg.wizard.sizeNotOffered' } as const)
      : validateSize(state.mapId, state.size);
    if (!size.ok) return { state, errorKey: size.reasonKey };
    return { state: { ...state, step: 3, startYear: clampStartYear(state.startYear) } };
  }
  return { state };
}

export function previousStep(state: WizardState): WizardState {
  if (state.step === 1) return state;
  return { ...state, step: (state.step - 1) as WizardStep };
}

export function setMap(state: WizardState, mapId: string): WizardState {
  return { ...state, mapId, size: defaultSize(mapId), customMap: undefined, customThumbnail: undefined };
}

export function toNewCityConfig(state: WizardState): NewCityConfig {
  return {
    mapId: state.mapId,
    size: state.size,
    cityName: state.cityName.trim(),
    styleId: state.styleId,
    mode: state.mode,
    difficulty: state.difficulty,
    startYear: clampStartYear(state.startYear),
    ...(state.builders === false ? { builders: false } : {}),
    ...(state.scenario ? { scenario: state.scenario } : {}),
    ...(state.dailyDate ? { dailyDate: state.dailyDate } : {}),
    ...(state.customMap ? { customMap: state.customMap } : {}),
    ...(state.customThumbnail ? { customThumbnail: state.customThumbnail } : {}),
  };
}

/** The scenario's stage list, for the wizard's summary (one line per stage). */
export function scenarioStageCount(id: string): number {
  const def = scenarioById(id);
  return def ? stagesOf(def).length : 0;
}
