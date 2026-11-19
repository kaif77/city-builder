import { describe, expect, it } from 'vitest';
import { createBlankMap, toggleEdge } from './mapEditor';
import { generateWorldData } from './mapGen';
import { TerrainWorld } from './world';

/**
 * A city on a player's own map (map-editor.md §7, §12): the stored arrays *are* the world, so
 * nothing is generated and the map's own start and edges stand. The same function gives the editor
 * its ground, which is why the editor's strokes show up in a city started on the map.
 */
function customMap() {
  const blank = createBlankMap({ name: 'Flat Field', size: 128, now: '2026-11-19T00:00:00.000Z' });
  // A ridge down one column and a lake in a corner, so "the map's own ground" is not the blank one.
  for (let corner = 0; corner < blank.heights.length; corner += 1) blank.heights[corner] = 6;
  for (let z = 0; z < blank.size; z += 1) {
    blank.heights[z * (blank.size + 1) + 20] = 14;
  }
  for (let cell = 0; cell < 40; cell += 1) {
    blank.water[cell] = 4;
    blank.types[cell] = 6;
  }
  return toggleEdge(blank, 'n', 6, 'road');
}

describe("a city's world from a player's map (map-editor.md §7)", () => {
  it("uses the map's arrays as they are, aliased rather than copied", () => {
    const map = customMap();
    const data = generateWorldData({
      mapId: map.id,
      size: map.size,
      cityName: 'Field City',
      styleId: 'garden-city',
      mode: 'classic',
      difficulty: 'casual',
      startYear: 1975,
      customMap: map,
    });
    expect(data.heights).toBe(map.heights);
    expect(data.types).toBe(map.types);
    expect(data.waterLevels).toBe(map.water);
    expect(data.start).toEqual(map.start);
    expect(data.meta.mapId).toBe(map.id);
    expect(data.meta.seed).toBe(map.seed);
    expect(data.meta.mode).toBe('classic');
    expect(data.meta.styleId).toBe('garden-city');
    expect(data.meta.startYear).toBe(1975);
    expect(data.edgeConnections?.length).toBe(1);
  });

  it('generates no trees and no scenery of its own', () => {
    const map = customMap();
    const data = generateWorldData({
      mapId: map.id,
      size: map.size,
      cityName: 'Field City',
      styleId: 'garden-city',
      mode: 'sandbox',
      difficulty: 'casual',
      startYear: 1975,
      customMap: map,
    });
    expect(data.trees).toEqual([]);
    expect(data.scenery).toEqual([]);
  });

  it("keeps the map's ground through a world, so its start bonus is the map's own", () => {
    const map = customMap();
    const data = generateWorldData({
      mapId: map.id,
      size: map.size,
      cityName: 'Field City',
      styleId: 'garden-city',
      mode: 'classic',
      difficulty: 'casual',
      startYear: 1975,
      customMap: map,
    });
    const world = new TerrainWorld(data);
    expect(world.heights).toBe(map.heights);
    expect(world.customMap).toBe(map);
    expect(world.meta.startBonus ?? 0).toBe(0);
  });

  it("refuses a size the map does not have", () => {
    const map = customMap();
    expect(() =>
      generateWorldData({
        mapId: map.id,
        size: 384,
        cityName: 'Field City',
        styleId: 'garden-city',
        mode: 'classic',
        difficulty: 'casual',
        startYear: 1975,
        customMap: map,
      }),
    ).toThrow(/128/);
  });
});
