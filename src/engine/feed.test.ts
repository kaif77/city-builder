import { describe, expect, it } from 'vitest';
import {
  FEED,
  PERSONAS,
  TEMPLATES,
  allows,
  applySavedFeed,
  defaultFeed,
  emitFacts,
  emitFeed,
  feedHistory,
  feedMinute,
  feedOf,
  feedToSave,
  markFeedRead,
  persona,
  refreshFeed,
  setVerbosity,
  templateById,
  templateFor,
  tickerPosts,
  unreadCount,
  visiblePosts,
} from './feed';
import { flatWorld } from '../test/worlds';
import { TUTORIAL_STEPS } from './tutorial';

/**
 * The city feed (`city-info-feed.md` §2, §4, §10, §17, §19, §20 and §21) — Phase 8.
 *
 * Every rule the spec gives has its own case: one post per trigger inside its cooldown, a fold
 * instead of a duplicate, the verbosity gate, the card limit and its severity order, the unread
 * marker, the ring buffer and the save. The numbers are read from the data files, never repeated.
 */

const AT = { day: 1, minute: 600 };

describe('the guide’s step posts (tutorial.md §6)', () => {
  it('has one guide row per tutorial step, once each', () => {
    for (const step of TUTORIAL_STEPS) {
      const template = templateFor('guideStep', step.id);
      expect(template, step.id).toBeTruthy();
      expect(template?.persona).toBe('guide');
      expect(template?.once).toBe(true);
      expect(template?.severity).toBe(0);
    }
    expect(TEMPLATES.filter((row) => row.trigger === 'guideStep')).toHaveLength(TUTORIAL_STEPS.length);
  });

  it('posts a step once and then stays quiet', () => {
    const world = flatWorld();
    const first = emitFeed(world, { trigger: 'guideStep', variant: 'look', day: 1, minute: 600 });
    expect(first?.textKey).toBe('feed.post.step.look');
    expect(first?.personaId).toBe('guide');
    expect(emitFeed(world, { trigger: 'guideStep', variant: 'look', day: 2, minute: 600 })).toBeNull();
    expect(feedHistory(world)).toHaveLength(1);
  });
});

describe('the feed’s data', () => {
  it('has the twelve personas from the spec, each with a unique id and handle', () => {
    expect(PERSONAS).toHaveLength(12);
    expect(new Set(PERSONAS.map((entry) => entry.id)).size).toBe(PERSONAS.length);
    expect(new Set(PERSONAS.map((entry) => entry.handle)).size).toBe(PERSONAS.length);
    for (const person of PERSONAS) {
      expect(person.name.length).toBeGreaterThan(0);
      expect(person.roleKey.startsWith('feed.role.')).toBe(true);
    }
    expect(persona('advisor_transport')?.name).toBe('Owen Brady');
    expect(persona('noSuchPerson')).toBeUndefined();
  });

  it('points every template at a real persona, a real key and a sane severity', () => {
    for (const template of TEMPLATES) {
      expect(persona(template.persona), template.id).toBeDefined();
      expect(template.textKey.startsWith('feed.post.'), template.id).toBe(true);
      expect([0, 1, 2]).toContain(template.severity);
      expect(template.cooldownDays).toBeGreaterThanOrEqual(0);
      expect(template.likes).toBeGreaterThanOrEqual(0);
    }
    expect(templateById('fireStarted')?.persona).toBe('citizen_ray');
    // Phase 9 turned the last two on: every template the game knows about is built now.
    expect(TEMPLATES.filter((entry) => entry.built === false).map((entry) => entry.id)).toEqual([]);
  });

  it('picks a variant by its own name, and the plain row when no variant is asked for', () => {
    expect(templateFor('dailyBalance', 'profit')?.id).toBe('dailyProfit');
    expect(templateFor('dailyBalance', 'loss')?.id).toBe('dailyLoss');
    expect(templateFor('fire')?.id).toBe('fireStarted');
    expect(templateFor('dailyBalance', 'nonsense')).toBeUndefined();
  });
});

