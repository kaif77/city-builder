import type { TerrainPreview } from './terrainTools';
import { isTerrainTool, previewTerrain } from './terrainTools';
import type { ModeId, TerrainWorld, TileCoord } from './world';

export type { TileCoord } from './world';

export interface PreviewOptions {
  brushKey?: string;
  strength?: number;
  soft?: boolean;
  width?: number;
  dragStart?: TileCoord | null;
  money?: number | null;
  mode?: ModeId;
  residents?: number;
  targetHeight?: number | null;
}

export interface PreviewResult {
  tool: string;
  tiles: TileCoord[];
  allowed: boolean;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
  targetNameKey?: string;
  warningKey?: string;
  warningVars?: Record<string, string | number>;
  /** Full terrain detail (cost, height change, brush) when a terrain tool is armed. */
  terrain?: TerrainPreview;
}

/**
 * Pure placement-preview rule. Every tool asks this before a click, so the
 * tile-snapped footprint is green when allowed and red (with a reason) when not.
 */
export function previewForTool(
  tool: string,
  tile: TileCoord | null,
  world: TerrainWorld,
  options: PreviewOptions = {},
): PreviewResult {
  if (isTerrainTool(tool)) {
    const terrain = previewTerrain(world, tool, tile, {
      brushKey: options.brushKey ?? 'M',
      strength: options.strength ?? 50,
      soft: options.soft ?? true,
      width: options.width,
      dragStart: options.dragStart ?? null,
      money: options.money ?? (world.treasury ?? 0),
      mode: options.mode ?? world.meta.mode,
      residents: options.residents ?? world.population,
      targetHeight: options.targetHeight,
    });
    return {
      tool,
      tiles: terrain.tiles,
      allowed: terrain.allowed,
      reasonKey: terrain.reasonKey,
      reasonVars: terrain.reasonVars,
      warningKey: terrain.warningKey,
      warningVars: terrain.warningVars,
      terrain,
    };
  }

  const tiles = tile ? [{ x: tile.x, z: tile.z }] : [];
  if (!tile) {
    return { tool, tiles, allowed: false, reasonKey: 'msg.place.offMap' };
  }

  if (!world.inBounds(tile.x, tile.z)) {
    return { tool, tiles, allowed: false, reasonKey: 'msg.place.outOfBounds' };
  }

  const occupant = world.occupantAt(tile.x, tile.z);

  if (tool === 'bulldoze') {
    if (!occupant) {
      return { tool, tiles, allowed: false, reasonKey: 'msg.bulldoze.nothing' };
    }
    if (occupant.protected) {
      return {
        tool,
        tiles,
        allowed: false,
        reasonKey: 'msg.place.protected',
        reasonVars: { name: occupant.nameKey },
        targetNameKey: occupant.nameKey,
      };
    }
    return { tool, tiles, allowed: true, reasonKey: null, targetNameKey: occupant.nameKey };
  }

  // All other build tools share the same shell rules in Phase 1.
  if (world.isWater(tile.x, tile.z)) {
    return { tool, tiles, allowed: false, reasonKey: 'msg.place.water' };
  }
  if (occupant) {
    return {
      tool,
      tiles,
      allowed: false,
      reasonKey: 'msg.place.blocked',
      reasonVars: { name: occupant.nameKey },
      targetNameKey: occupant.nameKey,
    };
  }
  if (world.roadCells.has(world.cellIndex(tile.x, tile.z))) {
    return { tool, tiles, allowed: false, reasonKey: 'msg.place.blocked', reasonVars: { name: 'map.blocker.road' } };
  }
  return { tool, tiles, allowed: true, reasonKey: null };
}
