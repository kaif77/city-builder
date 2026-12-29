import { BUILDERS, buildersOn, teamsOf } from './builders';
import { resident } from './residents';
import { conditionOf, repairPrice, WEAR } from './wear';
import { tallFarFromFire } from './fire';
import { CARE } from './growingCare';
import trafficData from '../data/traffic.json';
import messages from '../data/messages.json';
import { growthSentence, NEED_RULES, needStatus, type NeedId } from './cityNeeds';
import { budgetForecast } from './budget';
import { buildingWrongZone, type DemandTypeId } from './buildings';
import { LEVEL_RULES } from './levels';
import { stoppedRebuilding } from './rebuild';
import type { Sentence } from './lotReason';
import { roadType } from './roads';
import { carTypeAt } from './roadWalk';
import { serviceCard, type ServiceId } from './services';
import { fullSchools } from './buildingIdeas';
import { cemeteryOutlook, DEATHCARE, nextSpaceIn } from './deathcare';
import { trafficReport } from './traffic';
import { powerAhead, rubbishAhead, solveUtilities, type UtilityCategoryId } from './utilities';
import { FORECAST, weatherEffectsOf, weatherOf } from './weather';
import type { TerrainWorld, TileCoord } from './world';

export type WarningId = 'noPower' | 'noWater' | 'noSewage' | 'fire' | 'moneyLow' | 'approvalDrop' | 'emptying' | 'plantNoRoad' | 'coldTomorrow' | 'roadNearFull' | 'roadFilling' | 'slowGrowth' | 'decision' | 'buildersBusy' | 'rebuildStopped' | 'plantBroken' | 'plantPoor' | 'tallFire' | 'rubbishFull' | 'cemeteryFull' | 'cemeteryLow' | 'schoolFull' | NeedWarningId;
/** One warning for each thing people ask for, `needSchool` for `school`. */
export type NeedWarningId = `need${Capitalize<NeedId>}`;

/** Something that will go wrong soon, or stands still unseen: what, where, and what to do about it. */
export interface CityWarning extends Sentence {
  id: WarningId;
  /** `now` costs the player something already or tomorrow; `soon` can wait. */
  level: 'now' | 'soon';
  spot: TileCoord | null;
  /** Every place it is true for, when there are several: the Show button steps through them. */
  spots?: TileCoord[];
  /** The panel where it is fixed. */
  fix: { panel: 'utilities'; tab: UtilityCategoryId } | { panel: 'services'; tab: ServiceId } | { panel: 'transport' } | { panel: 'plant'; id: string } | { panel: 'service'; id: string } | { panel: 'decision' } | { panel: 'builders' } | { panel: 'roads' } | { panel: 'layers'; layer: 'traffic' } | { panel: 'budget' } | { panel: 'zones' } | { panel: 'districts' } | { panel: 'demand'; type?: DemandTypeId } | { panel: 'approval' } | null;
}

const ROAD = trafficData.warning;

const middleOf = (item: { x0: number; z0: number; x1: number; z1: number }): TileCoord => ({
  x: Math.floor((item.x0 + item.x1) / 2),
  z: Math.floor((item.z0 + item.z1) / 2),
});

const placesOf = (items: readonly Parameters<typeof middleOf>[0][]): TileCoord[] => items.slice(0, messages.placesToShow).map(middleOf);

/** Finished plants and dams that stand still because no road touches them (play-test 20k: 45, 49, 75). */
function plantWarning(world: TerrainWorld): CityWarning | null {
  const idle = world.utilities.filter((record) => record.state === 'waitingRoad');
  if (idle.length === 0) return null;
  const first = idle[0];
  return {
    id: 'plantNoRoad',
    level: 'now',
    key: idle.length === 1 ? 'warn.plantNoRoad.one' : 'warn.plantNoRoad.many',
    vars: { n: idle.length },
    names: { name: first.nameKey },
    spot: middleOf(first),
    spots: placesOf(idle),
    fix: { panel: 'roads' },
  };
}

