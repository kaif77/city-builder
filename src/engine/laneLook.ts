/** The painted widths a lane lies between, read from the road art so cars stay inside the lines. */
import roadsData from '../data/roads.json';
import { CELL_METERS } from './world';

const marks = roadsData.look.markings;

export const ROAD_LANE_LOOK = {
  cell: CELL_METERS,
  edgeInset: marks.edgeInsetMeters,
  walk: marks.walkWidthMeters,
  bay: marks.bayTickMeters,
  median: marks.medianWidthMeters,
};
