import { describe, expect, it } from 'vitest';
import { flatWorld, scenery } from '../test/worlds';
import { CommandBus } from './commands';
import { TerrainEditor, type EditorOptions } from './terrainEditor';
import {
  BRUSH_SIZES,
  SAND_INDEX,
  TERRAIN_TOOLS,
  brushCells,
  previewTerrain,
  slopeTier,
  stampCells,
  toolUnlocked,
  type TerrainToolId,
} from './terrainTools';
import { CELL_AREA, CELL_METERS, TERRAIN, type ModeId, type TerrainWorld } from './world';

const HARD: EditorOptions = { brushKey: 'M', strength: 50, soft: false };

function setup(mode: ModeId = 'classic', size = 48) {
  const world = flatWorld({ size, mode });
  const bus = new CommandBus();
  return { world, bus, editor: new TerrainEditor(world, bus) };
}

/** Hold a brush tool on one tile for `seconds`, in 0.25 s frames. */
function hold(editor: TerrainEditor, tool: TerrainToolId, tile: { x: number; z: number }, seconds: number, options = HARD) {
  const results = [editor.begin(tool, tile, options)];
  let left = seconds;
  while (left > 1e-9 && editor.isActive) {
    const dt = Math.min(0.25, left);
    results.push(editor.tick(tile, dt));
    left -= dt;
  }
  results.push(editor.finish());
  return results;
}

function drag(editor: TerrainEditor, tool: TerrainToolId, from: { x: number; z: number }, to: { x: number; z: number }, options = HARD) {
  const first = editor.begin(tool, from, options);
  if (!first.ok) return first;
  editor.tick(to, 0.1);
  return editor.finish(to);
}

const snapshot = (world: TerrainWorld) => ({
  heights: Array.from(world.heights),
  water: Array.from(world.waterLevels),
  types: Array.from(world.types),
  money: world.treasury,
});

describe('terrain.json tool rows (terrain.md aspect 19)', () => {
  it('has the 14 tools with their shapes', () => {
    const shapes = Object.fromEntries(TERRAIN_TOOLS.map((tool) => [tool.id, tool.shape]));
    expect(shapes).toEqual({
      raise: 'brush',
      lower: 'brush',
      level: 'brush',
      smooth: 'brush',
      slope: 'line',
      'flat-lot': 'rect',
      pond: 'brush',
      lake: 'rect',
      canal: 'line',
      'fill-water': 'rect',
      beach: 'brush',
      hill: 'stamp',
      mountain: 'stamp',
      erosion: 'brush',
    });
  });
});

describe('brush sizes, strength and edge', () => {
  it('S/M/L/XL are 8, 16, 24, 48 m (1, 2, 3, 6 cells)', () => {
    expect(BRUSH_SIZES.map((size) => [size.key, size.meters, size.cells])).toEqual([
      ['S', 8, 1],
      ['M', 16, 2],
      ['L', 24, 3],
      ['XL', 48, 6],
    ]);
    for (const size of BRUSH_SIZES) {
      expect(brushCells({ x: 20, z: 20 }, size.key)).toHaveLength(size.cells * size.cells);
      expect(size.meters).toBe(size.cells * CELL_METERS);
    }
  });

  it('Raise for 1 s with M at 50 % lifts by the configured rate and charges volume × price', () => {
    const { world, bus, editor } = setup();
    hold(editor, 'raise', { x: 10, z: 10 }, 1);
    // terrain.md label: "Raise +2.6 m … M · 50 %".
    const rise = TERRAIN.brush.heightPerSecond;
    expect(rise).toBe(2.6);
    expect(world.cornerHeight(10, 10)).toBeCloseTo(10 + rise, 5);
    // M brush = 2×2 cells = 3×3 corners, each standing for one cell of ground.
    const cost = 9 * rise * CELL_AREA * TERRAIN.cost.perCubicMetre;
    expect(world.treasury).toBeCloseTo(100000 - cost, 1);
    expect(bus.undoCount).toBe(1);
  });

  it('Ctrl makes Raise and Lower move in whole 1 m steps', () => {
    const world = flatWorld({ size: 32, height: 10.4, mode: 'sandbox' });
    const editor = new TerrainEditor(world, new CommandBus());
    editor.begin('raise', { x: 10, z: 10 }, HARD);
    for (let i = 0; i < 4; i += 1) editor.tick({ x: 10, z: 10 }, 0.25, true); // 2.6 m of "time"
    editor.finish();
    expect(world.cornerHeight(10, 10)).toBe(12); // 10.4 → 11 → 12, whole metres
    editor.begin('lower', { x: 10, z: 10 }, HARD);
    for (let i = 0; i < 2; i += 1) editor.tick({ x: 10, z: 10 }, 0.25, true);
    editor.finish();
    expect(world.cornerHeight(10, 10)).toBe(11);
  });

  it('strength scales the rate (25 % is half of 50 %, 100 % is double)', () => {
    const rise = (strength: number) => {
      const { world, editor } = setup();
      hold(editor, 'raise', { x: 10, z: 10 }, 1, { ...HARD, strength });
      return world.cornerHeight(10, 10) - 10;
    };
    expect(rise(25)).toBeCloseTo(rise(50) / 2, 5);
    expect(rise(100)).toBeCloseTo(rise(50) * 2, 5);
  });

  it('every brush size changes exactly its footprint', () => {
    for (const size of BRUSH_SIZES) {
      const { world, editor } = setup('sandbox');
      hold(editor, 'raise', { x: 20, z: 20 }, 0.5, { ...HARD, brushKey: size.key });
      let raisedCorners = 0;
      for (let i = 0; i < world.heights.length; i += 1) if (world.heights[i] > 10) raisedCorners += 1;
      expect(raisedCorners, size.key).toBe((size.cells + 1) * (size.cells + 1));
    }
  });

  it('a soft edge lifts the rim less than the centre; a hard edge lifts all evenly', () => {
    const soft = setup('sandbox');
    hold(soft.editor, 'raise', { x: 20, z: 20 }, 1, { brushKey: 'L', strength: 100, soft: true });
    const hard = setup('sandbox');
    hold(hard.editor, 'raise', { x: 20, z: 20 }, 1, { brushKey: 'L', strength: 100, soft: false });
    expect(soft.world.cornerHeight(19, 19)).toBeLessThan(soft.world.cornerHeight(20, 20));
    expect(hard.world.cornerHeight(19, 19)).toBeCloseTo(hard.world.cornerHeight(20, 20), 5);
  });

  it('the live label numbers match the brush: +2.6 m, M (2×2 cells = 9 corners), 50 %', () => {
    const { world } = setup();
    const preview = previewTerrain(world, 'raise', { x: 10, z: 10 }, { ...HARD, money: world.treasury, mode: 'classic', residents: 0 });
    expect(preview.heightDelta).toBe(2.6);
    expect(preview.costPerSecond).toBe(Math.round(9 * CELL_AREA * 2.6));
    expect(preview.brushKey).toBe('M');
    expect(preview.strength).toBe(50);
    expect(preview.allowed).toBe(true);
  });

  it('Pond and Beach stop at L (24 m); Erosion starts at M (16 m)', () => {
    const { world } = setup();
    const opts = { brushKey: 'XL', strength: 50, soft: false, money: 1e6, mode: 'classic' as ModeId, residents: 0 };
    expect(previewTerrain(world, 'pond', { x: 20, z: 20 }, opts).tiles).toHaveLength(9);
    expect(previewTerrain(world, 'beach', { x: 20, z: 20 }, opts).tiles).toHaveLength(9);
    expect(previewTerrain(world, 'erosion', { x: 20, z: 20 }, { ...opts, brushKey: 'S' }).tiles).toHaveLength(4);
  });
});