describe('posting (spec §2 and §4)', () => {
  it('writes one post with its persona, time, words, likes and reposts', () => {
    const world = flatWorld({ size: 16 });
    const post = emitFeed(world, { trigger: 'fire', ...AT, vars: { name: 'Homes' }, focus: { x: 3, z: 4 } });
    expect(post).not.toBeNull();
    expect(post!.personaId).toBe('citizen_ray');
    expect(post!.severity).toBe(2);
    expect(post!.textKey).toBe('feed.post.fireStarted');
    expect(post!.vars.name).toBe('Homes');
    expect(post!.day).toBe(1);
    expect(post!.minute).toBe(600);
    expect(post!.likes).toBe(templateById('fireStarted')!.likes);
    expect(post!.reposts).toBe(templateById('fireStarted')!.reposts);
    expect(post!.repeats).toBe(1);
    expect(post!.focus).toEqual({ x: 3, z: 4 });
    expect(feedHistory(world)).toHaveLength(1);
  });

  it('never posts the same template twice on one day — it folds into ×N', () => {
    const world = flatWorld({ size: 16 });
    const first = emitFeed(world, { trigger: 'fire', ...AT, vars: { name: 'Shops' } });
    const again = emitFeed(world, { trigger: 'fire', ...AT, vars: { name: 'Shops' } });
    expect(again).toBeNull();
    expect(feedOf(world).posts).toHaveLength(1);
    expect(feedOf(world).posts[0].repeats).toBe(2);
    expect(first!.repeats).toBe(2);
  });

  it('waits out the cooldown, then posts again', () => {
    const world = flatWorld({ size: 16 });
    const cooldown = templateById('noPower')!.cooldownDays;
    expect(cooldown).toBeGreaterThan(0);
    expect(emitFeed(world, { trigger: 'noPower', day: 1, minute: 0, vars: { n: 2 } })).not.toBeNull();
    // Two days later: still cooling down, so it folds into the same card.
    expect(emitFeed(world, { trigger: 'noPower', day: 3, minute: 0, vars: { n: 2 } })).toBeNull();
    expect(feedOf(world).posts).toHaveLength(1);
    // The day the cooldown ends, it posts again as a new card.
    expect(emitFeed(world, { trigger: 'noPower', day: 1 + cooldown, minute: 0, vars: { n: 3 } })).not.toBeNull();
    expect(feedOf(world).posts).toHaveLength(2);
  });

  it('posts a `once` template only once in a city’s life', () => {
    const world = flatWorld({ size: 16 });
    expect(emitFeed(world, { trigger: 'firstRoad', day: 1, minute: 0, vars: { n: 4 } })).not.toBeNull();
    expect(emitFeed(world, { trigger: 'firstRoad', day: 9, minute: 0, vars: { n: 9 } })).toBeNull();
    expect(feedOf(world).posts).toHaveLength(1);
  });

  it('posts the neighbour and shelf triggers Phase 9 turned on', () => {
    const world = flatWorld({ size: 16 });
    expect(emitFeed(world, { trigger: 'dealRequest', ...AT, vars: { town: 'Northport' } })).not.toBeNull();
    expect(emitFeed(world, { trigger: 'neighbourNews', ...AT, vars: { town: 'Northport' } })).not.toBeNull();
    expect(emitFeed(world, { trigger: 'shelvesEmpty', ...AT })).not.toBeNull();
    expect(feedOf(world).posts).toHaveLength(3);
  });

  it('posts nothing at all before anything happens', () => {
    const world = flatWorld({ size: 16 });
    expect(feedOf(world)).toEqual(defaultFeed());
    expect(visiblePosts(world, AT)).toEqual([]);
    expect(unreadCount(world)).toBe(0);
  });
});

describe('verbosity (spec §17, owner answer 2026-11-18)', () => {
  it('lets Quiet hear only severity 2', () => {
    expect(allows('quiet', 0)).toBe(false);
    expect(allows('quiet', 1)).toBe(false);
    expect(allows('quiet', 2)).toBe(true);
  });

  it('lets To the point hear everything but the small talk, and Chatty hear it all', () => {
    expect(allows('normal', 0)).toBe(false);
    expect(allows('normal', 1)).toBe(true);
    expect(allows('chatty', 0)).toBe(true);
  });

  it('filters a post at the moment it is written, and keeps what was already there', () => {
    const world = flatWorld({ size: 16 });
    emitFeed(world, { trigger: 'fire', ...AT, vars: { name: 'Shops' } });
    setVerbosity(world, 'quiet');
    expect(emitFeed(world, { trigger: 'firstZone', ...AT, vars: { n: 3 } })).toBeNull();
    expect(emitFeed(world, { trigger: 'noWater', ...AT, vars: { n: 1 } })).not.toBeNull();
    expect(feedOf(world).posts).toHaveLength(2);
  });

  it('falls back to the default for a junk level', () => {
    const world = flatWorld({ size: 16 });
    expect(setVerbosity(world, 'loud' as never)).toBe('chatty');
  });
});

