import { EDUCATION_LEVELS, educationReport } from './education';
import { demandFor, type DemandTypeId } from './buildings';
import { FEED, type FeedTrigger } from './feed';
import { populationReport } from './population';
import { serviceCard } from './services';
import { cityCommuteMinutes, trafficAdviceKey, trafficReport } from './traffic';
import { solveUtilities } from './utilities';
import type { TerrainWorld } from './world';

/** What a headline about a lasting problem says today: its numbers, and names that are text keys. */
export interface FeedFact {
  vars: Record<string, string | number>;
  names?: Record<string, string>;
}

/** The problems that last: true or not true right now. `null` means it is over. */
export type FeedFacts = Partial<Record<FeedTrigger, FeedFact | null>>;

const WORK: readonly DemandTypeId[] = ['industry', 'shops', 'offices'];

/**
 * Every lasting problem the headlines talk about, read from the numbers the panels show (play-test 15, 42,
 * 64, 82, 88, 122). The daily posts start from these, and the headlines are checked against them every
 * hour, so a fixed problem leaves and a number is never yesterday's.
 *
 * `schools: false` leaves the pupils out: that sum walks every school and only has to run once a day.
 */
export function feedFacts(world: TerrainWorld, options: { schools: boolean }): FeedFacts {
  const count = (n: number): FeedFact | null => (n > 0 ? { vars: { n } } : null);
  const supply = solveUtilities(world);
  const people = populationReport(world);
  const traffic = trafficReport(world);
  const advice = trafficAdviceKey(traffic);
  const commute = people.employed > 0 ? Math.round(cityCommuteMinutes(world)) : 0;

  let unemployment: FeedFact | null = null;
  if (people.unemployed >= FEED.unemployedReportFrom) {
    // Name the workplace the city really has demand for; offices are no help while nobody wants them.
    const demand = demandFor(world, world.meta.mode);
    const best = WORK.reduce((top, type) => (demand[type] > demand[top] ? type : top), WORK[0]);
    unemployment = { vars: { n: people.unemployed }, names: { place: `zone.type.${best}` } };
  }

  const facts: FeedFacts = {
    noPower: count(supply.missing.power),
    noWater: count(supply.missing.water),
    sewage: count(supply.missing.sewage),
    garbage: count(supply.garbage.waiting.length),
    commute: commute > FEED.commuteReportMinutes ? { vars: { n: commute } } : null,
    unemployment,
    disconnected: traffic.failedTrips > 0 ? { vars: {} } : null,
    jam: traffic.failedTrips <= 0 && (advice === 'jammed' || advice === 'busy') ? count(traffic.busyCells) : null,
  };

  if (options.schools) {
    const levels = educationReport(world).byLevel;
    const pupils = levels.reduce((sum, level) => sum + level.pupils, 0);
    const missing = levels.map((level) => level.pupils - level.enrolled);
    const without = missing.reduce((sum, n) => sum + n, 0);
    const worst = missing.indexOf(Math.max(...missing));
    facts.schooling =
      pupils > 0 && pupils - without < pupils * FEED.missedSchoolShare
        ? { vars: { n: without, total: pupils }, names: { school: serviceCard(EDUCATION_LEVELS[worst].cardId)!.nameKey } }
        : null;
  }
  return facts;
}