describe('every tool: shape and cost', () => {
  it('Lower digs down and charges the same per m³', () => {
    const { world, editor } = setup();
    hold(editor, 'lower', { x: 10, z: 10 }, 1);
    expect(world.cornerHeight(10, 10)).toBeCloseTo(10 - 2.6, 5);
    expect(world.treasury).toBeCloseTo(100000 - 9 * 2.6 * CELL_AREA, 1);
  });

  it('Level pulls the ground to the height where the drag started', () => {
    const { world, editor } = setup('sandbox');
    hold(editor, 'raise', { x: 20, z: 20 }, 2, { brushKey: 'L', strength: 100, soft: false });
    const raised = world.cornerHeight(20, 20);
    expect(raised).toBeGreaterThan(14);
    // Start on flat ground (height 10), then drag over the bump.
    editor.begin('level', { x: 30, z: 30 }, { brushKey: 'L', strength: 100, soft: false });
    for (let i = 0; i < 4; i += 1) editor.tick({ x: 20, z: 20 }, 0.25);
    editor.finish();
    expect(world.cornerHeight(20, 20)).toBeCloseTo(10, 1);
  });

  it('Level uses the eyedropper height when one is picked', () => {
    const { world, editor } = setup('sandbox');
    hold(editor, 'level', { x: 20, z: 20 }, 1, { brushKey: 'M', strength: 100, soft: false, targetHeight: 14 });
    expect(world.cornerHeight(20, 20)).toBeCloseTo(14, 1);
  });

  it('Smooth averages a bump and costs half the raise price per m³', () => {
    const { world, editor } = setup();
    world.setCornerHeight(20, 20, 30);
    const before = world.treasury as number;
    hold(editor, 'smooth', { x: 20, z: 20 }, 0.25, { brushKey: 'M', strength: 100, soft: false });
    expect(world.cornerHeight(20, 20)).toBeLessThan(30);
    let moved = Math.abs(world.cornerHeight(20, 20) - 30) * CELL_AREA;
    for (let z = 0; z <= world.size; z += 1) {
      for (let x = 0; x <= world.size; x += 1) if (x !== 20 || z !== 20) moved += Math.abs(world.cornerHeight(x, z) - 10) * CELL_AREA;
    }
    expect(before - (world.treasury as number)).toBeCloseTo(moved * TERRAIN.cost.smoothFactor, 1);
  });

  it('Slope makes a straight ramp between press and release', () => {
    const { world, editor } = setup('sandbox');
    for (let z = 0; z <= 48; z += 1) for (let x = 25; x <= 48; x += 1) world.setCornerHeight(x, z, 30);
    drag(editor, 'slope', { x: 5, z: 10 }, { x: 35, z: 10 });
    const a = world.cellHeight(5, 10);
    const mid = world.cellHeight(20, 10);
    const b = world.cellHeight(35, 10);
    expect(a).toBeCloseTo(10, 0);
    expect(b).toBeCloseTo(30, 0);
    expect(mid).toBeGreaterThan(a + 5);
    expect(mid).toBeLessThan(b - 5);
  });

  it('Flat lot stamps a level rectangle, at most 32 × 32 cells', () => {
    const { world } = setup('sandbox', 64);
    const opts = { ...HARD, money: null, mode: 'sandbox' as ModeId, residents: 0 };
    expect(previewTerrain(world, 'flat-lot', { x: 8, z: 7 }, { ...opts, dragStart: { x: 5, z: 5 } }).tiles).toHaveLength(4 * 3);
    expect(previewTerrain(world, 'flat-lot', { x: 50, z: 50 }, { ...opts, dragStart: { x: 0, z: 0 } }).tiles).toHaveLength(32 * 32);
    expect(previewTerrain(world, 'flat-lot', { x: 5, z: 5 }, { ...opts, dragStart: { x: 5, z: 5 } }).tiles).toHaveLength(1);
    world.setCornerHeight(7, 6, 16);
    const editor = new TerrainEditor(world, new CommandBus());
    drag(editor, 'flat-lot', { x: 5, z: 5 }, { x: 8, z: 7 });
    for (let z = 5; z <= 7; z += 1) for (let x = 5; x <= 8; x += 1) expect(world.slopePercent(x, z)).toBe(0);
  });

  it('Pond digs and fills with water; cost = dig + fill; holding longer costs nothing more', () => {
    const { world, editor } = setup();
    editor.begin('pond', { x: 20, z: 20 }, HARD);
    editor.tick({ x: 20, z: 20 }, 0.25);
    const afterFirst = world.treasury as number;
    editor.tick({ x: 20, z: 20 }, 0.25);
    editor.finish();
    expect(world.treasury).toBe(afterFirst);
    const level = 10 - TERRAIN.waterTools.pondWaterOffset;
    const bed = level - TERRAIN.waterTools.pondDepth;
    expect(world.isWater(20, 20)).toBe(true);
    expect(world.waterLevelAt(20, 20)).toBeCloseTo(level, 5);
    expect(world.cornerHeight(20, 20)).toBeCloseTo(bed, 5);
    const dig = 9 * (10 - bed) * CELL_AREA;
    const fill = 4 * CELL_AREA * TERRAIN.cost.waterFillPerSquareMetre;
    expect(100000 - (world.treasury as number)).toBeCloseTo(dig + fill, 0);
  });

  it('Lake digs a rectangle up to 64 × 64 cells and fills it', () => {
    const { world } = setup('sandbox', 80);
    const opts = { ...HARD, money: null, mode: 'sandbox' as ModeId, residents: 0 };
    expect(previewTerrain(world, 'lake', { x: 79, z: 79 }, { ...opts, dragStart: { x: 0, z: 0 } }).tiles).toHaveLength(64 * 64);
    const editor = new TerrainEditor(world, new CommandBus());
    drag(editor, 'lake', { x: 10, z: 10 }, { x: 14, z: 13 });
    for (let z = 10; z <= 13; z += 1) for (let x = 10; x <= 14; x += 1) expect(world.isWater(x, z)).toBe(true);
    expect(world.isWater(15, 10)).toBe(false);
  });

  it('Canal follows the drag at width 1 or 2 and costs per metre', () => {
    for (const width of [1, 2]) {
      const { world, editor } = setup();
      drag(editor, 'canal', { x: 5, z: 10 }, { x: 14, z: 10 }, { ...HARD, width });
      let wet = 0;
      for (let z = 0; z < world.size; z += 1) for (let x = 0; x < world.size; x += 1) if (world.isWater(x, z)) wet += 1;
      expect(wet).toBe(10 * width);
      expect(100000 - (world.treasury as number)).toBeCloseTo(10 * width * CELL_METERS * TERRAIN.cost.canalPerMetre, 0);
    }
  });

  it('Fill water removes the whole water body to its bed and charges per m²', () => {
    const world = flatWorld({ size: 32, water: [{ x: 5, z: 5 }, { x: 6, z: 5 }, { x: 7, z: 5 }, { x: 20, z: 20 }] });
    const editor = new TerrainEditor(world, new CommandBus());
    drag(editor, 'fill-water', { x: 5, z: 5 }, { x: 5, z: 5 });
    expect(world.isWater(5, 5)).toBe(false);
    expect(world.isWater(7, 5)).toBe(false);
    expect(world.isWater(20, 20), 'a separate pond stays').toBe(true);
    expect(100000 - (world.treasury as number)).toBeCloseTo(3 * CELL_AREA * TERRAIN.cost.waterFillPerSquareMetre, 1);
  });

  it('Beach turns ground to sand and charges per m² once per cell', () => {
    const { world, editor } = setup();
    hold(editor, 'beach', { x: 20, z: 20 }, 1);
    expect(world.typeIndexAt(20, 20)).toBe(SAND_INDEX);
    expect(100000 - (world.treasury as number)).toBeCloseTo(4 * CELL_AREA * TERRAIN.cost.beachPerSquareMetre, 1);
  });

  it('Hill and Mountain are one-click stamps at a fixed price and size', () => {
    for (const [tool, price, cells, height] of [
      ['hill', TERRAIN.cost.hillStamp, TERRAIN.forms.hillCells, TERRAIN.forms.hillHeight],
      ['mountain', TERRAIN.cost.mountainStamp, TERRAIN.forms.mountainCells, TERRAIN.forms.mountainHeight],
    ] as const) {
      const { world, bus, editor } = setup('classic', 64);
      world.population = 500;
      const result = editor.begin(tool, { x: 32, z: 32 }, HARD);
      expect(result.ok, tool).toBe(true);
      expect(editor.isActive).toBe(false);
      expect(bus.undoCount).toBe(1);
      expect(100000 - (world.treasury as number)).toBe(price);
      expect(world.cornerHeight(32, 32)).toBeGreaterThan(10 + height * 0.5);
      // Spec: hill 64–128 m wide, mountain 128–256 m.
      const metres = cells * CELL_METERS;
      expect(metres).toBeGreaterThanOrEqual(tool === 'hill' ? 64 : 128);
      expect(metres).toBeLessThanOrEqual(tool === 'hill' ? 128 : 256);
      expect(stampCells({ x: 0, z: 0 }, cells).length).toBeGreaterThan(cells * cells * 0.6);
    }
  });

  it('Erosion charges per second while held', () => {
    const { world, editor } = setup();
    world.setCornerHeight(20, 20, 25);
    hold(editor, 'erosion', { x: 20, z: 20 }, 1);
    expect(100000 - (world.treasury as number)).toBeCloseTo(TERRAIN.cost.erosionPerSecond, 1);
    expect(world.cornerHeight(20, 20)).toBeLessThan(25);
  });
});

