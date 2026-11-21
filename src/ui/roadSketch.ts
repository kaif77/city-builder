import type { RoadProfile } from '../engine/roads';

/** The plan's numbers the pill's side view needs; `RoadPreviewInfo` has all of them. */
export interface RoadSketchInfo {
  profile?: RoadProfile;
  dragging?: boolean;
  cutMeters?: number;
  fillMeters?: number;
  gradePercent?: number;
}

/**
 * When the pill is worth drawing a side view for. Only the plan's own numbers decide: a graded or
 * level road with a cut, a fill or a real grade. A level road on flat ground (no cut, no fill) or a
 * constant grade that came out almost flat has nothing to draw — a bare line under the text just
 * looked like a divider while playing (play test 2026-11-15).
 */
export function showRoadSketch(info: RoadSketchInfo | null | undefined): boolean {
  if (!info) return false;
  if ((info.profile ?? 'follow') === 'follow') return false;
  if ((info.cutMeters ?? 0) > 0.05) return true;
  if ((info.fillMeters ?? 0) > 0.05) return true;
  return Math.abs(info.gradePercent ?? 0) > 1;
}
