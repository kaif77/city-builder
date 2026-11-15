import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RoadProfileSketch } from './RoadProfileSketch';
import { showRoadSketch } from './roadSketch';

/** "M x y L x y" → the two ends of a line, so the tests can talk about heights, not strings. */
function ends(path: string): Array<[number, number]> {
  const numbers = path.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
  return [
    [numbers[0], numbers[1]],
    [numbers[2], numbers[3]],
  ];
}

const roadEnds = () => ends(screen.getByTestId('road-profile-sketch').querySelector('.road-sketch-road')!.getAttribute('d')!);
const groundEnds = () => ends(screen.getByTestId('road-profile-sketch').querySelector('.road-sketch-ground')!.getAttribute('d')!);

describe('road pill side view', () => {
  it('a level road is drawn flat and the ground leans by the fill it stands on', () => {
    render(<RoadProfileSketch profile="level" fillMeters={2} cutMeters={0} gradePercent={0} />);
    const [left, right] = roadEnds();
    expect(left[1]).toBe(right[1]); // no lean at all: level means one height
    const [groundLeft, groundRight] = groundEnds();
    expect(groundLeft[1]).toBeGreaterThan(left[1]); // ground lower at the start (screen y grows down)
    expect(groundRight[1]).toBe(left[1]); // the road meets the ground at the other end
  });

  it('a level road in a cut sits under a ground line that leans the other way', () => {
    render(<RoadProfileSketch profile="level" fillMeters={0} cutMeters={2} gradePercent={0} />);
    const [left] = roadEnds();
    const [groundLeft, groundRight] = groundEnds();
    expect(groundLeft[1]).toBe(left[1]);
    expect(groundRight[1]).toBeLessThan(left[1]); // ground higher than the road at the far end
  });

  it('a graded road leans by its grade, and more grade leans more', () => {
    const { unmount } = render(<RoadProfileSketch profile="grade" gradePercent={4} />);
    const [gentleLeft, gentleRight] = roadEnds();
    expect(gentleRight[1]).toBeLessThan(gentleLeft[1]); // climbing to the right
    unmount();
    render(<RoadProfileSketch profile="grade" gradePercent={10} />);
    const [steepLeft, steepRight] = roadEnds();
    expect(steepLeft[1] - steepRight[1]).toBeGreaterThan(gentleLeft[1] - gentleRight[1]);
  });

  it('is not drawn for a road that follows the ground, nor when there is nothing to draw', () => {
    expect(showRoadSketch(null)).toBe(false);
    expect(showRoadSketch({ profile: 'follow', dragging: true, fillMeters: 4 })).toBe(false);
    // Level or grade over flat ground: no cut, no fill, no real grade — a bare line says nothing.
    expect(showRoadSketch({ profile: 'level', dragging: true, cutMeters: 0, fillMeters: 0, gradePercent: 0 })).toBe(false);
    expect(showRoadSketch({ profile: 'grade', dragging: true, cutMeters: 0, fillMeters: 0, gradePercent: 0.4 })).toBe(false);
  });

  it('shows once the plan reports a cut, a fill or a real grade', () => {
    expect(showRoadSketch({ profile: 'level', dragging: true, fillMeters: 6 })).toBe(true);
    expect(showRoadSketch({ profile: 'level', fillMeters: 1.2 })).toBe(true);
    expect(showRoadSketch({ profile: 'level', cutMeters: 0.6 })).toBe(true);
    expect(showRoadSketch({ profile: 'grade', dragging: true, gradePercent: 8 })).toBe(true);
    expect(showRoadSketch({ profile: 'grade', gradePercent: 2 })).toBe(true);
  });

  it('reads only the numbers the plan reports, and stays inside its box', () => {
    render(<RoadProfileSketch profile="level" cutMeters={40} fillMeters={40} gradePercent={0} />);
    const sketch = screen.getByTestId('road-profile-sketch');
    expect(sketch).toHaveAttribute('data-cut', '40.0');
    expect(sketch).toHaveAttribute('data-fill', '40.0');
    expect(sketch).toHaveAttribute('data-profile', 'level');
    for (const [, y] of [...roadEnds(), ...groundEnds()]) {
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(32);
    }
  });
});