describe('game modes (terrain.md aspect 9)', () => {
  it('Sandbox is free and never runs out', () => {
    const { world, editor } = setup('sandbox');
    hold(editor, 'raise', { x: 10, z: 10 }, 1);
    expect(world.treasury).toBeNull();
    expect(world.cornerHeight(10, 10)).toBeGreaterThan(10);
  });

  it('Tough costs 1.25 ×', () => {
    const classic = setup('classic');
    hold(classic.editor, 'raise', { x: 10, z: 10 }, 1);
    const tough = setup('tough');
    hold(tough.editor, 'raise', { x: 10, z: 10 }, 1);
    expect(50000 - (tough.world.treasury as number)).toBeCloseTo((100000 - (classic.world.treasury as number)) * 1.25, 1);
  });

  it('Hill/Mountain are locked below 500 residents in Classic and Tough, open in Sandbox', () => {
    for (const tool of TERRAIN_TOOLS.filter((item) => item.locked)) {
      expect(toolUnlocked(tool, 'classic', 499)).toBe(false);
      expect(toolUnlocked(tool, 'tough', 0)).toBe(false);
      expect(toolUnlocked(tool, 'classic', 500)).toBe(true);
      expect(toolUnlocked(tool, 'sandbox', 0)).toBe(true);
    }
    const { world, editor } = setup();
    const result = editor.begin('hill', { x: 20, z: 20 }, HARD);
    expect(result.reasonKey).toBe('msg.lock.population');
    expect(result.reasonVars).toEqual({ n: 500 });
    expect(world.treasury).toBe(100000);
    expect(TERRAIN_TOOLS.filter((item) => item.locked).map((item) => item.id)).toEqual(['hill', 'mountain']);
  });
});

