import type { BuildersState } from '../engine/buildersState';
import type { AnimalsState } from '../engine/animals';
import type { SurprisesState } from '../engine/surprises';
import type { DecisionState } from '../engine/decisions';
import type { WearState } from '../engine/wear';
import savesConfig from '../data/saves.json';
import { createClock, type ClockState } from '../engine/clock';
import type { SavedRoadNetwork } from '../engine/roadGraph';
import type { SavedEconomy } from '../engine/budget';
import type { SavedCrime } from '../engine/crime';
import type { SavedFires } from '../engine/fire';
import type { SavedHealth } from '../engine/health';
import type { SavedEducation } from '../engine/education';
import type { SavedDeathcare } from '../engine/deathcare';
import { defaultCredit } from '../engine/loans';
import type { ChronicleState } from '../engine/chronicle';
import type { FeedState } from '../engine/feed';
import type { Demand } from '../engine/buildings';
import type { NeedRecord } from '../engine/cityNeeds';
import type { WeatherState } from '../engine/weather';
import type { TourismState } from '../engine/tourism';
import { seedProgression, type ProgressionState } from '../engine/progression';
import { defaultPolicies } from '../engine/policies';
import type { IndustryState } from '../engine/industry';
import type { TownsState, TradeState } from '../engine/region';
import type { SavedDisasters } from '../engine/disasters';
import type { TransitState } from '../engine/transit';
import type { TrafficControl } from '../engine/trafficControl';
import type { ScenarioState } from '../engine/scenarios';
import type { QuestState } from '../engine/quests';
import type { SavedDistricts } from '../engine/districts';
import type { DifficultyId, WorldEnding } from '../engine/world';
import budgetConfig from '../data/budget.json';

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
  /** The city's look (Phase 14 round trip; absent in saves before it). */
  styleId?: string;
  /** The scenario difficulty (Phase 14; absent in free-play saves before it). */
  difficulty?: DifficultyId;
  /** The year the city starts in (Phase 14; absent before it). */
  startYear?: number;
  /** Days of the calendar before Day 1 (seasons-weather §22; absent in cities that began on 1 January). */
  calendarOffset?: number;
}

/**
 * Save version 24: the city's own ground (saves.md §10). Before it the block held only `seed` and a
 * loaded city got its terrain regenerated, which silently lost every terraforming stroke. The arrays
 * are base64 of 16-bit heights (corners), 8-bit ground types and 16-bit water levels (cells); see
 * `bytes.ts`. `trees` packs the trees still standing, because roads and buildings remove them.
 */
export interface SavedWorld {
  seed: number;
  heights?: string;
  types?: string;
  water?: string;
  start?: { x: number; z: number };
  trees?: { cells: string; look: string };
  scenery?: unknown[];
  /** A player-made map's arrays travel inside the city save (map-editor.md §10, Phase 14B). */
  customMap?: unknown;
}

/** Save version 24: a city that was voted out. Null while the city is playing. */
export type SavedEnding = WorldEnding;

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

/** Save version 9: the service buildings (Phase 6): schools, clinics, stations, cemeteries, parks. */
export type SavedServices = unknown[];

/** Save version 10: the crime grid (Phase 6, P-6.4). `null` when the city has no grid yet. */
export type SavedCrimeGrid = SavedCrime | null;

/** Save version 11: the fires burning and the burnt footprints (Phase 6, P-6.5). */
export type SavedFireBlock = SavedFires | null;

/** Save version 12: who is ill in which building (Phase 6, P-6.6). */
export type SavedHealthBlock = SavedHealth | null;

/** Save version 13: every home's pupils, their terms and their graduates (Phase 6, P-6.7). */
export type SavedEducationBlock = SavedEducation | null;

/** Save version 14: the bodies waiting at each home and the fractional deaths carried (P-6.8). */
export type SavedDeathcareBlock = SavedDeathcare | null;

/** Save version 15: the city's stage and everything it has unlocked (Phase 7, P-7.4). */
export type SavedProgression = ProgressionState;

/** Save version 15: the city's short history and the day it was last compared with (P-7.5). */
export type SavedChronicle = ChronicleState;

/** Save version 16: the last 100 feed posts, their cooldowns and the read marker (Phase 8). */
export type SavedFeed = FeedState;

/** Save version 17: industry chains and the warehouse (Phase 9, P-9.1). */
export type SavedIndustry = IndustryState | null;

/**
 * Save version 17: the trade ledger and the player's contracts (Phase 9, P-9.3).
 * Version 18 narrows it to `contracts` and `outfallNoticed`; the migration drops the never-written
 * `balance` and `lastDay`, so a version 17 file still loads.
 */
export type SavedTrade = TradeState | null;

/** Save version 17: the neighbour towns, their scores and the deals (Phase 9, P-9.4). */
export type SavedTowns = TownsState | null;

/** Save version 19: the disasters running, wrecked street tiles, flooded homes (Phase 10). */
export type SavedDisasterBlock = SavedDisasters | null;

/** Save version 20: the bus stops and bus lines (Phase 11, P-11.4). */
export type SavedTransit = TransitState | null;

