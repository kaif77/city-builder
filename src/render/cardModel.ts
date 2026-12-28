import cardModels from '../data/cardModels.json';
import type { TerrainWorld } from '../engine/world';
import { appendBakedModel, bakedModel, type BufferTarget } from './buildingModels';

/**
 * Service, park and utility cards that have an approved American Hometown model draw it instead of
 * their own boxes. `src/data/cardModels.json` holds the card → model map; a card without an entry
 * (or a model that fails to bake) returns false and the caller draws its simple shape.
 */

const MODELS = cardModels.cards as Record<string, string>;
const VARIANTS = cardModels.variants as Record<string, number>;

export function cardModelId(cardId: string): string | undefined {
  return MODELS[cardId];
}

/** Which of its model's approved colours a card uses, so two cards never look the same (play-test 20k: 52). */
export function cardModelVariant(cardId: string): number {
  return VARIANTS[cardId] ?? 0;
}

interface Footprint {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

/** The side that touches a road, so the model's door faces the street; south when none does. */
function frontOf(world: TerrainWorld, f: Footprint): string {
  const roads = world.roadCells;
  const size = world.size;
  if (!roads || roads.size === 0) return 'S';
  const has = (x: number, z: number) => x >= 0 && z >= 0 && x < size && z < size && roads.has(z * size + x);
  for (let x = f.x0; x <= f.x1; x += 1) {
    if (has(x, f.z1 + 1)) return 'S';
    if (has(x, f.z0 - 1)) return 'N';
  }
  for (let z = f.z0; z <= f.z1; z += 1) {
    if (has(f.x1 + 1, z)) return 'E';
    if (has(f.x0 - 1, z)) return 'W';
  }
  return 'S';
}

/** Draw the card's model into `target`; returns false when the card has none. */
export function appendCardModel(
  target: BufferTarget,
  world: TerrainWorld,
  half: number,
  cardId: string,
  f: Footprint,
  ground: number,
): boolean {
  const modelId = MODELS[cardId];
  if (!modelId) return false;
  const model = bakedModel(modelId, cardModelVariant(cardId));
  if (!model) return false;
  const cell = world.cellMeters;
  const spanX = (f.x1 - f.x0 + 1) * cell;
  const spanZ = (f.z1 - f.z0 + 1) * cell;
  const front = frontOf(world, f);
  // A model turned a quarter either way swaps its width and depth.
  const turned = front === 'E' || front === 'W';
  const fitX = turned ? model.size.z : model.size.x;
  const fitZ = turned ? model.size.x : model.size.z;
  const scale = Math.min(1, spanX / fitX, spanZ / fitZ);
  const cx = ((f.x0 + f.x1 + 1) / 2) * cell - half;
  const cz = ((f.z0 + f.z1 + 1) / 2) * cell - half;
  appendBakedModel(target, model, cx, ground, cz, front, scale);
  return true;
}
