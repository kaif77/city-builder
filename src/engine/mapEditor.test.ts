import { describe, expect, it } from 'vitest';
import { CommandBus } from './commands';
import { TerrainEditor } from './terrainEditor';
import { TerrainWorld } from './world';
import { mapWorldInit } from './mapWorld';
import {
  MAP_EDITOR,
  MapHistory,
  checklist,
  cityToMap,
  clampStartMoney,
  createBlankMap,
  edgeAt,
  edgeCellOf,
  edgeCells,
  groundCells,
  groundPalette,
  paintGround,
  freshMapId,
  isMapSize,
  mapRefusal,
  mapSlopePercent,
  resizeMap,
  startIsBuildable,
  startMoneyFor,
  toggleEdge,
  type CustomMap,
} from './mapEditor';
import { NO_WATER } from './mapEditor';

/** A map with one border cell, used to check the four checklist rows one at a time. */
function validMap(size = 128): CustomMap {
  const map = createBlankMap({ size, name: 'Test Ground' });
  return toggleEdge(map, 'n', 10, 'road');
}

function raise(map: CustomMap, x: number, z: number, metres: number): void {
  map.heights[z * (map.size + 1) + x] = metres;
}

function flood(map: CustomMap, x: number, z: number): void {
  map.water[z * map.size + x] = 4;
}

describe('a new map (map-editor.md §2.2, §17)', () => {
  it('is flat, 128 a side, has one start and no edge, and fails the checklist', () => {
    const map = createBlankMap({ now: '2026-11-19T00:00:00.000Z' });
    expect(map.size).toBe(MAP_EDITOR.defaultSize);
    expect(map.name).toBe('Untitled Map');
    expect(new Set(Array.from(map.heights))).toEqual(new Set([MAP_EDITOR.blankHeight]));
    expect(Array.from(map.water).every((level) => level === NO_WATER)).toBe(true);
    expect(Array.from(map.types).every((type) => type === 0)).toBe(true);
    expect(map.edges).toEqual([]);
    expect(map.start).toEqual({ x: 64, z: 64 });
    expect(map.startMoney).toBeNull();
    expect(map.createdAt).toBe('2026-11-19T00:00:00.000Z');
    const rows = checklist(map);
    expect(rows.map((row) => [row.id, row.ok])).toEqual([
      ['name', true],
      ['start', true],
      ['edge', false],
      ['size', true],
    ]);
    expect(mapRefusal(map)).toBe('msg.editor.needsEdge');
  });

  it('refuses a size the editor does not offer', () => {
    expect(isMapSize(128)).toBe(true);
    expect(isMapSize(200)).toBe(false);
    expect(isMapSize(384)).toBe(true);
    expect(() => createBlankMap({ size: 200 })).toThrow(RangeError);
    expect(resizeMap(createBlankMap(), 500)).toEqual({ ok: false, reasonKey: 'msg.editor.badSize' });
  });

  it('gives every map its own id', () => {
    const a = createBlankMap();
    const b = createBlankMap();
    expect(a.id).not.toBe(b.id);
    expect(freshMapId()).not.toBe(freshMapId());
  });
});

describe('the four checklist rows and their refusals (§3, §17)', () => {
  it('refuses an empty name', () => {
    const map = { ...validMap(), name: '   ' };
    expect(checklist(map).find((row) => row.id === 'name')).toEqual({
      id: 'name',
      ok: false,
      messageKey: 'msg.editor.nameEmpty',
    });
    expect(mapRefusal(map)).toBe('msg.editor.nameEmpty');
  });

  it('refuses a map with no road link at the edge', () => {
    const map = { ...validMap(), edges: [] };
    expect(mapRefusal(map)).toBe('msg.editor.needsEdge');
  });

  it('accepts a road link that sits over water (§4, §17)', () => {
    const map = validMap();
    flood(map, 10, 0);
    expect(checklist(map).find((row) => row.id === 'edge')?.ok).toBe(true);
    expect(mapRefusal(map)).toBeNull();
  });

  it('refuses a start on water', () => {
    const map = validMap();
    flood(map, map.start.x, map.start.z);
    expect(startIsBuildable(map)).toBe(false);
    expect(checklist(map).find((row) => row.id === 'start')?.messageKey).toBe('msg.editor.needsStart');
    expect(mapRefusal(map)).toBe('msg.editor.needsStart');
  });

  it('refuses a start on ground too steep to build (a blocked slope tier)', () => {
    const map = validMap();
    const { x, z } = map.start;
    raise(map, x, z, MAP_EDITOR.blankHeight);
    raise(map, x + 1, z + 1, MAP_EDITOR.blankHeight + 4);
    expect(mapSlopePercent(map, x, z)).toBeGreaterThan(35);
    expect(startIsBuildable(map)).toBe(false);
    expect(mapRefusal(map)).toBe('msg.editor.needsStart');
  });

  it('accepts a gentle rise under the flat tier', () => {
    const map = validMap();
    const { x, z } = map.start;
    raise(map, x + 1, z + 1, MAP_EDITOR.blankHeight + 0.4);
    expect(mapSlopePercent(map, x, z)).toBeLessThanOrEqual(8);
    expect(startIsBuildable(map)).toBe(true);
  });

  it('passes every row once name, edge, start and size are right', () => {
    const map = validMap();
    expect(checklist(map).every((row) => row.ok)).toBe(true);
    expect(mapRefusal(map)).toBeNull();
  });
});

