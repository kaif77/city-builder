import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { besideSpot, freeSpot, isWide, stillGood, useReading, type Box } from './messageTiming';

/** The same as a part of a page: put it beside the message it times. */
export function ReadingTime({ id, seconds, running, onDone }: { id: string; seconds: number; running: boolean; onDone: () => void }) {
  useReading(id, seconds, running, onDone);
  return null;
}

/** Everything a message must leave alone. */
export const TAKEN = '.tool-panel, .tutorial-card, .time-menu, .left-rail, .tool-dock, .wheel-button, .wheel-core, .more-menu, .demand-card, .map-label.shown, .hand-strip, .confirm-bar, .disaster-alert, .stage-story, [role="dialog"]';

interface Props {
  paused: boolean;
  /** Draws the messages; `running` is false while their reading time stands still. */
  children: (running: boolean) => ReactNode;
}

/** The one column every message on the map stands in, so they never cover each other or a panel. */
export function MessageStack({ paused, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState<{ left: number; top: number } | null>(null);
  const [noRoom, setNoRoom] = useState(false);
  const [hovered, setHovered] = useState(false);
  const spotRef = useRef(spot);
  const hoveredRef = useRef(false);
  const windowSize = useRef('');

  const place = useRef(() => {});
  place.current = () => {
    const stack = ref.current;
    const guide = document.querySelector('.tutorial-card');
    if (!stack || stack.childElementCount === 0) {
      guide?.classList.remove('gives-way');
      spotRef.current = null; // the next message starts where the player looks first
      return;
    }
    // Messages keep their place while they are read, but not across a turned phone or a resized window.
    const size = `${window.innerWidth}x${window.innerHeight}`;
    if (windowSize.current !== size) spotRef.current = null;
    windowSize.current = size;
    // A waiting message is only taken out of the column, not unmeasured, so this cannot chase itself.
    const ticker = document.querySelector('.city-ticker')?.getBoundingClientRect();
    const bar = document.querySelector('.topbar')?.getBoundingClientRect();
    // In line with the cards of the top row.
    const edge = window.innerWidth > 900 ? 20 : 8;
    const area = {
      left: edge,
      right: window.innerWidth - edge,
      top: Math.max(ticker?.bottom ?? 0, bar?.bottom ?? 0) + 8,
      bottom: window.innerHeight - 8,
    };
    const boxes = (items: HTMLElement[]) => items.map((item) => item.getBoundingClientRect()).filter((box) => box.width > 0 && box.height > 0);
    const inTheWay = [...document.querySelectorAll<HTMLElement>(TAKEN)].filter((item) => !stack.contains(item));
    // All of them if there is room; otherwise as many as fit, from the top: the newest answer to the player first.
    const items = [...stack.children] as HTMLElement[];
    const gap = parseFloat(getComputedStyle(stack).rowGap) || 0;
    const look = (taken: Box[]): { fits: number; spot: { left: number; top: number } | null } => {
      // Fewer messages at the side come before all of them over the middle, where the player builds.
      for (const find of [besideSpot, freeSpot]) {
        for (let count = items.length; count > 0; count -= 1) {
          const height = items.slice(0, count).reduce((sum, item) => sum + item.offsetHeight, (count - 1) * gap);
          const size = { width: stack.offsetWidth, height };
          const old = spotRef.current;
          const free = old && stillGood(size, area, taken, old) ? old : find(size, area, taken, old);
          if (free) return { fits: count, spot: free };
        }
      }
      return { fits: 0, spot: null };
    };
    let { fits, spot: next } = look(boxes(inTheWay));
    // On a phone the guide's card fills the screen for the whole tutorial, so no message would ever show:
    // the card steps aside until it is read. A panel the player opened never does.
    // On a wide screen the messages wait instead: the guide is a small card there, and the player may be reading it.
    const stepsAside = guide !== null && next === null && !isWide(area);
    if (stepsAside) ({ fits, spot: next } = look(boxes(inTheWay.filter((item) => item !== guide))));
    guide?.classList.toggle('gives-way', stepsAside && next !== null);
    items.forEach((item, index) => item.classList.toggle('waits', next !== null && index >= fits));
    setNoRoom((was) => (was === (next === null) ? was : next === null));
    const old = spotRef.current;
    // A button must not slide away from under the mouse, so the pile only moves when the mouse is off it.
    if (old && next && hoveredRef.current) return;
    if (next && (!old || Math.abs(old.left - next.left) > 1 || Math.abs(old.top - next.top) > 1)) {
      spotRef.current = next;
      setSpot(next);
    }
  };
  // Panels open, close and grow without telling this one; looking four times a second is enough to keep clear.
  useLayoutEffect(() => {
    place.current();
    const timer = window.setInterval(() => place.current(), 250);
    return () => window.clearInterval(timer);
  }, []);

  // The messages let the mouse through to the map, so the page itself has to say where the mouse is.
  useEffect(() => {
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const over = [...(ref.current?.children ?? [])].some((item) => {
        const box = item.getBoundingClientRect();
        const { clientX: x, clientY: y } = event;
        return Math.min(x - box.left, box.right - x, y - box.top, box.bottom - y) >= 0;
      });
      hoveredRef.current = over;
      setHovered(over);
    };
    window.addEventListener('pointermove', move);
    return () => window.removeEventListener('pointermove', move);
  }, []);

  return (
    <div
      ref={ref}
      className={noRoom ? 'message-stack no-room' : 'message-stack'}
      data-testid="message-stack"
      style={noRoom ? undefined : { left: spot?.left, top: spot?.top }}
    >
      {children(!paused && !hovered)}
    </div>
  );
}
