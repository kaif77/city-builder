import { calendarDay } from './weather';
import balance from '../data/balance.json';
import type { Demand } from './buildings';
import type { ModeId, TerrainWorld } from './world';

/**
 * The city chronicle (`city-info-feed.md` §2, `progression.md` §6) — Phase 7, piece P-7.5.
 *
 * A short, plain history the player can read back later. Today four kinds of day are worth writing
 * down, and nothing else is:
 *
 * - **founded** — once, on the day the city starts;
 * - **stage** — the day it became a Village, a Town and so on (the same day as the celebration);
 * - **arrival** — a day the city grew by at least `chronicle.arrival.homes` people and by at least
 *   `chronicle.arrival.share` of what it had, so a young city still gets a line and a big one is
 *   not spammed by ordinary growth;
 * - **demand** — a bar that moved by `chronicle.demand.swing` points or more in one day, which is
 *   the day a city really changes shape.
 *
 * Entries are tiny and capped, and they are saved. The snapshot each line is judged against is
 * saved too, so a reloaded city does not invent a big arrival out of nothing.
 */

export interface ChronicleEntry {
  day: number;
  year: number;
  kind: 'founded' | 'stage' | 'arrival' | 'demand' | 'tourism';
  /** The locale key of the line. */
  textKey: string;
  /** The numbers the line needs. */
  vars: Record<string, string | number>;
}

/** The last day's numbers, kept only so the next day can be compared with it. Saved. */
export interface ChronicleSnapshot {
  population: number;
  demand: Demand;
}

export interface ChronicleState {
  entries: ChronicleEntry[];
  snapshot: ChronicleSnapshot | null;
}

export const CHRONICLE = balance.chronicle;

const DEMAND_KEYS = ['homes', 'shops', 'industry', 'offices'] as const;

const DEMAND_NAME: Record<string, string> = {
  homes: 'demand.type.homes',
  shops: 'demand.type.shops',
  industry: 'demand.type.industry',
  offices: 'demand.type.offices',
};

/** The calendar year a day falls in (the same sum the HUD's year is made from). */
export function chronicleYear(world: TerrainWorld, day: number): number {
  return world.meta.startYear + Math.floor((calendarDay(world, day) - 1) / balance.time.daysPerYear);
}

/** The chronicle block of a world, made on first use so an older save needs no migration step. */
export function chronicleOf(world: TerrainWorld): ChronicleState {
  if (!world.chronicle) world.chronicle = { entries: [], snapshot: null };
  return world.chronicle;
}

function push(world: TerrainWorld, entry: ChronicleEntry): void {
  const state = chronicleOf(world);
  state.entries.push(entry);
  const limit = CHRONICLE.maxEntries;
  if (state.entries.length > limit) state.entries.splice(0, state.entries.length - limit);
}

/** The city's founding line, written once when a new city is made. */
export function foundCity(world: TerrainWorld, day = 0, year = 0): ChronicleEntry | null {
  const state = chronicleOf(world);
  if (state.entries.some((entry) => entry.kind === 'founded')) return null;
  const entry: ChronicleEntry = {
    day,
    year,
    kind: 'founded',
    textKey: 'chronicle.founded',
    vars: { name: world.meta.cityName },
  };
  push(world, entry);
  return entry;
}

/** A tourism day worth remembering (Phase 15B): the first visitors, then a boom. */
export function recordTourism(
  world: TerrainWorld,
  day: number,
  year: number,
  textKey: string,
  vars: Record<string, string | number>,
): ChronicleEntry {
  const entry: ChronicleEntry = { day, year, kind: 'tourism', textKey, vars };
  push(world, entry);
  return entry;
}

/** A stage was reached today: one line, with the stage's own name key. */
export function recordStage(world: TerrainWorld, day: number, year: number, nameKey: string): ChronicleEntry {
  const entry: ChronicleEntry = { day, year, kind: 'stage', textKey: 'chronicle.stage', vars: { stage: nameKey } };
  push(world, entry);
  return entry;
}

/**
 * The daily compare. Called once a day with today's population and the four bars; it writes at
 * most one arrival line and one line per bar that swung, then remembers today for tomorrow.
 */
