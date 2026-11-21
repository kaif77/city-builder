import questsData from '../data/quests.json';
import type { TerrainWorld } from './world';

/**
 * Seasonal quests — Phase 12 finishes the shell Phase 8 left (`city-info-feed.md` §2, §20).
 *
 * The lifecycle is Offered → Active → Done / Expired. One quest belongs to each season, and the
 * seasons take turns every `seasonDays` game days. The active quest is the one whose season the
 * city is in; its goal is read from the city every day, and the reward is paid once, on the day it
 * is met. A season that ends without the goal is Expired and its quest never comes back this year.
 */

export interface QuestDef {
  id: string;
  season: string;
  nameKey: string;
  goalKey: string;
  rewardKey: string;
  reward: number;
  goalType: string;
  goalValue: number;
  built: boolean;
}

export const QUESTS = questsData.quests as QuestDef[];
export const QUESTS_ENABLED = questsData.enabled === true;
export const QUEST_SEASON_DAYS = questsData.seasonDays;

export type QuestStatus = 'offered' | 'active' | 'done' | 'expired';

export interface QuestState {
  /** The season the city is in, 0-based, and the last season the engine saw. */
  season: number;
  /** Ids whose reward has been paid. */
  paid: string[];
}

export interface QuestRow extends QuestDef {
  status: QuestStatus;
}

export interface QuestsReport {
  enabled: boolean;
  rows: QuestRow[];
  seasonDays: number;
  /** Days left in the current season. */
  daysLeft: number;
}

export function questsOf(world: TerrainWorld): QuestState {
  if (!world.quests) world.quests = { season: 0, paid: [] };
  return world.quests;
}

/** Which of the four seasons a game day falls in. */
export function seasonIndex(day: number): number {
  const index = Math.floor(Math.max(0, day - 1) / QUEST_SEASON_DAYS) % Math.max(1, QUESTS.length);
  return QUESTS[index]?.season ? index : 0;
}

/** The reading of a quest goal, in the goal's own unit. */
export function questReading(world: TerrainWorld, quest: QuestDef): number {
  switch (quest.goalType) {
    case 'populationAtLeast':
      return world.population;
    case 'jobsAtLeast':
      return world.buildings.reduce((sum, building) => sum + building.jobs, 0);
    case 'homesAtLeast':
      return world.buildings.filter((building) => building.typeId === 'homes' && building.state === 'built').length;
    case 'dayAtLeast':
      return 1;
    default:
      return 0;
  }
}

function goalMet(world: TerrainWorld, quest: QuestDef): boolean {
  const reading = questReading(world, quest);
  return reading >= quest.goalValue;
}

/**
 * One day of quests: move the season if it has turned, and pay the active quest's reward once when
 * its goal is met. Sandbox pays nothing (a Sandbox city has no money to hold), but the quest still
 * counts as done.
 */
export function advanceQuests(world: TerrainWorld, day: number): { paid: QuestDef | null; expired: QuestDef | null } {
  if (!QUESTS_ENABLED) return { paid: null, expired: null };
  const state = questsOf(world);
  const season = seasonIndex(day);
  const quest = QUESTS[season];
  if (!quest) return { paid: null, expired: null };
  let expired: QuestDef | null = null;
  if (state.season !== season) {
    const previous = QUESTS[state.season];
    state.season = season;
    if (previous && !state.paid.includes(previous.id) && !goalMet(world, previous)) expired = previous;
  }
  // The new season may be met on the very day it turns, so the pay check runs on the same call.
  if (state.paid.includes(quest.id) || !goalMet(world, quest)) return { paid: null, expired };
  state.paid.push(quest.id);
  if (world.treasury !== null) world.treasury += quest.reward;
  return { paid: quest, expired };
}

export function questsReport(world: TerrainWorld, day = 1): QuestsReport {
  const state = world.quests;
  const current = seasonIndex(day);
  const rows = QUESTS.map((quest, index) => {
    let status: QuestStatus = 'offered';
    if (state?.paid.includes(quest.id)) status = 'done';
    else if (index === current) status = 'active';
    else if (index < current) status = 'expired';
    return { ...quest, status };
  });
  const daysLeft = QUEST_SEASON_DAYS - ((Math.max(1, day) - 1) % QUEST_SEASON_DAYS);
  return { enabled: QUESTS_ENABLED, rows, seasonDays: QUEST_SEASON_DAYS, daysLeft };
}

/** Load a saved quest block. Junk means "a city that has earned nothing yet". */
export function applySavedQuests(world: TerrainWorld, raw: unknown): void {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    world.quests = null;
    return;
  }
  const entry = raw as Record<string, unknown>;
  const paid = Array.isArray(entry.paid)
    ? (entry.paid as unknown[]).filter(
        (item): item is string => typeof item === 'string' && QUESTS.some((quest) => quest.id === item),
      )
    : [];
  world.quests = {
    season: Number.isFinite(Number(entry.season)) ? Math.max(0, Math.floor(Number(entry.season))) : 0,
    paid: [...new Set(paid)],
  };
}
