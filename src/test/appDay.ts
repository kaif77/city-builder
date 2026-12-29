import { advanceBuilders, advanceProjects } from '../engine/builders';
import { advanceDecisions } from '../engine/decisions';
import { advanceWear } from '../engine/wear';
import { advanceCare } from '../engine/growingCare';
import { advanceRebuilding } from '../engine/rebuild';
import { advanceBuildingLevels } from '../engine/levels';
import { advanceChronicle, chronicleYear } from '../engine/chronicle';
import { advanceCrimeDays } from '../engine/crime';
import { advanceDeathcareDays } from '../engine/deathcare';
import { advanceStores } from '../engine/buildingIdeas';
import { advanceDemand } from '../engine/demandPace';
import { advanceDisasterDays } from '../engine/disasters';
import { advanceDistrictDays } from '../engine/districts';
import { advanceEducationDays, educationReport } from '../engine/education';
import { advanceHealthDays } from '../engine/health';
import { advanceIndustryDays } from '../engine/industry';
import { advanceProgression } from '../engine/progression';
import { advanceServiceDays } from '../engine/services';
import { advanceTowns } from '../engine/region';
import { advanceUtilityDays, solveUtilities } from '../engine/utilities';
import { ageLots } from '../engine/lots';
import { approvalOf } from '../engine/approval';
import { advanceNeeds } from '../engine/cityNeeds';
import { closeDay } from '../engine/budget';
import { demandFor, growCity } from '../engine/buildings';
import { populationReport } from '../engine/population';
import { refreshLandValue } from '../engine/landValue';
import { rollFires } from '../engine/fire';
import { trafficReport } from '../engine/traffic';
import type { TerrainWorld } from '../engine/world';

/**
 * Everything the game does when the day turns, in the order `GameScreen` does it, with the time of each
 * part. Used to measure the midnight pause and to prove that a faster sum gives the same city.
 */
export function appDay(world: TerrainWorld, day: number): Record<string, number> {
  const out: Record<string, number> = {};
  const time = <T>(name: string, work: () => T): T => {
    const start = performance.now();
    const result = work();
    out[name] = (out[name] ?? 0) + performance.now() - start;
    return result;
  };
  time('lots', () => ageLots(world, {}, 1));
  time('region', () => {
    advanceIndustryDays(world, 1, day);
    advanceTowns(world, day, 1);
  });
  time('traffic', () => trafficReport(world));
  const mood = time('approval', () => approvalOf(world));
  time('budget', () => closeDay(world, day, mood));
  time('fire', () => rollFires(world, 1, { day, minute: 0 }));
  time('health', () => advanceHealthDays(world, 1, { day }));
  time('education', () => advanceEducationDays(world, 1, { day }));
  time('needs', () => {
    advanceNeeds(world, 1);
    advanceCare(world, 1);
    advanceWear(world, 1);
    advanceDecisions(world, 1);
    advanceBuilders(world);
  });
  time('progression', () => {
    advanceProgression(world);
    advanceChronicle(world, day, chronicleYear(world, day), world.population, demandFor(world, world.meta.mode));
    advanceDistrictDays(world, day);
    advanceRebuilding(world);
  });
  time('landValue', () => refreshLandValue(world, day));
  time('utilities', () => solveUtilities(world));
  time('population', () => populationReport(world));
  time('educationReport', () => educationReport(world));
  time('deathcare', () => advanceDeathcareDays(world, 1, { day }));
  const supply = solveUtilities(world);
  const active = (building: { id: string }) => {
    const state = supply.byBuilding[building.id];
    return state ? state.power && state.water : true;
  };
  // The bars walk with the clock, hour by hour in the game; a whole day here.
  time('demand', () => {
    advanceDemand(world, world.meta.mode, 24);
    advanceStores(world, 24);
  });
  time('growth', () => growCity(world, 1, { day, mode: world.meta.mode, isActive: active }));
  time('projects', () => advanceProjects(world, 1));
  time('levels', () => advanceBuildingLevels(world, 1, { day, active }));
  time('crime', () => advanceCrimeDays(world, 1));
  time('services', () => {
    advanceServiceDays(world, 1);
    advanceDisasterDays(world, 1, { day, minute: 0 });
    advanceUtilityDays(world, 1);
  });
  // The top bar reads these again as soon as the day's changes are in.
  time('approval after', () => approvalOf(world));
  time('demand after', () => demandFor(world, world.meta.mode));
  time('utilities after', () => solveUtilities(world));
  return out;
}
