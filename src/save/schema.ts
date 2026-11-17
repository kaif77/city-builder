import savesConfig from '../data/saves.json';
import { createClock, type ClockState } from '../engine/clock';
import type { SavedRoadNetwork } from '../engine/roadGraph';

export const CURRENT_SAVE_VERSION = savesConfig.currentVersion;
export const GAME_VERSION = savesConfig.gameVersion;

export type GameMode = 'sandbox' | 'classic' | 'tough' | 'scenario';

export interface SaveMeta {
  id: string;
  name: string;
  mode: GameMode;
  mapId: string;
  mapSize: number;
  residents: number;
  money: number;
  day: number;
  lastSaved: string;
}

export interface SavedWorld {
  seed: number;
}

/** Save version 2: the road graph (nodes + edges). Version 1 had only a flat tile list. */
export type SavedRoads = SavedRoadNetwork;

export interface SavedZones {
  tiles: number[];
}

/**
 * Save version 5: grown buildings. A building is its rectangle plus its state — the cells it
 * occupies and the zone it belongs to are worked out again on load.
 */
export type SavedBuildings = unknown[];

/** Save version 7: the utility buildings and the power lines (Phase 4). */
export type SavedUtilities = unknown[];
export type SavedPowerLines = unknown[];

export interface SaveData {
  saveVersion: number;
  gameVersion: string;
  meta: SaveMeta;
  world: SavedWorld;
  roads: SavedRoads;
  zones: SavedZones;
  buildings: SavedBuildings;
  utilities: SavedUtilities;
  powerLines: SavedPowerLines;
  budget: { treasury: number };
  loans: unknown[];
  time: ClockState;
  preferences: { language: string };
}

export interface NewSaveOverrides {
  id?: string;
  name?: string;
  mode?: GameMode;
  mapId?: string;
  mapSize?: number;
  money?: number;
  now?: string;
  language?: string;
}

export function createSave(overrides: NewSaveOverrides = {}): SaveData {
  return {
    saveVersion: CURRENT_SAVE_VERSION,
    gameVersion: GAME_VERSION,
    meta: {
      id: overrides.id ?? 'city-new',
      name: overrides.name ?? 'New City',
      mode: overrides.mode ?? 'classic',
      mapId: overrides.mapId ?? 'green-valley',
      mapSize: overrides.mapSize ?? 128,
      residents: 0,
      money: overrides.money ?? 100000,
      day: 1,
      lastSaved: overrides.now ?? new Date(0).toISOString(),
    },
    world: { seed: 12345 },
    roads: { nodes: [], edges: [], nextNode: 1, nextEdge: 1 },
    zones: { tiles: [] },
    buildings: [],
    utilities: [],
    powerLines: [],
    budget: { treasury: overrides.money ?? 100000 },
    loans: [],
    time: createClock(),
    preferences: { language: overrides.language ?? 'en' },
  };
}
