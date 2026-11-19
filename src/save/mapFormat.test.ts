import { describe, expect, it, vi } from 'vitest';
import { MAP_EDITOR, NO_WATER, createBlankMap, toggleEdge, type CustomMap } from '../engine/mapEditor';
import {
  MAP_FILE_FORMAT,
  MAP_FORMAT,
  exportMapFile,
  importMapFile,
  isBuiltInMapId,
  mapFileName,
  mapToPayload,
  payloadToMap,
} from './mapFile';
import { encodeInt16 } from './bytes';

/** A map with something of everything in it: varied ground, water, a link, a start and money. */
function busyMap(size: number): CustomMap {
  const base = createBlankMap({ size, name: 'Hill and Pond', seed: 42 });
  const map: CustomMap = {
    ...base,
    description: 'A hill, a pond and a way out.',
    tags: ['map.tag.hills'],
    startMoney: 60000,
    start: { x: 3, z: 5 },
  };
  for (let index = 0; index < map.heights.length; index += 1) map.heights[index] = 4 + (index % 11) * 0.25;
  for (let index = 0; index < map.types.length; index += 1) map.types[index] = index % 4;
  for (let index = 0; index < map.water.length; index += 1) map.water[index] = index % 17 === 0 ? 3.25 : NO_WATER;
  return toggleEdge(map, 's', 2, 'road');
}

function expectSameGround(left: CustomMap, right: CustomMap): void {
  expect(right.size).toBe(left.size);
  expect(right.heights.length).toBe(left.heights.length);
  for (let index = 0; index < left.heights.length; index += 1) {
    expect(right.heights[index]).toBeCloseTo(left.heights[index], 2);
  }
  expect(Array.from(right.types)).toEqual(Array.from(left.types));
  for (let index = 0; index < left.water.length; index += 1) {
    if (Number.isFinite(left.water[index])) expect(right.water[index]).toBeCloseTo(left.water[index], 2);
    else expect(right.water[index]).toBe(NO_WATER);
  }
  expect(right.edges).toEqual(left.edges);
  expect(right.start).toEqual(left.start);
  expect(right.startMoney).toBe(left.startMoney);
  expect(right.tags).toEqual(left.tags);
}

describe('the .map file rounds a map trip at every size (§17)', () => {
  for (const size of MAP_EDITOR.sizes) {
    it(`keeps heights, types, water, edges, start and money at ${size}`, () => {
      const map = busyMap(size);
      const result = payloadToMap(mapToPayload(map));
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expectSameGround(map, result.map);
      expect(result.map.name).toBe('Hill and Pond');
      expect(result.map.description).toBe('A hill, a pond and a way out.');
      expect(result.warnings).toEqual([]);
    });
  }

  it('writes and reads the file text itself', async () => {
    const map = busyMap(128);
    const text = await exportMapFile(map, 'data:image/png;base64,AAAA');
    const result = await importMapFile(text);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expectSameGround(map, result.map);
    expect(result.thumbnail).toBe('data:image/png;base64,AAAA');
    expect(result.warnings).toEqual([]);
  });

  it('gives an imported map a new id, every time', async () => {
    const map = busyMap(128);
    const text = await exportMapFile(map);
    const first = await importMapFile(text);
    const second = await importMapFile(text);
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(first.map.id).not.toBe(map.id);
    expect(second.map.id).not.toBe(first.map.id);
  });
});

/** Wrap a payload as the plain file text the reader takes. */
function plainFile(payload: unknown): string {
  return JSON.stringify({ format: MAP_FILE_FORMAT, formatVersion: 1, map: payload });
}

