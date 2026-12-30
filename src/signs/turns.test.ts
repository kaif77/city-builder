import { describe, expect, it } from 'vitest';
import data from '../data/signs.json';
import { SIGN_ORDER, signLevel, type PinKind, type SupplyPin } from '../render/supplyPins';
import { SignTurns, type TurnView } from './turns';

/** Whose words are on the map, and when (`docs/specs/building-signs.md` §2, §4 and §20). */
const pin = (kind: PinKind, ids: string[], more: Partial<SupplyPin> = {}): SupplyPin => ({ kind, x: 0, z: 0, top: 0, count: ids.length, buildingId: ids[0], keys: ids.map((id) => `${kind}:${id}`), ...more });
const view = (more: Partial<TurnView> = {}): TurnView => ({ ms: 100, running: true, tool: false, quiet: false, phone: false, held: null, seconds: () => 6, onScreen: () => true, fits: () => true, ...more });
/** A city that has been looked at once, without a problem. */
const started = () => {
  const turns = new SignTurns();
  turns.sync([], 0);
  return turns;
};
const open = (turns: SignTurns) => turns.open.map((item) => item.key);

describe('when a bubble opens and closes', () => {
  it('a new problem opens one bubble, which closes after its reading time and leaves the sign', () => {
    const turns = started();
    expect(turns.sync([pin('power', ['a'])], 1)).toBe(true);
    turns.step(view());
    expect(open(turns)).toEqual(['power:a']);
    for (let i = 0; i < 59; i += 1) turns.step(view());
    expect(turns.open).toHaveLength(1);
    turns.step(view());
    expect(turns.open).toHaveLength(0);
    // Nothing opens it again while the problem lasts, at any game speed.
    for (let hour = 2; hour < 200; hour += 1) { turns.sync([pin('power', ['a'])], hour); turns.step(view()); }
    expect(turns.open).toHaveLength(0);
  });

  it('its time stands still while the game is paused or the mouse is on it', () => {
    const turns = started();
    turns.sync([pin('power', ['a'])], 1);
    turns.step(view());
    for (let i = 0; i < 200; i += 1) turns.step(view(i % 2 ? { running: false } : { held: 'power:a' }));
    expect(turns.open[0].left).toBe(6000);
  });

  it('three open at once, the worst first, and the rest follow in turn; one on a phone', () => {
    const pins = [pin('smoke', ['e']), pin('water', ['c']), pin('garbage', ['d']), pin('fire', ['a']), pin('power', ['b'])];
    const turns = started();
    turns.sync(pins, 1);
    turns.step(view());
    expect(open(turns)).toEqual(['fire:a', 'power:b', 'water:c']);
    turns.close('fire:a');
    turns.step(view());
    expect(open(turns)).toContain('garbage:d');
    const phone = started();
    phone.sync(pins, 1);
    phone.step(view({ phone: true }));
    expect(open(phone)).toEqual(['fire:a']);
  });

  it('a group shares one bubble, and one more home only changes the number', () => {
    const turns = started();
    turns.sync([pin('power', ['a', 'b', 'c', 'd', 'e', 'f'])], 1);
    turns.step(view());
    expect(turns.open).toHaveLength(1);
    expect(turns.open[0].pin.count).toBe(6);
    turns.close();
    expect(turns.sync([pin('power', ['a', 'b', 'c', 'd', 'e', 'f', 'g'])], 2)).toBe(false);
    turns.step(view());
    expect(turns.open).toHaveLength(0);
  });

  it('zooming regroups the signs without opening anything again', () => {
    const turns = started();
    turns.sync([pin('power', ['a', 'b'])], 1);
    turns.step(view());
    turns.close();
    turns.sync([pin('power', ['a']), pin('power', ['b'])], 1);
    turns.step(view());
    expect(turns.open).toHaveLength(0);
  });

  it('a problem that was there when the city was loaded opens nothing, also when it was hidden behind a worse one', () => {
    const turns = new SignTurns();
    expect(turns.sync([pin('power', ['a'], { hidden: ['water:a'] })], 5)).toBe(false);
    turns.step(view());
    turns.sync([pin('water', ['a'])], 6);
    turns.step(view());
    expect(turns.open).toHaveLength(0);
  });

  it('when the worst is fixed the next one speaks up, but only if it was never read', () => {
    const turns = started();
    turns.sync([pin('power', ['a'], { hidden: ['water:a'] })], 1);
    turns.step(view());
    turns.sync([pin('water', ['a'])], 2);
    turns.step(view());
    expect(open(turns)).toEqual(['water:a']);
    turns.close();
    turns.sync([pin('fire', ['a'], { hidden: ['water:a'] })], 3);
    turns.step(view());
    turns.sync([pin('water', ['a'])], 4);
    turns.step(view());
    expect(turns.open).toHaveLength(0);
  });

  it('a problem that gets worse opens again', () => {
    const turns = started();
    turns.sync([pin('poor', ['p'])], 1);
    turns.step(view());
    turns.close();
    turns.sync([pin('broken', ['p'])], 2);
    turns.step(view());
    expect(open(turns)).toEqual(['broken:p']);
  });

  it('a fixed problem takes its bubble along, and one that was still waiting never opens', () => {
    const turns = started();
    turns.sync([pin('power', ['a'])], 1);
    turns.step(view());
    turns.sync([], 2);
    expect(turns.open).toHaveLength(0);
    turns.sync([pin('water', ['b'])], 3);
    turns.step(view({ onScreen: () => false }));
    turns.sync([], 4);
    turns.step(view());
    expect(turns.open).toHaveLength(0);
  });

  it('the bubble of a group goes on for the others when the home that opened it is fixed', () => {
    const turns = started();
    turns.sync([pin('power', ['a', 'b'])], 1);
    turns.step(view());
    turns.sync([pin('power', ['b'])], 2);
    expect(open(turns)).toEqual(['power:b']);
  });

  it('a problem that comes back within a game day stays quiet, and later it speaks up again', () => {
    const back = (hour: number) => {
      const turns = started();
      turns.sync([pin('power', ['a'])], 1);
      turns.step(view());
      turns.sync([], 2);
      turns.sync([pin('power', ['a'])], hour);
      turns.step(view());
      return turns.open.length;
    };
    expect(back(1 + data.open.againDays * 24)).toBe(0);
    expect(back(2 + data.open.againDays * 24)).toBe(1);
  });
});

