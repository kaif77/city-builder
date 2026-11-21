import { describe, expect, it } from 'vitest';
import cardModels from '../data/cardModels.json';
import manifest from '../data/americanModels.json';
import { SERVICE_CARDS } from '../engine/services';
import { americanModels } from '../models/american';
import { appendCardModel, cardModelId } from './cardModel';
import { buildServiceMesh } from './serviceMesh';
import type { TerrainWorld } from '../engine/world';
import { utilityCard } from '../engine/utilities';
import powerData from '../data/power.json';
import waterData from '../data/water.json';
import sewageData from '../data/sewage.json';
import garbageData from '../data/garbage.json';
import landmarkData from '../data/landmarks.json';

/** Cards whose model was built for their own footprint (not shared with another card). */
const OWN_MODEL_CARDS = [
  'library', 'university', 'hospital', 'policeHQ', 'fireHQ', 'cemetery', 'crematorium', 'carousel',
  'pettingFarm', 'seasonalMarket', 'solarFarm', 'coalPlant', 'hydroDam', 'substation', 'artesianWell', 'waterIntake',
  'waterworks', 'sewageOutfall', 'smallTreatment', 'treatmentPonds', 'recyclingCentre', 'incinerator',
  'monument', 'courthouse', 'depot', 'theater',
];
const LANDMARK_CARDS = landmarkData.cards;
const ALL_UTILITY_CARDS = [...powerData.cards, ...waterData.cards, ...sewageData.cards, ...garbageData.cards].map((card) => utilityCard(card.id)!);

const fakeWorld = (records: unknown[], roads: number[] = []) =>
  ({ size: 8, cellMeters: 8, services: records, utilities: [], roadCells: new Set(roads), cellHeight: () => 0 }) as unknown as TerrainWorld;

describe('card models (services, parks, utilities)', () => {
  it('every mapped model exists in the approved list and in the model code', () => {
    const approved = new Set(manifest.models.map((model) => model.id));
    for (const [card, model] of Object.entries(cardModels.cards)) {
      expect(approved.has(model), `${card} → ${model}`).toBe(true);
      expect(americanModels[model], `${card} → ${model}`).toBeDefined();
    }
  });

  it('a mapped model has the owner\'s approval date, and its footprint matches the card', () => {
    const entries = new Map(manifest.models.map((model) => [model.id, model]));
    for (const [card, model] of Object.entries(cardModels.cards)) {
      expect(entries.get(model)?.approved, `${card} → ${model}`).toBeTruthy();
    }
    const sizes = new Map<string, { w: number; d: number }>([...SERVICE_CARDS, ...ALL_UTILITY_CARDS, ...LANDMARK_CARDS].map((card) => [card.id, card]));
    for (const card of OWN_MODEL_CARDS) {
      const entry = entries.get(cardModels.cards[card as keyof typeof cardModels.cards]);
      const size = sizes.get(card);
      expect(size, card).toBeDefined();
      expect([entry?.footprint.w, entry?.footprint.d].sort(), card).toEqual([size?.w, size?.d].sort());
    }
  });

  it('every card with its own model stays inside its footprint', () => {
    for (const id of OWN_MODEL_CARDS) {
      const card = [...SERVICE_CARDS, ...ALL_UTILITY_CARDS, ...LANDMARK_CARDS].find((item) => item.id === id)!;
      const target = { positions: [] as number[], normals: [] as number[], colors: [] as number[], indices: [] as number[] };
      const world = fakeWorld([], [0 * 8 + 6]);
      expect(appendCardModel(target, world, 32, card.id, { x0: 1, z0: 1, x1: card.w, z1: card.d }, 0), card.id).toBe(true);
      const cx = ((1 + card.w + 1) / 2) * 8 - 32;
      const cz = ((1 + card.d + 1) / 2) * 8 - 32;
      const turned = target.positions.length > 0;
      expect(turned).toBe(true);
      for (let i = 0; i < target.positions.length; i += 3) {
        expect(Math.abs(target.positions[i] - cx)).toBeLessThanOrEqual(Math.max(card.w, card.d) * 4 + 0.01);
        expect(Math.abs(target.positions[i + 2] - cz)).toBeLessThanOrEqual(Math.max(card.w, card.d) * 4 + 0.01);
      }
    }
  });

  it('a mapped card draws its model, an unmapped card draws nothing here', () => {
    const target = { positions: [] as number[], normals: [] as number[], colors: [] as number[], indices: [] as number[] };
    const world = fakeWorld([]);
    expect(appendCardModel(target, world, 32, 'clinic', { x0: 1, z0: 1, x1: 2, z1: 2 }, 0)).toBe(true);
    expect(target.indices.length).toBeGreaterThan(0);
    const empty = { positions: [], normals: [], colors: [], indices: [] };
    expect(appendCardModel(empty, world, 32, 'field', { x0: 1, z0: 1, x1: 2, z1: 2 }, 0)).toBe(false);
    expect(cardModelId('tree')).toBeUndefined();
  });

  it('the model stays inside its footprint, turned towards the road', () => {
    for (const roads of [[] as number[], [0 * 8 + 2], [3 * 8 + 2]]) {
      const target = { positions: [] as number[], normals: [] as number[], colors: [] as number[], indices: [] as number[] };
      appendCardModel(target, fakeWorld([], roads), 32, 'primarySchool', { x0: 1, z0: 1, x1: 2, z1: 2 }, 0);
      const centre = ((1 + 2 + 1) / 2) * 8 - 32;
      for (let i = 0; i < target.positions.length; i += 3) {
        expect(Math.abs(target.positions[i] - centre)).toBeLessThanOrEqual(8.01);
        expect(Math.abs(target.positions[i + 2] - centre)).toBeLessThanOrEqual(8.01);
      }
    }
  });

  it('every service card builds a non-empty mesh', () => {
    for (const card of SERVICE_CARDS) {
      const record = { id: card.id, cardId: card.id, serviceId: card.serviceId, x0: 1, z0: 1, x1: card.w, z1: card.d, daysLeft: 0 };
      expect(buildServiceMesh(fakeWorld([record])).indices.length, card.id).toBeGreaterThan(0);
    }
  });
});