export function advanceChronicle(
  world: TerrainWorld,
  day: number,
  year: number,
  population: number,
  demand: Demand,
  mode: ModeId = world.meta.mode,
): ChronicleEntry[] {
  const state = chronicleOf(world);
  const written: ChronicleEntry[] = [];
  const previous = state.snapshot;

  if (previous) {
    const grew = population - previous.population;
    const share = previous.population > 0 ? grew / previous.population : 1;
    if (grew >= CHRONICLE.arrival.people && share >= CHRONICLE.arrival.share) {
      written.push({ day, year, kind: 'arrival', textKey: 'chronicle.arrival', vars: { n: grew } });
    }
    for (const key of DEMAND_KEYS) {
      const swing = demand[key] - previous.demand[key];
      if (Math.abs(swing) < CHRONICLE.demand.swing) continue;
      written.push({
        day,
        year,
        kind: 'demand',
        textKey: swing > 0 ? 'chronicle.demandUp' : 'chronicle.demandDown',
        vars: { what: DEMAND_NAME[key], n: Math.abs(Math.round(swing)), mode },
      });
    }
  }

  for (const entry of written) push(world, entry);
  state.snapshot = { population, demand: { ...demand } };
  return written;
}

/** The newest lines first, at most `limit` — what the panel draws. */
export function chronicleEntries(world: TerrainWorld, limit = CHRONICLE.maxEntries): ChronicleEntry[] {
  return chronicleOf(world).entries.slice(-limit).reverse();
}

/** Forget a city's chronicle (a new city or a different save). */
export function clearChronicle(world: TerrainWorld): void {
  world.chronicle = null;
}

// ---------------------------------------------------------------------------
// The Chronicle screen (Phase 8)
// ---------------------------------------------------------------------------

/** One era on the Chronicle screen: a decade of the city's life, and what was built in it. */
export interface EraRow {
  /** The decade's first year, e.g. 1950, 1960 … */
  year: number;
  /** Homes built in that decade that still stand. */
  homes: number;
  /** The people living in them today. */
  residents: number;
}

export interface OldTimer {
  nameKey: string;
  year: number;
  residents: number;
}

export interface ChronicleReport {
  /** The year the city was founded (its `startYear`). */
  foundedYear: number;
  /** The year the screen was opened in. */
  currentYear: number;
  /** Every decade that has at least one standing home, oldest first. */
  eras: EraRow[];
  /** The oldest buildings still standing with people in them, oldest first. */
  oldTimers: OldTimer[];
  /** The history log, newest first (the same lines the Townsfolk panel shows). */
  entries: ChronicleEntry[];
}

/**
 * The Chronicle screen's numbers, read from what the save already holds: every building's own
 * `builtDay` and its people. Nothing new is stored and no migration is needed.
 */
export function chronicleReport(world: TerrainWorld, day = 1): ChronicleReport {
  const foundedYear = world.meta.startYear;
  const currentYear = chronicleYear(world, Math.max(1, day));
  const eras = new Map<number, EraRow>();
  const standing = world.buildings.filter((building) => building.state === 'built' && building.residents > 0);

  for (const building of standing) {
    const builtDay = Math.max(1, building.builtDay || 1);
    const year = chronicleYear(world, builtDay);
    const eraYear = foundedYear + Math.floor((year - foundedYear) / 10) * 10;
    const row = eras.get(eraYear) ?? { year: eraYear, homes: 0, residents: 0 };
    row.homes += 1;
    row.residents += building.residents;
    eras.set(eraYear, row);
  }

  const oldTimerYear = currentYear - CHRONICLE.oldTimerYears;
  const oldTimers: OldTimer[] = standing
    .filter((building) => chronicleYear(world, Math.max(1, building.builtDay || 1)) <= oldTimerYear)
    .sort((a, b) => (a.builtDay || 0) - (b.builtDay || 0))
    .slice(0, CHRONICLE.oldTimers)
    .map((building) => ({
      nameKey: building.nameKey,
      year: chronicleYear(world, Math.max(1, building.builtDay || 1)),
      residents: building.residents,
    }));

  return {
    foundedYear,
    currentYear,
    eras: [...eras.values()].sort((a, b) => a.year - b.year),
    oldTimers,
    entries: chronicleEntries(world),
  };
}
