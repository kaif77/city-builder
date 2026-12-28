/**
 * Quick lookup by id in a world list, for loops that would otherwise search the whole list once per
 * building. Gives exactly what `list.find(...)` gives: the first record with that id.
 *
 * The index belongs to one array and is rebuilt when that array is replaced or changes length, which
 * is how every world list changes (see `lookup.test.ts`). Records themselves are not copied, so a
 * change inside a record is seen at once.
 */
const indexes = new WeakMap<readonly object[], { length: number; map: Map<string, object> }>();

function indexOf<T extends object>(list: readonly T[], idOf: (item: T) => string): Map<string, T> {
  const known = indexes.get(list);
  if (known && known.length === list.length) return known.map as Map<string, T>;
  const map = new Map<string, T>();
  for (const item of list) {
    const id = idOf(item);
    if (!map.has(id)) map.set(id, item);
  }
  indexes.set(list, { length: list.length, map });
  return map;
}

/** The first record with this id. */
export function findById<T extends { id: string }>(list: readonly T[], id: string): T | undefined {
  return indexOf(list, (item) => item.id).get(id);
}

/** The first record that belongs to this building. */
export function findByBuilding<T extends { buildingId: string }>(list: readonly T[], buildingId: string): T | undefined {
  return indexOf(list, (item) => item.buildingId).get(buildingId);
}
