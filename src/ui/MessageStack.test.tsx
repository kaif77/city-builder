import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MessageStack, ReadingTime } from './MessageStack';
import { freeSpot } from './messageTiming';

const AREA = { left: 8, top: 90, right: 1432, bottom: 800 };
const SIZE = { width: 384, height: 100 };

describe('where a message stands (22, 34, 44, 69, 106)', () => {
  it('the top middle when it is free', () => {
    expect(freeSpot(SIZE, AREA, [])).toEqual({ left: 528, top: 90 });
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

  it('stays where it is while that spot still does', () => {
    const panel = { left: 500, top: 90, right: 950, bottom: 500 };
    expect(freeSpot(SIZE, AREA, [panel], { left: 1048, top: 90 })).toEqual({ left: 1048, top: 90 });
    // The middle is free again: back to where the player looks first.
    expect(freeSpot(SIZE, AREA, [], { left: 1048, top: 90 })).toEqual({ left: 528, top: 90 });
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
