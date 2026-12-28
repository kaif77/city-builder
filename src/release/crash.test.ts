import { describe, expect, it } from 'vitest';
import release from '../data/release.json';
import { CRASH_KEY, clearCrashes, contextLine, crashReportText, pushCrash, readCrashes, redact } from './crash';

function fakeStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  } as unknown as Storage;
}

describe('the local crash buffer (pwa-release.md §2c, §15; owner answers 10 and 11)', () => {
  it('keeps nothing personal in the context line', () => {
    const line = contextLine({ cityName: 'Secret Town', mapSize: 256, preset: 'high', saveVersion: 27 });
    expect(line).toContain('256 map');
    expect(line).toContain('high graphics');
    expect(line).toContain('save 27');
    expect(line).not.toContain('Secret Town');
  });

  it('redacts the given secrets and caps the length', () => {
    expect(redact('My town of Riverside', ['Riverside'])).toBe('My town of [removed]');
    expect(redact('x'.repeat(5000)).length).toBeLessThan(2100);
    expect(redact('a', [''])).toBe('a');
  });

  it('keeps only the newest entries', () => {
    const storage = fakeStorage();
    for (let i = 0; i < release.crash.bufferSize + 5; i += 1) {
      pushCrash({ kind: 'error', message: `boom ${i}`, context: 'ctx' }, storage);
    }
    const entries = readCrashes(storage);
    expect(entries).toHaveLength(release.crash.bufferSize);
    expect(entries[entries.length - 1]?.message).toBe(`boom ${release.crash.bufferSize + 4}`);
  });

  it('starts empty, has a timestamp and is json on disk', () => {
    const storage = fakeStorage();
    expect(readCrashes(storage)).toEqual([]);
    pushCrash({ kind: 'rejection', message: 'nope', context: 'ctx' }, storage);
    const raw = JSON.parse((storage as unknown as { getItem: (k: string) => string }).getItem(CRASH_KEY));
    expect(Array.isArray(raw)).toBe(true);
    expect(typeof raw[0].at).toBe('string');
  });

  it('survives junk in the key', () => {
    const storage = fakeStorage();
    storage.setItem(CRASH_KEY, 'not json');
    expect(readCrashes(storage)).toEqual([]);
    storage.setItem(CRASH_KEY, '{"a":1}');
    expect(readCrashes(storage)).toEqual([]);
    storage.setItem(CRASH_KEY, '[{"at":"now","kind":"error","message":"ok","context":"c"},{"nope":true}]');
    expect(readCrashes(storage)).toHaveLength(1);
  });

  it('clears on request', () => {
    const storage = fakeStorage();
    pushCrash({ kind: 'error', message: 'boom', context: 'ctx' }, storage);
    clearCrashes(storage);
    expect(readCrashes(storage)).toEqual([]);
  });

  it('writes a report with no city name', () => {
    const storage = fakeStorage();
    pushCrash({ kind: 'boundary', message: 'scene failed in Newtown', stack: 'at X (x.ts:1)', context: 'ctx' }, storage);
    const text = crashReportText(readCrashes(storage), { cityName: 'Newtown', mapSize: 256 });
    expect(text).toContain('Terra Nova error report');
    expect(text).toContain('256 map');
    expect(text).not.toContain('Newtown');
    expect(crashReportText([], {})).toContain('No errors recorded.');
  });
});
