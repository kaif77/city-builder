import type { RoadProfile } from '../engine/roads';

export interface RoadProfileSketchProps {
  profile: RoadProfile;
  cutMeters?: number;
  fillMeters?: number;
  gradePercent?: number;
}

const WIDTH = 96;
const HEIGHT = 32;
const LEFT = 6;
const RIGHT = 90;
const BASE = 17;
/** Metres of cut or fill to pixels; the drawing stays small, so 8 px is the most it shows. */
const PX_PER_METER = 2;
const MAX_OFFSET = 8;
/** Grade percent to pixels of lean: a 2 % grade reads as 2.4 px, and nothing leans more than 8 px. */
const PX_PER_GRADE = 1.2;
const MAX_TILT = 8;

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

/**
 * A tiny side view of the road against the ground for the live pill. It draws only the numbers the
 * road plan already reports (`cutMeters`, `fillMeters`, `gradePercent`): a level road is drawn flat
 * and a graded one leans by its own grade, while the ground line leans the other way by the cut and
 * fill depths, so a level road cut into rising ground reads as one. No road rule is worked out here.
 */
export function RoadProfileSketch({ profile, cutMeters = 0, fillMeters = 0, gradePercent = 0 }: RoadProfileSketchProps) {
  const cut = Math.min(MAX_OFFSET, Math.max(0, cutMeters * PX_PER_METER));
  const fill = Math.min(MAX_OFFSET, Math.max(0, fillMeters * PX_PER_METER));
  const tilt = profile === 'level' ? 0 : clamp(gradePercent * PX_PER_GRADE, MAX_TILT);
  const road = `M ${LEFT} ${round(BASE + tilt)} L ${RIGHT} ${round(BASE - tilt)}`;
  const ground = `M ${LEFT} ${round(BASE + fill)} L ${RIGHT} ${round(BASE - cut)}`;
  return (
    <svg
      className="road-sketch"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      width={WIDTH}
      height={HEIGHT}
      aria-hidden="true"
      focusable="false"
      data-testid="road-profile-sketch"
      data-profile={profile}
      data-cut={cutMeters.toFixed(1)}
      data-fill={fillMeters.toFixed(1)}
      data-grade={gradePercent.toFixed(1)}
    >
      {/* Short ticks at both ends: the two lines read as a little chart, not as a divider. */}
      <line className="road-sketch-tick" x1={LEFT} y1={BASE - 5} x2={LEFT} y2={BASE + 5} />
      <line className="road-sketch-tick" x1={RIGHT} y1={BASE - 5} x2={RIGHT} y2={BASE + 5} />
      <path className="road-sketch-ground" d={ground} />
      <path className="road-sketch-road" d={road} />
    </svg>
  );
}

const round = (value: number) => Math.round(value * 10) / 10;
