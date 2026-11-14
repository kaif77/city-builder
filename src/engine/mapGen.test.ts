import { describe, expect, it } from 'vitest';
import balance from '../data/balance.json';
import { buildWorld, buildWorldSync } from './mapBuilder';
import { MAPS, generateWorldData, mapById, type NewCityOptions } from './mapGen';
import { TERRAIN } from './world';

const base = (mapId: string, size: number): NewCityOptions => ({
  mapId,
  size,
  cityName: 'Test Town',
  styleId: 'american-hometown',
  mode: 'classic',
  difficulty: 'casual',
  startYear: 1950,
});

const VARIANTS = MAPS.flatMap((map) => map.sizes.map((size) => ({ id: map.id, size })));

describe('maps.json (maps-new-city aspect 19)', () => {
  it('ships the four approved maps with their sizes and start bonus', () => {
    expect(MAPS.map((map) => map.id)).toEqual(['green-valley', 'tea-slopes', 'coral-bay', 'twin-lakes']);
    expect(mapById('green-valley')?.sizes).toEqual([128, 256, 384]);
    expect(mapById('tea-slopes')?.sizes).toEqual([128, 256, 384]);
    expect(mapById('coral-bay')?.sizes).toEqual([128, 256, 384]);
    expect(mapById('twin-lakes')?.sizes).toEqual([128, 256]);
    expect(MAPS.map((map) => map.startBonus)).toEqual([0, 0.2, 0.1, 0.1]);
  });

  it('every map has tags, a description, edge connections and scenery', () => {
    for (const map of MAPS) {
      expect(map.tags.length).toBeGreaterThan(0);
      expect(map.descKey).toMatch(/^map\./);
      expect(map.edgeConnections.length).toBeGreaterThan(0);
      expect(map.scenery.length).toBeGreaterThan(0);
    }
  });
});

describe('map generator: every map × size', () => {
  for (const variant of VARIANTS) {
    it(`${variant.id} at ${variant.size} builds a valid world`, () => {
      const started = performance.now();
      const world = buildWorldSync(base(variant.id, variant.size));
      const elapsed = performance.now() - started;
      expect(elapsed).toBeLessThan(4000); // terrain.md aspect 12
      const { size } = variant;
      expect(world.size).toBe(size);
      expect(world.heights.length).toBe((size + 1) * (size + 1));
      expect(world.types.length).toBe(size * size);
      expect(world.waterLevels.length).toBe(size * size);
      let min = Infinity;
      let max = -Infinity;
      let water = 0;
      for (const height of world.heights) {
        expect(Number.isFinite(height)).toBe(true);
        min = Math.min(min, height);
        max = Math.max(max, height);
      }
      for (let i = 0; i < world.waterLevels.length; i += 1) if (Number.isFinite(world.waterLevels[i])) water += 1;
      expect(min).toBeGreaterThanOrEqual(TERRAIN.minHeight);
      expect(max).toBeLessThanOrEqual(TERRAIN.maxHeight);
      expect(water, 'every map has some water').toBeGreaterThan(0);
      for (const type of world.types) expect(type).toBeLessThan(10);

      // Start point is dry land inside the map.
      expect(world.inBounds(world.start.x, world.start.z)).toBe(true);
      expect(world.isWater(world.start.x, world.start.z)).toBe(false);

      // Edge connections sit on the map edge.
      expect(world.edgeConnections.length).toBeGreaterThan(0);
      for (const edge of world.edgeConnections) {
        const onEdge = edge.x <= 0 || edge.z <= 0 || edge.x >= size || edge.z >= size;
        expect(onEdge).toBe(true);
      }

      // Scenery is placed, not player-built, and on dry land.
      expect(world.scenery.length).toBeGreaterThan(0);
      for (const item of world.scenery) {
        expect(item.builtByPlayer).toBe(false);
        expect(world.isWater(item.x, item.z)).toBe(false);
        expect(world.occupantAt(item.x, item.z)?.kind).toBe('scenery');
      }
      for (const tree of world.trees) {
        expect(world.isWater(Math.floor(tree.x), Math.floor(tree.z))).toBe(false);
      }
      expect(world.meta).toMatchObject({ mapId: variant.id, size, cityName: 'Test Town', startYear: 1950 });
    });
  }

  it('same map, size and seed always give the same land', () => {
    for (const map of MAPS) {
      const a = generateWorldData(base(map.id, 128));
      const b = generateWorldData(base(map.id, 128));
      expect(Array.from(a.heights)).toEqual(Array.from(b.heights));
      expect(Array.from(a.types)).toEqual(Array.from(b.types));
      expect(Array.from(a.waterLevels)).toEqual(Array.from(b.waterLevels));
      expect(a.trees).toEqual(b.trees);
      expect(a.scenery).toEqual(b.scenery);
    }
  });

  it('a different seed gives different land', () => {
    const a = generateWorldData(base('tea-slopes', 128));
    const b = generateWorldData({ ...base('tea-slopes', 128), seed: 77 });
    expect(Array.from(a.heights)).not.toEqual(Array.from(b.heights));
  });

  it('the four maps look different from each other', () => {
    const heights = MAPS.map((map) => generateWorldData(base(map.id, 128)).heights);
    for (let i = 0; i < heights.length; i += 1) {
      for (let j = i + 1; j < heights.length; j += 1) expect(Array.from(heights[i])).not.toEqual(Array.from(heights[j]));
    }
  });

  it('Coral Bay has sea along one side; Green Valley has a river across the map', () => {
    const bay = buildWorldSync(base('coral-bay', 128));
    let seaCells = 0;
    for (let x = 0; x < 128; x += 1) if (bay.isWater(x, 1)) seaCells += 1;
    expect(seaCells).toBeGreaterThan(64);

    const valley = buildWorldSync(base('green-valley', 128));
    for (const row of [5, 64, 120]) {
      let wet = 0;
      for (let x = 0; x < 128; x += 1) if (valley.isWater(x, row)) wet += 1;
      expect(wet, `row ${row}`).toBeGreaterThan(0);
    }
  });

  it('refuses an unknown map or a size the map does not offer', () => {
    expect(() => generateWorldData(base('nowhere', 128))).toThrow();
    expect(() => generateWorldData(base('twin-lakes', 384))).toThrow();
  });
});

describe('start money by mode and map bonus', () => {
  it('Classic 100,000, Tough 50,000, Sandbox unlimited, plus the hard-map bonus', () => {
    expect(buildWorldSync(base('green-valley', 128)).treasury).toBe(balance.startMoney.classic);
    expect(buildWorldSync({ ...base('green-valley', 128), mode: 'tough' }).treasury).toBe(balance.startMoney.tough);
    expect(buildWorldSync({ ...base('green-valley', 128), mode: 'sandbox' }).treasury).toBeNull();
    expect(buildWorldSync(base('tea-slopes', 128)).treasury).toBe(120000);
    expect(buildWorldSync(base('coral-bay', 128)).treasury).toBe(110000);
    expect(buildWorldSync({ ...base('twin-lakes', 128), mode: 'tough' }).treasury).toBe(55000);
  });
});

describe('buildWorld (worker path with sync fallback)', () => {
  it('reports the staged loading text in order and returns the world', async () => {
    const stages: string[] = [];
    const world = await buildWorld(base('green-valley', 128), (stage) => stages.push(stage));
    expect(stages).toEqual(['shaping', 'water', 'ready']);
    expect(world.size).toBe(128);
  });

  it('rejects when generation fails so the wizard can go back to step 1', async () => {
    await expect(buildWorld(base('nowhere', 128))).rejects.toThrow();
  });
});