describe('blocked cases (terrain.md aspect 3)', () => {
  it('cells under a building do not move and the label lists it', () => {
    const world = flatWorld({ size: 40, scenery: [scenery('stoneBarn', 20, 20)] });
    const editor = new TerrainEditor(world, new CommandBus());
    const preview = editor.preview({ x: 20, z: 20 }, 'raise', { ...HARD, brushKey: 'L' });
    expect(preview.allowed).toBe(true);
    expect(preview.warningKey).toBe('msg.terrain.heldBy');
    expect(preview.warningVars?.list).toContain('stoneBarn');
    hold(editor, 'raise', { x: 20, z: 20 }, 1, { ...HARD, brushKey: 'L' });
    expect(world.cellHeight(20, 20)).toBe(10);
    expect(world.slopePercent(20, 20)).toBe(0);
    expect(world.cellHeight(19, 20)).toBeGreaterThan(10);
  });

  it('a brush fully over a building is refused with msg.terrain.heldBy', () => {
    const world = flatWorld({ size: 40, scenery: [scenery('stoneBarn', 20, 20, 3, 3)] });
    const editor = new TerrainEditor(world, new CommandBus());
    const result = editor.begin('raise', { x: 21, z: 21 }, { ...HARD, brushKey: 'S' });
    expect(result.ok).toBe(false);
    expect(result.reasonKey).toBe('msg.terrain.heldBy');
  });

  it('road cells do not move under Lower and the list includes the road', () => {
    const { world, editor } = setup();
    world.addRoadCell(10, 10);
    const preview = editor.preview({ x: 10, z: 10 }, 'lower', HARD);
    expect(preview).toMatchObject({ allowed: false, reasonKey: 'msg.terrain.heldBy' });
    expect(String(preview.reasonVars?.list)).toContain('road');
    hold(editor, 'lower', { x: 10, z: 10 }, 1);
    expect(world.cellHeight(10, 10)).toBe(10);
  });

  it('with money 0 in Classic the stroke does not start', () => {
    const { world, editor } = setup();
    world.treasury = 0;
    const result = editor.begin('raise', { x: 10, z: 10 }, HARD);
    expect(result.ok).toBe(false);
    expect(result.reasonKey).toBe('msg.money.notEnough');
    expect(world.cornerHeight(10, 10)).toBe(10);
  });

  it('when money runs out mid-stroke the stroke stops at 0 and undo refunds exactly', () => {
    const { world, bus, editor } = setup();
    world.treasury = 100;
    const results = hold(editor, 'raise', { x: 10, z: 10 }, 2);
    expect(results.some((result) => result.reasonKey === 'msg.money.notEnough')).toBe(true);
    expect(world.treasury).toBe(0);
    expect(editor.isActive).toBe(false);
    expect(bus.undoCount).toBe(1);
    bus.undo();
    expect(world.treasury).toBe(100);
    expect(world.cornerHeight(10, 10)).toBe(10);
  });

  it('the brush is clipped silently at the map edge', () => {
    const { world, editor } = setup('sandbox');
    const result = hold(editor, 'raise', { x: 0, z: 0 }, 0.5, { ...HARD, brushKey: 'L' });
    expect(result[0].ok).toBe(true);
    expect(world.cornerHeight(0, 0)).toBeGreaterThan(10);
    const preview = editor.preview({ x: 0, z: 0 }, 'raise', { ...HARD, brushKey: 'L' });
    expect(preview.tiles.every((tile) => world.inBounds(tile.x, tile.z))).toBe(true);
    expect(editor.preview({ x: -5, z: 2 }, 'raise', HARD).reasonKey).toBe('msg.place.outOfBounds');
    expect(editor.preview(null, 'raise', HARD).reasonKey).toBe('msg.place.offMap');
  });

  it('Raise stops at 400 m and says so once', () => {
    const world = flatWorld({ size: 32, height: 399.8, mode: 'sandbox' });
    const editor = new TerrainEditor(world, new CommandBus());
    const results = hold(editor, 'raise', { x: 10, z: 10 }, 2, { ...HARD, strength: 100 });
    expect(world.cornerHeight(10, 10)).toBe(TERRAIN.maxHeight);
    expect(results.filter((result) => result.reasonKey === 'msg.terrain.tooHigh')).toHaveLength(1);
  });

  it('Lower stops at −60 m with msg.terrain.tooDeep', () => {
    const world = flatWorld({ size: 32, height: -59.8, mode: 'sandbox' });
    const editor = new TerrainEditor(world, new CommandBus());
    const results = hold(editor, 'lower', { x: 10, z: 10 }, 2, { ...HARD, strength: 100 });
    expect(world.cornerHeight(10, 10)).toBe(TERRAIN.minHeight);
    expect(results.filter((result) => result.reasonKey === 'msg.terrain.tooDeep')).toHaveLength(1);
  });

  it('a lake or pond that would flood a building is refused', () => {
    for (const tool of ['pond', 'lake'] as const) {
      const world = flatWorld({ size: 40, scenery: [scenery('boathouse', 22, 20)] });
      // The boathouse sits on low ground just below the new water level.
      for (const [x, z] of [[22, 20], [23, 20], [22, 21], [23, 21]]) world.setCornerHeight(x, z, 9);
      const editor = new TerrainEditor(world, new CommandBus());
      const result = editor.begin(tool, { x: 20, z: 20 }, HARD);
      expect(result.ok, tool).toBe(false);
      expect(result.reasonKey).toBe('msg.terrain.wouldFlood');
      expect(result.reasonVars?.name).toBe('scenery.boathouse');
    }
    // On flat ground the same water stays below the building, so it is allowed.
    const dry = flatWorld({ size: 40, scenery: [scenery('boathouse', 22, 20)] });
    expect(new TerrainEditor(dry, new CommandBus()).begin('pond', { x: 20, z: 20 }, HARD).ok).toBe(true);
  });

  it('a canal across a road is refused', () => {
    const { world, editor } = setup();
    world.addRoadCell(10, 10);
    const preview = editor.preview({ x: 15, z: 10 }, 'canal', HARD, { x: 5, z: 10 });
    expect(preview.allowed).toBe(false);
    expect(preview.reasonKey).toBe('msg.terrain.canalRoad');
    const result = drag(editor, 'canal', { x: 5, z: 10 }, { x: 15, z: 10 });
    expect(result.ok).toBe(false);
    expect(world.isWater(7, 10)).toBe(false);
  });

  it('Fill water on dry land is refused with msg.terrain.noWater', () => {
    const { editor } = setup();
    const preview = editor.preview({ x: 10, z: 10 }, 'fill-water', HARD);
    expect(preview.allowed).toBe(false);
    expect(preview.reasonKey).toBe('msg.terrain.noWater');
  });

  it('a one-shot shape that costs more than the money is refused', () => {
    const { world, editor } = setup();
    world.treasury = 50;
    const result = drag(editor, 'canal', { x: 5, z: 10 }, { x: 20, z: 10 });
    expect(result.reasonKey).toBe('msg.money.notEnough');
    expect(world.treasury).toBe(50);
  });
});

