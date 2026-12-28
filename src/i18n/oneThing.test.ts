import { describe, expect, it } from 'vitest';
import { createI18n } from './index';
import { oneThing } from './oneThing';

describe('one thing is written as one thing', () => {
  it('fixes the noun after a lone 1 and leaves every other number alone', () => {
    expect(oneThing('Corner shop · 1 floors · 8 jobs')).toBe('Corner shop · 1 floor · 8 jobs');
    expect(oneThing('1 people moved in')).toBe('1 person moved in');
    for (const text of ['21 days', '0.1 points', '1,001 people', '11 floors', '1 dayside', '-1 points']) {
      expect(oneThing(text), text).toBe(text);
    }
  });

  it('runs on the game messages', () => {
    const t = createI18n().t;
    expect(t('toast.surfacePaintedFree', { n: 1 })).toBe('1 cell painted');
    expect(t('toast.surfacePaintedFree', { n: 2 })).toBe('2 cells painted');
  });
});
