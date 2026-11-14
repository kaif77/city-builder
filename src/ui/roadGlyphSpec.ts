import type { RoadType } from '../engine/roads';

/** Pure drawing rules for the road tile icon (see RoadGlyph.tsx). */
export const GLYPH_W = 24;
export const GLYPH_H = 14;

export interface GlyphLine {
  y: number;
  dashed: boolean;
}

export interface GlyphSpec {
  /** Strip top and height inside the 24 x 14 box. */
  y: number;
  height: number;
  /** Lane lines across the strip (a median replaces the centre line). */
  lines: GlyphLine[];
  arrow: boolean;
  /** Paving dots (people-only strips), as x positions. */
  dots: number[];
  marks: string[];
  slant: boolean;
}

export function laneLineCount(lanes: number): number {
  if (lanes <= 0) return 0;
  if (lanes === 1) return 1;
  return lanes - 1;
}

export function roadGlyphSpec(type: RoadType): GlyphSpec {
  const height = type.widthCells >= 2 ? 9 : 6;
  const y = (GLYPH_H - height) / 2;
  const marks = [...type.icon.marks];
  const count = laneLineCount(type.lanes);
  const lines: GlyphLine[] = [];
  for (let i = 0; i < count; i += 1) {
    const position = type.lanes === 1 ? 0 : (i + 1) / type.lanes; // lane boundaries
    const isCentre = type.lanes > 1 && i + 1 === type.lanes / 2;
    if (isCentre && marks.includes('median')) continue;
    lines.push({ y: type.lanes === 1 ? y + 0.8 : y + height * position, dashed: type.lanes !== 1 });
  }
  const dots = type.icon.surface === 'paving' ? [5, 9, 13, 17].map((x, index) => x + (index % 2)) : [];
  return { y, height, lines, arrow: type.oneWay, dots, marks, slant: marks.includes('diagonal') };
}