describe('edge links (§2.6, §4, §17)', () => {
  it('adds a link on the border cell, and a second click removes it', () => {
    const map = createBlankMap();
    const withEdge = toggleEdge(map, 'n', 10, 'road');
    expect(withEdge.edges).toHaveLength(1);
    expect(withEdge.edges[0].kind).toBe('road');
    expect(withEdge.edges[0].z).toBe(0);
    expect(withEdge.edges[0].x).toBeCloseTo(10.5 / map.size, 6);
    const removed = toggleEdge(withEdge, 'n', 10, 'road');
    expect(removed.edges).toEqual([]);
  });

  it('stores one link a cell: the other kind replaces it', () => {
    const map = toggleEdge(toggleEdge(createBlankMap(), 'e', 3, 'road'), 'e', 3, 'water');
    expect(map.edges).toHaveLength(1);
    expect(map.edges[0].kind).toBe('water');
    expect(edgeAt(map, 'e', 3)?.kind).toBe('water');
    expect(edgeAt(map, 'e', 4)).toBeUndefined();
  });

  it('reads the cell back from the stored fractions at every size', () => {
    for (const size of MAP_EDITOR.sizes) {
      const map = toggleEdge(createBlankMap({ size }), 'w', 7, 'road');
      const cell = edgeCellOf(map.edges[0], size);
      expect(cell).toEqual({ side: 'w', cell: 7 });
      expect(edgeCells(map)).toEqual([{ side: 'w', cell: 7, kind: 'road' }]);
    }
  });

  it('ignores a click outside the border', () => {
    const map = createBlankMap({ size: 128 });
    expect(toggleEdge(map, 'n', 128, 'road').edges).toEqual([]);
    expect(toggleEdge(map, 'n', -1, 'road').edges).toEqual([]);
  });
});

describe('start money (§2.8, §9, §17)', () => {
  it('clamps the field instead of refusing it', () => {
    expect(clampStartMoney(5000)).toBe(20000);
    expect(clampStartMoney(500000)).toBe(200000);
    expect(clampStartMoney(100000)).toBe(100000);
    expect(clampStartMoney(null)).toBeNull();
    expect(clampStartMoney(Number.NaN)).toBeNull();
  });

  it('uses the mode base when the field is empty, and ignores the field in Sandbox', () => {
    const map = createBlankMap();
    expect(startMoneyFor(map, 'classic')).toBe(100000);
    expect(startMoneyFor(map, 'tough')).toBe(50000);
    expect(startMoneyFor(map, 'sandbox')).toBeNull();
    const richer = { ...map, startMoney: 150000 };
    expect(startMoneyFor(richer, 'classic')).toBe(150000);
    expect(startMoneyFor(richer, 'sandbox')).toBeNull();
  });
});

describe('resizing keeps the middle and cuts the outside for good (§2.3, §4, §17)', () => {
  it('keeps the middle grown to a bigger map', () => {
    const map = createBlankMap({ size: 128 });
    raise(map, 64, 64, 20);
    flood(map, 64, 64);
    const bigger = resizeMap(map, 256);
    expect(bigger.ok).toBe(true);
    if (!bigger.ok) return;
    expect(bigger.map.size).toBe(256);
    expect(bigger.map.heights[128 * (256 + 1) + 128]).toBe(20);
    expect(bigger.map.water[128 * 256 + 128]).toBe(4);
    expect(bigger.map.start).toEqual({ x: 128, z: 128 });
  });

  it('drops the cells outside a smaller map, and undo never brings them back', () => {
    const map = createBlankMap({ size: 384 });
    raise(map, 0, 0, 40);
    const history = new MapHistory(map);
    const before = map.heights[0];
    map.heights[0] = 90;
    history.record({ heights: new Map([[0, before]]), types: new Map(), water: new Map() });
    expect(history.undoCount).toBe(1);

    const smaller = resizeMap(map, 256);
    expect(smaller.ok).toBe(true);
    if (!smaller.ok) return;
    expect(smaller.map.size).toBe(256);
    expect(smaller.map.heights[0]).toBe(MAP_EDITOR.blankHeight);

    history.clear();
    expect(history.canUndo).toBe(false);
    expect(history.undo()).toBe(false);
  });
});

