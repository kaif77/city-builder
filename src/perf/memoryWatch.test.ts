import { describe, expect, it } from 'vitest';
import budgets from '../data/perf-budgets.json';
import { HEAP_LIMIT_MB, MemoryWatch, heapOverLimit, memoryWarning, readHeap } from './memoryWatch';

describe('the memory watchdog (performance.md §15)', () => {
  it('reads the approved line from the data file', () => {
    expect(HEAP_LIMIT_MB).toBe(budgets.memory.heapLimitMb);
    expect(budgets.memory.watchSeconds).toBeGreaterThan(0);
  });

  it('treats a missing reading as fine', () => {
    expect(heapOverLimit(null)).toBe(false);
    expect(heapOverLimit({ usedMb: HEAP_LIMIT_MB - 1 })).toBe(false);
    expect(heapOverLimit({ usedMb: HEAP_LIMIT_MB })).toBe(true);
  });

  it('only looks every watchSeconds', () => {
    const watch = new MemoryWatch(100, 10_000);
    let reads = 0;
    const read = () => {
      reads += 1;
      return { usedMb: 10 };
    };
    watch.update(5_000, read);
    expect(reads).toBe(0);
    watch.update(6_000, read);
    expect(reads).toBe(1);
  });

  it('fires once, on the reading that crosses the line, and never again', () => {
    const watch = new MemoryWatch(100, 1_000);
    expect(watch.update(1_000, () => ({ usedMb: 90 })).over).toBe(false);
    const crossed = watch.update(1_000, () => ({ usedMb: 120 }));
    expect(crossed).toEqual({ over: true, usedMb: 120 });
    expect(watch.hasFired).toBe(true);
    expect(watch.update(1_000, () => ({ usedMb: 500 })).over).toBe(false);
  });

  it('ignores a nonsense frame time', () => {
    const watch = new MemoryWatch(100, 1_000);
    expect(watch.update(Number.NaN, () => ({ usedMb: 200 })).over).toBe(false);
    expect(watch.update(-5, () => ({ usedMb: 200 })).over).toBe(false);
    expect(watch.hasFired).toBe(false);
  });

  it('says nothing in a browser without performance.memory', () => {
    const original = (performance as unknown as { memory?: unknown }).memory;
    Object.defineProperty(performance, 'memory', { value: undefined, configurable: true });
    expect(readHeap()).toBeNull();
    Object.defineProperty(performance, 'memory', { value: original, configurable: true });
  });

  it('writes one plain line', () => {
    expect(memoryWarning(1200, 900)).toBe('[perf] heap 1200 MB is over the 900 MB watch line: graphics lowered once');
  });
});
