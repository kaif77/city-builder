import { DECOR_CARDS } from './decor';
import { LANDMARK_CARDS } from './landmarks';
import { PLACED_CARDS } from './placedBuildings';
import { SERVICE_CARDS } from './services';
import { SURFACE_MATERIALS } from './surfaces';
import type { TerrainWorld } from './world';

/**
 * The building catalogue search (Phase 13B, `building-catalog.md` §17; owner answers 4a, 5a and 8a).
 *
 * One index over **every card in the game** — the placed cards, the service cards, the five
 * landmarks, the 32 decor items and the 8 surface materials — so `/` searches one list rather than
 * eight panels. Prices are read from each system's own function, never copied here.
 *
 * The "New" badge is a saved seen list (`world.catalogueSeen`): a card added by Phase 13B shows the
 * badge until the player opens or places it, and stays read afterwards.
 */

export type CatalogueKind = 'placed' | 'service' | 'landmark' | 'decor' | 'surface';

export interface CatalogueEntry {
  /** Globally unique: `placed:cottage`, `service:park`, `landmark:monument`, `decor:bench`, `surface:lawn`. */
  id: string;
  kind: CatalogueKind;
  cardId: string;
  nameKey: string;
  /** The bar category the card lives under (`housing`, `parks`, `yard`, `landmarks`, `surfaces`). */
  category: string;
  /** A representative price: the card's own cost, or 0 when the price depends on size. */
  price: number;
  /** True for the cards this phase introduced, whose badge waits in the seen list. */
  isNew: boolean;
}

export function catalogueEntries(): CatalogueEntry[] {
  const entries: CatalogueEntry[] = [];
  for (const card of PLACED_CARDS) {
    entries.push({
      id: `placed:${card.id}`,
      kind: 'placed',
      cardId: card.id,
      nameKey: card.nameKey,
      category: card.categoryId,
      price: 0,
      isNew: false,
    });
  }
  for (const card of SERVICE_CARDS) {
    entries.push({
      id: `service:${card.id}`,
      kind: 'service',
      cardId: card.id,
      nameKey: card.nameKey,
      category: card.serviceId,
      price: card.cost,
      isNew: false,
    });
  }
  for (const card of LANDMARK_CARDS) {
    entries.push({
      id: `landmark:${card.id}`,
      kind: 'landmark',
      cardId: card.id,
      nameKey: card.nameKey,
      category: 'landmarks',
      price: card.cost,
      // Phase 13B introduced the landmarks, the yard pieces and the surfaces (owner answer 3a), so
      // all of them carry the badge until the saved seen list holds them.
      isNew: true,
    });
  }
  for (const card of DECOR_CARDS) {
    entries.push({
      id: `decor:${card.id}`,
      kind: 'decor',
      cardId: card.id,
      nameKey: card.nameKey,
      category: 'yard',
      price: card.price,
      isNew: true,
    });
  }
  for (const material of SURFACE_MATERIALS) {
    entries.push({
      id: `surface:${material.id}`,
      kind: 'surface',
      cardId: material.id,
      nameKey: material.nameKey,
      category: 'surfaces',
      price: material.price,
      isNew: true,
    });
  }
  return entries;
}

/**
 * Search by the player's own language: `nameOf` translates the entry's key, so a Sinhala or Tamil
 * player searches the words they actually see. An empty query returns nothing (the panel shows
 * categories instead); matches keep the index's order.
 */
export function searchCatalogue(
  query: string,
  nameOf: (key: string) => string,
  limit = 40,
): CatalogueEntry[] {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) return [];
  const out: CatalogueEntry[] = [];
  for (const entry of catalogueEntries()) {
    const name = nameOf(entry.nameKey).toLowerCase();
    if (name.includes(needle) || entry.cardId.toLowerCase().includes(needle)) {
      out.push(entry);
      if (out.length >= limit) break;
    }
  }
  return out;
}

/** Has the player seen this card? An unseen new card carries the badge. */
export function catalogueSeen(world: TerrainWorld, id: string): boolean {
  return world.catalogueSeen.includes(id);
}

/** True when the entry should show its New badge. */
export function isCatalogueNew(world: TerrainWorld, entry: CatalogueEntry): boolean {
  return entry.isNew && !catalogueSeen(world, entry.id);
}

/** Mark a card read. Saving the list is the save block's job; nothing else changes. */
export function markCatalogueSeen(world: TerrainWorld, id: string): void {
  if (world.catalogueSeen.includes(id)) return;
  world.catalogueSeen = [...world.catalogueSeen, id];
}

/** The unseen new cards, for the bar's own count. */
export function unseenCatalogueCount(world: TerrainWorld): number {
  return catalogueEntries().filter((entry) => isCatalogueNew(world, entry)).length;
}
