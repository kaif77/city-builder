import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ROAD_TYPES } from '../engine/roads';
import { RoadGlyph } from './RoadGlyph';
import { roadGlyphSpec } from './roadGlyphSpec';

// lane-line count per type: 0 lanes -> 0, 1 -> 1, 2 -> 1 dashed, 4 -> 3 (a median replaces the centre one)
const LINES: Record<string, number> = {
  street: 1, oneWay1: 1, oneWay2: 1, pedestrian: 0, curbParking: 1, curbTrees: 1, mainStreet: 1,
  boulevard: 2, fourLane: 3, avenue: 2, highway: 3, ramp: 1,
};

describe('road glyph', () => {
  it('draws every type from its data', () => {
    expect(ROAD_TYPES).toHaveLength(12);
    for (const type of ROAD_TYPES) {
      const html = renderToStaticMarkup(<RoadGlyph type={type} />);
      expect(html, type.id).toContain('aria-hidden="true"');
      expect(html, type.id).toContain(`data-width-cells="${type.widthCells}"`);
      expect(html, type.id).toContain(`data-lanes="${type.lanes}"`);
      expect(html, type.id).toContain(`data-one-way="${type.oneWay}"`);
      expect(html, type.id).toContain(`data-marks="${type.icon.marks.join(' ')}"`);
      expect((html.match(/data-lane-line/g) ?? []).length, type.id).toBe(LINES[type.id]);
      expect(html, type.id).not.toMatch(/<text/);
    }
  });

  it('wide roads are thicker, one-way has an arrow, people-only has paving dots', () => {
    const spec = (id: string) => roadGlyphSpec(ROAD_TYPES.find((type) => type.id === id)!);
    expect(spec('boulevard').height).toBeGreaterThan(spec('street').height);
    expect(spec('oneWay1').arrow).toBe(true);
    expect(spec('street').arrow).toBe(false);
    expect(spec('pedestrian').dots.length).toBeGreaterThan(0);
    expect(spec('pedestrian').lines).toHaveLength(0);
    expect(spec('street').lines[0].dashed).toBe(true);
    expect(spec('oneWay1').lines[0].dashed).toBe(false);
    expect(spec('ramp').slant).toBe(true);
  });
});
