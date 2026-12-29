import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MessageStack, ReadingTime } from './MessageStack';
import { freeSpot, stillGood } from './messageTiming';

const AREA = { left: 8, top: 90, right: 1432, bottom: 800 };
const SIZE = { width: 384, height: 100 };

describe('where a message stands (22, 34, 44, 69, 106)', () => {
  it('beside the middle of a wide screen, where the player builds; the top middle on a phone', () => {
    expect(freeSpot(SIZE, AREA, [])).toEqual({ left: 8, top: 90 });
    const rail = { left: 8, top: 90, right: 60, bottom: 370 };
    expect(freeSpot(SIZE, AREA, [rail])).toEqual({ left: 1048, top: 90 });
    // A 1280 px laptop with the guide's card open: under the card, still not in the middle.
    const guide = { left: 1044, top: 88, right: 1266, bottom: 158 };
    expect(freeSpot(SIZE, { left: 8, top: 110, right: 1272, bottom: 625 }, [rail, guide])).toEqual({ left: 888, top: 166 });
    expect(freeSpot({ width: 340, height: 100 }, { left: 8, top: 150, right: 367, bottom: 700 }, [])).toEqual({ left: 17.5, top: 150 });
  });

  it('never over an open panel', () => {
    const panels = [
      { left: 180, top: 100, right: 1260, bottom: 790 },
      { left: 1200, top: 90, right: 1432, bottom: 300 },
    ];
    const spot = freeSpot(SIZE, AREA, panels);
    expect(spot).toBeNull();
    const small = freeSpot(SIZE, AREA, [{ left: 500, top: 90, right: 950, bottom: 500 }])!;
    expect(small).toEqual({ left: 8, top: 90 });
  });

  it('a tall pile leaves the middle of a wide screen free, where Show puts its place', () => {
    const pile = { width: 384, height: 340 };
    expect(freeSpot(pile, AREA, [])).toEqual({ left: 8, top: 90 });
    // No room beside it: the middle is better than nothing. A phone has no sides at all.
    expect(freeSpot(pile, AREA, [{ left: 8, top: 90, right: 400, bottom: 800 }, { left: 1040, top: 90, right: 1432, bottom: 800 }])).toEqual({ left: 528, top: 90 });
    expect(freeSpot({ width: 340, height: 340 }, { left: 8, top: 150, right: 367, bottom: 700 }, [])).toEqual({ left: 17.5, top: 150 });
  });

  it('stays where it is while that spot still does', () => {
    const panel = { left: 500, top: 90, right: 950, bottom: 500 };
    expect(freeSpot(SIZE, AREA, [panel], { left: 1048, top: 90 })).toEqual({ left: 1048, top: 90 });
    // The panel closes: no jump back.
    expect(freeSpot(SIZE, AREA, [], { left: 1048, top: 90 })).toEqual({ left: 1048, top: 90 });
  });
});

describe('the pile stays put while its place is good', () => {
  it('a card that closes does not call it back, a panel over it or a taller pile moves it', () => {
    const side = { left: 1048, top: 90 };
    expect(stillGood(SIZE, AREA, [], side)).toBe(true);
    expect(stillGood(SIZE, AREA, [{ left: 1000, top: 90, right: 1432, bottom: 400 }], side)).toBe(false);
    expect(stillGood({ width: 384, height: 340 }, AREA, [], { left: 528, top: 90 })).toBe(false);
    expect(stillGood(SIZE, AREA, [], { left: 1300, top: 90 })).toBe(false);
  });
});

describe('reading time in real seconds (126)', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const stack = (paused: boolean, done: () => void) => (
    <MessageStack paused={paused}>{(running) => <ReadingTime id="a" seconds={6} running={running} onDone={done} />}</MessageStack>
  );

  it('ends after its seconds, and stands still while the game is paused', () => {
    const done = vi.fn();
    const view = render(stack(true, done));
    act(() => void vi.advanceTimersByTime(20_000));
    expect(done).not.toHaveBeenCalled();
    view.rerender(stack(false, done));
    act(() => void vi.advanceTimersByTime(5_800));
    expect(done).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(400));
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('stands still while the mouse is over the message', () => {
    const done = vi.fn();
    render(
      <MessageStack paused={false}>
        {(running) => (
          <div data-testid="msg">
            <ReadingTime id="a" seconds={6} running={running} onDone={done} />
          </div>
        )}
      </MessageStack>,
    );
    screen.getByTestId('msg').getBoundingClientRect = () => ({ left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100, x: 0, y: 0, toJSON: () => ({}) });
    const move = (x: number) => act(() => void window.dispatchEvent(new MouseEvent('pointermove', { clientX: x, clientY: 50 })));
    move(50);
    act(() => void vi.advanceTimersByTime(20_000));
    expect(done).not.toHaveBeenCalled();
    move(500);
    act(() => void vi.advanceTimersByTime(6_100));
    expect(done).toHaveBeenCalledTimes(1);
  });
});

