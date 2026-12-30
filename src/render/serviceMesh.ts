import type { Plant } from './nature';
import { SERVICE_RULES, serviceCard, serviceDef, type ServiceRecord } from '../engine/services';
import type { TerrainWorld } from '../engine/world';
import type { MotionSink } from './buildingModels';
import type { MeshData } from './terrainMesh';
import { appendCardModel } from './cardModel';
import { stageOf } from './buildingMesh';
import { waitsForTeam } from '../engine/builders';
import { box, drawSite, drawWaiting, emptyBuffers, rgbOf, toMesh, type Buffers, type Rgb } from './utilityMesh';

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
const YELLOW = rgbOf('#e3b83c');
const BRICK = rgbOf('#9a5b45');
const TRACK = rgbOf('#b5664a');

/** The service's own colour, from the data file, so the panel chip and the roof agree. */
function serviceRgb(record: ServiceRecord): Rgb {
  const def = serviceDef(record.serviceId);
  return def ? rgbOf(def.colour) : ROOF;
}

function drawService(world: TerrainWorld, buffers: Buffers, half: number, record: ServiceRecord, plants?: Plant[]) {
  const card = serviceCard(record.cardId);
  if (!card) return;
  const ground = world.cellHeight(record.x0, record.z0);
  if (record.daysLeft > 0) {
    if (waitsForTeam(world, record.id)) return drawWaiting(buffers, half, record, ground);
    // Under construction: a scaffold with walls climbing inside; parks and cemeteries are flat, so low.
    const flat = record.serviceId === 'parks' || record.serviceId === 'deathcare';
    drawSite(buffers, half, record, ground, stageOf(record.daysLeft, SERVICE_RULES.constructionDays), flat ? 1.5 : 5, serviceRgb(record));
    return;
  }
  // An approved model, where the card has one, replaces the simple shapes below.
  if (appendCardModel(buffers, world, half, record.cardId, record, ground)) return;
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
    // The scene draws the trees with the woods; the small pictures on the cards keep the simple ones.
    const plant = (cx: number, cz: number, size: number, salt: number) =>
      plants?.push({ kind: salt % 2 ? 'broad' : 'slim', x: cx * world.cellMeters - half, y: ground, z: cz * world.cellMeters - half, size, seed: record.z0 * world.size + record.x0 + salt });
    if (plants && record.cardId === 'tree') {
      plant(midX, midZ, 1.1, 1);
      return;
    }
    // A green pad with a path across it and three trees: reads as open ground from any angle.
    box(buffers, half, x0, z0, x1, z1, ground, ground + 0.25, GRASS);
    box(buffers, half, x0, midZ - 0.35, x1, midZ + 0.35, ground + 0.25, ground + 0.32, PATH);
    const tree = (cx: number, cz: number, size: number) => {
      if (plants) return void plant(cx, cz, size * 0.75, Math.round(size * 10));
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

  const roofY = ground + height;
  const frontZ = z0;
  const card_ = record.cardId;
  // Each card gets its own silhouette, so the Services panel and the map tell them apart.
  if (record.serviceId === 'education') {
    box(buffers, half, x0, frontZ, x1, frontZ + d * 0.22, ground, ground + 0.1, WHITE);
    if (card_ === 'kindergarten') {
      // Three toy-bright blocks on the roof and a green play yard with a yellow slide.
      box(buffers, half, x0 + w * 0.12, midZ - 0.4, x0 + w * 0.12 + 0.8, midZ + 0.4, roofY, roofY + 0.9, RED);
      box(buffers, half, midX - 0.4, midZ - 0.4, midX + 0.4, midZ + 0.4, roofY, roofY + 1.3, YELLOW);
      box(buffers, half, x1 - w * 0.12 - 0.8, midZ - 0.4, x1 - w * 0.12, midZ + 0.4, roofY, roofY + 0.9, BLUE);
      box(buffers, half, x0 + 0.2, frontZ + 0.1, x1 - 0.2, frontZ + d * 0.22, ground + 0.1, ground + 0.16, GRASS);
      box(buffers, half, x1 - 0.9, frontZ + 0.2, x1 - 0.3, frontZ + 0.6, ground + 0.16, ground + 0.8, YELLOW);
    } else if (card_ === 'primarySchool') {
      box(buffers, half, midX - 0.45, midZ - 0.45, midX + 0.45, midZ + 0.45, roofY, roofY + 1.9, WHITE, ROOF);
    } else if (card_ === 'highSchool') {
      // Two lighter wings, a flagpole, and a running track in front.
      box(buffers, half, x0, z0, x0 + w * 0.22, z1, ground + height, ground + height + 0.5, BRICK);
      box(buffers, half, x1 - w * 0.22, z0, x1, z1, ground + height, ground + height + 0.5, BRICK);
      box(buffers, half, x1 - 0.5, frontZ + 0.2, x1 - 0.38, frontZ + 0.32, roofY, roofY + 3.4, WHITE);
      box(buffers, half, x0 + 0.3, frontZ + 0.1, x1 - 1.0, frontZ + d * 0.2, ground + 0.1, ground + 0.18, TRACK);
    } else if (card_ === 'library') {
      // A stone pediment on four white columns, with steps: reads as a classical reading hall.
      box(buffers, half, x0, frontZ - 0.14, x1, frontZ, ground, ground + 0.3, STONE);
      for (let i = 0; i < 4; i += 1) {
        const cx = x0 + 0.5 + (i * (w - 1)) / 3;
        box(buffers, half, cx - 0.14, frontZ - 0.14, cx + 0.14, frontZ - 0.05, ground + 0.3, ground + height, WHITE);
      }
      box(buffers, half, x0 - 0.1, frontZ - 0.14, x1 + 0.1, frontZ + 0.1, roofY, roofY + 0.6, STONE);
      box(buffers, half, midX - 0.8, frontZ - 0.14, midX + 0.8, frontZ + 0.2, roofY + 0.6, roofY + 1.1, STONE);
    } else if (card_ === 'university') {
      // A tall clock tower in the middle, a turret at each corner and a green quad.
      box(buffers, half, midX - 0.7, midZ - 0.7, midX + 0.7, midZ + 0.7, roofY, roofY + 4.6, BRICK, ROOF);
      box(buffers, half, midX - 0.72, midZ - 0.72, midX + 0.72, midZ - 0.66, roofY + 3.0, roofY + 3.9, WHITE);
      for (const [cx, cz] of [[x0 + 0.4, z0 + 0.4], [x1 - 0.4, z0 + 0.4], [x0 + 0.4, z1 - 0.4], [x1 - 0.4, z1 - 0.4]]) {
        box(buffers, half, cx - 0.3, cz - 0.3, cx + 0.3, cz + 0.3, roofY, roofY + 1.6, BRICK, ROOF);
      }
      box(buffers, half, x0 + 0.5, frontZ - 0.14, x1 - 0.5, frontZ, ground, ground + 0.1, GRASS);
    }
  } else if (record.serviceId === 'health') {
    box(buffers, half, midX - 0.9, midZ - 0.28, midX + 0.9, midZ + 0.28, roofY, roofY + 0.18, WHITE);
    box(buffers, half, midX - 0.28, midZ - 0.9, midX + 0.28, midZ + 0.9, roofY, roofY + 0.18, WHITE);
    if (card_ === 'medicalCentre') {
      // A red ambulance bay along the front.
      box(buffers, half, x0 + 0.4, frontZ - 0.14, x0 + 2.0, frontZ, ground, ground + 1.4, RED, WHITE);
    } else if (card_ === 'hospital') {
      // A second, taller wing and a blue helipad with its H.
      box(buffers, half, x0, z1 - d * 0.4, x0 + w * 0.4, z1, roofY, roofY + 2.2, WHITE, ROOF);
      box(buffers, half, x1 - 2.0, z1 - 2.0, x1 - 0.2, z1 - 0.2, roofY, roofY + 0.12, BLUE);
      box(buffers, half, x1 - 1.45, z1 - 1.35, x1 - 0.75, z1 - 0.85, roofY + 0.12, roofY + 0.2, WHITE);
    }
  } else if (record.serviceId === 'police') {
    box(buffers, half, x1 - 0.6, z0 + 0.3, x1 - 0.1, z0 + 0.8, roofY, roofY + 2.4, WHITE, BLUE);
    if (card_ !== 'policePost') {
      box(buffers, half, x0 + 0.3, frontZ - 0.14, x0 + 1.4, frontZ, ground, ground + 0.9, BLUE, WHITE);
    }
    if (card_ === 'policeHQ') {
      // Blue beacon lights along the roof edge and a wide flag mast.
      box(buffers, half, x0 + 0.3, z1 - 0.5, x0 + 0.8, z1 - 0.1, roofY, roofY + 0.5, BLUE);
      box(buffers, half, x1 - 0.8, z1 - 0.5, x1 - 0.3, z1 - 0.1, roofY, roofY + 0.5, BLUE);
      box(buffers, half, midX - 0.08, midZ - 0.08, midX + 0.08, midZ + 0.08, roofY, roofY + 3.6, WHITE);
    }
  } else if (record.serviceId === 'fire') {
    const doors = card_ === 'fireHQ' ? 3 : card_ === 'fireStation' ? 2 : 1;
    for (let i = 0; i < doors; i += 1) {
      const cx = x0 + ((i + 0.5) * w) / doors;
      box(buffers, half, cx - 0.7, z0 - 0.02, cx + 0.7, z0 + 0.05, ground + 0.1, ground + height * 0.7, RED);
    }
    if (card_ !== 'volunteerFireHouse') {
      box(buffers, half, x1 - 1.0, z1 - 1.0, x1, z1, roofY, roofY + 3.2, DARK, ROOF);
    }
    if (card_ === 'fireHQ') box(buffers, half, x0, z0, x1, z0 + 0.25, roofY, roofY + 0.4, RED);
  }
}

/** Every service building: one merged, vertex-coloured buffer. */
export function buildServiceMesh(world: TerrainWorld, motion?: MotionSink, plants?: Plant[]): MeshData {
  const buffers = emptyBuffers();
  buffers.motion = motion;
  const half = (world.size * world.cellMeters) / 2;
  for (const record of world.services) drawService(world, buffers, half, record, plants);
  return toMesh(buffers);
}

/** True when there is nothing to draw, so the scene can skip an empty rebuild. */
export function serviceMeshEmpty(world: TerrainWorld): boolean {
  return world.services.length === 0;
}