describe('undo and redo (§11)', () => {
  it('undoes and redoes a stroke of heights, types and water in one step', () => {
    const map = createBlankMap({ size: 128 });
    const history = new MapHistory(map);
    const corner = 5 * 33 + 5;
    const cell = 5 * 32 + 5;

    const before = { height: map.heights[corner], type: map.types[cell], water: map.water[cell] };
    map.heights[corner] = 15;
    map.types[cell] = 3;
    map.water[cell] = 6;
    expect(
      history.record({
        heights: new Map([[corner, before.height]]),
        types: new Map([[cell, before.type]]),
        water: new Map([[cell, before.water]]),
      }),
    ).toBe(true);
    expect(history.undoCount).toBe(1);

    history.undo();
    expect(map.heights[corner]).toBe(MAP_EDITOR.blankHeight);
    expect(map.types[cell]).toBe(0);
    expect(map.water[cell]).toBe(NO_WATER);

    history.redo();
    expect(map.heights[corner]).toBe(15);
    expect(map.types[cell]).toBe(3);
    expect(map.water[cell]).toBe(6);
  });

  it('does not record a step when nothing changed', () => {
    const map = createBlankMap({ size: 128 });
    const history = new MapHistory(map);
    history.begin();
    history.commit();
    expect(history.undoCount).toBe(0);
    expect(history.record({ heights: new Map([[0, map.heights[0]]]), types: new Map(), water: new Map() })).toBe(false);
    expect(history.undoCount).toBe(0);
  });

  it('undoes a link and a start move', () => {
    const map = createBlankMap({ size: 128 });
    const history = new MapHistory(map);
    history.begin();
    history.noteEdges();
    map.edges = toggleEdge(map, 'n', 1, 'road').edges;
    history.commit();

    history.begin();
    history.noteStart();
    map.start = { x: 2, z: 3 };
    history.commit();

    history.undo();
    expect(map.start).toEqual({ x: 64, z: 64 });
    history.undo();
    expect(map.edges).toEqual([]);

    history.redo();
    expect(map.edges).toHaveLength(1);
  });

  it('keeps 100 steps and drops the oldest', () => {
    const map = createBlankMap({ size: 128 });
    const history = new MapHistory(map);
    for (let step = 0; step < 105; step += 1) {
      const before = map.heights[0];
      map.heights[0] = step;
      history.record({ heights: new Map([[0, before]]), types: new Map(), water: new Map() });
    }
    expect(history.undoCount).toBe(100);
    for (let step = 0; step < 100; step += 1) expect(history.undo()).toBe(true);
    expect(history.undo()).toBe(false);
    // The five oldest steps were dropped, so the earliest height undo can reach is step 4's value.
    expect(map.heights[0]).toBe(4);
  });

  it('a new step clears the redo stack', () => {
    const map = createBlankMap({ size: 128 });
    const history = new MapHistory(map);
    const first = map.heights[0];
    map.heights[0] = 2;
    history.record({ heights: new Map([[0, first]]), types: new Map(), water: new Map() });
    history.undo();
    expect(history.canRedo).toBe(true);
    const second = map.heights[1];
    map.heights[1] = 3;
    history.record({ heights: new Map([[1, second]]), types: new Map(), water: new Map() });
    expect(history.canRedo).toBe(false);
  });
});

describe('city → map (§21, answer 1)', () => {
  it('copies the ground and water, drops everything a city built, and guesses edges from border roads', () => {
    const size = 32;
    const heights = new Float32Array((size + 1) * (size + 1)).fill(9);
    heights[0] = 11;
    const types = new Uint8Array(size * size).fill(1);
    const waterLevels = new Float32Array(size * size).fill(NO_WATER);
    waterLevels[5] = 7;
    const roadCells = new Set([0, 4, 16 * size + 16]);

    const map = cityToMap(
      { size, seed: 77, heights, types, waterLevels, start: { x: 16, z: 16 }, roadCells },
      { name: 'From my city', now: '2026-11-19T00:00:00.000Z' },
    );

    expect(map.size).toBe(size);
    expect(map.seed).toBe(77);
    expect(map.name).toBe('From my city');
    expect(map.source).toBe('city');
    expect(map.heights[0]).toBe(11);
    expect(map.types[3]).toBe(1);
    expect(map.water[5]).toBe(7);
    expect(map.start).toEqual({ x: 16, z: 16 });
    // Two cells on the north border and one on the west border; the road inside the map is dropped.
    expect(edgeCells(map).map((edge) => `${edge.side}:${edge.cell}`).sort()).toEqual(['n:0', 'n:4', 'w:0']);
    expect(edgeCells(map).every((edge) => edge.kind === 'road')).toBe(true);
  });
});