describe('stability (terrain.md aspect 15)', () => {
  it('a broken (NaN) brush value never reaches the height grid', () => {
    const { world, editor } = setup('sandbox');
    hold(editor, 'raise', { x: 10, z: 10 }, 0.5, { ...HARD, strength: Number.NaN });
    for (const height of world.heights) expect(Number.isFinite(height)).toBe(true);
  });
});

describe('undo and lifecycle (terrain.md aspects 11 and 20)', () => {
  it('a long stroke of many frames is one undo step; undo restores ground and money exactly', () => {
    const { world, bus, editor } = setup();
    const before = snapshot(world);
    hold(editor, 'raise', { x: 10, z: 10 }, 2);
    hold(editor, 'pond', { x: 30, z: 30 }, 0.5);
    expect(bus.undoCount).toBe(2);
    bus.undo();
    bus.undo();
    expect(snapshot(world)).toEqual(before);
    bus.redo();
    expect(world.cornerHeight(10, 10)).toBeGreaterThan(10);
    expect(world.treasury).toBeLessThan(100000);
  });

  it('every tool undoes exactly', () => {
    for (const tool of TERRAIN_TOOLS) {
      const world = flatWorld({ size: 64, mode: 'classic', water: [{ x: 40, z: 40 }] });
      world.population = 600;
      world.setCornerHeight(21, 21, 14);
      const bus = new CommandBus();
      const editor = new TerrainEditor(world, bus);
      const before = snapshot(world);
      const from = tool.id === 'fill-water' ? { x: 40, z: 40 } : { x: 20, z: 20 };
      const to = tool.shape === 'line' || tool.shape === 'rect' ? { x: from.x + 3, z: from.z + 2 } : from;
      if (tool.shape === 'brush') hold(editor, tool.id, from, 0.5);
      else drag(editor, tool.id, from, to);
      expect(bus.undoCount, tool.id).toBe(1);
      expect(world.treasury, tool.id).toBeLessThan(100000);
      expect(bus.undo().ok, tool.id).toBe(true);
      expect(snapshot(world), tool.id).toEqual(before);
    }
  });

  it('undo is refused after something is built on the changed cells', () => {
    const { world, bus, editor } = setup();
    hold(editor, 'raise', { x: 10, z: 10 }, 1);
    world.addBuildingCell(10, 10, 'scenery.teaHut');
    const result = bus.undo();
    expect(result).toEqual({ ok: false, reasonKey: 'msg.undo.blockedByLater' });
    expect(world.cornerHeight(10, 10)).toBeGreaterThan(10);
  });

  it('a zero-volume stroke (Level on flat ground) costs nothing and adds no undo step', () => {
    const { world, bus, editor } = setup();
    hold(editor, 'level', { x: 10, z: 10 }, 1);
    expect(world.treasury).toBe(100000);
    expect(bus.undoCount).toBe(0);
  });

  it('Esc mid-drag stops the stroke and keeps what was done as one step', () => {
    const { world, bus, editor } = setup();
    editor.begin('raise', { x: 10, z: 10 }, HARD);
    editor.tick({ x: 10, z: 10 }, 0.25);
    editor.tick({ x: 11, z: 10 }, 0.25);
    editor.finish(); // what the screen calls on Esc, RMB or a tool switch
    expect(editor.isActive).toBe(false);
    expect(bus.undoCount).toBe(1);
    expect(world.cornerHeight(10, 10)).toBeGreaterThan(10);
  });

  it('starting a new stroke while one is open commits the first', () => {
    const { bus, editor } = setup();
    editor.begin('raise', { x: 10, z: 10 }, HARD);
    editor.tick({ x: 10, z: 10 }, 0.25);
    editor.begin('lower', { x: 30, z: 30 }, HARD);
    editor.tick({ x: 30, z: 30 }, 0.25);
    editor.finish();
    expect(bus.undoCount).toBe(2);
  });

  it('marks only the touched chunks for redraw', () => {
    const { world, editor } = setup('sandbox', 128);
    world.dirtyChunks.clear();
    hold(editor, 'raise', { x: 70, z: 70 }, 0.25);
    expect([...world.dirtyChunks].sort()).toEqual([world.chunkOf(70, 70)]);
  });
});

