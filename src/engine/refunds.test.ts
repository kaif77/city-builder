import { describe, expect, it } from 'vitest';
import { needsConfirm, refundAmount, refundPercent, type RefundKind } from './refunds';

describe('bulldoze refund rules', () => {
  // Variants table from bulldoze-undo spec aspect 19.
  const rows: Array<[RefundKind, boolean, number]> = [
    ['placed', true, 100],
    ['placed', false, 50],
    ['grown', true, 0],
    ['service', false, 50],
    ['landmark', false, 50],
    ['road', true, 100],
    ['road', false, 50],
    ['ruin', true, 0],
  ];

  it.each(rows)('%s sameDay=%s refunds %i%%', (kind, sameDay, expected) => {
    expect(refundPercent(kind, { sameDay })).toBe(expected);
  });

  it('computes a rounded refund amount from the build cost', () => {
    expect(refundAmount(1000, 'placed', { sameDay: true })).toBe(1000);
    expect(refundAmount(1000, 'placed', { sameDay: false })).toBe(500);
    expect(refundAmount(999, 'grown', { sameDay: false })).toBe(0);
    expect(refundAmount(0, 'placed', { sameDay: true })).toBe(0);
  });

  it('asks for confirmation above 10 items but not at 10', () => {
    expect(needsConfirm(10, false)).toBe(false);
    expect(needsConfirm(11, false)).toBe(true);
  });

  it('always asks for confirmation for services and landmarks', () => {
    expect(needsConfirm(1, true)).toBe(true);
  });
});
