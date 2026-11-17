import placedData from '../data/placedBuildings.json';

/**
 * Placed buildings (aspects 3, 5 and 19 of `docs/specs/buildings.md`, Phase 3 slice): the player
 * picks a card and drags an outline. Every number lives in `src/data/placedBuildings.json`.
 *
 * The panel, the hovering outline and the command all read the price, the size limits and the
 * capacity from **this one module**, so the number shown can never disagree with the number charged.
 *
 * Prices follow spec §8: a price per resident that falls with density (150 → 110 for homes,
 * 110 → 70 for jobs), so a cottage costs more per person than an apartment block. A card's
 * capacity is its footprint in tiles × its floors × `perCellFloor`, so stretching a building makes
 * it both bigger and dearer by the same amount.
 */

export interface PlacedCategory {
  id: string;
  nameKey: string;
  /** The letter of the panel key that opens this category (Y / U / O / J in the spec). */
  hotkey: string;
}

export interface PlacedSize {
  minW: number;
  minD: number;
  maxW: number;
  maxD: number;
}

export interface PlacedFloors {
  min: number;
  max: number;
  default: number;
}

export interface PlacedLook {
  wall: string;
  roof: string;
  accent: string;
}

export interface PlacedCard {
  id: string;
  categoryId: string;
  /** The grown-building type and density this card stands in for (look, name, zone class). */
  typeId: string;
  densityId: string;
  nameKey: string;
  /** Which parametric shape the renderer draws (buildingMesh.ts). */
  form: string;
  /** How many looks the card can cycle through (1 = only one). */
  variants: number;
  /** The wall / roof / accent colours of each look, in order (Tab cycles them, P-3.5). */
  looks: PlacedLook[];
  size: PlacedSize;
  /** The size a click places: the card's own, not the smallest legal outline. */
  default: { w: number; d: number };
  floors: PlacedFloors;
  /** People (homes) or jobs (the rest) per tile of footprint, per floor. */
  perCellFloor: number;
  pricePerPerson: number;
  unlockResidents: number;
}

export const PLACED_CATEGORIES = placedData.categories as PlacedCategory[];
export const PLACED_CARDS = placedData.cards as PlacedCard[];
export const PLACED_RULES = {
  priceRounding: placedData.priceRounding,
  /** After people have moved in, moving a placed building costs this share of its price (spec 21). */
  moveFeePercent: (placedData as { moveFeePercent?: number }).moveFeePercent ?? 25,
  /** A placed building obeys the same 35 % slope rule the zoning spec gives lots. */
  maxSlopePercent: placedData.maxSlopePercent,
} as const;

export function placedCategory(id: string): PlacedCategory | undefined {
  return PLACED_CATEGORIES.find((category) => category.id === id);
}

/**
 * Which approved American Hometown model each card draws at its default size and floors (P-3.7).
 * The ids are validated against `src/data/americanModels.json` by `buildingModels.test.ts`; the
 * renderer only ever *reads* those models (`src/models/**` is read-only here).
 */
export const PLACED_CARD_MODELS = (placedData.cardModels ?? {}) as Record<string, string>;

/** The model id for a card, or undefined when the card has none yet (kept parametric). */
export function modelForCard(cardId: string): string | undefined {
  return PLACED_CARD_MODELS[cardId];
}

export function placedCard(id: string): PlacedCard | undefined {
  return PLACED_CARDS.find((card) => card.id === id);
}

export function cardsInCategory(categoryId: string): PlacedCard[] {
  return PLACED_CARDS.filter((card) => card.categoryId === categoryId);
}

/** The size a click places (the card's default, inside its own limits). */
export function defaultSize(card: PlacedCard): { w: number; d: number } {
  return clampSize(card, card.default.w, card.default.d);
}

/** Keep a dragged outline inside the card's own limits (spec §3: the outline stops at the limit). */
export function clampSize(card: PlacedCard, w: number, d: number): { w: number; d: number } {
  return {
    w: Math.max(card.size.minW, Math.min(card.size.maxW, Math.round(w))),
    d: Math.max(card.size.minD, Math.min(card.size.maxD, Math.round(d))),
  };
}

export function clampFloors(card: PlacedCard, floors: number): number {
  return Math.max(card.floors.min, Math.min(card.floors.max, Math.round(floors)));
}

/** Residents (housing) or jobs (the rest) a finished building of this size holds. */
export function placedCapacity(card: PlacedCard, cells: number, floors: number): number {
  return Math.max(0, Math.round(cells * Math.max(1, floors) * card.perCellFloor));
}

/** What the card costs at this size: paid once when it is placed. */
export function placedPrice(card: PlacedCard, cells: number, floors: number): number {
  const raw = placedCapacity(card, cells, floors) * card.pricePerPerson;
  const step = PLACED_RULES.priceRounding;
  return Math.round(raw / step) * step;
}

export function cardMeasure(card: PlacedCard): 'residents' | 'jobs' {
  return card.typeId === 'homes' ? 'residents' : 'jobs';
}
