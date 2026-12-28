import { DECOR_TOOL } from '../engine/decor';
import { DISASTER_TOOL, REBUILD_RUIN_TOOL } from '../engine/disasters';
import { DISTRICT_TOOL } from '../engine/districts';
import { isRoundaboutTool } from '../engine/junctions';
import { LANDMARK_TOOL } from '../engine/landmarks';
import { PARK_AREA_TOOL } from '../engine/parks';
import { PLACE_TOOL } from '../engine/placed';
import { cardsInCategory } from '../engine/placedBuildings';
import { isRoadTool } from '../engine/roads';
import { SERVICE_INSPECT_TOOL, SERVICE_PLACE_TOOL } from '../engine/services';
import { SURFACE_TOOL } from '../engine/surfaces';
import { isTerrainTool } from '../engine/terrainTools';
import { TRAFFIC_CONTROL_TOOL } from '../engine/trafficControl';
import { BUS_STOP_TOOL, LINE_PICK_TOOL } from '../engine/transit';
import { POWER_LINE_TOOL, POWER_PLACE_TOOL } from '../engine/utilities';
import { isZoneTool } from '../engine/zones';

const OWNERS: Record<string, readonly string[]> = {
  bulldoze: ['bulldoze'],
  [DISTRICT_TOOL]: ['districts'],
  [POWER_PLACE_TOOL]: ['utilities'],
  [POWER_LINE_TOOL]: ['utilities'],
  [SERVICE_PLACE_TOOL]: ['services', 'parks'],
  [SERVICE_INSPECT_TOOL]: ['services', 'parks'],
  [PARK_AREA_TOOL]: ['services', 'parks'],
  [DECOR_TOOL]: ['yard'],
  [SURFACE_TOOL]: ['surfaces'],
  [LANDMARK_TOOL]: ['landmarks'],
  [DISASTER_TOOL]: ['disasters'],
  [REBUILD_RUIN_TOOL]: ['disasters'],
  [BUS_STOP_TOOL]: ['transport'],
  [LINE_PICK_TOOL]: ['transport'],
  [TRAFFIC_CONTROL_TOOL]: ['transport'],
};

/**
 * Does this tool belong to the panel on screen? A tool may only be in hand while its own panel is open:
 * a bulldozer or a police station that outlives its panel builds or removes things the player never meant
 * (play-test findings 84 and 90).
 */
export function toolBelongsTo(tool: string, openPanel: string | null): boolean {
  if (openPanel === null) return false;
  if (isRoadTool(tool) || isRoundaboutTool(tool)) return openPanel === 'roads';
  if (isZoneTool(tool)) return openPanel === 'zones';
  if (isTerrainTool(tool)) return openPanel === 'terrain';
  if (tool === PLACE_TOOL) return cardsInCategory(openPanel).length > 0;
  // A placeholder category arms a tool of its own name.
  return OWNERS[tool]?.includes(openPanel) ?? tool === openPanel;
}
