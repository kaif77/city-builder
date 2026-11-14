import bulldoze from '../data/bulldoze.json';

export type RefundKind = 'placed' | 'grown' | 'service' | 'landmark' | 'road' | 'ruin';

export interface RefundContext {
  sameDay: boolean;
}

const RULES = bulldoze.refund;

/**
 * Refund percentage for a bulldozed target.
 * Roads follow the same same-day rule until the roads spec adds its own table.
 */
export function refundPercent(kind: RefundKind, context: RefundContext): number {
  switch (kind) {
    case 'placed':
    case 'road':
      return context.sameDay
        ? RULES.playerPlacedSameDayPercent
        : RULES.playerPlacedLaterPercent;
    case 'grown':
      return RULES.grownBuildingPercent;
    case 'service':
    case 'landmark':
      return RULES.serviceOrLandmarkPercent;
    case 'ruin':
      return RULES.ruinPercent;
    default:
      return 0;
  }
}

export function refundAmount(cost: number, kind: RefundKind, context: RefundContext): number {
  if (!Number.isFinite(cost) || cost <= 0) return 0;
  return Math.round((cost * refundPercent(kind, context)) / 100);
}

export function needsConfirm(itemCount: number, isServiceOrLandmark: boolean): boolean {
  return isServiceOrLandmark || itemCount > bulldoze.confirm.dragBoxOverItems;
}