/** Somebody waits for an answer (city-decisions.md). */
function decisionWarning(world: TerrainWorld): CityWarning | null {
  const { open } = world.decisions;
  const who = open ? resident(open.who) : undefined;
  if (!open || !who) return null;
  return { id: 'decision', level: 'now', key: open.left === 1 ? 'warn.decision.last' : 'warn.decision.open', vars: { who: who.name, n: open.left }, names: { title: `decision.${open.id}.title` }, spot: null, fix: { panel: 'decision' } };
}

/** A long line for the builder teams (builder-teams.md). */
function buildersWarning(world: TerrainWorld): CityWarning | null {
  const n = world.builders.queue.length;
  if (!buildersOn(world) || n < BUILDERS.warnFromWaiting) return null;
  return { id: 'buildersBusy', level: 'soon', key: 'warn.buildersBusy', vars: { n, teams: teamsOf(world).length }, spot: null, fix: { panel: 'builders' } };
}

/** Homes painted with another density that cannot be rebuilt, and why (zoning.md §21). */
function rebuildWarning(world: TerrainWorld): CityWarning | null {
  const stopped = stoppedRebuilding(world);
  if (!stopped) return null;
  const { why, line, homes } = stopped;
  return {
    id: 'rebuildStopped', level: why === 'paused' ? 'soon' : 'now', key: `warn.rebuildStopped.${why}`, vars: { ...line.vars, n: homes.length },
    spot: middleOf(homes[0]), spots: placesOf(homes), fix: { panel: why === 'demand' ? 'demand' : why === 'road' ? 'roads' : 'districts' },
  };
}

/** Plants that stopped, and plants that soon will (utility-wear.md). */
function wearWarnings(world: TerrainWorld): CityWarning[] {
  const list: CityWarning[] = [];
  for (const [condition, id, level] of [['broken', 'plantBroken', 'now'], ['poor', 'plantPoor', 'soon']] as const) {
    const plants = world.utilities.filter((record) => record.state !== 'constructing' && !record.work && conditionOf(record) === condition);
    if (plants.length === 0) continue;
    const price = plants.reduce((sum, record) => sum + repairPrice(world, record), 0);
    list.push({
      id, level, key: `warn.${id}.${plants.length === 1 ? 'one' : 'many'}`, vars: { n: plants.length, cost: price.toLocaleString('en'), percent: Math.round((1 - WEAR.poorOutput) * 100) }, names: { name: plants[0].nameKey },
      spot: middleOf(plants[0]), spots: placesOf(plants), fix: { panel: 'plant', id: plants[0].id },
    });
  }
  return list;
}

/** Buildings that stand dark, dry or without a drain now (serious, so the message stays until it is fixed). */
function missingWarnings(world: TerrainWorld): CityWarning[] {
  const report = solveUtilities(world);
  const list: CityWarning[] = [];
  for (const [kind, id] of [['power', 'noPower'], ['water', 'noWater'], ['sewage', 'noSewage']] as const) {
    if (report.missing[kind] <= 0) continue;
    const without = world.buildings.filter((item) => report.byBuilding[item.id]?.[kind] === false);
    list.push({
      id,
      level: 'now',
      key: `warn.${id}`,
      vars: { n: report.missing[kind] },
      spot: without.length > 0 ? middleOf(without[0]) : null,
      spots: placesOf(without),
      fix: { panel: 'utilities', tab: kind },
    });
  }
  return list;
}

function fireWarning(world: TerrainWorld): CityWarning | null {
  const burning = world.fires.filter((item) => !item.out);
  if (burning.length === 0) return null;
  const alight = world.buildings.filter((item) => burning.some((fire) => fire.buildingId === item.id));
  return { id: 'fire', level: 'now', key: 'warn.fire', vars: { n: burning.length }, spot: alight.length > 0 ? middleOf(alight[0]) : null, spots: placesOf(alight), fix: null };
}