describe('Sandbox hides money (spec §9)', () => {
  it('drops a money post and keeps the rest', () => {
    const world = flatWorld({ size: 16, mode: 'sandbox' });
    setVerbosity(world, 'chatty');
    expect(emitFeed(world, { trigger: 'dailyBalance', variant: 'profit', ...AT, vars: { amount: '10' } })).toBeNull();
    expect(emitFeed(world, { trigger: 'sandboxMoney', ...AT })).not.toBeNull();
    expect(feedOf(world).posts).toHaveLength(1);
  });

  it('posts the balance in Classic', () => {
    const world = flatWorld({ size: 16, mode: 'classic' });
    expect(emitFeed(world, { trigger: 'dailyBalance', variant: 'loss', ...AT, vars: { amount: '5' } })).not.toBeNull();
  });
});

describe('the cards (spec §2, §4, §12)', () => {
  it('shows the newest three, worst first', () => {
    const world = flatWorld({ size: 16 });
    setVerbosity(world, 'chatty');
    // Four quiet posts and one warning in the same minute.
    emitFeed(world, { trigger: 'tip', variant: 'road', ...AT });
    emitFeed(world, { trigger: 'arrival', ...AT, vars: { n: 4 } });
    emitFeed(world, { trigger: 'fire', ...AT, vars: { name: 'Homes' } });
    emitFeed(world, { trigger: 'firstZone', ...AT, vars: { n: 2 } });
    emitFeed(world, { trigger: 'dailyBalance', variant: 'profit', ...AT, vars: { amount: '1' } });
    const cards = visiblePosts(world, AT);
    expect(cards).toHaveLength(FEED.visible);
    expect(cards[0].severity).toBe(2);
  });

  it('drops a card that is older than the card window, but keeps it in the history', () => {
    const world = flatWorld({ size: 16 });
    emitFeed(world, { trigger: 'fire', day: 1, minute: 0, vars: { name: 'Homes' } });
    const later = { day: 3, minute: 0 };
    expect(feedMinute(later.day, later.minute) - feedMinute(1, 0)).toBeGreaterThan(FEED.cardMinutes);
    expect(visiblePosts(world, later)).toEqual([]);
    expect(feedHistory(world)).toHaveLength(1);
  });

  it('keeps the ring buffer at its cap and drops the oldest first', () => {
    const world = flatWorld({ size: 16 });
    for (let day = 1; day <= FEED.keep + 10; day += 1) {
      emitFeed(world, { trigger: 'fire', day, minute: 0, vars: { name: 'Homes' } });
    }
    expect(feedOf(world).posts).toHaveLength(FEED.keep);
    expect(feedHistory(world)[0].day).toBe(FEED.keep + 10);
  });

  it('puts the newest headlines in the ticker, newest first', () => {
    const world = flatWorld({ size: 16 });
    emitFeed(world, { trigger: 'fire', day: 1, minute: 0, vars: { name: 'A' } });
    emitFeed(world, { trigger: 'fire', day: 2, minute: 0, vars: { name: 'B' } });
    emitFeed(world, { trigger: 'firstZone', day: 2, minute: 60, vars: { n: 1 } });
    // One line per kind of news: yesterday's fire is not a headline beside today's.
    const lines = tickerPosts(world, { day: 2, minute: 120 });
    expect(lines.map((line) => templateById(line.templateId)?.trigger)).toEqual(['firstZone', 'fire']);
    expect(lines[1].vars.name).toBe('B');
  });

  it('puts the money of the day first after midnight, behind serious news only, and for six hours', () => {
    const world = flatWorld({ size: 16 });
    emitFeed(world, { trigger: 'dailyBalance', variant: 'loss', day: 2, minute: 0, vars: { amount: '5' } });
    emitFeed(world, { trigger: 'firstZone', day: 2, minute: 0, vars: { n: 1 } });
    const at = (minute: number) => tickerPosts(world, { day: 2, minute }).map((line) => templateById(line.templateId)?.trigger);
    expect(at(1)).toEqual(['dailyBalance', 'firstZone']);
    expect(at(6 * 60)).toEqual(['dailyBalance', 'firstZone']);
    expect(at(6 * 60 + 1)).toEqual(['firstZone', 'dailyBalance']);
    emitFeed(world, { trigger: 'fire', day: 2, minute: 1, vars: { name: 'A' } });
    expect(at(2)).toEqual(['fire', 'dailyBalance', 'firstZone']);
  });

  it('lets a piece of news leave the ticker after twelve game hours (play-test 46)', () => {
    const world = flatWorld({ size: 16 });
    emitFeed(world, { trigger: 'fire', day: 1, minute: 0, vars: { name: 'A' } });
    expect(tickerPosts(world, { day: 1, minute: 12 * 60 })).toHaveLength(1);
    expect(tickerPosts(world, { day: 1, minute: 12 * 60 + 1 })).toEqual([]);
  });

  it('keeps a lasting problem while it is true, with today\'s number, and drops it when fixed (64, 88, 122)', () => {
    const world = flatWorld({ size: 16 });
    const fact = (n: number) => ({ trigger: 'noPower' as const, vars: { n } });
    const at = { day: 9, minute: 0 };
    emitFacts(world, { noPower: fact(12) } as never, { day: 1, minute: 0 });
    expect(refreshFeed(world, { noPower: fact(7) } as never)).toBe(true);
    expect(tickerPosts(world, at)[0].vars.n).toBe(7);
    expect(refreshFeed(world, { noPower: fact(7) } as never)).toBe(false);
    expect(refreshFeed(world, { noPower: null } as never)).toBe(true);
    expect(tickerPosts(world, at)).toEqual([]);
    refreshFeed(world, { noPower: fact(3) } as never);
    expect(tickerPosts(world, at)[0].vars.n).toBe(3);
  });
});

