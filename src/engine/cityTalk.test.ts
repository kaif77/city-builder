import { describe, expect, it } from 'vitest';
import english from '../i18n/locales/en.json';
import messages from '../data/messages.json';
import { buildTestCity } from '../test/perfCity';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import type { CityWarning } from './cityWarnings';
import { applySavedFeed, feedOf, feedToSave, listNews, setVerbosity, tickerPosts, unreadCount } from './feed';
import { newsSentence, queueNews, type CityNews } from './newsQueue';
import { RESIDENTS, TALK, TOPICS, latestVoices, resident, sayThanks, secondsBetween, speakUp, voicesOf, whatPeopleFeel } from './residents';
import { emptyWarningLog, stepWarningLog } from './warningLog';
import type { TerrainWorld } from './world';
import { zoneValue } from './zones';

/** Play-test 20k, group 7: 126, second half, and "City talk". */

function home(world: TerrainWorld, id: string, x: number, z: number, extra: Partial<BuildingRecord> = {}): void {
  world.buildings = [
    ...world.buildings,
    {
      id, typeId: 'homes', densityId: 'low', nameKey: 'zone.type.homes', form: 'house', zoneValue: zoneValue('homes', 'low'), x0: x, z0: z, x1: x, z1: z,
      cells: [{ x, z }], floors: 1, level: 1, state: 'built', builtDay: 1, daysLeft: 0, moveInLeft: 0, capacity: 10, residents: 10,
      jobs: 0, placedBy: 'growth', cardId: null, variant: 0, front: 'N', paid: 0, placedDay: 1, noSewageDays: 0, ...extra,
    } as unknown as BuildingRecord,
  ];
  world.population += 10;
  world.touchBuildings();
}

const town = (): TerrainWorld => {
  const world = flatWorld({ size: 64, mode: 'classic' });
  for (let x = 5; x < 50; x += 1) world.addRoadCell(x, 10);
  for (let i = 0; i < 6; i += 1) home(world, `h${i}`, 6 + i, 11);
  return world;
};
const at = (day: number, minute = 0) => ({ day, minute });

describe('news waits in line (126)', () => {
  const news = (key: string, ...spots: Array<[number, number]>): Omit<CityNews, 'count'> => ({ key, spots: spots.map(([x, z]) => ({ x, z })) });

  it('five wait at most; past that the oldest one nobody is reading yet goes to the list', () => {
    let line: CityNews[] = [];
    const listed: string[] = [];
    for (let i = 0; i < 10; i += 1) {
      const step = queueNews(line, news(`n${i}`));
      line = step.line;
      listed.push(...step.toList.map((item) => item.key));
      expect(line.length).toBeLessThanOrEqual(messages.popupsInLine);
      expect(line[0].key).toBe('n0');
    }
    expect(line.map((item) => item.key)).toEqual(['n0', 'n6', 'n7', 'n8', 'n9']);
    expect(listed).toEqual(['n1', 'n2', 'n3', 'n4', 'n5']);
  });

  it('the same problem in several places is one message that knows every place once', () => {
    const first = queueNews([], { ...news('toast.abandoned', [1, 1]), many: 'toast.abandonedMany' }).line;
    expect(newsSentence(first[0]).key).toBe('toast.abandoned');
    const { line } = queueNews(first, { ...news('toast.abandoned', [1, 1], [4, 4], [5, 5]), many: 'toast.abandonedMany' });
    expect(line).toHaveLength(1);
    expect(line[0].count).toBe(2);
    expect(newsSentence(line[0])).toMatchObject({ key: 'toast.abandonedMany', vars: { n: 3 } });
  });

  it('small news goes to the list, counts as unread, is one card a day and never a headline', () => {
    const world = town();
    listNews(world, { key: 'toast.loanRepaid' }, at(2));
    listNews(world, { key: 'feed.post.homesReady', vars: { n: 1 } }, at(2));
    listNews(world, { key: 'feed.post.homesReady', vars: { n: 4 } }, at(2, 60));
    expect(unreadCount(world)).toBe(2);
    expect(feedOf(world).posts[1].vars).toEqual({ n: 4 });
    expect(tickerPosts(world, at(2, 61))).toEqual([]);
    setVerbosity(world, 'quiet');
    expect(listNews(world, { key: 'toast.loanRepaid' }, at(3))).toBeNull();
    expect(listNews(world, { key: 'toast.loanRepaid' }, at(3), true)).not.toBeNull();
  });

  it('a forecast that comes true is not "fixed"', () => {
    const warning = (id: CityWarning['id']): CityWarning => ({ id, level: 'now', key: '', spot: null, fix: null });
    const filling = stepWarningLog(emptyWarningLog(), [warning('roadFilling')], 1);
    expect(stepWarningLog(filling, [warning('roadNearFull')], 2).fixed).toEqual([]);
    expect(stepWarningLog(filling, [], 2).fixed).toHaveLength(1);
  });
});

