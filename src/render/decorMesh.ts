import { decorCard, type DecorCard } from '../engine/decor';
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