describe('slope tiers for building (terrain.md aspect 2)', () => {
  it('5 % flat, 15 % plinth ×1.25, 30 % lower floor ×1.5, 40 % refused', () => {
    expect(slopeTier(5)).toEqual({ tier: 'flat', costMult: 1 });
    expect(slopeTier(15)).toEqual({ tier: 'plinth', costMult: 1.25 });
    expect(slopeTier(30)).toEqual({ tier: 'lower-floor', costMult: 1.5 });
    expect(slopeTier(40)).toEqual({ tier: 'blocked', costMult: 0 });
  });
});

/** Distinct water levels in the connected body under a cell. */
function bodyLevels(world: TerrainWorld, x: number, z: number): number[] {
  const levels = new Set(world.waterBodyCells([{ x, z }]).map((index) => world.waterLevels[index]));
  return [...levels];
}

const sandboxOpts = (world: TerrainWorld) => ({ ...HARD, money: world.treasury, mode: world.meta.mode, residents: 0 });

/** Sea along the west edge (x 0–3) at level 0, land at 10 m elsewhere. */
function seaWorld(mode: ModeId = 'sandbox') {
  const water = [];
  for (let z = 0; z < 32; z += 1) for (let x = 0; x < 4; x += 1) water.push({ x, z });
  const world = flatWorld({ size: 32, mode, water, waterLevel: 0 });
  const bus = new CommandBus();
  return { world, bus, editor: new TerrainEditor(world, bus) };
}