function moneyWarning(world: TerrainWorld): CityWarning | null {
  if (world.treasury === null || world.population <= 0) return null;
  const { daysLeft, net, status } = budgetForecast(world);
  if (daysLeft === null || daysLeft >= messages.moneyWarningDays) return null;
  return { id: 'moneyLow', level: 'now', key: status === 'empty' ? 'warn.money.empty' : 'warn.money.low', vars: { days: daysLeft, loss: Math.round(Math.abs(net)) }, spot: null, fix: { panel: 'budget' } };
}

/** Yesterday's close against the day before: a slow slide is the approval card's business, a fall is news. */
function approvalWarning(world: TerrainWorld): CityWarning | null {
  const days = world.economy.history.filter((item) => typeof item.approval === 'number').slice(-2);
  if (days.length < 2) return null;
  const [before, after] = days.map((item) => Math.round(item.approval!));
  if (before - after < messages.approvalDropPoints) return null;
  return { id: 'approvalDrop', level: 'now', key: 'warn.approvalDrop', vars: { before, after }, spot: null, fix: { panel: 'approval' } };
}

/** Buildings on ground that is zoned for something else: their people leave within days. */
function emptyingWarning(world: TerrainWorld): CityWarning | null {
  const list = world.buildings.filter((item) => item.state === 'built' && buildingWrongZone(world, item));
  if (list.length === 0) return null;
  return { id: 'emptying', level: 'now', key: 'warn.emptying', vars: { n: list.length, days: LEVEL_RULES.decline.wrongZoneDays }, spot: middleOf(list[0]), spots: placesOf(list), fix: { panel: 'zones' } };
}

/** Tomorrow's weather asks for more power than the plants make (play-test 20k: 120). */
function powerWarning(world: TerrainWorld, day: number): CityWarning | null {
  if (!world.utilities.some((record) => record.categoryId === 'power' && record.state === 'running')) return null;
  const report = solveUtilities(world).power;
  if (report.demand > report.supply + 1e-9) return null;
  // Only the certain days: a "likely" day must not cry wolf. Every plant takes a day to build, so there is time.
  const ahead = [1, 2, 3].filter((days) => days <= FORECAST.certain).find((days) => {
    const then = powerAhead(world, day, days);
    return then.need > then.made + 1e-9;
  });
  if (!ahead) return null;
  const next = powerAhead(world, day, ahead);
  return {
    id: 'coldTomorrow',
    level: 'now',
    key: `warn.${ahead === 1 ? 'powerTomorrow' : 'powerAhead'}.${next.colder ? 'cold' : 'dark'}`,
    vars: { days: ahead, need: Math.ceil(next.need), now: Math.ceil(next.needNow), made: Math.floor(next.made), add: Math.max(1, Math.ceil(next.need - next.made)) },
    names: { weather: `weather.state.${next.weather}` },
    spot: null,
    fix: { panel: 'utilities', tab: 'power' },
  };
}

export interface BusyRoad {
  cell: number;
  flow: number;
  capacity: number;
  percent: number;
  typeId: string;
}

/** The road that is closest to full, measured in clear weather so a shower never cries wolf. */
export function busiestRoad(world: TerrainWorld): BusyRoad | null {
  const { worst } = trafficReport(world);
  if (!worst || worst.capacity <= 0 || worst.flow < ROAD.minFlow) return null;
  const capacity = worst.capacity / weatherEffectsOf(weatherOf(world)).traffic;
  return { cell: worst.cell, flow: worst.flow, capacity, percent: (worst.flow / capacity) * 100, typeId: carTypeAt(world, worst.cell) ?? 'street' };
}