describe('what holds a bubble back', () => {
  it('a tool in hand closes the words and opens none; they follow when it is put down', () => {
    const turns = started();
    turns.sync([pin('power', ['a'])], 1);
    turns.step(view());
    turns.step(view({ tool: true }));
    expect(turns.open).toHaveLength(0);
    turns.sync([pin('power', ['a']), pin('fire', ['b'])], 2);
    turns.step(view({ tool: true }));
    expect(turns.open).toHaveLength(0);
    turns.step(view());
    // The one that was read already stays closed.
    expect(open(turns)).toEqual(['fire:b']);
  });

  it('off the screen it waits; an open one that leaves the screen closes', () => {
    const turns = started();
    turns.sync([pin('power', ['a'])], 1);
    turns.step(view({ onScreen: () => false }));
    expect(turns.open).toHaveLength(0);
    turns.step(view());
    expect(turns.open).toHaveLength(1);
    turns.step(view({ onScreen: () => false }));
    turns.step(view());
    expect(turns.open).toHaveLength(0);
  });

  it('without room it waits, and an open one that a panel covers waits again', () => {
    const turns = started();
    turns.sync([pin('power', ['a'])], 1);
    turns.step(view({ fits: () => false }));
    expect(turns.open).toHaveLength(0);
    turns.step(view());
    turns.step(view({ fits: () => false }));
    expect(turns.open).toHaveLength(0);
    turns.step(view());
    expect(turns.open).toHaveLength(1);
  });

  it('when two get in each other’s way the worse one stays', () => {
    const turns = started();
    turns.sync([pin('garbage', ['g']), pin('fire', ['f'])], 1);
    turns.step(view());
    expect(turns.open).toHaveLength(2);
    turns.step(view({ fits: (_, others) => others.length === 0 }));
    expect(open(turns)).toEqual(['fire:f']);
  });

  it('on Quiet only the serious ones open, and the others do not pile up', () => {
    const turns = started();
    turns.sync([pin('garbage', ['g']), pin('power', ['p'])], 1);
    turns.step(view({ quiet: true }));
    expect(open(turns)).toEqual(['power:p']);
    turns.step(view());
    expect(open(turns)).toEqual(['power:p']);
  });

  it('hints and building work never open by themselves, but the player can read them', () => {
    for (const item of [pin('worn', ['w']), pin('wait', ['h']), pin('work-3', ['s'], { keys: ['work:s'] })]) {
      const turns = started();
      expect(turns.sync([item], 1)).toBe(false);
      turns.step(view());
      expect(turns.open).toHaveLength(0);
      turns.ask(item, 'hover', 6, false);
      expect(turns.open).toHaveLength(1);
    }
  });
});