describe('refusals (§3, §15, §17)', () => {
  it('refuses a newer map format, in the payload or in the wrapper', async () => {
    const payload = { ...mapToPayload(busyMap(128)), mapFormat: MAP_FORMAT + 1 };
    expect(payloadToMap(payload)).toEqual({ ok: false, reasonKey: 'msg.save.tooNew' });
    const newerWrapper = JSON.stringify({ format: MAP_FILE_FORMAT, formatVersion: 9, map: mapToPayload(busyMap(128)) });
    expect(await importMapFile(newerWrapper)).toEqual({ ok: false, reasonKey: 'msg.save.tooNew' });
  });

  it('refuses a file that is not a map', async () => {
    expect(await importMapFile('not json at all')).toEqual({ ok: false, reasonKey: 'msg.editor.badFile' });
    expect(await importMapFile(JSON.stringify({ format: 'terranova.city' }))).toEqual({
      ok: false,
      reasonKey: 'msg.editor.badFile',
    });
    expect(await importMapFile(plainFile({ mapFormat: 1 }))).toEqual({ ok: false, reasonKey: 'msg.editor.badFile' });
  });

  it('refuses a hand-edited file whose arrays are the wrong length', async () => {
    const payload = mapToPayload(busyMap(128));
    expect(await importMapFile(plainFile({ ...payload, heights: '', types: '', water: '' }))).toEqual({
      ok: false,
      reasonKey: 'msg.editor.badFile',
    });
    const shorter = mapToPayload(busyMap(128));
    shorter.types = mapToPayload(busyMap(128)).types.slice(4);
    expect((await importMapFile(plainFile(shorter))).ok).toBe(false);
  });

  it('refuses a file with no start cell', async () => {
    const payload = mapToPayload(busyMap(128)) as unknown as Record<string, unknown>;
    delete payload.start;
    expect(await importMapFile(plainFile(payload))).toEqual({ ok: false, reasonKey: 'msg.editor.badFile' });
  });

  it('refuses a built-in map id so a custom map can never shadow one (§4)', () => {
    const payload = { ...mapToPayload(busyMap(128)), id: 'green-valley' };
    expect(payloadToMap(payload)).toEqual({ ok: false, reasonKey: 'msg.editor.badFile' });
    expect(isBuiltInMapId('green-valley')).toBe(true);
    expect(isBuiltInMapId('my-hills')).toBe(false);
  });

  it('refuses a size the editor does not offer', async () => {
    const payload = { ...mapToPayload(busyMap(128)), size: 200 };
    expect(await importMapFile(plainFile(payload))).toEqual({ ok: false, reasonKey: 'msg.editor.badFile' });
  });
});

describe('a fixable file still loads (§4, §15, §17)', () => {
  it('drops an unknown tag with one console warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const payload = { ...mapToPayload(busyMap(128)), tags: ['map.tag.river', 'map.tag.madeUp'] };
    const result = await importMapFile(plainFile(payload));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.map.tags).toEqual(['map.tag.river']);
    expect(result.warnings.some((line) => line.includes('map.tag.madeUp'))).toBe(true);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('clamps a height outside the game range with a warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const payload = mapToPayload(busyMap(128));
    const heights = new Int16Array((128 + 1) * (128 + 1)).fill(-10000);
    const broken = { ...payload, heights: encodeInt16(heights) };
    const result = await importMapFile(plainFile(broken));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.map.heights[0]).toBe(-60);
    expect(result.warnings.length).toBeGreaterThan(0);
    warn.mockRestore();
  });

  it('clamps start money and trims a long description', async () => {
    const payload = {
      ...mapToPayload(busyMap(128)),
      startMoney: 500000,
      description: 'x'.repeat(MAP_EDITOR.descriptionMax + 40),
    };
    const result = await importMapFile(plainFile(payload));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.map.startMoney).toBe(MAP_EDITOR.startMoney.max);
    expect(result.map.description.length).toBe(MAP_EDITOR.descriptionMax);
  });

  it('names the download after the map', () => {
    expect(mapFileName('My Hills!')).toBe('my-hills.map');
    expect(mapFileName('   ')).toBe('map.map');
    expect(mapFileName('Lake — Deep')).toBe('lake-deep.map');
  });
});
