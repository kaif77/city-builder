import { describe, expect, it, vi, afterEach, beforeEach } from 'vitest';
import * as lookup from './lookup';
import { buildSpeedCity } from '../test/speedCity';
import { appDay } from '../test/appDay';
import { createClock } from './clock';
import { captureSave } from '../save/worldState';
import { approvalOf } from './approval';
import { educationReport } from './education';
import { healthReport } from './health';

const mode = vi.hoisted(() => ({ slow: false, calls: 0 }));

// The slow way is the plain search the game used before. Both cities run the same rules.
vi.mock('./lookup', async (original) => {
  const real = await original<typeof import('./lookup')>();
  return {
    findById: (list: readonly { id: string }[], id: string) => {
      mode.calls += 1;
      return mode.slow ? list.find((item) => item.id === id) : real.findById(list, id);
    },
    findByBuilding: (list: readonly { buildingId: string }[], id: string) => {
      mode.calls += 1;
      return mode.slow ? list.find((item) => item.buildingId === id) : real.findByBuilding(list, id);
    },
  };
});

function days(kind: 'highrise' | 'mixed', slow: boolean): string[] {
  mode.slow = slow;
  mode.calls = 0;
  // The same luck for both cities.
  let seed = 1;
  vi.spyOn(Math, 'random').mockImplementation(() => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  });
  const world = buildSpeedCity(2500, kind, 128);
  const out: string[] = [];
  for (let day = 31; day < 43; day += 1) {
    appDay(world, day);
    const save = captureSave(world, createClock({ day }), { id: 'same', now: 0 } as never) as unknown as Record<string, unknown>;
    out.push(JSON.stringify([
      { ...save, savedAt: 0, createdAt: 0 },
      approvalOf(world), healthReport(world), educationReport(world),
    ]));
  }
  expect(mode.calls).toBeGreaterThan(0);
  return out;
}

describe('a faster lookup gives the same city', () => {
  beforeEach(() => { mode.slow = false; });
  afterEach(() => { vi.restoreAllMocks(); });

  it.each(['highrise', 'mixed'] as const)('%s: every day is exactly the same as with the plain search', (kind) => {
    const slow = days(kind, true);
    const fast = days(kind, false);
    for (let i = 0; i < slow.length; i += 1) expect(fast[i] === slow[i], `day ${31 + i}`).toBe(true);
    // The days are real work: the city really changes from one to the next.
    expect(new Set(slow).size).toBe(slow.length);
  }, 60_000);

  it('sees a list that grew, a list that was replaced, and a changed record', () => {
    const list = [{ id: 'a', n: 1 }, { id: 'b', n: 1 }];
    expect(lookup.findById(list, 'c')).toBeUndefined();
    list.push({ id: 'c', n: 1 });
    expect(lookup.findById(list, 'c')?.n).toBe(1);
    list[2].n = 9;
    expect(lookup.findById(list, 'c')?.n).toBe(9);
    expect(lookup.findById(list.filter((item) => item.id !== 'a'), 'a')).toBeUndefined();
    expect(lookup.findByBuilding([{ buildingId: 'x', n: 1 }, { buildingId: 'x', n: 2 }], 'x')).toMatchObject({ n: 1 });
  });
});