describe('when a panel leaves room for only some messages (34, 44)', () => {
  it.each([[1440, false], [375, true]])('at %i px the guide steps aside: %s', (screenWidth, aside) => {
    vi.stubGlobal('innerWidth', screenWidth);
    const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300);
    const width = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(340);
    const guide = document.body.appendChild(document.createElement('div'));
    guide.className = 'tutorial-card';
    guide.getBoundingClientRect = () => ({ left: 0, top: 100, right: screenWidth, bottom: 700, width: screenWidth, height: 600, x: 0, y: 100, toJSON: () => ({}) });
    render(<MessageStack paused={false}>{() => <div data-testid="a" />}</MessageStack>);
    expect(guide.classList.contains('gives-way')).toBe(aside);
    guide.remove();
    height.mockRestore();
    width.mockRestore();
    vi.unstubAllGlobals();
  });

  it('shows fewer at the side rather than all of them over the middle', () => {
    vi.stubGlobal('innerWidth', 1440);
    const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(200);
    const width = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(384);
    // Panels low on both sides: one message fits beside, three fit in the middle.
    const panels = [[0, 420], [1020, 1440]].map(([left, right]) => {
      const panel = document.body.appendChild(document.createElement('div'));
      panel.className = 'tool-panel';
      panel.getBoundingClientRect = () => ({ left, top: 300, right, bottom: 700, width: right - left, height: 400, x: left, y: 300, toJSON: () => ({}) });
      return panel;
    });
    render(<MessageStack paused={false}>{() => ['a', 'b', 'c'].map((id) => <div key={id} data-testid={id} />)}</MessageStack>);
    expect(screen.getByTestId('message-stack').style.left).toBe('20px');
    expect(screen.getByTestId('b').className).toBe('waits');
    panels.forEach((panel) => panel.remove());
    height.mockRestore();
    width.mockRestore();
    vi.unstubAllGlobals();
  });

  it('shows as many as fit from the top and lets the others wait', () => {
    const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300);
    const width = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(384);
    render(
      <MessageStack paused={false}>
        {() => ['a', 'b', 'c'].map((id) => <div key={id} data-testid={id} />)}
      </MessageStack>,
    );
    // The test page is 768 px high: two of 300 px fit, three do not.
    expect(screen.getByTestId('a').className).toBe('');
    expect(screen.getByTestId('b').className).toBe('');
    expect(screen.getByTestId('c').className).toBe('waits');
    height.mockRestore();
    width.mockRestore();
  });
});

describe('a button does not slide away from under the mouse', () => {
  it('a panel over the pile moves it only after the mouse has left it', () => {
    vi.useFakeTimers();
    vi.stubGlobal('innerWidth', 1440);
    const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(100);
    const width = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(384);
    render(<MessageStack paused={false}>{() => <div data-testid="a" />}</MessageStack>);
    const left = () => parseFloat(screen.getByTestId('message-stack').style.left);
    const box = (from: number, to: number) => () => ({ left: from, top: 0, right: to, bottom: 100, width: to - from, height: 100, x: from, y: 0, toJSON: () => ({}) });
    const first = left();
    screen.getByTestId('a').getBoundingClientRect = box(8, 392);
    const move = (x: number) => act(() => void window.dispatchEvent(new MouseEvent('pointermove', { clientX: x, clientY: 50 })));
    move(200);
    const panel = document.body.appendChild(document.createElement('div'));
    panel.className = 'tool-panel';
    panel.getBoundingClientRect = box(0, 300);
    act(() => void vi.advanceTimersByTime(600));
    expect(left()).toBe(first);
    move(700);
    act(() => void vi.advanceTimersByTime(600));
    expect(left()).toBeGreaterThan(first);
    panel.remove();
    height.mockRestore();
    width.mockRestore();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
});
