import { NEW_CITY_OFFSET } from './weather';
import balance from '../data/balance.json';
import stylesData from '../data/styles.json';
import { edgeCellOf, type CustomMap } from './mapEditor';
import type { EdgeConnection, ModeId, WorldInit, WorldMeta } from './world';

/**
 * A custom map, as the world the game and the editor draw (`map-editor.md` §7, §12).
 *
 * The arrays are **the map's own**, not copies: the terrain editor writes heights, ground types and
 * water into the map as it strokes, so there is one truth and no sync pass. Only a resize makes new
 * arrays, and then the world is built again.
 *
 * Step 4 builds a city's world from this same function; here it gives the editor its ground.
 */

/**
 * The style a preview world wears when no city asked for one. Read from the styles data rather than
 * from the wizard, because `mapGen` imports this module and the wizard imports `mapGen`.
 */
const PREVIEW_STYLE_ID = (stylesData.styles as Array<{ id: string }>).some((style) => style.id === 'american-hometown')
  ? 'american-hometown'
  : ((stylesData.styles as Array<{ id: string }>)[0]?.id ?? 'american-hometown');

export interface MapWorldOptions {
  cityName?: string;
  mode?: ModeId;
  styleId?: string;
  /** A city's start bonus never applies to a custom map (§9). */
  startYear?: number;
}

export function customMapMeta(map: CustomMap, options: MapWorldOptions = {}): WorldMeta {
  const meta: WorldMeta = {
    mapId: map.id,
    mapNameKey: '',
    mapVersion: 1,
    size: map.size,
    seed: map.seed,
    cityName: options.cityName ?? '',
    styleId: options.styleId ?? PREVIEW_STYLE_ID,
    mode: options.mode ?? 'sandbox',
    difficulty: 'casual',
    startYear: options.startYear ?? (balance.game.startYear as number),
    calendarOffset: NEW_CITY_OFFSET,
  };
  return meta;
}

/** The world's links in the cells the world speaks (a fraction × the side), as `mapGen` does. */
export function mapEdgeConnections(map: CustomMap): EdgeConnection[] {
  return map.edges.map((edge) => {
    const { side, cell } = edgeCellOf(edge, map.size);
    const x = side === 'e' ? map.size : side === 'w' ? 0 : cell;
    const z = side === 'n' ? 0 : side === 's' ? map.size : cell;
    return { kind: edge.kind, x, z, labelKey: edge.labelKey };
  });
}

/** The world for a map. It aliases the map's arrays: a stroke writes the map itself. */
export function mapWorldInit(map: CustomMap, options: MapWorldOptions = {}): WorldInit {
  return {
    meta: customMapMeta(map, options),
    heights: map.heights,
    types: map.types,
    waterLevels: map.water,
    trees: [],
    scenery: [],
    start: { x: map.start.x, z: map.start.z },
    edgeConnections: mapEdgeConnections(map),
    customMap: map,
  };
}
