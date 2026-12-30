import messages from '../data/messages.json';
import type { Sentence } from './lotReason';
import type { TileCoord } from './world';

/** News the city brings up by itself, as a pop-up. An answer to the player's own click never waits in this line. */
export interface CityNews extends Sentence {
  /** What to say when it is true for several places; `{n}` is how many. */
  many?: string;
  spots: TileCoord[];
  /** Grows when the same news arrives again: the reading time starts over. */
  count: number;
}

const samePlace = (a: TileCoord, b: TileCoord): boolean => a.x === b.x && a.z === b.z;

/**
 * Put news in line. The same problem in another place joins the message that is there. When the line is
 * full, the oldest one behind the message being read goes to the news list instead (126).
 */
export function queueNews(line: readonly CityNews[], news: Omit<CityNews, 'count'>): { line: CityNews[]; toList: CityNews[] } {
  const same = line.findIndex((item) => item.key === news.key);
  if (same >= 0) {
    const old = line[same];
    const spots = [...old.spots, ...news.spots.filter((spot) => !old.spots.some((known) => samePlace(known, spot)))];
    return { line: line.map((item, index) => (index === same ? { ...news, spots, count: old.count + 1 } : item)), toList: [] };
  }
  const next = [...line, { ...news, count: 1 }];
  const over = Math.max(0, next.length - messages.popupsInLine);
  return { line: [next[0], ...next.slice(1 + over)], toList: next.slice(1, 1 + over) };
}

/** The words of a pop-up: one place by name, several by number. */
export function newsSentence(news: CityNews): Sentence {
  if (!news.many || news.spots.length < 2) return news;
  return { key: news.many, vars: { ...news.vars, n: news.spots.length } };
}
