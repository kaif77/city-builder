import questsData from '../data/quests.json';
import type { TerrainWorld } from './world';

/**
 * Quests: seasonal goals with small rewards (`city-info-feed.md` §2 and §20) — Phase 8.
 *
 * **This piece builds the shell only** (owner answer 2026-11-18: a greyed-out shell): the panel,
 * the data shape and the lifecycle the later engine must follow. The engine that offers, tracks,
 * completes and expires a quest belongs to Phase 12, so `enabled` is false and every row is marked
 * `built: false`. Nothing here reads the world or changes it.
 */

export interface QuestDef {
  id: string;
  season: string;
  nameKey: string;
  goalKey: string;
  rewardKey: string;
  /** The reward's size, in Coins. */
  reward: number;
  /** False until Phase 12 builds the engine that can run it. */
  built: boolean;
}

export const QUESTS = questsData.quests as QuestDef[];
export const QUESTS_ENABLED = questsData.enabled === true;
export const QUEST_SEASON_DAYS = questsData.seasonDays;

/** `Offered → Active → Done/Expired` (spec §20). The shell has no state yet, only the shape. */
export type QuestStatus = 'offered' | 'active' | 'done' | 'expired';

export interface QuestRow extends QuestDef {
  status: QuestStatus;
}

export interface QuestsReport {
  /** False while the engine is unbuilt: the panel greys every row and says why. */
  enabled: boolean;
  rows: QuestRow[];
  seasonDays: number;
}

/** What the panel draws. A shell: every row is offered and no reward can be claimed. */
export function questsReport(_world?: TerrainWorld): QuestsReport {
  return {
    enabled: QUESTS_ENABLED,
    rows: QUESTS.map((quest) => ({ ...quest, status: 'offered' as QuestStatus })),
    seasonDays: QUEST_SEASON_DAYS,
  };
}
