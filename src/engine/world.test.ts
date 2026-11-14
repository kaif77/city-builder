import { describe, expect, it } from 'vitest';
import { flatWorld, scenery } from '../test/worlds';
import { TERRAIN, TERRAIN_TYPES, startMoneyWithBonus, terrainTypeIndex } from './world';

describe('TerrainWorld', () => {
  it('stores one height per corner, one type and one water level per cell', () => {
    const world = flatWorld({ size: 16 });
    expect(world.heights).toHaveLength(17 * 17);
    expect(world.types).toHaveLength(16 * 16);
    expect(world.waterLevels).toHaveLength(16 * 16);
    expect(world.cellMeters).toBe(8);
    expect(world.areaMeters).toBe(128);
  });

  it('has ten ground types with cost and tree growth', () => {
    expect(TERRAIN_TYPES.map((type) => type.id)).toEqual([
      'grass', 'forest-floor', 'sand', 'rock', 'snow', 'marsh', 'farmland', 'clay', 'gravel', 'wetland',
    ]);
    for (const type of TERRAIN_TYPES) {
      expect(type.buildCostMult).toBeGreaterThan(0);
      expect(type.treeGrowth).toBeGreaterThanOrEqual(0);
    }
    expect(terrainTypeIndex('sand')).toBe(2);
    expect(terrainTypeIndex('unknown')).toBe(0);
  });

  it('cell height is the average of its corners; slope is rise over 8 m', () => {
    const world = flatWorld({ size: 8, height: 0 });
    world.setCornerHeight(1, 0, 4);
    world.setCornerHeight(1, 1, 4);
    expect(world.cellHeight(0, 0)).toBe(2);
    expect(world.slopePercent(0, 0)).toBe(50);
    expect(world.heightAt(0.5, 0.5)).toBeCloseTo(2, 5);
    expect(world.heightAt(1, 0)).toBeCloseTo(4, 5);
  });

  it('knows water cells from the water level', () => {
    const world = flatWorld({ size: 8, water: [{ x: 3, z: 3 }] });
    expect(world.isWater(3, 3)).toBe(true);
    expect(world.isWater(2, 3)).toBe(false);
    expect(world.isWater(-1, 0)).toBe(false);
  });

  it('scenery fills its cells, is not player-built, and can be removed and restored', () => {
    const barn = scenery('stoneBarn', 2, 2, 2, 1);
    const world = flatWorld({ size: 8, scenery: [barn] });
    expect(world.occupantAt(3, 2)).toMatchObject({ kind: 'scenery', nameKey: 'scenery.stoneBarn' });
    expect(barn.builtByPlayer).toBe(false);
    expect(world.cornerLocked(4, 3)).toBe(true);
    expect(world.cornerLocked(5, 3)).toBe(false);
    world.removeScenery(barn);
    expect(world.occupantAt(3, 2)).toBeUndefined();
    world.restoreScenery(barn);
    expect(world.occupantAt(3, 2)?.id).toBe('stoneBarn');
  });

  it('finds a whole connected water body', () => {
    const world = flatWorld({ size: 8, water: [{ x: 1, z: 1 }, { x: 2, z: 1 }, { x: 2, z: 2 }, { x: 6, z: 6 }] });
    expect(world.waterBodyCells([{ x: 1, z: 1 }]).sort()).toEqual([9, 10, 18].sort());
    expect(world.removeWaterBodyAt(6, 6)).toEqual([{ x: 6, z: 6 }]);
    expect(world.isWater(6, 6)).toBe(false);
  });

  it('tracks which 32 × 32 chunks need redrawing', () => {
    const world = flatWorld({ size: 128 });
    expect(world.chunksPerSide).toBe(4);
    expect(world.dirtyChunks.size).toBe(16);
    world.dirtyChunks.clear();
    world.markDirty(40, 40, 41, 41);
    expect([...world.dirtyChunks]).toEqual([5]);
    world.dirtyChunks.clear();
    world.markDirty(32, 32, 32, 32); // on a chunk border: both sides redraw
    expect([...world.dirtyChunks].sort()).toEqual([0, 1, 4, 5]);
  });

  it('start money includes the hard-map bonus; Sandbox is unlimited', () => {
    expect(startMoneyWithBonus('classic', 0.2)).toBe(120000);
    expect(startMoneyWithBonus('tough', 0.1)).toBe(55000);
    expect(startMoneyWithBonus('sandbox', 0.2)).toBeNull();
    expect(flatWorld({ mode: 'tough', startBonus: 0.2 }).treasury).toBe(60000);
  });

  it('height limits are 400 m and −60 m', () => {
    expect(TERRAIN.maxHeight).toBe(400);
    expect(TERRAIN.minHeight).toBe(-60);
    expect(TERRAIN.cellMeters).toBe(8);
  });
});
