import { describe, expect, it } from 'vitest';
import {
  BOOT_KEY,
  decideBoot,
  markBootStart,
  markBootSuccess,
  parseBoot,
  readBoot,
} from './boot';

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    dump: () => Object.fromEntries(map),
  };
}

describe('the boot marker (pwa-release.md §15, owner answer 18)', () => {
  it('reads nothing from an empty store', () => {
    expect(readBoot(fakeStorage())).toBeNull();
  });

  it('ignores junk instead of crashing', () => {
    expect(parseBoot('{not json')).toBeNull();
    expect(parseBoot('{"build":1}')).toBeNull();
    expect(parseBoot(null)).toBeNull();
  });

  it('counts a failed start of the same build', () => {
    const first = decideBoot(null, 'b1');
    expect(first.rollback).toBe(false);
    expect(first.record).toEqual({ build: 'b1', failures: 0, ok: false });
    const second = decideBoot({ build: 'b1', failures: 0, ok: false }, 'b1');
    expect(second.rollback).toBe(false);
    expect(second.record.failures).toBe(1);
  });

  it('rolls back on the second failed start and starts counting again', () => {
    const third = decideBoot({ build: 'b1', failures: 1, ok: false }, 'b1');
    expect(third.rollback).toBe(true);
    expect(third.record).toEqual({ build: 'b1', failures: 0, ok: false });
  });

  it('never rolls back a build that already reached the title screen', () => {
    const next = decideBoot({ build: 'b1', failures: 0, ok: true }, 'b1');
    expect(next.rollback).toBe(false);
    expect(next.record).toEqual({ build: 'b1', failures: 0, ok: false });
  });

  it('starts clean when the build changed (a new release is never blamed)', () => {
    const next = decideBoot({ build: 'b1', failures: 1, ok: false }, 'b2');
    expect(next.rollback).toBe(false);
    expect(next.record.build).toBe('b2');
    expect(next.record.failures).toBe(0);
  });

  it('writes the marker on start and clears it on success', () => {
    const store = fakeStorage();
    expect(markBootStart('b1', store).rollback).toBe(false);
    expect(JSON.parse(store.dump()[BOOT_KEY])).toEqual({ build: 'b1', failures: 0, ok: false });
    markBootSuccess('b1', store);
    expect(JSON.parse(store.dump()[BOOT_KEY])).toEqual({ build: 'b1', failures: 0, ok: true });
  });

  it('survives a storage that refuses to write', () => {
    const store = {
      getItem: () => null,
      setItem: () => {
        throw new Error('full');
      },
    };
    expect(() => markBootStart('b1', store)).not.toThrow();
  });
});