describe('the player asks', () => {
  it('reading by hand counts as read', () => {
    const turns = started();
    const item = pin('power', ['a']);
    turns.sync([item], 1);
    turns.step(view({ onScreen: () => false }));
    turns.ask(item, 'tap', 6, false);
    turns.close();
    turns.step(view());
    expect(turns.open).toHaveLength(0);
  });

  it('what the mouse opens does not run out of time, and makes way for the next one', () => {
    const turns = new SignTurns();
    const items = [pin('power', ['a']), pin('water', ['b'])];
    turns.sync(items, 1);
    turns.ask(items[0], 'hover', 6, false);
    for (let i = 0; i < 100; i += 1) turns.step(view());
    expect(open(turns)).toEqual(['power:a']);
    turns.ask(items[1], 'hover', 6, false);
    expect(open(turns)).toEqual(['water:b']);
  });

  it('on a phone there is only ever one', () => {
    const turns = started();
    const items = [pin('fire', ['a']), pin('water', ['b'])];
    turns.sync(items, 1);
    turns.step(view({ phone: true }));
    turns.ask(items[1], 'tap', 6, true);
    turns.step(view({ phone: true }));
    expect(open(turns)).toEqual(['water:b']);
  });

  it('Show finds the sign of its kind near the place', () => {
    const turns = new SignTurns();
    const [near, other] = [pin('power', ['a'], { x: 5, z: 5 }), pin('water', ['b'], { x: 4, z: 5 })];
    turns.sync([near, other], 1);
    expect(turns.near(4, 5, 4, 'power')).toBe(near);
    expect(turns.near(4, 5, 4)).toBe(other);
    expect(turns.near(40, 5, 4, 'power')).toBeNull();
  });
});

describe('what is out of view', () => {
  it('one arrow for each serious kind, to the nearest place, worst first and three at most; none for what can wait', () => {
    const turns = new SignTurns();
    turns.sync([
      pin('power', ['far'], { x: 90 }), pin('power', ['near'], { x: 30 }), pin('water', ['w'], { x: 40 }), pin('sewage', ['s'], { x: 40 }), pin('fire', ['f'], { x: 80 }),
      pin('garbage', ['g'], { x: 20 }), pin('wait', ['h'], { x: 20 }), pin('broken', ['seen'], { x: 1 }),
    ], 1);
    const away = turns.away((item) => item.x < 10, 0, 0, data.arrows.most);
    expect(away.map((item) => item.keys![0])).toEqual(['fire:f', 'power:near', 'water:w']);
    expect(turns.away((item) => item.x < 10, 0, 0, data.arrows.mostPhone)).toHaveLength(1);
  });
});

describe('the order in signs.json', () => {
  it('is the table of the spec', () => {
    expect(SIGN_ORDER).toEqual(['fire', 'broken', 'break', 'power', 'water', 'sewage', 'ill', 'rest', 'emptying', 'declining', 'cemeteryFull', 'rebuildStopped', 'roadNearFull', 'abandoned', 'garbage', 'poor', 'schoolFull', 'cemeteryLow', 'roadFilling', 'smoke', 'tallFire', 'worn', 'wait', 'work']);
    expect(signLevel(pin('wait', ['h'], { stopped: 'now' }))).toBe('now');
    expect(signLevel(pin('wait', ['h'], { stopped: 'soon' }))).toBe('soon');
  });
});