function roadWarning(world: TerrainWorld, shown: boolean): CityWarning | null {
  const road = busiestRoad(world);
  if (!road || road.percent < (shown ? ROAD.clearPercent : ROAD.nearFullPercent)) return null;
  return {
    id: 'roadNearFull',
    level: 'now',
    key: road.percent >= 100 ? 'warn.road.full' : 'warn.road.near',
    vars: { cars: Math.round(road.flow), room: Math.round(road.capacity), percent: Math.round(road.percent) },
    names: { road: roadType(road.typeId)?.nameKey ?? 'bar.roads' },
    spot: { x: road.cell % world.size, z: Math.floor(road.cell / world.size) },
    fix: { panel: 'layers', layer: 'traffic' },
  };
}

/**
 * Days until the busiest road is full at the pace of the last days, or null when it is not filling up or the
 * player has just eased it. Read from the midnight records, so it stays the same all day.
 */
export function daysUntilRoadFull(world: TerrainWorld): number | null {
  const rules = ROAD.forecast;
  const road = busiestRoad(world);
  const days = world.economy.history.filter((item) => item.roadPercent !== undefined).slice(-(rules.trendDays + 1));
  if (!road || days.length < 2) return null;
  const last = days[days.length - 1];
  const pace = (last.roadPercent! - days[0].roadPercent!) / (last.day - days[0].day);
  if (!(pace > 0) || road.percent < last.roadPercent! - rules.easedPercent) return null;
  const now = Math.max(road.percent, last.roadPercent!);
  if (now < rules.fromPercent || now >= ROAD.nearFullPercent) return null;
  const left = Math.ceil((100 - now) / pace);
  return left <= rules.maxDays ? left : null;
}

/** Said while acting is still cheap; `roadWarning` takes over when the road is nearly full (131, part 3). */
function roadForecast(world: TerrainWorld): CityWarning | null {
  const days = daysUntilRoadFull(world);
  const road = days === null ? null : busiestRoad(world);
  if (days === null || !road) return null;
  return {
    id: 'roadFilling',
    level: 'soon',
    key: days === 1 ? 'warn.road.tomorrow' : 'warn.road.soon',
    vars: { days, percent: Math.round(road.percent) },
    names: { road: roadType(road.typeId)?.nameKey ?? 'bar.roads' },
    spot: { x: road.cell % world.size, z: Math.floor(road.cell / world.size) },
    fix: { panel: 'layers', layer: 'traffic' },
  };
}

export const needWarningId = (id: NeedId): NeedWarningId => `need${id[0].toUpperCase()}${id.slice(1)}` as NeedWarningId;

/** What people have asked for long enough (city-needs.md). A need the player refused is not brought up again. */
function needWarnings(world: TerrainWorld): CityWarning[] {
  if (!world.needs.some((item) => item.days >= NEED_RULES.remindAfterDays && !item.refused)) return [];
  return needStatus(world)
    .filter((item) => item.light === 'red' && !item.refused && item.days >= NEED_RULES.remindAfterDays)
    .map((item) => ({
      id: needWarningId(item.def.id),
      level: 'soon',
      key: `needs.warn.${item.state}`,
      names: { name: `needs.name.${item.def.id}`, why: `needs.why.${item.def.id}` },
      spot: item.building ? middleOf(item.building) : null,
      fix: item.def.service ? { panel: 'services', tab: item.def.service } : { panel: 'transport' },
    }));
}

