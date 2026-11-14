import type { RoadType } from '../engine/roads';
import { GLYPH_H, GLYPH_W, roadGlyphSpec } from './roadGlyphSpec';

/**
 * Tile icon for a road type: a tiny top-down strip drawn only from the type's data
 * (width, lanes, one-way, colour, icon.surface / icon.marks). No letters, numbers,
 * real-world signs or shields. The meaning is in shape and marks, not colour alone.
 */
export function RoadGlyph({ type }: { type: RoadType }) {
  const spec = roadGlyphSpec(type);
  const mid = spec.y + spec.height / 2;
  const paving = type.icon.surface === 'paving';
  const strip = (
    <>
      <rect x="1" y={spec.y} width="22" height={spec.height} rx="1" fill={type.color} stroke="currentColor" strokeOpacity="0.35" strokeWidth="0.6" />
      {spec.marks.includes('sidewalk') ? (
        <>
          <rect x="1" y={spec.y} width="22" height="1.3" fill="#d9d2c3" />
          <rect x="1" y={spec.y + spec.height - 1.3} width="22" height="1.3" fill="#d9d2c3" />
        </>
      ) : null}
      {spec.marks.includes('median') ? <rect x="1" y={mid - 0.9} width="22" height="1.8" fill="#4f9a5a" /> : null}
      {spec.lines.map((line, index) => (
        <line
          key={index}
          data-lane-line
          x1="2"
          x2="22"
          y1={line.y}
          y2={line.y}
          stroke="#f4f1e8"
          strokeWidth="0.6"
          strokeDasharray={line.dashed ? '2 1.6' : undefined}
        />
      ))}
      {spec.marks.includes('bays')
        ? [4, 8, 12, 16, 20].map((x) => <line key={x} x1={x} x2={x} y1={spec.y} y2={spec.y + 1.8} stroke="#f4f1e8" strokeWidth="0.6" />)
        : null}
      {spec.marks.includes('trees')
        ? [6, 18].map((x) => <circle key={x} cx={x} cy={spec.y} r="1.7" fill="#4f9a5a" />)
        : null}
      {paving ? spec.dots.map((x) => <circle key={x} cx={x} cy={mid + (x % 2 ? 0.8 : -0.8)} r="0.7" fill="#f4f1e8" />) : null}
      {spec.arrow ? <path d={`M9 ${mid - 1.6} L15 ${mid} L9 ${mid + 1.6} Z`} fill="#f4f1e8" /> : null}
    </>
  );
  return (
    <svg
      className="road-glyph"
      viewBox={`0 0 ${GLYPH_W} ${GLYPH_H}`}
      width="28"
      height="16"
      aria-hidden="true"
      data-testid={`road-glyph-${type.id}`}
      data-width-cells={type.widthCells}
      data-lanes={type.lanes}
      data-one-way={type.oneWay}
      data-surface={type.icon.surface}
      data-marks={spec.marks.join(' ')}
    >
      {spec.slant ? <g transform={`rotate(-20 ${GLYPH_W / 2} ${GLYPH_H / 2})`}>{strip}</g> : strip}
    </svg>
  );
}
