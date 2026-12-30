import data from '../data/decisions.json';
import { bandedHomeKind } from './neighbourhoodKind';
import { districtIdOfRect } from './heritage';
import { landValueGeneration, landValueOf } from './landValue';
import { parksCoverage } from './parks';
import { cityCoverage } from './services';
import { pollutionShare } from './smoke';
import { pollutionGrids } from './utilities';
import { CELL_METERS, type TerrainWorld } from './world';

/**
 * What a neighbourhood wants (`docs/specs/city-decisions.md` §2b). Families want a school and quiet, workers
 * want work close by, richer people want parks. Only districts the player painted have a character of their own.
 */
export type NeighbourhoodKind = 'families' | 'workers' | 'richer';
export type WishId = 'school' | 'quiet' | 'jobs' | 'park';
export interface Neighbourhood {
  id: number;
  kind: NeighbourhoodKind;
  people: number;
  wishes: Array<{ id: WishId; met: boolean }>;
  /** Approval points for everybody who lives there. */
  points: number;
}
const RULES = data.neighbourhoods;

function read(world: TerrainWorld): Map<number, Neighbourhood> {
  const found = new Map<number, Neighbourhood>();
  if (world.districts.length === 0 || world.meta.mode === 'sandbox') return found;
  const homes = new Map<number, typeof world.buildings>();
  for (const building of world.buildings) {
    if (building.residents <= 0) continue;
    const id = districtIdOfRect(world, building);
    if (id > 0) homes.set(id, [...(homes.get(id) ?? []), building]);
  }
  const works = world.buildings.filter((item) => item.jobs > 0);
  const schools = [...homes.keys()].length > 0 ? cityCoverage(world) : null;
  const parks = schools ? parksCoverage(world) : null;
  const grid = schools ? pollutionGrids(world) : null;
  const step = grid ? world.size / grid.res : 1;
  for (const [id, list] of homes) {
    const people = list.reduce((sum, item) => sum + item.residents, 0);
    if (people < RULES.fromPeople || !schools || !parks || !grid) continue;
    const share = (test: (item: (typeof list)[number]) => boolean) => list.reduce((sum, item) => sum + (test(item) ? item.residents : 0), 0) / people;
    const value = list.reduce((sum, item) => sum + landValueOf(world, item) * item.residents, 0) / people;
    const kind = bandedHomeKind(value, share((item) => item.densityId !== 'low'), RULES);
    const met: Record<WishId, () => boolean> = {
      school: () => share((item) => (schools.coveredBy[item.id] ?? []).some((by) => schools.byBuilding[by]?.serviceId === 'education')) >= RULES.servedFrom,
      quiet: () => share((item) => {
        const at = Math.min(grid.res - 1, Math.floor((item.z0 + 0.5) / step)) * grid.res + Math.min(grid.res - 1, Math.floor((item.x0 + 0.5) / step));
        return pollutionShare(grid.air[at], grid.noise[at]) < RULES.quietBelow;
      }) >= RULES.servedFrom,
      jobs: () => {
        const x = list.reduce((sum, item) => sum + item.x0 * item.residents, 0) / people;
        const z = list.reduce((sum, item) => sum + item.z0 * item.residents, 0) / people;
        const near = works.reduce((sum, item) => sum + (Math.hypot(item.x0 - x, item.z0 - z) * CELL_METERS <= RULES.jobsWithinMeters ? item.jobs : 0), 0);
        return near >= people * RULES.jobsPerPerson;
      },
      park: () => share((item) => (parks.coveredBy[item.id] ?? []).length > 0) >= RULES.servedFrom,
    };
    const wishes = (RULES.wishes[kind] as WishId[]).map((wish) => ({ id: wish, met: met[wish]() }));
    const good = wishes.filter((wish) => wish.met).length;
    found.set(id, { id, kind, people, wishes, points: good === wishes.length ? RULES.met : good === 0 ? RULES.none : 0 });
  }
  return found;
}

let kept: { world: TerrainWorld; key: string; list: Map<number, Neighbourhood> } | null = null;

/** Every neighbourhood with a wish, by district number. Kept until something it reads has changed. */
export function neighbourhoods(world: TerrainWorld): Map<number, Neighbourhood> {
  const key = [world.revision, world.buildingRevision, world.utilityRevision, world.serviceRevision, world.roads.version, world.population, landValueGeneration()].join(':');
  if (kept?.world !== world || kept.key !== key) kept = { world, key, list: read(world) };
  return kept.list;
}

export const neighbourhoodMood = (world: TerrainWorld, building: { x0: number; z0: number; x1: number; z1: number }): number =>
  world.districts.length === 0 ? 0 : (neighbourhoods(world).get(districtIdOfRect(world, building))?.points ?? 0);