describe('the unread marker (spec §2)', () => {
  it('counts everything until the feed is opened, then nothing', () => {
    const world = flatWorld({ size: 16 });
    emitFeed(world, { trigger: 'fire', day: 1, minute: 0, vars: { name: 'A' } });
    emitFeed(world, { trigger: 'firstZone', day: 2, minute: 0, vars: { n: 1 } });
    expect(unreadCount(world)).toBe(2);
    expect(markFeedRead(world)).toBe(2);
    expect(unreadCount(world)).toBe(0);
    emitFeed(world, { trigger: 'fire', day: 3, minute: 0, vars: { name: 'B' } });
    expect(unreadCount(world)).toBe(1);
  });

  it('treats a marker that has left the buffer as “everything here is new”', () => {
    const world = flatWorld({ size: 16 });
    emitFeed(world, { trigger: 'fire', day: 1, minute: 0, vars: { name: 'A' } });
    markFeedRead(world);
    for (let day = 2; day <= FEED.keep + 2; day += 1) {
      emitFeed(world, { trigger: 'fire', day, minute: 0, vars: { name: `B${day}` } });
    }
    expect(unreadCount(world)).toBe(FEED.keep);
  });
});

describe('saving the feed (spec §10)', () => {
  it('round-trips the posts, the cooldowns, the marker and the level', () => {
    const world = flatWorld({ size: 16 });
    emitFeed(world, { trigger: 'fire', ...AT, vars: { name: 'Homes' }, focus: { x: 2, z: 2 } });
    setVerbosity(world, 'chatty');
    markFeedRead(world);
    const saved = feedToSave(world);

    const loaded = flatWorld({ size: 16 });
    applySavedFeed(loaded, saved);
    expect(feedOf(loaded).posts).toEqual(feedOf(world).posts);
    expect(feedOf(loaded).lastDay['fireStarted']).toBe(1);
    expect(feedOf(loaded).verbosity).toBe('chatty');
    expect(feedOf(loaded).lastReadId).toBe(feedOf(world).lastReadId);
    // A loaded city still knows it already posted that template on that day.
    expect(emitFeed(loaded, { trigger: 'fire', day: 1, minute: 0, vars: { name: 'Homes' } })).toBeNull();
  });

  it('loads an older save as an empty feed, and drops junk records', () => {
    const world = flatWorld({ size: 16 });
    applySavedFeed(world, null);
    expect(feedOf(world).posts).toEqual([]);
    expect(feedOf(world).verbosity).toBe('chatty');

    applySavedFeed(world, {
      posts: [
        null,
        'junk',
        { id: 'x' },
        { id: 'good', templateId: 'noSuchTemplate', personaId: 'guide', textKey: 'feed.post.welcome', severity: 0, day: 1 },
        { id: 'other', templateId: 'fireStarted', personaId: 'nobody', textKey: 'feed.post.fireStarted', severity: 2, day: 1 },
      ],
      lastDay: { fireStarted: 2, noSuchTemplate: 4 },
      verbosity: 'loud',
    });
    expect(feedOf(world).posts).toEqual([]);
    expect(feedOf(world).lastDay).toEqual({ fireStarted: 2 });
    expect(feedOf(world).verbosity).toBe('chatty');
  });

  it('caps a loaded buffer at the ring size', () => {
    const world = flatWorld({ size: 16 });
    const posts = Array.from({ length: FEED.keep + 5 }, (_value, index) => ({
      id: `fireStarted:1:${index}`,
      templateId: 'fireStarted',
      personaId: 'citizen_ray',
      textKey: 'feed.post.fireStarted',
      severity: 2,
      day: 1,
      minute: 0,
      vars: {},
      likes: 1,
      reposts: 1,
      repeats: 1,
    }));
    applySavedFeed(world, { posts, verbosity: 'normal', lastDay: {}, lastReadId: null, nextId: 500 });
    expect(feedOf(world).posts).toHaveLength(FEED.keep);
  });
});
