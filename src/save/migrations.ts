import { createClock } from '../engine/clock';
import roadsConfig from '../data/roads.json';
import budgetConfig from '../data/budget.json';
import { defaultCredit } from '../engine/loans';
import { seedProgression } from '../engine/progression';
import { defaultPolicies } from '../engine/policies';
import { CURRENT_SAVE_VERSION } from './schema';

export type RawSave = Record<string, unknown>;

export class SaveError extends Error {
  constructor(public readonly messageKey: string) {
    super(messageKey);
    this.name = 'SaveError';
  }
}

/**
 * One migration per version step: key N upgrades a save from N to N+1.
 * Saves work on a clone, so a failed migration never overwrites the original.
 */
export const migrations: Record<number, (save: RawSave) => RawSave> = {
  0: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 1;
    if (!next.time) next.time = createClock();
    if (!next.preferences) next.preferences = { language: 'en' };
    if (!next.meta || typeof next.meta !== 'object') {
      next.meta = {
        id: 'migrated-city',
        name: 'Migrated City',
        mode: 'classic',
        mapId: 'green-valley',
        mapSize: 128,
        residents: 0,
        money: 0,
        day: 1,
        lastSaved: new Date(0).toISOString(),
      };
    }
    return next;
  },
  // 1 -> 2: roads become a graph. An old flat tile list turns into one short street per tile.
  1: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 2;
    const old = (next.roads ?? {}) as { tiles?: unknown; nodes?: unknown };
    if (Array.isArray(old.nodes)) return next;
    const size = typeof (next.meta as { mapSize?: unknown } | undefined)?.mapSize === 'number'
      ? ((next.meta as { mapSize: number }).mapSize)
      : 128;
    const cell = roadsConfig.cellMeters;
    const nodes = new Map<string, { id: string; x: number; y: number; z: number }>();
    const edges: Array<Record<string, unknown>> = [];
    let nextNode = 1;
    let nextEdge = 1;
    const nodeAt = (x: number, z: number) => {
      const key = `${x},${z}`;
      let node = nodes.get(key);
      if (!node) {
        node = { id: `n${nextNode}`, x, y: 0, z };
        nextNode += 1;
        nodes.set(key, node);
      }
      return node;
    };
    const tiles = Array.isArray(old.tiles) ? (old.tiles as unknown[]) : [];
    for (const tile of tiles) {
      if (typeof tile !== 'number' || !Number.isInteger(tile) || tile < 0 || tile >= size * size) continue;
      const x = tile % size;
      const z = Math.floor(tile / size);
      const from = nodeAt(x * cell, z * cell + cell / 2);
      const to = nodeAt(x * cell + cell, z * cell + cell / 2);
      edges.push({
        id: `e${nextEdge}`,
        from: from.id,
        to: to.id,
        typeId: roadsConfig.defaultType,
        curve: null,
        profile: 'follow',
        levels: [],
        surface: 'asphalt',
        sideL: 'auto',
        sideR: 'auto',
        builtDay: 1,
      });
      nextEdge += 1;
    }
    next.roads = { nodes: [...nodes.values()], edges, nextNode, nextEdge };
    return next;
  },
  // 3 -> 4: structures (step C-2.4). Every edge gains `structure: null`; piers and portals are
  // derived from the shape, so nothing else is stored.
  3: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 4;
    const roads = (next.roads ?? {}) as { edges?: unknown };
    if (Array.isArray(roads.edges)) {
      next.roads = {
        ...(next.roads as object),
        edges: (roads.edges as Array<Record<string, unknown>>).map((edge) =>
          edge && typeof edge === 'object' && edge.structure === undefined ? { ...edge, structure: null } : edge,
        ),
      };
    }
    return next;
  },
  // 4 -> 5: grown buildings (step P-3.4). The `buildings` list already existed in the shape but
  // was always empty; this migration makes sure a save without it loads as a city with no
  // buildings instead of failing the shape check.
  4: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 5;
    if (!Array.isArray(next.buildings)) next.buildings = [];
    return next;
  },
  // 5 -> 6: placed buildings (step P-3.5). Every building now says who put it there; a version 5
  // save only ever held grown buildings, so `placedBy: 'growth'` is the honest default and the
  // card fields stay empty until a player places something.
  5: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 6;
    if (Array.isArray(next.buildings)) {
      next.buildings = (next.buildings as Array<Record<string, unknown>>).map((building) => {
        if (!building || typeof building !== 'object') return building;
        return {
          placedBy: 'growth',
          cardId: null,
          variant: 0,
          front: null,
          paid: 0,
          placedDay: 0,
          ...building,
        };
      });
    }
    return next;
  },
  // 6 -> 7: utilities and power lines (Phase 4). Older saves simply have none, and every building
  // in them stays as it was — a save made before Phase 4 needs no utility to keep its people.
  7: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 8;
    const budget = (next.budget ?? {}) as { economy?: unknown };
    if (!budget.economy || typeof budget.economy !== 'object') {
      next.budget = {
        ...budget,
        economy: {
          taxRates: {
            homes: budgetConfig.taxes.defaultRate,
            shops: budgetConfig.taxes.defaultRate,
            offices: budgetConfig.taxes.defaultRate,
            industry: budgetConfig.taxes.defaultRate,
          },
          funding: {},
          // P-5.5: an older city has no debt and starts at the bank's starting rating.
          loans: [],
          credit: defaultCredit(),
          // P-5.6: an older city runs no policies and has every decree ready.
          policies: defaultPolicies(),
          // P-5.7: an older city has no closed days to draw yet.
          history: [],
          warning: 'none',
          warningDays: 0,
        },
      };
    }
    return next;
  },
  6: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 7;
    if (!Array.isArray(next.utilities)) next.utilities = [];
    if (!Array.isArray(next.powerLines)) next.powerLines = [];
    return next;
  },
  // 8 -> 9: service buildings (Phase 6, P-6.2). A Phase 5 save simply has none, so it loads as a
  // city with no schools, clinics, stations, cemeteries or parks and nothing else changes.
  8: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 9;
    if (!Array.isArray(next.services)) next.services = [];
    return next;
  },
  // 9 -> 10: the crime grid (Phase 6, P-6.4). A version 9 save has no grid, so it loads at zero
  // crime — the honest reading of a city that was never measured — and the grid is built on the
  // first day that runs.
  9: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 10;
    if (next.crime === undefined) next.crime = null;
    return next;
  },
  // 10 -> 11: fires and ruins (Phase 6, P-6.5). A version 10 save has nothing burning, which is
  // exactly what a city whose fires were never simulated would say.
  10: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 11;
    if (next.fires === undefined) next.fires = null;
    return next;
  },
  // 11 -> 12: who is ill (Phase 6, P-6.6). A version 11 city has nobody ill, which is the honest
  // reading of a town whose sickness was never simulated.
  11: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 12;
    if (next.health === undefined) next.health = null;
    return next;
  },
  // 12 -> 13: the pupils of every home (Phase 6, P-6.7). A version 12 city has nobody enrolled —
  // the honest reading of a town whose schools were never simulated — and pupils arrive with the
  // first residents that next day.
  12: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 13;
    if (next.education === undefined) next.education = null;
    return next;
  },
  // 13 -> 14: the waiting dead (Phase 6, P-6.8). A version 13 city has nobody waiting and no
  // fractional deaths carried — its people had simply never been counted at the grave.
  13: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 14;
    if (next.deathcare === undefined) next.deathcare = null;
    return next;
  },
  // 15 -> 16: the city feed (Phase 8). An older city has no posts and has read none, so the feed
  // starts empty with the default verbosity; nothing is invented.
  15: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 16;
    if (next.feed === undefined) {
      next.feed = { posts: [], lastDay: {}, lastReadId: null, verbosity: 'chatty', nextId: 1 };
    }
    return next;
  },
  // 16 -> 17: industry, trade and the neighbour towns (Phase 9). None of the three blocks existed,
  // so a version 16 city loads with an empty warehouse, an empty ledger and its neighbours met on
  // the first day it is played — nothing it built changes.
  16: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 17;
    if (next.industry === undefined) next.industry = null;
    if (next.trade === undefined) next.trade = null;
    if (next.towns === undefined) next.towns = null;
    return next;
  },
  // 17 -> 18: the trade ledger loses two fields it never wrote (`balance`, `lastDay`) and gains
  // `outfallNoticed` as a real field. A version 17 file keeps its contracts and everything else;
  // the removed fields were never read, so nothing the player did changes.
  17: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 18;
    const trade = next.trade;
    if (trade === undefined) {
      next.trade = null;
    } else if (trade && typeof trade === 'object' && !Array.isArray(trade)) {
      const old = trade as Record<string, unknown>;
      next.trade = {
        contracts: Array.isArray(old.contracts) ? old.contracts : [],
        outfallNoticed: old.outfallNoticed === true,
      };
    } else {
      next.trade = null;
    }
    return next;
  },
  // 23 -> 24: the city's own ground and the takeover ending (Phase 14). A version 23 city stored only
  // `world.seed`, so its ground is regenerated exactly as that version's map made it — correct,
  // because nothing was ever stored before, so no terraforming stroke can be lost by this step.
  23: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 24;
    if (!next.world || typeof next.world !== 'object') next.world = { seed: 12345 };
    if (next.ending === undefined) next.ending = null;
    if (typeof next.approvalRun !== 'number') next.approvalRun = 0;
    return next;
  },
  // 22 -> 23: decoration, surfaces, landmarks, the manager and the seen list (Phase 13B). A version
  // 22 city has none of the five, which is exactly what it was: nothing it built, zoned or painted
  // changes, and the badge list starts empty.
  22: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 23;
    if (next.decor === undefined) next.decor = null;
    if (next.surfaces === undefined) next.surfaces = null;
    if (next.landmarks === undefined) next.landmarks = null;
    if (next.manager === undefined) next.manager = null;
    if (!Array.isArray(next.catalogueSeen)) next.catalogueSeen = [];
    return next;
  },
  // 21 -> 22: the districts (Phase 13, P-13.2). A version 21 city has no named districts, so every
  // cell belongs to the City and nothing it built changes; the district block is the only new field.
  21: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 22;
    if (next.districts === undefined) next.districts = null;
    return next;
  },
  // 20 -> 21: the scenario runner and the quest season (Phase 12). A version 20 city is playing
  // free play and has earned no quest reward, which is exactly what it was doing; nothing it
  // built, spent or unlocked changes.
  20: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 21;
    if (next.scenario === undefined) next.scenario = null;
    if (next.quests === undefined) next.quests = null;
    return next;
  },
  // 19 -> 20: traffic control, buses and parking counts (Phase 11). A version 19 city has no stops, no
  // lines and no signals, which is exactly what a city that never had them looks like; the traffic
  // flows themselves are never saved, so nothing else has to move.
  19: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 20;
    if (next.transit === undefined) next.transit = null;
    if (next.trafficControls === undefined) next.trafficControls = null;
    if (next.parkedCars === undefined) next.parkedCars = {};
    return next;
  },
  // 18 -> 19: the disasters (Phase 10). A version 18 city has nothing wrecked, flooded or warned,
  // which is the honest reading of a town whose disasters were never simulated.
  18: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 19;
    if (next.disasters === undefined) next.disasters = null;
    return next;
  },
  // 14 -> 15: levels, decline and the abandoned state (P-7.3), and the stage and unlock list
  // (P-7.4). A version 14 city had no levels beyond the first and no way to decline, so every
  // building loads as a healthy level 1 building with its counters at zero — nothing the player
  // built changes, and the next day's pass starts measuring land value and need on its own.
  14: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 15;
    if (next.progression === undefined) {
      // Seed the stage and the unlock list from what the city can already build, so nothing it
      // earned disappears on load (progression.md §15).
      const meta = (next.meta ?? {}) as { residents?: number; mode?: string };
      const population = Number.isFinite(Number(meta.residents)) ? Number(meta.residents) : 0;
      const mode = meta.mode === 'tough' ? 'tough' : meta.mode === 'sandbox' ? 'sandbox' : 'classic';
      next.progression = seedProgression(population, mode);
    }
    if (next.chronicle === undefined) {
      // The history starts from the day the save is opened (P-7.5): a city that has been played a
      // while gets its founding line back, and nothing else is invented.
      next.chronicle = { entries: [], snapshot: null };
    }
    if (Array.isArray(next.buildings)) {
      next.buildings = (next.buildings as Array<Record<string, unknown>>).map((building) => {
        if (!building || typeof building !== 'object') return building;
        return {
          level: 1,
          declining: false,
          levelUpDays: 0,
          levelDownDays: 0,
          needDays: 0,
          wrongZoneDays: 0,
          abandonedDay: 0,
          ...building,
        };
      });
    }
    return next;
  },
  // 24 -> 25: a city on a player's own map carries the map (map-editor.md §10). Older saves were
  // always on a built-in map, so they need nothing added; the step exists so the chain stays
  // unbroken for every version.
  24: (save) => ({ ...save, saveVersion: 25 }),
  // 25 -> 26: seasons and weather (seasons-weather.md §10). An older save has no weather block, and
  // a null block reads as "make the city's own on the first day tick", so nothing is invented here.
  25: (save) => ({ ...save, saveVersion: 26 }),
  // 26 -> 27: tourism (tourism.md §10). An older city has no tourism block; a null block reads as
  // "start the module on the first day tick", so nothing is invented and no visitor is back-dated.
  26: (save) => ({ ...save, saveVersion: 27 }),
  // 2 -> 3: junctions (step C-2.3). Roundabout records live inside roads; older saves had none.
  2: (save) => {
    const next: RawSave = { ...save };
    next.saveVersion = 3;
    const roads = (next.roads ?? {}) as { junctions?: unknown };
    if (!Array.isArray(roads.junctions)) {
      next.roads = { ...(next.roads as object), junctions: [] };
    }
    return next;
  },
};

export const OLDEST_SUPPORTED_VERSION = 0;

function clone(save: RawSave): RawSave {
  return JSON.parse(JSON.stringify(save)) as RawSave;
}

function isPlainObject(value: unknown): value is RawSave {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function applyMigrations(raw: RawSave): RawSave {
  if (!isPlainObject(raw)) throw new SaveError('msg.save.badFile');
  if (typeof raw.saveVersion !== 'number' || !Number.isInteger(raw.saveVersion)) {
    throw new SaveError('msg.save.badFile');
  }
  if (raw.saveVersion > CURRENT_SAVE_VERSION) {
    throw new SaveError('msg.save.tooNew');
  }

  const working = clone(raw);
  let version = working.saveVersion as number;
  while (version < CURRENT_SAVE_VERSION) {
    const step = migrations[version];
    if (!step) throw new SaveError('msg.save.badFile');
    const migrated = step(working);
    version = migrated.saveVersion as number;
    Object.assign(working, migrated);
  }
  working.saveVersion = CURRENT_SAVE_VERSION;
  return working;
}
