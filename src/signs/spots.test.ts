import { describe, expect, it } from 'vitest';
import { bubbleSpot, edgeSpot } from './spots';

const area = { left: 8, top: 100, right: 992, bottom: 700 };
const size = { width: 270, height: 100 };

describe('where a bubble stands (building-signs.md §4)', () => {
  it('over its sign, in the middle', () => {
    expect(bubbleSpot(500, 400, 40, size, area)).toEqual({ left: 365, top: 252, right: 635, bottom: 352 });
  });
  it('under the sign when the top bar is in the way, and sideways at the edge', () => {
    const box = bubbleSpot(20, 150, 40, size, area)!;
    expect(box.top).toBe(158);
    expect(box.left).toBe(8);
    expect(bubbleSpot(990, 400, 40, size, area)!.right).toBe(992);
  });
  it('nowhere when a panel covers both places', () => {
    expect(bubbleSpot(500, 400, 40, size, area, [{ left: 300, top: 200, right: 700, bottom: 600 }])).toBeNull();
    expect(bubbleSpot(500, 400, 40, size, area, [{ left: 300, top: 200, right: 700, bottom: 360 }])!.top).toBe(408);
  });
});

describe('where an arrow stands', () => {
  it('on the edge, on the side of the place', () => {
    expect(edgeSpot(1, 0, 44, area, [])).toEqual({ x: 970, y: 400 });
    expect(edgeSpot(0, -1, 44, area, [])).toEqual({ x: 500, y: 122 });
    expect(edgeSpot(-1, 0, 44, area, [])!.x).toBe(30);
    expect(edgeSpot(0, 1, 44, area, [])!.y).toBe(678);
  });
  it('beside a panel or another arrow, never on it', () => {
    const panel = { left: 900, top: 300, right: 1000, bottom: 500 };
    const spot = edgeSpot(1, 0, 44, area, [panel])!;
    expect(spot.x).toBe(970);
    expect(spot.y + 22 <= 300 || spot.y - 22 >= 500).toBe(true);
  });
  it('nowhere when the whole side is taken', () => {
    expect(edgeSpot(1, 0, 44, area, [{ left: 0, top: 0, right: 1000, bottom: 800 }])).toBeNull();
  });
});