/** Save version 20: signals, stop signs, give-way signs and no-left-turns (P-11.3). */
export type SavedTrafficControls = TrafficControl[] | null;

/** Save version 21: the campaign, challenge or daily the city is playing (Phase 12). */
export type SavedScenario = ScenarioState | null;

/** Save version 21: the quest season and the rewards already paid (Phase 12, P-12.7). */
export type SavedQuests = QuestState | null;

/** Save version 22: the named districts and the cell each belongs to (Phase 13, P-13.2). */
export type SavedDistrictBlock = SavedDistricts | null;

/** Save version 23: the tile-grid props, painted ground and landmark cards (Phase 13B). */
export type SavedDecorBlock = unknown[] | null;
export type SavedSurfaceBlock = { res: number; cells: number[] } | null;
export type SavedLandmarkBlock = unknown[] | null;
/** Save version 23: the district manager and the catalogue's seen list (Phase 13B). */
export type SavedManagerBlock = unknown | null;

/** Save version 8: the money block gains the tax rates, funding and warning stage (Phase 5). */
export interface SavedBudget {
  treasury: number;
  economy: SavedEconomy;
}

/** Kept in the file shape for saves written before P-5.5; the live loans live in the economy block. */
export type LegacyLoans = unknown[];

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
  services: SavedServices;
  crime: SavedCrimeGrid;
  fires: SavedFireBlock;
  health: SavedHealthBlock;
  education: SavedEducationBlock;
  deathcare: SavedDeathcareBlock;
  progression: SavedProgression;
  chronicle: SavedChronicle;
  feed: SavedFeed;
  industry: SavedIndustry;
  trade: SavedTrade;
  towns: SavedTowns;
  disasters: SavedDisasterBlock;
  transit: SavedTransit;
  trafficControls: SavedTrafficControls;
  scenario: SavedScenario;
  quests: SavedQuests;
  districts: SavedDistrictBlock;
  decor: SavedDecorBlock;
  surfaces: SavedSurfaceBlock;
  landmarks: SavedLandmarkBlock;
  manager: SavedManagerBlock;
  catalogueSeen: string[];
  /** Parking counts per building (P-11.2); the cars themselves are redrawn from the flows. */
  parkedCars: Record<string, number>;
  budget: SavedBudget;
  loans: unknown[];
  time: ClockState;
  ending: SavedEnding | null;
  /** Save version 26: the season, the weather, its clock and the climate (seasons-weather §10). */
  weather: WeatherState | null;
  /** Save version 27: the attractiveness, the visitor days and the module switch (tourism §10). */
  tourism: TourismState | null;
  /** The run of low-approval months the failure ladder has counted (game-modes.md §19). */
  approvalRun: number;
  /** The demand bars as they stood; null or missing starts them from the formula (play-test 20k). */
  demandNow?: Demand | null;
  /** What people have been missing and for how long (city-needs.md); missing starts every need at its first step. */
  needs?: NeedRecord[];
  /** Days counted by growing-care.md; missing starts the count today. */
  careDays?: number;
  /** Automatic repair (utility-wear.md); missing means off. Each plant keeps its own `wear`. */
  wear?: WearState;
  /** City decisions (city-decisions.md); missing starts with none. */
  decisions?: DecisionState;
  /** The city cat and the goat (cat-and-goat.md); missing starts without a name. */
  animals?: AnimalsState;
  /** Running jokes (surprises.md); missing starts them. */
  surprises?: SurprisesState;
  /** Builder teams (builder-teams.md); missing starts them, with every site already begun left to finish. */
  builders?: BuildersState;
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
    services: [],
    crime: null,
    fires: null,
    health: null,
    education: null,
    deathcare: null,
    progression: seedProgression(0, overrides.mode === 'scenario' ? 'classic' : (overrides.mode ?? 'classic')),
    chronicle: { entries: [], snapshot: null },
    feed: { posts: [], lastDay: {}, lastReadId: null, verbosity: 'chatty', nextId: 1 },
    weather: null,
    tourism: null,
    industry: null,
    trade: null,
    towns: null,
    disasters: null,
    transit: null,
    trafficControls: null,
    scenario: null,
    quests: null,
    districts: null,
    decor: null,
    surfaces: null,
    landmarks: null,
    manager: null,
    catalogueSeen: [],
    parkedCars: {},
    budget: {
      treasury: overrides.money ?? 100000,
      economy: {
        taxRates: {
          homes: budgetConfig.taxes.defaultRate,
          shops: budgetConfig.taxes.defaultRate,
          offices: budgetConfig.taxes.defaultRate,
          industry: budgetConfig.taxes.defaultRate,
        },
        funding: {},
        loans: [],
        credit: defaultCredit(),
        policies: defaultPolicies(),
        history: [],
        warning: 'none',
        warningDays: 0,
      },
    },
    // Kept empty for older save files; the live list is `budget.economy.loans` since P-5.5.
    loans: [],
    time: createClock(),
    ending: null,
    approvalRun: 0,
    preferences: { language: overrides.language ?? 'en' },
  };
}
