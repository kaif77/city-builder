import { describe, expect, it } from 'vitest';
import { flatWorld, scenery } from '../test/worlds';
import { previewForTool } from './preview';
import { TERRAIN_TOOL_IDS } from './terrainTools';

function demo() {
  const world = flatWorld({
    size: 24,
    scenery: [scenery('stoneBarn', 6, 6)],
    water: Array.from({ length: 24 }, (_, z) => ({ x: 17, z })),
  });
  world.addBuildingCell(6, 9, 'scenery.watchtower', 'tower', true);
  world.addRoadCell(12, 12);
  return world;
}

describe('placement hover preview', () => {
  const world = demo();

  it('shows green on an empty buildable tile for every build tool', () => {
    for (const tool of ['roads', 'housing', 'zones', 'utilities']) {
      const result = previewForTool(tool, { x: 2, z: 2 }, world);
      expect(result.allowed).toBe(true);
      expect(result.reasonKey).toBeNull();
      expect(result.tiles).toEqual([{ x: 2, z: 2 }]);
    }
  });

  it('snaps to the tile under the pointer', () => {
    const result = previewForTool('housing', { x: 9, z: 4 }, world);
    expect(result.tiles).toEqual([{ x: 9, z: 4 }]);
  });

  it('shows red with a reason over water', () => {
    const result = previewForTool('roads', { x: 17, z: 3 }, world);
    expect(result.allowed).toBe(false);
    expect(result.reasonKey).toBe('msg.place.water');
  });

  it('shows red with a blocker name over a building', () => {
    const result = previewForTool('housing', { x: 6, z: 6 }, world);
    expect(result.allowed).toBe(false);
    expect(result.reasonKey).toBe('msg.place.blocked');
    expect(result.reasonVars?.name).toBe('scenery.stoneBarn');
  });

  it('shows red over a road cell', () => {
    const result = previewForTool('housing', { x: 12, z: 12 }, world);
    expect(result.allowed).toBe(false);
    expect(result.reasonVars?.name).toBe('map.blocker.road');
  });

  it('shows red outside the map', () => {
    expect(previewForTool('roads', { x: -1, z: 3 }, world).reasonKey).toBe('msg.place.outOfBounds');
    expect(previewForTool('roads', null, world).reasonKey).toBe('msg.place.offMap');
  });

  it('bulldoze is green over a removable building', () => {
    const result = previewForTool('bulldoze', { x: 6, z: 6 }, world);
    expect(result.allowed).toBe(true);
    expect(result.targetNameKey).toBe('scenery.stoneBarn');
  });

  it('bulldoze is red over an empty tile', () => {
    const result = previewForTool('bulldoze', { x: 3, z: 3 }, world);
    expect(result.allowed).toBe(false);
    expect(result.reasonKey).toBe('msg.bulldoze.nothing');
  });

  it('bulldoze is red on a protected building', () => {
    const result = previewForTool('bulldoze', { x: 6, z: 9 }, world);
    expect(result.allowed).toBe(false);
    expect(result.reasonKey).toBe('msg.place.protected');
    expect(result.reasonVars?.name).toBe('scenery.watchtower');
  });

  it('every terrain tool gives a green preview on open ground before any click', () => {
    const sandbox = flatWorld({ size: 40, mode: 'sandbox', water: [{ x: 20, z: 20 }] });
    for (const tool of TERRAIN_TOOL_IDS) {
      const tile = tool === 'fill-water' ? { x: 20, z: 20 } : { x: 10, z: 10 };
      const result = previewForTool(tool, tile, sandbox);
      expect(result.allowed, tool).toBe(true);
      expect(result.tiles.length, tool).toBeGreaterThan(0);
      expect(result.terrain?.tool).toBe(tool);
    }
  });

  it('every terrain tool gives a red preview with a reason on a held cell', () => {
    const held = flatWorld({ size: 40, mode: 'sandbox' });
    for (let x = 0; x < 40; x += 1) for (let z = 0; z < 40; z += 1) held.addBuildingCell(x, z, 'scenery.boathouse');
    for (const tool of TERRAIN_TOOL_IDS) {
      if (tool === 'fill-water') continue; // not blocked by buildings (terrain.md aspect 19)
      const result = previewForTool(tool, { x: 10, z: 10 }, held);
      expect(result.allowed, tool).toBe(false);
      expect(result.reasonKey, tool).toBe('msg.terrain.heldBy');
    }
  });
});