describe('water bodies keep one level (bug hunt B-01, B-02, B-06)', () => {
  it('Pond on its own pond is refused as "already water": no dig, no charge, no undo step', () => {
    const { world, bus, editor } = setup();
    hold(editor, 'pond', { x: 20, z: 20 }, 0.5);
    const before = snapshot(world);
    const preview = editor.preview({ x: 20, z: 20 }, 'pond', HARD, null);
    expect(preview.allowed).toBe(false);
    expect(preview.reasonKey).toBe('msg.terrain.alreadyWater');
    const result = editor.begin('pond', { x: 20, z: 20 }, HARD);
    expect(result.ok).toBe(false);
    expect(result.reasonKey).toBe('msg.terrain.alreadyWater');
    editor.finish();
    expect(snapshot(world)).toEqual(before);
    expect(bus.undoCount).toBe(1);
  });

  it('Lake and Canal on existing water are refused the same way', () => {
    const { world, editor } = setup();
    drag(editor, 'lake', { x: 10, z: 10 }, { x: 14, z: 13 });
    const before = snapshot(world);
    expect(drag(editor, 'lake', { x: 11, z: 11 }, { x: 13, z: 12 }).reasonKey).toBe('msg.terrain.alreadyWater');
    expect(drag(editor, 'canal', { x: 11, z: 11 }, { x: 13, z: 11 }).reasonKey).toBe('msg.terrain.alreadyWater');
    expect(snapshot(world)).toEqual(before);
  });

  it('a Pond brush held still keeps working quietly (no message every frame)', () => {
    const { editor } = setup();
    const results = hold(editor, 'pond', { x: 20, z: 20 }, 1);
    expect(results.every((result) => result.ok)).toBe(true);
    expect(results.some((result) => result.reasonKey)).toBe(false);
  });

  it('a Lake over half of a pond joins it at the pond level and charges only the new cells', () => {
    const { world, editor } = setup();
    hold(editor, 'pond', { x: 20, z: 20 }, 0.5); // cells 19–20 × 19–20
    const pondLevel = world.waterLevelAt(20, 20);
    const pondBed = world.cornerHeight(20, 20);
    const money = world.treasury as number;
    drag(editor, 'lake', { x: 19, z: 19 }, { x: 22, z: 20 }); // 8 cells, 4 already water
    expect(bodyLevels(world, 20, 20)).toEqual([pondLevel]);
    expect(world.cornerHeight(20, 20), 'the pond is not dug deeper').toBeCloseTo(pondBed, 5);
    expect(world.isWater(22, 20)).toBe(true);
    const fill = 4 * CELL_AREA * TERRAIN.cost.waterFillPerSquareMetre;
    const spent = money - (world.treasury as number);
    expect(spent).toBeGreaterThan(fill);
    // Only the 4 new cells were dug: at most their 3 × 3 corners lowered to the bed.
    expect(spent).toBeLessThan(fill + 3 * 3 * (10 - (pondLevel - TERRAIN.waterTools.lakeDepth)) * CELL_AREA + 1);
  });

  it('every order of Pond / Lake / Canal on and beside one spot leaves one level per body', () => {
    const orders: Array<Array<TerrainToolId>> = [
      ['pond', 'lake', 'pond'],
      ['lake', 'pond', 'canal'],
      ['canal', 'pond', 'lake'],
      ['pond', 'canal', 'lake', 'pond'],
    ];
    for (const order of orders) {
      const { world, editor } = setup('sandbox');
      order.forEach((tool, step) => {
        const at = { x: 20 + step, z: 20 + (step % 2) };
        if (tool === 'pond') hold(editor, tool, at, 0.5);
        else drag(editor, tool, at, { x: at.x + 3, z: at.z + 1 });
      });
      expect(bodyLevels(world, 20, 20), order.join(' → ')).toHaveLength(1);
    }
  });

  it('a pond that joins two ponds of different levels evens the whole body out (lowest level)', () => {
    const world = flatWorld({ size: 32, mode: 'sandbox' });
    // Two ponds at different heights, with one dry cell between them.
    for (const [x, level] of [[10, 9], [12, 7]] as const) {
      for (let dz = 0; dz <= 1; dz += 1) for (let dx = 0; dx <= 1; dx += 1) world.setCornerHeight(x + dx, 10 + dz, 5);
      world.setWaterLevel(x, 10, level);
    }
    const bus = new CommandBus();
    const editor = new TerrainEditor(world, bus);
    const before = snapshot(world);
    const warn = editor.preview({ x: 11, z: 10 }, 'pond', { ...HARD, brushKey: 'S' }, null);
    expect(warn.allowed).toBe(true);
    expect(warn.warningKey, 'the hover warns that the levels will even out').toBe('msg.terrain.waterEvensOut');
    hold(editor, 'pond', { x: 11, z: 10 }, 0.25, { ...HARD, brushKey: 'S' });
    expect(world.isWater(11, 10)).toBe(true);
    expect(bodyLevels(world, 11, 10)).toEqual([7]);
    bus.undo();
    expect(snapshot(world), 'undo brings both old levels back').toEqual(before);
  });

  it('Pond on the sea is refused; a Pond on the shore joins the sea at sea level and leaves it at 0', () => {
    const { world, editor } = seaWorld();
    expect(editor.begin('pond', { x: 1, z: 10 }, HARD).reasonKey).toBe('msg.terrain.alreadyWater');
    editor.finish();
    hold(editor, 'pond', { x: 5, z: 10 }, 0.5); // cells 4–5: touches the sea at x 3
    expect(world.isWater(4, 10)).toBe(true);
    expect(world.waterLevelAt(4, 10)).toBe(TERRAIN.seaLevel);
    expect(bodyLevels(world, 0, 0)).toEqual([TERRAIN.seaLevel]);
  });

  it('new water touching the sea and a lower pond at once evens them to sea level', () => {
    const { world, bus, editor } = seaWorld();
    // A pond at -1.5 m, one dry cell away from the sea (x 3).
    for (let dz = 0; dz <= 1; dz += 1) for (let dx = 0; dx <= 1; dx += 1) world.setCornerHeight(5 + dx, 20 + dz, -3);
    world.setWaterLevel(5, 20, -1.5);
    const before = snapshot(world);
    hold(editor, 'pond', { x: 4, z: 20 }, 0.25, { ...HARD, brushKey: 'S' });
    expect(world.isWater(4, 20)).toBe(true);
    expect(bodyLevels(world, 0, 0)).toEqual([TERRAIN.seaLevel]);
    expect(world.waterLevelAt(5, 20)).toBe(TERRAIN.seaLevel);
    bus.undo();
    expect(snapshot(world)).toEqual(before);
  });
});