/** Higher buildings burn more easily and make more rubbish: said before it is real, one after the other (growing-care.md). */
function careWarnings(world: TerrainWorld): CityWarning[] {
  if (world.careDays <= 0 || world.population < CARE.fromResidents) return [];
  const list: CityWarning[] = [];
  const far = tallFarFromFire(world);
  if (far.length >= CARE.fire.warnFromBuildings) {
    const left = CARE.fire.startsOnDay - world.careDays;
    list.push({
      id: 'tallFire', level: 'soon', key: left > 0 ? 'warn.tallFire.soon' : 'warn.tallFire.now', vars: { n: far.length, days: left, km: CARE.fire.nearMeters / 1000, level: CARE.fire.tallLevel },
      spot: middleOf(far[0]), spots: placesOf(far), fix: { panel: 'services', tab: 'fire' },
    });
  }
  if (world.careDays >= CARE.rubbish.warnOnDay) {
    const { made, capacity } = rubbishAhead(world);
    if (capacity > 0 && made > capacity * CARE.rubbish.warnFromShare) {
      const left = CARE.rubbish.startsOnDay - world.careDays;
      list.push({ id: 'rubbishFull', level: 'soon', key: left > 0 ? 'warn.rubbishFull.soon' : 'warn.rubbishFull.now', vars: { made: Math.round(made), capacity: Math.round(capacity), days: left }, spot: null, fix: { panel: 'utilities', tab: 'garbage' } });
    }
  }
  return list;
}

/** What a building's own idea has to say in time (building-ideas.md). */
function ideaWarnings(world: TerrainWorld): CityWarning[] {
  const list: CityWarning[] = [];
  const { yards, free, daysLeft, relieved } = cemeteryOutlook(world);
  if (yards.length > 0 && !relieved && free <= DEATHCARE.warnAt) {
    const place = { spot: middleOf(yards[0]), spots: placesOf(yards), fix: { panel: 'service' as const, id: yards[0].id } };
    if (free === 0) list.push({ id: 'cemeteryFull', level: 'now', key: 'warn.cemeteryFull', vars: { days: Math.min(...yards.map(nextSpaceIn)) }, ...place });
    else list.push({ id: 'cemeteryLow', level: 'soon', key: daysLeft === null ? 'warn.cemeteryLow.keeps' : 'warn.cemeteryLow.days', vars: { free, n: daysLeft ?? 0 }, ...place });
  }
  const schools = fullSchools(world);
  if (schools.length > 0) {
    list.push({ id: 'schoolFull', level: 'soon', key: schools.length === 1 ? 'warn.schoolFull.one' : 'warn.schoolFull.many', vars: { n: schools.length }, names: { name: serviceCard(schools[0].cardId)!.nameKey }, spot: middleOf(schools[0]), spots: placesOf(schools), fix: { panel: 'service', id: schools[0].id } });
  }
  return list;
}

/** People move in slower than they could, and why. */
function growthWarning(world: TerrainWorld): CityWarning | null {
  const line = growthSentence(world);
  return line?.slow ? { id: 'slowGrowth', level: 'soon', key: line.key, vars: line.vars, spot: null, fix: { panel: 'approval' } } : null;
}

/**
 * Everything the city should be told before it hurts, most urgent first. `shown` holds the warnings on
 * screen now: a road that hovers around the line does not blink in and out.
 */
export function cityWarnings(world: TerrainWorld, day: number, shown: ReadonlySet<WarningId> = new Set()): CityWarning[] {
  if (world.meta.mode === 'sandbox' && world.buildings.length === 0) return [];
  const busyRoad = roadWarning(world, shown.has('roadNearFull'));
  const ideas = ideaWarnings(world);
  return [
    fireWarning(world),
    // The cause before what follows from it: a broken plant first, then the dark buildings.
    ...wearWarnings(world).filter((item) => item.level === 'now'),
    ...missingWarnings(world),
    plantWarning(world),
    ...ideas.filter((item) => item.level === 'now'),
    moneyWarning(world),
    decisionWarning(world),
    buildersWarning(world),
    rebuildWarning(world),
    emptyingWarning(world),
    approvalWarning(world),
    powerWarning(world, day),
    busyRoad ?? roadForecast(world),
    ...wearWarnings(world).filter((item) => item.level === 'soon'),
    ...ideas.filter((item) => item.level === 'soon'),
    ...careWarnings(world),
    growthWarning(world),
    ...needWarnings(world),
  ].filter((item): item is CityWarning => item !== null);
}
