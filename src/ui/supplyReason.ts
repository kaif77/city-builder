import { supplyNumber, type BuildingSupplyRow } from '../engine/supplyInfo';

/** Why this building goes without, in one plain sentence: the reason the solve gives, not a guess. */
export function reasonOf(row: BuildingSupplyRow, t: (key: string, vars?: Record<string, unknown>) => unknown): string {
  if (row.gap) return String(t(`supply.gap.${row.kind}`, { away: row.gapTiles, n: row.gap.tiles.length }));
  if (row.reason === 'reach') return String(t('supply.notReached', { n: row.nearestTiles ?? 0 }));
  if (row.reason === 'full' || row.reason === 'weather') {
    const amount = t(`supply.amount.${row.kind}`, { used: supplyNumber(row.used), made: supplyNumber(row.made) });
    return String(t(`supply.reason.${row.reason}`, { amount }));
  }
  return String(t(row.reason === 'ok' ? 'supply.connected' : row.reason === 'none' ? 'supply.noSource' : `supply.reason.${row.reason}`));
}