describe('Fill water on big water (bug hunt B-03)', () => {
  it('the sea (water on the map edge) cannot be drained, and nothing changes', () => {
    const { world, bus, editor } = seaWorld('classic');
    const preview = editor.preview({ x: 1, z: 10 }, 'fill-water', HARD, null);
    expect(preview.allowed).toBe(false);
    expect(preview.reasonKey).toBe('msg.terrain.cantDrainSea');
    const before = snapshot(world);
    expect(drag(editor, 'fill-water', { x: 1, z: 10 }, { x: 1, z: 10 }).ok).toBe(false);
    expect(snapshot(world)).toEqual(before);
    expect(bus.undoCount).toBe(0);
  });

  it('the label counts the whole body that will be drained, not the pointer box', () => {
    const world = flatWorld({ size: 32, water: [{ x: 5, z: 5 }, { x: 6, z: 5 }, { x: 7, z: 5 }] });
    const preview = previewTerrain(world, 'fill-water', { x: 5, z: 5 }, sandboxOpts(world));
    expect(preview.tiles).toHaveLength(1);
    expect(preview.areaCells).toBe(3);
    expect(preview.cost).toBe(Math.round(3 * CELL_AREA * TERRAIN.cost.waterFillPerSquareMetre));
  });
});

describe('the live cost label matches the real charge (bug hunt B-04)', () => {
  for (const tool of ['raise', 'lower'] as const) {
    for (const brushKey of ['S', 'M', 'L', 'XL']) {
      for (const soft of [true, false]) {
        it(`${tool} ${brushKey} ${soft ? 'soft' : 'hard'}: 1 s costs what the label says per second`, () => {
          const { world, editor } = setup('classic', 64);
          const options = { brushKey, strength: 50, soft };
          const preview = previewTerrain(world, tool, { x: 30, z: 30 }, { ...options, money: world.treasury, mode: 'classic', residents: 0 });
          hold(editor, tool, { x: 30, z: 30 }, 1, options);
          const spent = 100000 - (world.treasury as number);
          expect(Math.abs(spent - preview.costPerSecond)).toBeLessThanOrEqual(Math.max(1, preview.costPerSecond * 0.01));
        });
      }
    }
  }

  it('next to a building, the label leaves out the corners that cannot move', () => {
    const world = flatWorld({ size: 32, scenery: [scenery('shed', 10, 10, 2, 2)] });
    const editor = new TerrainEditor(world, new CommandBus());
    const preview = previewTerrain(world, 'raise', { x: 12, z: 11 }, { ...HARD, money: world.treasury, mode: 'classic', residents: 0 });
    hold(editor, 'raise', { x: 12, z: 11 }, 1);
    const spent = 100000 - (world.treasury as number);
    expect(Math.abs(spent - preview.costPerSecond)).toBeLessThanOrEqual(1);
  });
});

describe('ground raised over water (bug hunt B-05)', () => {
  it('raising a pond above its water drains it fully (no hidden water), and undo brings it back', () => {
    const { world, bus, editor } = setup('sandbox');
    hold(editor, 'pond', { x: 20, z: 20 }, 0.5);
    const before = snapshot(world);
    hold(editor, 'raise', { x: 20, z: 20 }, 3, { ...HARD, strength: 100 });
    for (let z = 19; z <= 20; z += 1) {
      for (let x = 19; x <= 20; x += 1) {
        expect(world.isWater(x, z)).toBe(false);
        expect(world.waterLevelAt(x, z)).toBe(-Infinity);
      }
    }
    // The cell can be made into a pond again, from scratch.
    expect(editor.preview({ x: 20, z: 20 }, 'pond', HARD, null).allowed).toBe(true);
    bus.undo();
    expect(snapshot(world)).toEqual(before);
  });

  it('raising only part of a pond leaves the rest as water at the same level', () => {
    const { world, editor } = setup('sandbox');
    drag(editor, 'lake', { x: 10, z: 10 }, { x: 17, z: 10 });
    const level = world.waterLevelAt(10, 10);
    hold(editor, 'raise', { x: 10, z: 10 }, 3, { brushKey: 'S', strength: 100, soft: false });
    expect(world.waterLevelAt(10, 10)).toBe(-Infinity);
    expect(world.isWater(15, 10)).toBe(true);
    expect(bodyLevels(world, 15, 10)).toEqual([level]);
  });
});