describe('people are saying', () => {
  it('has at least 20 residents with their own face, and words for every topic in every manner', () => {
    expect(RESIDENTS.length).toBeGreaterThanOrEqual(20);
    for (const list of [RESIDENTS.map((item) => item.id), RESIDENTS.map((item) => item.name), RESIDENTS.map((item) => JSON.stringify(item.face))]) expect(new Set(list).size).toBe(RESIDENTS.length);
    const say = english.voices.say as Record<string, Record<string, Record<string, string>>>;
    const thanks = english.voices.thanks as Record<string, Record<string, string>>;
    const lines: string[] = [];
    for (const manner of new Set(RESIDENTS.map((item) => item.manner))) {
      for (const { id } of TOPICS) for (let i = 0; i < TALK.phrasings; i += 1) lines.push(say[id][manner][i]);
      for (const id of Object.values(TALK.thanks)) lines.push(thanks[id][manner]);
    }
    expect(lines.every(Boolean)).toBe(true);
    expect(new Set(lines).size).toBe(lines.length);
  });

  it('posts come slower on Quiet and faster on Chatty', () => {
    expect(secondsBetween('normal')).toBe(30);
    expect(secondsBetween('chatty')).toBeLessThan(30);
    expect(secondsBetween('quiet')).toBeGreaterThan(30);
  });

  it('nobody speaks in an empty city', () => {
    const world = flatWorld({ size: 32, mode: 'classic' });
    expect(speakUp(world, at(1))).toBeNull();
    expect(latestVoices(world)).toEqual([]);
  });

  it('says only what is true for the home it comes from, and where that home is', () => {
    const world = town();
    const voice = speakUp(world, at(2))!;
    const heard = whatPeopleFeel(world, 2).find((item) => item.rule.id === voice.topic)!;
    expect(heard.homes.some((item) => item.x0 === voice.focus.x && item.z0 === voice.focus.z)).toBe(true);
    expect(voice.people).toBe(heard.people);
    expect(voice.place.key).toBe('voices.side.middle');
    // Without a power plant nobody praises the light, and everybody misses it.
    expect(heard && whatPeopleFeel(world, 2).find((item) => item.rule.id === 'noPower')?.people).toBe(60);
  });

  it('says each thing once a day, then folds: the old post is brought up to date and moves up', () => {
    const world = town();
    const topics = whatPeopleFeel(world, 2).length;
    for (let i = 0; i < topics; i += 1) speakUp(world, at(2, i));
    expect(new Set(voicesOf(world).map((item) => item.topic)).size).toBe(topics);
    const oldest = voicesOf(world)[0];
    home(world, 'late', 20, 11);
    const again = speakUp(world, at(2, 60))!;
    expect(again.id).toBe(oldest.id);
    expect(voicesOf(world)).toHaveLength(topics);
    expect(latestVoices(world)[0].id).toBe(oldest.id);
    speakUp(world, at(9));
    expect(voicesOf(world)).toHaveLength(topics + 1);
  });

  it('different people take turns, happy and unhappy posts mixed', () => {
    const world = town();
    const said = [0, 1, 2, 3].map((minute) => speakUp(world, at(2, minute))!);
    expect(new Set(said.map((item) => item.residentId)).size).toBe(4);
    expect(new Set(said.map((item) => item.mood)).size).toBe(2);
  });

  it('on Quiet only complaints are heard, and no thanks', () => {
    const world = town();
    setVerbosity(world, 'quiet');
    for (let i = 0; i < 8; i += 1) speakUp(world, at(2, i));
    expect(voicesOf(world).length).toBeGreaterThan(0);
    expect(voicesOf(world).every((item) => item.mood === 'sad')).toBe(true);
    expect(sayThanks(world, { id: 'noPower', spot: null }, at(2))).toBeNull();
  });

  it('money is no topic in Sandbox', () => {
    const world = town();
    world.meta.mode = 'sandbox';
    const money = new Set(TOPICS.filter((item) => item.money).map((item) => item.id));
    expect(whatPeopleFeel(world, 2).some((item) => money.has(item.rule.id))).toBe(false);
  });

  it('the neighbour of a solved problem says thank you; a money problem gets none', () => {
    const world = town();
    const voice = sayThanks(world, { id: 'fire', spot: { x: 11, z: 11 } }, at(3))!;
    expect(voice).toMatchObject({ mood: 'thanks', topic: 'fire', focus: { x: 11, z: 11 } });
    expect(sayThanks(world, { id: 'moneyLow', spot: null }, at(3))).toBeNull();
  });

  it('is saved with the city, loads from old saves, and drops what is not ours', () => {
    const world = town();
    speakUp(world, at(2));
    const saved = JSON.parse(JSON.stringify(feedToSave(world)));
    const copy = town();
    applySavedFeed(copy, { ...saved, voices: [...saved.voices, { id: 9, residentId: 'nobody' }, null] });
    expect(latestVoices(copy)).toEqual(latestVoices(world));
    expect(resident(latestVoices(copy)[0].residentId)).toBeTruthy();
    applySavedFeed(copy, { posts: [], lastDay: {}, lastReadId: null, verbosity: 'normal', nextId: 1 });
    expect(latestVoices(copy)).toEqual([]);
  });

  it('listening to a city of 3,000 buildings is quick', () => {
    const { world } = buildTestCity(256);
    whatPeopleFeel(world, 5);
    const start = performance.now();
    whatPeopleFeel(world, 5);
    const took = performance.now() - start;
    console.info(`whatPeopleFeel: ${took.toFixed(1)} ms for ${world.buildings.length} buildings`);
    expect(took).toBeLessThan(150);
  });
});