describe('the Ground palette (map-editor.md §2.5)', () => {
  it('names the resource each ground carries, in our own words', () => {
    const rows = groundPalette();
    expect(rows).toHaveLength(10);
    const byId = new Map(rows.map((row) => [row.typeId, row]));
    expect(byId.get('farmland')).toMatchObject({ resource: 'farmland', resourceNameKey: 'industry.resource.farmland' });
    expect(byId.get('forest-floor')).toMatchObject({ resource: 'forest', resourceNameKey: 'industry.resource.forest' });
    expect(byId.get('rock')).toMatchObject({ resource: 'ore', resourceNameKey: 'industry.resource.ore' });
    expect(byId.get('gravel')).toMatchObject({ resource: 'oil', resourceNameKey: 'industry.resource.oil' });
    expect(byId.get('grass')?.resource).toBeNull();
    expect(byId.get('snow')?.resource).toBeNull();
  });

  it('paints only the brush footprint, one ground at a time', () => {
    const map = createBlankMap();
    const count = paintGround(map, { x: 20, z: 20 }, 3, 'S', false);
    expect(count).toBe(1);
    expect(map.types[20 * map.size + 20]).toBe(3);
    expect(map.types.filter((type) => type === 3)).toHaveLength(1);
    // Soft edges drop the rim, so a soft brush covers no more than a hard one.
    expect(groundCells({ x: 40, z: 40 }, 'XL', true).length).toBeLessThan(
      groundCells({ x: 40, z: 40 }, 'XL', false).length,
    );
  });

  it('stops at the map edge and refuses a ground index that does not exist', () => {
    const map = createBlankMap();
    paintGround(map, { x: 0, z: 0 }, 7, 'XL', false);
    expect(map.types[0]).toBe(7);
    expect(paintGround(map, { x: 4, z: 4 }, 99, 'M', false)).toBe(0);
  });
});

describe('a stroke the terrain editor wrote, recorded by the map history (§11)', () => {
  it('undoes and redoes a raise, and the world sees it because the arrays are the map’s own', () => {
    const map = createBlankMap();
    const world = new TerrainWorld(mapWorldInit(map));
    expect(world.heights).toBe(map.heights);
    expect(world.types).toBe(map.types);
    const editor = new TerrainEditor(world, new CommandBus());
    const history = new MapHistory(map);
    const before = map.heights[64 * (map.size + 1) + 64];
    expect(editor.begin('raise', { x: 64, z: 64 }, { brushKey: 'M', strength: 80, soft: false })).toMatchObject({
      ok: true,
    });
    editor.tick({ x: 64, z: 64 }, 0.2);
    editor.finish();
    expect(map.heights[64 * (map.size + 1) + 64]).not.toBe(before);
    expect(history.record(editor.strokeBefore)).toBe(true);
    expect(history.undoCount).toBe(1);
    expect(history.undo()).toBe(true);
    expect(map.heights[64 * (map.size + 1) + 64]).toBeCloseTo(before, 5);
    expect(world.cornerHeight(64, 64)).toBeCloseTo(before, 5);
    expect(history.redo()).toBe(true);
    expect(map.heights[64 * (map.size + 1) + 64]).not.toBeCloseTo(before, 5);
  });

  it('records a dug pond as ground and water in one step', () => {
    const map = createBlankMap();
    const world = new TerrainWorld(mapWorldInit(map));
    const editor = new TerrainEditor(world, new CommandBus());
    const history = new MapHistory(map);
    editor.begin('pond', { x: 30, z: 30 }, { brushKey: 'M', strength: 50, soft: false });
    editor.tick({ x: 30, z: 30 }, 0.2);
    editor.finish();
    expect(history.record(editor.strokeBefore)).toBe(true);
    expect(Number.isFinite(map.water[30 * map.size + 30])).toBe(true);
    history.undo();
    expect(map.water[30 * map.size + 30]).toBe(-Infinity);
  });
});
