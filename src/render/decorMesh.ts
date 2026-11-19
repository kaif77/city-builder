import { decorCard, type DecorCard } from '../engine/decor';
import { CELL_METERS, type TerrainWorld } from '../engine/world';
import type { MeshData } from './terrainMesh';
import { box, emptyBuffers, rgbOf, toMesh, type Buffers, type Rgb } from './utilityMesh';

/**
 * Phase 13B art: the yard props. Every prop is our own simple geometry (two or three boxes), merged
 * into one buffer, so 32 card types and thousands of pieces are still one draw call. The card's own
 * colour and height in `decor.json` decide the look, which is why adding a card needs no new model.
 */

const STONE = rgbOf('#9a9a92');
const PALE = rgbOf('#d8d2c0');

function drawProp(buffers: Buffers, half: number, world: TerrainWorld, card: DecorCard, x: number, z: number) {
  const ground = world.cellHeight(x, z);
  const tint = rgbOf(card.color);
  const height = Math.max(0.2, card.height);
  const pad = 0.18;
  // The base pad lifts the prop off the ground so it never fights the terrain for the pixel.
  box(buffers, half, x + pad, z + pad, x + 1 - pad, z + 1 - pad, ground, ground + 0.12, STONE);
  // Tall things get a slim post; flat things get the pad alone, which reads as a bed or a sandpit.
  if (height >= 1.2) {
    box(
      buffers,
      half,
      x + 0.42,
      z + 0.42,
      x + 0.58,
      z + 0.58,
      ground + 0.12,
      ground + height * 0.86,
      tint,
    );
    box(
      buffers,
      half,
      x + 0.3,
      z + 0.3,
      x + 0.7,
      z + 0.7,
      ground + height * 0.86,
      ground + height,
      tint,
      PALE,
    );
    return;
  }
  box(
    buffers,
      half,
    x + 0.22,
    z + 0.22,
    x + 0.78,
    z + 0.78,
    ground + 0.12,
    ground + height + 0.12,
    tint,
  );
}

/** Every yard prop: one merged, vertex-coloured buffer. */
export function buildDecorMesh(world: TerrainWorld): MeshData {
  const buffers = emptyBuffers();
  const half = (world.size * CELL_METERS) / 2;
  for (const item of world.decor) {
    const card = decorCard(item.cardId);
    if (!card) continue;
    drawProp(buffers, half, world, card, item.x, item.z);
  }
  return toMesh(buffers);
}

/** True when there is nothing to draw, so the scene can skip an empty rebuild. */
export function decorMeshEmpty(world: TerrainWorld): boolean {
  return world.decor.length === 0;
}

export type { Rgb };
