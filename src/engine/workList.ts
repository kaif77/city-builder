import { jobsOf, needsTeam, teamsOf, waitsForTeam, type Job } from './builders';
import { lotHasBuilding, siteProgress, type DemandTypeId } from './buildings';
import type { CityWarning } from './cityWarnings';
import { lotReason, type Sentence } from './lotReason';
import { lotsOf } from './lots';
import { stoppedHomes, type RebuildStop } from './rebuild';
import { SERVICE_RULES } from './services';
import type { TerrainWorld, TileCoord } from './world';
import { zoneAtValue } from './zones';

/**
 * Everything that is being built, waits or stands still, for the Builders panel (builder-teams.md §5). The teams' own jobs
 * and their line come from `builders.ts`; this adds the rest, alike things in one row so a big city stays readable.
 */
export interface WorkRow {
  id: string;
  title: Sentence;
  line: Sentence;
  n: number;
  places: TileCoord[];
  fix: CityWarning['fix'];
  /** How much is done, from 0 to 1, where the game knows it. */
  progress?: number;
  /** A big project the player paused: the button goes on with it. */
  resume?: string;
}
export interface WorkList {
  working: WorkRow[];
  waiting: WorkRow[];
  stopped: WorkRow[];
}

type Area = { x0: number; z0: number; x1: number; z1: number };
const middle = (item: Area): TileCoord => ({ x: Math.floor((item.x0 + item.x1) / 2), z: Math.floor((item.z0 + item.z1) / 2) });

/** What to open for a plot that cannot start; a ruin is only shown. */
const LOT_FIX: Record<string, (type: DemandTypeId) => CityWarning['fix']> = {
  'info.lot.noRoad': () => ({ panel: 'roads' }),
  'info.lot.noDemand': (type) => ({ panel: 'demand', type }),
  'info.lot.banned': () => ({ panel: 'districts' }),
  'info.lot.paused': () => ({ panel: 'districts' }),
};
export const REBUILD_FIX: Record<RebuildStop, CityWarning['fix']> = {
  demand: { panel: 'demand' }, road: { panel: 'roads' }, ban: { panel: 'districts' }, paused: { panel: 'districts' },
};

const zoneTitle = (typeId: string, densityId: string): Sentence => ({ key: 'builders.work.zone', names: { type: `zone.type.${typeId}`, density: `zone.density.${densityId}` } });

const rebuildTitle = (densityId: string): Sentence => ({ key: 'builders.work.rebuild', names: { density: `zone.density.${densityId}` } });

export function workList(world: TerrainWorld): WorkList {
  const rows = { working: new Map<string, WorkRow>(), waiting: new Map<string, WorkRow>(), stopped: new Map<string, WorkRow>() };
  const add = (list: keyof typeof rows, id: string, place: TileCoord, make: () => Omit<WorkRow, 'id' | 'n' | 'places'>): WorkRow => {
    let row = rows[list].get(id);
    if (!row) rows[list].set(id, (row = { id, n: 0, places: [], ...make() }));
    row.n += 1;
    row.places.push(place);
    return row;
  };
  /** The row says when its first site is ready. */
  const ready = (row: WorkRow, days: number, done: number) => {
    // The average of its sites.
    row.progress = ((row.progress ?? 0) * (row.n - 1) + done) / row.n;
    row.line.vars = { n: row.n, days: Math.min(Number(row.line.vars?.days ?? Infinity), Math.max(1, Math.ceil(days))) };
  };

  // What is built without a team: helpers, small parks, and everything while the teams are off.
  const withTeam = new Set(teamsOf(world).map((team) => team.job));
  const plain = (job: Pick<Job, 'nameKey' | 'left' | 'done'>, place: TileCoord) =>
    ready(add('working', `plain-${job.nameKey}`, place, () => ({ title: { key: job.nameKey }, line: { key: 'builders.work.sites' }, fix: null })), job.left, job.done);
  const own = new Set<string>();
  for (const job of jobsOf(world)) {
    own.add(job.id);
    if (!withTeam.has(job.id) && !waitsForTeam(world, job.id)) plain(job, { x: Math.floor(job.x), z: Math.floor(job.z) });
  }
  for (const record of world.services) if (record.daysLeft > 0 && !needsTeam(record.cardId)) plain({ nameKey: `service.building.${record.cardId}`, left: record.daysLeft, done: 1 - record.daysLeft / SERVICE_RULES.constructionDays }, middle(record));

  let marked = 0;
  for (const building of world.buildings) {
    if (building.rebuild) marked += 1;
    if (building.state !== 'constructing' || own.has(building.id)) continue;
    const kind = building.replaces ? 'rebuild' : 'zone';
    ready(add('working', `${kind}-${building.typeId}-${building.densityId}`, middle(building), () => ({
      title: building.replaces ? rebuildTitle(building.densityId) : zoneTitle(building.typeId, building.densityId), line: { key: building.replaces ? 'builders.work.replacing' : 'builders.work.zoneSites' }, fix: null,
    })), building.daysLeft, siteProgress(building));
  }

  for (const lot of lotsOf(world)) {
    if (lotHasBuilding(world, lot)) continue;
    const reason = lotReason(world, lot)[0];
    const waits = reason.key === 'info.lot.waiting';
    const row = add(waits ? 'waiting' : 'stopped', `lot-${lot.typeId}-${lot.densityId}-${reason.key}`, middle(lot), () => ({
      title: zoneTitle(lot.typeId, lot.densityId), line: waits ? { key: 'builders.work.plots' } : reason, fix: waits ? null : (LOT_FIX[reason.key]?.(lot.typeId as DemandTypeId) ?? null),
    }));
    if (waits) row.line.vars = { n: row.n };
  }

  if (marked > 0) {
    const stops = stoppedHomes(world);
    const strokes = new Map<string, Map<number, { perDay: number; begun: number; left: number }>>();
    for (const home of world.buildings) {
      if (!home.rebuild) continue;
      const density = zoneAtValue(home.rebuild.value)?.densityId ?? 'low';
      const stop = stops.get(home.id);
      const title = rebuildTitle(density);
      if (stop) {
        add('stopped', `rebuild-${density}-${stop.why}`, middle(home), () => ({ title, line: stop.line, fix: REBUILD_FIX[stop.why] }));
        continue;
      }
      const row = add('waiting', `rebuild-${density}`, middle(home), () => ({ title, line: { key: 'builders.work.toRebuild' }, fix: null }));
      const paces = strokes.get(density) ?? new Map<number, { perDay: number; begun: number; left: number }>();
      const pace = paces.get(home.rebuild.stroke) ?? { perDay: home.rebuild.perDay, begun: home.rebuild.begun ?? 0, left: 0 };
      pace.left += 1;
      strokes.set(density, paces.set(home.rebuild.stroke, pace));
      const all = [...paces.values()];
      const begun = all.reduce((sum, item) => sum + item.begun, 0);
      row.progress = begun / (begun + row.n);
      row.line.vars = { begun, all: begun + row.n, nights: Math.max(...all.map((item) => Math.ceil(item.left / item.perDay))) };
    }
  }
  for (const record of world.landmarks) {
    if (record.left && record.paused) add('stopped', `project-${record.id}`, middle(record), () => ({ title: { key: `landmark.${record.cardId}.name` }, line: { key: 'builders.work.paused' }, fix: null, resume: record.id }));
  }
  const sorted = (list: Map<string, WorkRow>) => [...list.values()].sort((a, b) => b.n - a.n);
  return { working: sorted(rows.working), waiting: sorted(rows.waiting), stopped: sorted(rows.stopped) };
}
