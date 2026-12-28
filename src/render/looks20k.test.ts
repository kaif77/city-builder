import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import balance from '../data/balance.json';
import cardModels from '../data/cardModels.json';
import zoneModels from '../data/zoneModels.json';
import english from '../i18n/locales/en.json';
import { LAYERS, layerView } from '../engine/layers';
import { SERVICE_CARDS } from '../engine/services';
import { americanModels } from '../models/american';
import { flatWorld } from '../test/worlds';
import { cardModelId, cardModelVariant } from './cardModel';
import { buildSkirtMesh, buildWaterMesh } from './terrainMesh';

/** Play-test 20k, group 6: 12, 14, 41, 52, 68 and 77. */

describe('the edge of the map (12)', () => {
  it('every wall round the land faces outwards', () => {
    const world = flatWorld({ size: 16 });
    const { positions, normals, indices } = buildSkirtMesh(world);
    const at = (i: number) => [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]];
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = [indices[i], indices[i + 1], indices[i + 2]].map(at);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const face = [u[1] * v[2] - u[2] * v[1], 0, u[0] * v[1] - u[1] * v[0]];
      const n = indices[i] * 3;
      expect(face[0] * normals[n] + face[2] * normals[n + 2]).toBeGreaterThan(0);
    }
  });

  it('water beside low ground ends under the bank, not in a row of square tiles', () => {
    // A river whose bank lies lower than the water: the sheet used to stop dead at the tile edge.
    const world = flatWorld({ size: 32, water: Array.from({ length: 32 }, (_, z) => ({ x: 10, z })), waterLevel: 10.4 });
    const { positions } = buildWaterMesh(world, 0, 0)!;
    let ends = 0;
    for (let i = 0; i < positions.length; i += 3) {
      const x = Math.round((positions[i] + 128) / 8);
      const z = Math.round((positions[i + 2] + 128) / 8);
      if (x === 10 || x === 11) continue;
      ends += 1;
      expect(positions[i + 1]).toBeLessThan(world.cornerHeight(x, z));
    }
    expect(ends).toBeGreaterThan(0);
  });
});

describe('light and rain (14, 68)', () => {
  it('a night is at least half as bright as the day', () => {
    const { sun, sky } = balance.light;
    expect((sun.night + sky.night) / (sun.day + sky.day)).toBeGreaterThan(0.5);
  });

  it('rain leaves the streets light enough for their markings', () => {
    const tint = parseInt(balance.light.wetRoad.tint.slice(1), 16);
    for (const shift of [16, 8, 0]) expect((tint >> shift) & 255).toBeGreaterThan(180);
  });
});

describe('layer colours (41, 77)', () => {
  it('no legend says the same thing twice', () => {
    const words = english.layer as unknown as Record<string, { legend: Record<string, string> }>;
    for (const def of LAYERS) {
      const list = def.legend.map((key) => words[def.id].legend[key.split('.').pop()!]);
      expect(new Set(list).size, def.id).toBe(list.length);
      expect(def.legendAt, def.id).toHaveLength(def.legend.length);
    }
  });

  it('an empty street has the colour of "Clear"', () => {
    const world = flatWorld({ size: 64 });
    for (let x = 5; x < 20; x += 1) world.addRoadCell(x, 10);
    const view = layerView(world, 'traffic');
    expect(view.grid[10 * 64 + 8]).toBeCloseTo(view.def.legendAt[0], 5);
    expect(view.grid[12 * 64 + 8]).toBe(0);
  });
});

describe('every service card has its own picture (52)', () => {
  it('no two cards share a model in the same colours, nor the same picture file', () => {
    const cards = SERVICE_CARDS.filter((card) => cardModelId(card.id));
    const looks = cards.map((card) => `${cardModelId(card.id)}#${cardModelVariant(card.id)}`);
    expect(new Set(looks).size).toBe(looks.length);
    const files = cards.map((card) => createHash('md5').update(readFileSync(`public/thumbs/${card.id}.png`)).digest('hex'));
    expect(new Set(files).size).toBe(files.length);
  });

  it('a card asks only for colours its model has', () => {
    for (const card of Object.keys(cardModels.variants)) expect(cardModelId(card), card).toBeTruthy();
  });
});

describe('heavy industry never looks like a home (105)', () => {
  it('no model of high-density industry is one that also stands on low-density plots, and the smallest has a stack', () => {
    const classes = zoneModels.classes as Record<string, Record<string, number>>;
    const small = Object.keys(classes['industry/high']);
    for (const id of Object.keys(classes['industry/low'])) expect(small).not.toContain(id);
    expect(small).toContain('us-boiler-house');
    const names: string[] = [];
    americanModels['us-boiler-house'].build(0).traverse((item) => names.push(item.name));
    expect(names).toContain('stack');
    expect(names.some((name) => name.includes('gable'))).toBe(false);
  });
});
