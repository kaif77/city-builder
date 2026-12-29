import { describe, expect, it } from 'vitest';
import type { ApprovalReport } from './approval';
import { APPROVAL_REASONS } from './approval';
import type { DayRecord } from './budget';
import { biggestBill, chartY, daysUntilFull, growthPerDay, moneyShare, moodBars, moodFace, supplyShare, worstMeter } from './cityStory';
import type { UtilityMeter } from './supplyInfo';

const budget = (income: number, expenses: Record<string, number>, trade = 0) =>
  ({ income: { total: income }, tourism: 10, grant: 5, trade, expenses: { ...expenses, total: Object.values(expenses).reduce((sum, value) => sum + value, 0) } }) as unknown as Parameters<typeof moneyShare>[0];
const meter = (kind: UtilityMeter['kind'], state: UtilityMeter['state'], used: number, made = 100): UtilityMeter => ({ kind, state, used, made, percent: made > 0 ? (used / made) * 100 : 0, missing: 0, worst: made, weather: false });
const days = (...people: Array<number | undefined>) => people.map((population, index) => ({ day: index + 1, population, net: 0 })) as unknown as DayRecord[];
const report = (approval: number | null, reasons: Record<string, number>): ApprovalReport =>
  ({ approval, people: 100, gripes: [], reasons: { ...Object.fromEntries(APPROVAL_REASONS.map((id) => [id, 0])), ...reasons } }) as unknown as ApprovalReport;

describe('the money ring', () => {
  it('counts taxes, visitors and the grant as money in', () => {
    expect(moneyShare(budget(85, { roads: 40, services: 10 }))).toEqual({ moneyIn: 100, moneyOut: 50, spent: 50 });
  });
  it('puts trade on the side it falls on', () => {
    expect(moneyShare(budget(85, { roads: 50 }, 100))).toMatchObject({ moneyIn: 200, moneyOut: 50 });
    expect(moneyShare(budget(85, { roads: 50 }, -50))).toMatchObject({ moneyIn: 100, moneyOut: 100, spent: 100 });
  });
  it('gives no share when nothing comes in', () => {
    expect(moneyShare({ ...budget(0, { roads: 5 }), tourism: 0, grant: 0 }).spent).toBeNull();
  });
  it('names the biggest bill, never the sum of all bills', () => {
    expect(biggestBill(budget(0, { roads: 40, services: 10 }))).toEqual({ id: 'roads', amount: 40 });
    expect(biggestBill(budget(0, { roads: 40 }, -90))).toEqual({ id: 'trade', amount: 90 });
    expect(biggestBill(budget(0, { roads: 0 }))).toBeNull();
  });
});

describe('the supplies ring', () => {
  it('speaks for a short supply before a fuller one that is fine', () => {
    expect(worstMeter([meter('water', 'ok', 99), meter('power', 'short', 50)])?.kind).toBe('power');
  });
  it('counts the ones that are fine', () => {
    expect(supplyShare([meter('water', 'ok', 40), meter('power', 'short', 205), meter('sewage', 'near', 95)])).toMatchObject({ fine: 1, bad: true, empty: false, percent: 100 });
  });
  it('knows a city with nothing yet', () => {
    expect(supplyShare([meter('water', 'idle', 0, 0), meter('power', 'idle', 0, 0)])).toMatchObject({ empty: true, bad: false });
  });
});

describe('when a supply will be full', () => {
  it('needs three saved days to say how fast the city grows', () => {
    expect(growthPerDay(days(100, 110))).toBeNull();
    expect(growthPerDay(days(100, 110, 120))).toBe(10);
    expect(growthPerDay(days(undefined, 100, 110, 120))).toBe(10);
  });
  it('works out the days from what each person uses', () => {
    // 80 of 100 used by 800 people is 0.1 each; 40 people a day use 4 more, so 20 are gone in 5 days.
    expect(daysUntilFull(meter('power', 'near', 80), 800, days(720, 760, 800))).toBe(5);
  });
  it('says nothing when it cannot know', () => {
    const near = meter('power', 'near', 80);
    expect(daysUntilFull(near, 800, days(800, 800, 800))).toBeNull();
    expect(daysUntilFull(near, 800, [])).toBeNull();
    expect(daysUntilFull(meter('power', 'short', 120), 800, days(720, 760, 800))).toBeNull();
    expect(daysUntilFull(near, 80_000, days(79_998, 79_999, 80_000))).toBeNull();
  });
});

describe('the mood page', () => {
  it('runs from worst to best and adds up to the mood', () => {
    const bars = moodBars(report(43, { pollution: -14, taxes: 4, crime: -0.3 }));
    expect(bars.map((bar) => bar.id)).toEqual(['pollution', 'crime', 'taxes', 'other']);
    expect(Math.round(50 + bars.reduce((sum, bar) => sum + bar.points, 0))).toBe(43);
  });
  it('is empty when nobody lives here', () => {
    expect(moodBars(report(null, {}))).toEqual([]);
  });
  it('picks the face', () => {
    expect([null, 39, 40, 64, 65].map(moodFace)).toEqual(['mood', 'moodDown', 'mood', 'mood', 'moodUp']);
  });
});

it('puts chart values between the bottom and the top', () => {
  expect([chartY(0, 0, 10, 90), chartY(10, 0, 10, 90), chartY(5, 0, 10, 90), chartY(3, 3, 3, 90)]).toEqual([90, 0, 45, 90]);
});
