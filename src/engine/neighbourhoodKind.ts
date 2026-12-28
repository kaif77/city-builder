import type { NeighbourhoodKind } from './neighbourhoods';

/** Who mostly lives here: the ground's value decides first, then how many live in bigger houses. */
export function bandedHomeKind(landValue: number, biggerHomes: number, rules: { richerFromLandValue: number; workersFromShare: number }): NeighbourhoodKind {
  if (landValue >= rules.richerFromLandValue) return 'richer';
  return biggerHomes >= rules.workersFromShare ? 'workers' : 'families';
}
