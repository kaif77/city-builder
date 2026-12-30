import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import balance from '../data/balance.json';
import en from '../i18n/locales/en.json';
import { buildingDef } from './buildings';
import { zoneUnlock } from './zones';
import {
  PLACED_CARDS,
  PLACED_CATEGORIES,
  PLACED_RULES,
  cardMeasure,
  cardsInCategory,
  clampFloors,
  clampSize,
  defaultSize,
  modelForCard,
  placedCapacity,
  placedCard,
  placedCategory,
  placedPrice,
} from './placedBuildings';
import { TOURISM_HOTELS } from './tourism';

/** The hotel cards (Phase 15B) come from the tourism table, not from a zone's density. */
const HOTEL_CARD_IDS = new Set(TOURISM_HOTELS.map((hotel) => hotel.cardId));

/** Look up a dotted key in a locale file. */
function hasKey(key: string): boolean {
  let node: unknown = en;
  for (const part of key.split('.')) {
    if (!node || typeof node !== 'object') return false;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string';
}

const CLASSIC_START = balance.startMoney.classic as number;

describe('placed building cards', () => {
  it('has one card for each of the four categories, and every category has cards', () => {
    expect(PLACED_CATEGORIES.map((category) => category.id)).toEqual(['housing', 'shops', 'offices', 'industry']);
    for (const category of PLACED_CATEGORIES) {
      expect(cardsInCategory(category.id).length).toBeGreaterThan(0);
    }
    expect(PLACED_CATEGORIES.map((category) => category.hotkey)).toEqual(['Y', 'U', 'O', 'J']);
  });

  it('has unique card ids and a real category on every card', () => {
    const ids = PLACED_CARDS.map((card) => card.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const card of PLACED_CARDS) {
      expect(placedCategory(card.categoryId)).toBeDefined();
      expect(placedCard(card.id)).toBe(card);
      // Every card stands in for a grown type, so the look, the name and the zone class exist.
      expect(buildingDef(card.typeId, card.densityId), card.id).not.toBeNull();
      expect(card.categoryId === 'housing' ? card.typeId : card.typeId, card.id).toBeTruthy();
      expect(card.typeId === 'homes', card.id).toBe(card.categoryId === 'housing');
    }
  });

  it('every name the panel shows exists in the dictionary', () => {
    for (const category of PLACED_CATEGORIES) expect(hasKey(category.nameKey), category.nameKey).toBe(true);
    for (const card of PLACED_CARDS) expect(hasKey(card.nameKey), card.nameKey).toBe(true);
  });

  it('keeps every card inside sensible limits', () => {
    for (const card of PLACED_CARDS) {
      expect(card.size.minW, card.id).toBeLessThanOrEqual(card.size.maxW);
      expect(card.size.minD, card.id).toBeLessThanOrEqual(card.size.maxD);
      expect(card.size.minW, card.id).toBeGreaterThanOrEqual(1);
      expect(card.default.w, card.id).toBeGreaterThanOrEqual(card.size.minW);
      expect(card.default.w, card.id).toBeLessThanOrEqual(card.size.maxW);
      expect(card.default.d, card.id).toBeGreaterThanOrEqual(card.size.minD);
      expect(card.default.d, card.id).toBeLessThanOrEqual(card.size.maxD);
      expect(card.floors.min, card.id).toBeLessThanOrEqual(card.floors.default);
      expect(card.floors.default, card.id).toBeLessThanOrEqual(card.floors.max);
      expect(card.floors.min, card.id).toBeGreaterThanOrEqual(1);
      expect(card.variants, card.id).toBeGreaterThanOrEqual(1);
      expect(card.perCellFloor, card.id).toBeGreaterThan(0);
      expect(card.pricePerPerson, card.id).toBeGreaterThan(0);
      expect(card.unlockResidents, card.id).toBeGreaterThanOrEqual(0);
    }
  });

  it('unlocks each card at the same population the zone of its type does', () => {
    // The panel and the zoning panel must never disagree about when something becomes available.
    // The two hotels are the exception (Phase 15B): they are tourism facilities from the approved
    // table (`tourism.json`), not a density of the shops zone, and `tourism.test.ts` pins their beds,
    // cost and unlock.
    for (const card of PLACED_CARDS.filter((item) => !HOTEL_CARD_IDS.has(item.id))) {
      expect(card.unlockResidents, card.id).toBe(zoneUnlock(card.typeId, card.densityId));
    }
    // A new city can always build one thing in each category.
    expect(cardsInCategory('housing')[0].unlockResidents).toBe(0);
    expect(cardsInCategory('shops')[0].unlockResidents).toBe(0);
    expect(cardsInCategory('industry')[0].unlockResidents).toBe(0);
  });

  it('prices fall with density, as the spec asks (about 140 → 70 a head)', () => {
    for (const category of PLACED_CATEGORIES) {
      const rates = cardsInCategory(category.id)
        .filter((card) => !HOTEL_CARD_IDS.has(card.id))
        .map((card) => card.pricePerPerson);
      for (let index = 1; index < rates.length; index += 1) {
        expect(rates[index], `${category.id} ${index}`).toBeLessThan(rates[index - 1]);
      }
      expect(Math.max(...rates)).toBeLessThanOrEqual(160);
      expect(Math.min(...rates)).toBeGreaterThanOrEqual(65);
    }
    expect(PLACED_RULES.priceRounding).toBe(10);
  });

  it('only housing holds residents, and only the other three hold jobs', () => {
    for (const card of PLACED_CARDS) {
      expect(cardMeasure(card), card.id).toBe(card.categoryId === 'housing' ? 'residents' : 'jobs');
    }
  });
});

describe('prices against the starting treasury', () => {
  it('every card at its default size is affordable from the classic start', () => {
    for (const card of PLACED_CARDS) {
      const price = placedPrice(card, card.default.w * card.default.d, card.floors.default);
      expect(price, card.id).toBeLessThanOrEqual(CLASSIC_START / 2);
    }
  });

  it('the first card of each category costs under a twentieth of the starting money', () => {
    for (const category of PLACED_CATEGORIES) {
      const card = cardsInCategory(category.id)[0];
      const price = placedPrice(card, card.default.w * card.default.d, card.floors.default);
      expect(price, card.id).toBeLessThanOrEqual(CLASSIC_START / 20);
    }
  });

  it('a first house, a shop and a workshop can all be built from the start, with streets left over', () => {
    const cottage = placedCard('cottage')!;
    const shop = placedCard('cornerShop')!;
    const workshop = placedCard('workshop')!;
    const total =
      placedPrice(cottage, cottage.default.w * cottage.default.d, cottage.floors.default) +
      placedPrice(shop, shop.default.w * shop.default.d, shop.floors.default) +
      placedPrice(workshop, workshop.default.w * workshop.default.d, workshop.floors.default);
    expect(total).toBeLessThan(CLASSIC_START / 10);
  });

  it('the biggest building in the game is a real goal, not pocket money', () => {
    const tower = placedCard('officeTower')!;
    const price = placedPrice(tower, tower.default.w * tower.default.d, tower.floors.default);
    expect(price).toBeGreaterThan(CLASSIC_START / 10);
  });
});

describe('placing sizes, floors, price and capacity', () => {
  it('starts a card at its own default size, inside its limits', () => {
    const cottage = placedCard('cottage')!;
    expect(defaultSize(cottage)).toEqual({ w: 2, d: 2 });
    const tower = placedCard('officeTower')!;
    expect(defaultSize(tower)).toEqual({ w: 3, d: 3 });
  });

  it('keeps a dragged outline inside the card, and rounds it to whole tiles', () => {
    const shop = placedCard('cornerShop')!;
    expect(clampSize(shop, 9, 9)).toEqual({ w: 2, d: 2 });
    expect(clampSize(shop, 0, 0)).toEqual({ w: 1, d: 1 });
    expect(clampSize(shop, 1.6, 1.4)).toEqual({ w: 2, d: 1 });
  });

  it('keeps floors inside the card', () => {
    const cottage = placedCard('cottage')!;
    expect(clampFloors(cottage, 0)).toBe(1);
    expect(clampFloors(cottage, 9)).toBe(3);
    expect(clampFloors(cottage, 2.4)).toBe(2);
  });

  it('has people in proportion to its volume, and charges a fixed price per person', () => {
    const cottage = placedCard('cottage')!;
    // 4 tiles, 2 floors, 0.75 residents a tile-floor.
    expect(placedCapacity(cottage, 4, 2)).toBe(6);
    expect(placedPrice(cottage, 4, 2)).toBe(900);
    expect(placedPrice(cottage, 4, 2)).toBe(6 * cottage.pricePerPerson);
    // The rate is the same at any size, so stretching is never a discount or a punishment.
    const bigger = placedCapacity(cottage, 6, 3);
    expect(placedPrice(cottage, 6, 3)).toBe(bigger * cottage.pricePerPerson);
  });

  it('charges in round tens', () => {
    for (const card of PLACED_CARDS) {
      const price = placedPrice(card, card.default.w * card.default.d, card.floors.default);
      expect(price % PLACED_RULES.priceRounding, card.id).toBe(0);
    }
  });

  it('the biggest card in each category holds more than the smallest', () => {
    for (const category of PLACED_CATEGORIES) {
      const cards = cardsInCategory(category.id);
      const volume = (index: number) => {
        const card = cards[index];
        return placedCapacity(card, card.size.maxW * card.size.maxD, card.floors.max);
      };
      expect(volume(cards.length - 1)).toBeGreaterThan(volume(0));
    }
  });
});

describe('card pictures', () => {
  it.each(PLACED_CARDS.map((card) => card.id))('%s has its picture in public/thumbs', (id) => {
    expect(existsSync(`public/thumbs/${modelForCard(id)}.png`)).toBe(true);
  });
});
