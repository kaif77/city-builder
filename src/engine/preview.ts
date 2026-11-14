import type { DemoTile, DemoWorld } from './demoWorld';

export interface TileCoord {
  x: number;
  z: number;
}

export interface PreviewResult {
  tool: string;
  tiles: TileCoord[];
  allowed: boolean;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
  targetNameKey?: string;
}

/**
 * Pure placement-preview rule. Every tool asks this before a click, so the
 * tile-snapped footprint is green when allowed and red (with a reason) when not.
 */
export function previewForTool(tool: string, tile: TileCoord | null, world: DemoWorld): PreviewResult {
  const tiles = tile ? [{ x: tile.x, z: tile.z }] : [];
  if (!tile) {
    return { tool, tiles, allowed: false, reasonKey: 'msg.place.offMap' };
  }

  if (!world.inBounds(tile.x, tile.z)) {
    return { tool, tiles, allowed: false, reasonKey: 'msg.place.outOfBounds' };
  }

  const target = world.tile(tile.x, tile.z) as DemoTile;

  if (tool === 'bulldoze') {
    if (!target.buildingId) {
      return { tool, tiles, allowed: false, reasonKey: 'msg.bulldoze.nothing' };
    }
    if (target.protected) {
      return {
        tool,
        tiles,
        allowed: false,
        reasonKey: 'msg.place.protected',
        reasonVars: { name: target.nameKey ?? '' },
        targetNameKey: target.nameKey,
      };
    }
    return { tool, tiles, allowed: true, reasonKey: null, targetNameKey: target.nameKey };
  }

  // All other build tools share the same shell rules in Phase 0.
  if (target.terrain === 'water') {
    return { tool, tiles, allowed: false, reasonKey: 'msg.place.water' };
  }
  if (target.buildingId) {
    return {
      tool,
      tiles,
      allowed: false,
      reasonKey: 'msg.place.blocked',
      reasonVars: { name: target.nameKey ?? '' },
      targetNameKey: target.nameKey,
    };
  }
  return { tool, tiles, allowed: true, reasonKey: null };
}
