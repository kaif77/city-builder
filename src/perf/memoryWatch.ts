import budgets from '../data/perf-budgets.json';

/**
 * The memory watchdog (performance.md §15: "Memory watchdog logs and reduces detail before a
 * crash"). Chrome and Edge expose `performance.memory`; Firefox and Safari do not, and there the
 * watchdog simply does nothing rather than guessing.
 *
 * It is plain arithmetic over one reading so it can be tested without a browser, and it fires once
 * per session: one step down the graphics ladder, one console line, never a loop.
 */

export interface HeapReading {
  usedMb: number;
}

interface MemoryInfo {
  usedJSHeapSize?: number;
  jsHeapSizeLimit?: number;
}

/** The browser's heap reading, or null where the browser does not report one. */
export function readHeap(): HeapReading | null {
  const info = (performance as unknown as { memory?: MemoryInfo }).memory;
  const bytes = info?.usedJSHeapSize;
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return null;
  return { usedMb: bytes / (1024 * 1024) };
}

export const HEAP_LIMIT_MB = budgets.memory.heapLimitMb;

export function heapOverLimit(reading: HeapReading | null, limitMb = HEAP_LIMIT_MB): boolean {
  return reading !== null && reading.usedMb >= limitMb;
}

export interface MemoryWatchResult {
  /** True once, on the reading that crosses the line. */
  over: boolean;
  usedMb: number | null;
}

/**
 * One reading, checked at most once every `watchSeconds`. `over` is true only on the crossing, so
 * the caller lowers the preset once and logs once.
 */
export class MemoryWatch {
  private fired = false;
  private sinceCheckMs = 0;

  constructor(
    private readonly limitMb = HEAP_LIMIT_MB,
    private readonly everyMs = budgets.memory.watchSeconds * 1000,
  ) {}

  update(deltaMs: number, read: () => HeapReading | null = readHeap): MemoryWatchResult {
    if (this.fired) return { over: false, usedMb: null };
    if (!Number.isFinite(deltaMs) || deltaMs <= 0) return { over: false, usedMb: null };
    this.sinceCheckMs += deltaMs;
    if (this.sinceCheckMs < this.everyMs) return { over: false, usedMb: null };
    this.sinceCheckMs = 0;
    const reading = read();
    if (!heapOverLimit(reading, this.limitMb)) return { over: false, usedMb: reading?.usedMb ?? null };
    this.fired = true;
    return { over: true, usedMb: reading?.usedMb ?? null };
  }

  /** True once the watchdog has fired this session. */
  get hasFired(): boolean {
    return this.fired;
  }
}

/** The one line the watchdog leaves behind, so a slow machine's story can be read later. */
export function memoryWarning(usedMb: number, limitMb = HEAP_LIMIT_MB): string {
  return `[perf] heap ${Math.round(usedMb)} MB is over the ${limitMb} MB watch line: graphics lowered once`;
}
