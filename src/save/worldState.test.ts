import { describe, expect, it } from 'vitest';
import { buildWorldSync } from '../engine/mapBuilder';
import { createClock, setMinutesPerDay } from '../engine/clock';
import { generateWorldData } from '../engine/mapGen';
import { captureSave, saveByteSize, worldFromSave } from './worldState';
import { CURRENT_SAVE_VERSION, createSave } from './schema';
import { parseSave, serializeSave } from './save';
import { createBlankMap, toggleEdge } from '../engine/mapEditor';

function city(size = 128) {
  return buildWorldSync({
    mapId: 'green-valley',
    size,
    cityName: 'Round Trip',
    styleId: 'garden-city',
    mode: 'classic',
    difficulty: 'casual',
    startYear: 1962,
  });
}

describe('the live city round trip (saves.md §17)', () => {
  it('writes and reads back the whole city, ground included', () => {
    const world = city();
    // A hill raised and a pond dug, exactly as a player's terrain strokes would leave them.
    const hillCorner = (40 * world.sizePlus) + 40;
    world.heights[hillCorner] += 12;
    world.heights[hillCorner + 1] += 12;
    world.waterLevels[50 * world.size + 50] = 1.5;

    const clock = setMinutesPerDay(createClock({ day: 9, minute: 613 }), 7);
    const save = captureSave(world, clock, { id: 'city-1', now: '2026-11-19T10:00:00.000Z' });
    const loaded = worldFromSave(parseSave(serializeSave(save)));

    expect(loaded.world.size).toBe(world.size);
    expect(loaded.world.meta.cityName).toBe('Round Trip');
    expect(loaded.world.meta.mapId).toBe('green-valley');
    expect(loaded.world.meta.styleId).toBe('garden-city');
    expect(loaded.world.meta.startYear).toBe(1962);
    expect(loaded.clock.day).toBe(9);
    expect(loaded.clock.minute).toBeCloseTo(613, 3);
    expect(loaded.clock.minutesPerDay).toBe(7);

    // The ground is the same to the centimetre, and the edited cells came back edited.
    expect(loaded.world.heights.length).toBe(world.heights.length);
    for (let index = 0; index < world.heights.length; index += 1) {
      expect(loaded.world.heights[index]).toBeCloseTo(world.heights[index], 1);
    }
    expect(loaded.world.heights[hillCorner]).toBeCloseTo(world.heights[hillCorner], 1);
    expect(loaded.world.waterLevels[50 * world.size + 50]).toBeCloseTo(1.5, 2);
    expect(Number.isFinite(loaded.world.waterLevels[0])).toBe(Number.isFinite(world.waterLevels[0]));
    expect(Array.from(loaded.world.types)).toEqual(Array.from(world.types));
    expect(loaded.world.start).toEqual(world.start);
    expect(loaded.world.trees.length).toBe(world.trees.length);
  });

  it('keeps the treasury, the mode and the road the city started with', () => {
    const world = city();
    world.treasury = 42310;
    const save = captureSave(world, createClock({ day: 3 }));
    const loaded = worldFromSave(parseSave(serializeSave(save)));

    expect(loaded.world.treasury).toBe(42310);
    expect(loaded.world.meta.mode).toBe('classic');
    expect(loaded.world.roads.toSaved().edges.length).toBe(world.roads.toSaved().edges.length);
    expect(loaded.world.roads.toSaved().nodes.length).toBe(world.roads.toSaved().nodes.length);
  });

  it('a Sandbox city keeps its endless purse', () => {
    const world = city();
    world.meta.mode = 'sandbox';
    world.treasury = null;
    const save = captureSave(world, createClock());
    expect(worldFromSave(parseSave(serializeSave(save))).world.treasury).toBeNull();
  });

  it('regenerates the ground of a version 23 save that only had a seed', () => {
    const old = { ...createSave({ mapId: 'green-valley', mapSize: 128 }), saveVersion: 23 } as Record<string, unknown>;
    const loaded = worldFromSave(parseSave(JSON.stringify(old)));
    const fresh = generateWorldData({
      mapId: 'green-valley',
      size: 128,
      cityName: 'New City',
      styleId: 'american-hometown',
      mode: 'classic',
      difficulty: 'casual',
      startYear: 1960,
      seed: createSave().world.seed,
    });
    expect(loaded.world.size).toBe(128);
    expect(loaded.world.heights.length).toBe(fresh.heights.length);
    // The same map, size and seed always generate the same world, so nothing is invented.
    for (let index = 0; index < fresh.heights.length; index += 1) {
      expect(loaded.world.heights[index]).toBeCloseTo(fresh.heights[index], 2);
    }
    expect(Array.from(loaded.world.types)).toEqual(Array.from(fresh.types));
  });

  it('round-trips at 256 as well as 128', () => {
    const world = city(256);
    world.heights[10] = 44.4;
    const loaded = worldFromSave(parseSave(serializeSave(captureSave(world, createClock()))));
    expect(loaded.world.size).toBe(256);
    expect(loaded.world.heights[10]).toBeCloseTo(44.4, 2);
    expect(loaded.world.types.length).toBe(256 * 256);
  }, 30000);

  it('keeps a full 384 map inside the 3 MB budget with room for the rest', () => {
    const world = city(384);
    const save = captureSave(world, createClock());
    const bytes = new TextEncoder().encode(JSON.stringify({ ...save, roads: { nodes: [], edges: [], nextNode: 1, nextEdge: 1 } }));
    // The ground alone is about 0.7 MB raw at 384² (saves.md §12); base64 adds a third.
    expect(bytes.length).toBeLessThan(3 * 1024 * 1024);
    expect(save.world.heights!.length).toBeGreaterThan(1000);
    const loaded = worldFromSave(parseSave(serializeSave(save)));
    expect(loaded.world.size).toBe(384);
    expect(loaded.world.heights[999]).toBeCloseTo(world.heights[999], 1);
  }, 60000);

  it('writes the current version, never an older one', () => {
    const save = captureSave(city(), createClock());
    expect(save.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(save.ending).toBeNull();
    expect(saveByteSize(save)).toBeGreaterThan(0);
  });
});

describe('the ground budget', () => {
  it('counts about 5 bytes a cell on disk at every size', () => {
    for (const size of [128, 256, 384]) {
      const world = city(size);
      const ground = captureSave(world, createClock()).world;
      const raw =
        Math.floor(String(ground.heights).length * 0.75) +
        Math.floor(String(ground.types).length * 0.75) +
        Math.floor(String(ground.water).length * 0.75);
      expect(raw).toBeGreaterThan(size * size * 4.5);
      expect(raw).toBeLessThan(size * size * 6);
    }
  }, 60000);
});

describe("a city on a player's own map (map-editor.md §10)", () => {
  /** A finished map, with a ridge and a pond so the ground is visibly nobody else's. */
  function playerMap() {
    const blank = createBlankMap({ name: 'Isle of Grass', size: 128, now: '2026-11-19T00:00:00.000Z' });
    for (let corner = 0; corner < blank.heights.length; corner += 1) blank.heights[corner] = 5;
    for (let z = 0; z < blank.size; z += 1) blank.heights[z * (blank.size + 1) + 30] = 11;
    for (let cell = 0; cell < 60; cell += 1) {
      blank.water[cell] = 4;
      blank.types[cell] = 6;
    }
    return toggleEdge(blank, 'e', 12, 'road');
  }

  function islandCity() {
    const map = playerMap();
    const world = buildWorldSync({
      mapId: map.id,
      size: map.size,
      cityName: 'Isle City',
      styleId: 'garden-city',
      mode: 'classic',
      difficulty: 'casual',
      startYear: 1990,
      customMap: map,
    });
    return { map, world };
  }

  it('writes the map into the city file, so the library is not needed to load it', () => {
    const { map, world } = islandCity();
    const save = captureSave(world, createClock({ day: 3 }), { id: 'isle-1', now: '2026-11-19T10:00:00.000Z' });
    expect(save.world.customMap).toBeTruthy();
    expect(save.meta.mapId).toBe(map.id);
    const loaded = worldFromSave(parseSave(serializeSave(save)));
    expect(loaded.world.meta.mapId).toBe(map.id);
    expect(loaded.world.meta.cityName).toBe('Isle City');
    expect(loaded.world.customMap?.name).toBe('Isle of Grass');
    expect(loaded.world.size).toBe(128);
    expect(loaded.world.edgeConnections.length).toBe(1);
  });

  it('keeps the ground the city has, not the map it started from', () => {
    const { world } = islandCity();
    // Terraforming inside the city is stored in the save, like any other city's ground.
    world.heights[7 * world.sizePlus + 7] = 21;
    const save = captureSave(world, createClock(), { id: 'isle-2', now: '2026-11-19T10:00:00.000Z' });
    const loaded = worldFromSave(parseSave(serializeSave(save)));
    expect(loaded.world.heights[7 * loaded.world.sizePlus + 7]).toBeCloseTo(21, 1);
  });

  it('refuses a save that names a map it does not carry and this build does not have', () => {
    const { world } = islandCity();
    const save = captureSave(world, createClock(), { id: 'isle-3', now: '2026-11-19T10:00:00.000Z' });
    save.meta.mapId = 'a-map-that-is-gone';
    delete save.world.customMap;
    expect(() => worldFromSave(save)).toThrow(/Unknown map/);
  });
});
