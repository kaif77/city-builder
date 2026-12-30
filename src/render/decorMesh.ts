import { decorCard, isGift, type DecorCard } from '../engine/decor';
import { CELL_METERS, type TerrainWorld } from '../engine/world';
import { glowBox, glowCone, glowHalo, glowPool, LAMP_GLOW, type GlowBuffers } from './nightLights';
import type { MeshData } from './terrainMesh';
import { box, emptyBuffers, rgbOf, toMesh, type Buffers, type Rgb } from './utilityMesh';

/**
 * Phase 13B art: the yard props. Every prop is our own simple geometry (two or three boxes), merged
 * into one buffer, so 32 card types and thousands of pieces are still one draw call. The card's own
 * colour and height in `decor.json` decide the look, which is why adding a card needs no new model.
 */

const STONE = rgbOf('#9a9a92');
const PALE = rgbOf('#d8d2c0');

function drawProp(
  buffers: Buffers,
  half: number,
  world: TerrainWorld,
  card: DecorCard,
  x: number,
  z: number,
  glow?: GlowBuffers,
) {
  const ground = world.cellHeight(x, z);
  const tint = rgbOf(card.color);
  const height = Math.max(0.2, card.height);
  if (isGift(card.id)) {
    const part = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, color: string) => box(buffers, half, x + x0, z + z0, x + x1, z + z1, ground + y0, ground + y1, rgbOf(color));
    if (card.id === 'mayorStatue') {
      // A plain figure with a hat and a rolled-up plan. It shines while people are happy (surprises.md).
      const metal = world.surprises.mood === 'polished' ? card.color : '#8d8878';
      part(0.26, 0.26, 0.74, 0.74, 0, 0.35, '#9a9a92');
      part(0.37, 0.37, 0.63, 0.63, 0.35, 1.5, '#d8d2c0');
      part(0.455, 0.475, 0.49, 0.525, 1.5, 2.4, metal);
      part(0.51, 0.475, 0.545, 0.525, 1.5, 2.4, metal);
      part(0.445, 0.465, 0.555, 0.535, 2.35, 3.2, metal);
      part(0.41, 0.475, 0.445, 0.525, 2.35, 3.15, metal);
      part(0.555, 0.475, 0.59, 0.6, 2.85, 3.02, metal);
      part(0.55, 0.58, 0.64, 0.61, 2.8, 3.1, '#efe6cf');
      part(0.47, 0.468, 0.53, 0.532, 3.22, 3.68, metal);
      part(0.44, 0.44, 0.56, 0.56, 3.68, 3.76, metal);
      part(0.468, 0.468, 0.532, 0.532, 3.76, 4.05, metal);
    } else {
      // The duck, about ten benches big.
      part(0.18, 0.12, 0.82, 0.88, 0, 1.9, card.color);
      part(0.26, 0.04, 0.74, 0.2, 1.1, 2.3, card.color);
      part(0.12, 0.3, 0.18, 0.7, 0.7, 1.6, '#e9b92b');
      part(0.82, 0.3, 0.88, 0.7, 0.7, 1.6, '#e9b92b');
      part(0.3, 0.5, 0.7, 0.92, 1.9, 3.9, card.color);
      part(0.38, 0.92, 0.62, 1.08, 2.5, 2.9, '#ee7f2d');
      for (const side of [0.36, 0.56]) part(side, 0.915, side + 0.08, 0.93, 3.1, 3.5, '#2a2a2a');
    }
    return;
  }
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
    // A lamp post's head glows at dusk (day-night §2): the light panel is a shade bigger than the
    // post's own fitting, so it reads as the lamp itself coming on.
    if (glow && card.id === 'lampPost') {
      glowBox(
        glow,
        (x + 0.5) * CELL_METERS - half,
        (z + 0.5) * CELL_METERS - half,
        ground + height - 0.36,
        ground + height - 0.02,
        0.46,
        0.46,
        LAMP_GLOW,
      );
      glowPool(glow, (x + 0.5) * CELL_METERS - half, ground + 0.08, (z + 0.5) * CELL_METERS - half, 3.8, LAMP_GLOW);
      const lampX = (x + 0.5) * CELL_METERS - half;
      const lampZ = (z + 0.5) * CELL_METERS - half;
      glowCone(glow, lampX, ground + height - 0.2, lampZ, ground + 0.1, 2.8, LAMP_GLOW);
      glowHalo(glow, lampX, ground + height - 0.2, lampZ, 1.3, LAMP_GLOW);
    }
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
export function buildDecorMesh(world: TerrainWorld, glow?: GlowBuffers): MeshData {
  const buffers = emptyBuffers();
  const half = (world.size * CELL_METERS) / 2;
  for (const item of world.decor) {
    const card = decorCard(item.cardId);
    if (!card) continue;
    drawProp(buffers, half, world, card, item.x, item.z, glow);
  }
  return toMesh(buffers);
}

/** True when there is nothing to draw, so the scene can skip an empty rebuild. */
export function decorMeshEmpty(world: TerrainWorld): boolean {
  return world.decor.length === 0;
}

export type { Rgb };
