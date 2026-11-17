import { serviceCard, serviceDef, type ServiceRecord } from '../engine/services';
import type { TerrainWorld } from '../engine/world';
import type { MeshData } from './terrainMesh';
import { box, emptyBuffers, rgbOf, toMesh, type Buffers, type Rgb } from './utilityMesh';

/**
 * Phase 6 art: the service buildings — schools, clinics, police and fire stations, cemeteries and
 * parks. Every shape is our own simple geometry, merged into one buffer so a city full of services
 * is still one draw call (Phase 13 brings catalogue models and textures).
 */

const WHITE = rgbOf('#e6e4dd');
const ROOF = rgbOf('#7a7268');
const DARK = rgbOf('#5b544c');
const GLASS = rgbOf('#4a6d86');
const RED = rgbOf('#c0453a');
const BLUE = rgbOf('#3f6f9c');
const STONE = rgbOf('#b9b4a8');
const GRASS = rgbOf('#5f8a45');
const LEAF = rgbOf('#3f6f38');
const TRUNK = rgbOf('#6b5138');
const PATH = rgbOf('#c9c2ae');

/** The service's own colour, from the data file, so the panel chip and the roof agree. */
function serviceRgb(record: ServiceRecord): Rgb {
  const def = serviceDef(record.serviceId);
  return def ? rgbOf(def.colour) : ROOF;
}

function drawService(world: TerrainWorld, buffers: Buffers, half: number, record: ServiceRecord) {
  const card = serviceCard(record.cardId);
  if (!card) return;
  const ground = world.cellHeight(record.x0, record.z0);
  const pad = 0.15;
  const x0 = record.x0 + pad;
  const z0 = record.z0 + pad;
  const x1 = record.x1 + 1 - pad;
  const z1 = record.z1 + 1 - pad;
  const midX = (x0 + x1) / 2;
  const midZ = (z0 + z1) / 2;
  const tint = serviceRgb(record);
  const w = x1 - x0;
  const d = z1 - z0;

  if (record.serviceId === 'parks') {
    // A green pad with a path across it and two trees: reads as open ground from any angle.
    box(buffers, half, x0, z0, x1, z1, ground, ground + 0.25, GRASS);
    box(buffers, half, x0, midZ - 0.35, x1, midZ + 0.35, ground + 0.25, ground + 0.32, PATH);
    const tree = (cx: number, cz: number, size: number) => {
      box(buffers, half, cx - 0.1, cz - 0.1, cx + 0.1, cz + 0.1, ground, ground + size * 0.9, TRUNK);
      box(buffers, half, cx - size * 0.6, cz - size * 0.6, cx + size * 0.6, cz + size * 0.6, ground + size * 0.8, ground + size * 1.8, LEAF);
    };
    tree(x0 + w * 0.22, z0 + d * 0.24, 1.1);
    tree(x1 - w * 0.22, z0 + d * 0.24, 0.9);
    tree(x1 - w * 0.3, z1 - d * 0.2, 1.2);
    return;
  }

  if (record.serviceId === 'deathcare') {
    // Flat ground with rows of small stones; the crematorium adds one low building at the back.
    box(buffers, half, x0, z0, x1, z1, ground, ground + 0.1, GRASS);
    const rows = 3;
    const cols = Math.max(2, Math.floor(w));
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const cx = x0 + 0.4 + (col * (w - 0.8)) / Math.max(1, cols - 1);
        const cz = z0 + 0.5 + (row * (d - 1.2)) / Math.max(1, rows - 1);
        box(buffers, half, cx - 0.08, cz - 0.08, cx + 0.08, cz + 0.08, ground + 0.1, ground + 0.55, STONE);
      }
    }
    if (record.cardId === 'crematorium') {
      box(buffers, half, x1 - 1.6, z1 - 1.2, x1, z1, ground, ground + 3.2, STONE, ROOF);
    }
    return;
  }

  // A main block whose height follows the card, then one distinguishing mark on top.
  const height = 3.4 + Math.min(4, Math.max(0, w * d - 4) * 0.25);
  box(buffers, half, x0, z0, x1, z1, ground, ground + height, tint, ROOF);
  // A band of glass around the ground floor: reads as windows without a texture.
  box(buffers, half, x0 - 0.02, z0 + 0.3, x0 + 0.02, z1 - 0.3, ground + 0.6, ground + 1.6, GLASS);

  if (record.serviceId === 'education') {
    // A small belfry, and a white yard in front: a school is easy to spot from above.
    box(buffers, half, midX - 0.45, midZ - 0.45, midX + 0.45, midZ + 0.45, ground + height, ground + height + 1.9, WHITE, ROOF);
    box(buffers, half, x0, z0, x1, z0 + d * 0.22, ground, ground + 0.1, WHITE);
  } else if (record.serviceId === 'health') {
    // A white cross flat on the roof: the one mark everyone reads as "medical".
    box(buffers, half, midX - 0.9, midZ - 0.28, midX + 0.9, midZ + 0.28, ground + height, ground + height + 0.18, WHITE);
    box(buffers, half, midX - 0.28, midZ - 0.9, midX + 0.28, midZ + 0.9, ground + height, ground + height + 0.18, WHITE);
  } else if (record.serviceId === 'police') {
    box(buffers, half, x1 - 0.6, z0 + 0.3, x1 - 0.1, z0 + 0.8, ground + height, ground + height + 2.4, WHITE, BLUE);
  } else if (record.serviceId === 'fire') {
    // A red door and a drill tower behind it.
    box(buffers, half, midX - 0.9, z0 - 0.02, midX + 0.9, z0 + 0.05, ground + 0.1, ground + height * 0.75, RED);
    box(buffers, half, x1 - 1.0, z1 - 1.0, x1, z1, ground + height, ground + height + 3.2, DARK, ROOF);
  }
}

/** Every service building: one merged, vertex-coloured buffer. */
export function buildServiceMesh(world: TerrainWorld): MeshData {
  const buffers = emptyBuffers();
  const half = (world.size * world.cellMeters) / 2;
  for (const record of world.services) drawService(world, buffers, half, record);
  return toMesh(buffers);
}

/** True when there is nothing to draw, so the scene can skip an empty rebuild. */
export function serviceMeshEmpty(world: TerrainWorld): boolean {
  return world.services.length === 0;
}

