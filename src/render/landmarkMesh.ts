import { landmarkCard, type LandmarkRecord } from '../engine/landmarks';
import { CELL_METERS, type TerrainWorld } from '../engine/world';
import type { MeshData } from './terrainMesh';
import { appendCardModel } from './cardModel';
import { BUILDERS, notBegun, projectStage } from '../engine/builders';
import { box, drawSite, drawWaiting, emptyBuffers, rgbOf, toMesh, type Buffers, type Rgb } from './utilityMesh';

/**
 * Phase 13B art: the five landmarks. Each card draws its approved American Hometown model
 * (`cardModels.json`); the shapes below are the fallback. Every shape is our own simple geometry,
 * merged into one buffer like the service buildings, and chosen from the card's `form`.
 */

const STONE = rgbOf('#b9b4a8');
const PALE = rgbOf('#e2ddd0');
const BRICK = rgbOf('#9a5b45');
const ROOF = rgbOf('#6f665a');
const GLASS = rgbOf('#4a6d86');
const GRASS = rgbOf('#5f8a45');
const NIGHT_GLOW = rgbOf('#e5c05a');
const METAL = rgbOf('#8d8f93');

/** A big project: its own walls, as high as the work has come, inside a scaffold. */
function drawProject(world: TerrainWorld, buffers: Buffers, half: number, record: LandmarkRecord, stage: number) {
  const ground = world.cellHeight(record.x0, record.z0);
  if (notBegun(world, record.id)) return drawWaiting(buffers, half, record, ground);
  const whole = emptyBuffers();
  drawLandmark(world, whole, half, { ...record, left: undefined, by: undefined });
  let top = ground + 1;
  for (let at = 1; at < whole.positions.length; at += 3) top = Math.max(top, whole.positions[at]);
  const share = stage / BUILDERS.project.stages;
  const cut = ground + (top - ground) * share + 0.25;
  const from = buffers.positions.length / 3;
  for (let at = 0; at < whole.positions.length; at += 1) buffers.positions.push(at % 3 === 1 ? Math.min(cut, whole.positions[at]) : whole.positions[at]);
  for (const value of whole.normals) buffers.normals.push(value);
  for (const value of whole.colors) buffers.colors.push(value);
  for (const index of whole.indices) buffers.indices.push(index + from);
  drawSite(buffers, half, record, ground, 0, Math.min(top - ground, (top - ground) * share + 3), STONE);
}

/** The plaque with the builders' names stands at the corner of what they built. */
function drawPlaque(world: TerrainWorld, buffers: Buffers, half: number, record: LandmarkRecord) {
  const ground = world.cellHeight(record.x1, record.z1);
  const x = record.x1 + 0.8;
  const z = record.z1 + 0.86;
  box(buffers, half, x, z, x + 0.14, z + 0.08, ground, ground + 1.1, STONE);
  box(buffers, half, x + 0.01, z + 0.08, x + 0.13, z + 0.09, ground + 0.45, ground + 1, NIGHT_GLOW);
}

function drawLandmark(world: TerrainWorld, buffers: Buffers, half: number, record: LandmarkRecord) {
  const card = landmarkCard(record.cardId);
  if (!card) return;
  const stage = projectStage(record);
  if (stage !== null) return drawProject(world, buffers, half, record, stage);
  if (record.by && record.by.length > 0) drawPlaque(world, buffers, half, record);
  const ground = world.cellHeight(record.x0, record.z0);
  // The approved model, where the card has one, replaces the simple shapes below (kept as fallback).
  if (appendCardModel(buffers, world, half, record.cardId, record, ground)) return;
  const pad = 0.18;
  const x0 = record.x0 + pad;
  const z0 = record.z0 + pad;
  const x1 = record.x1 + 1 - pad;
  const z1 = record.z1 + 1 - pad;
  const midX = (x0 + x1) / 2;
  const midZ = (z0 + z1) / 2;
  const w = x1 - x0;
  const d = z1 - z0;

  if (card.form === 'monument') {
    // A lawn, a stepped plinth and a fluted column with a small cap: reads as stone at any zoom.
    box(buffers, half, x0, z0, x1, z1, ground, ground + 0.12, GRASS);
    box(buffers, half, midX - 0.75, midZ - 0.75, midX + 0.75, midZ + 0.75, ground + 0.12, ground + 0.7, STONE);
    box(buffers, half, midX - 0.5, midZ - 0.5, midX + 0.5, midZ + 0.5, ground + 0.7, ground + 1.2, STONE, PALE);
    box(buffers, half, midX - 0.22, midZ - 0.22, midX + 0.22, midZ + 0.22, ground + 1.2, ground + 7.4, PALE);
    box(buffers, half, midX - 0.4, midZ - 0.4, midX + 0.4, midZ + 0.4, ground + 7.4, ground + 7.9, STONE);
    return;
  }

  if (card.form === 'courthouse') {
    // Brick body, white cornice, a drum and a white dome with a clock face on the front.
    box(buffers, half, x0, z0, x1, z1, ground, ground + 5.4, BRICK, ROOF);
    box(buffers, half, x0 - 0.08, z0 - 0.08, x1 + 0.08, z1 + 0.08, ground + 5.4, ground + 5.9, PALE);
    box(buffers, half, midX - 1.1, midZ - 1.1, midX + 1.1, midZ + 1.1, ground + 5.9, ground + 7.2, PALE);
    box(buffers, half, midX - 0.75, midZ - 0.75, midX + 0.75, midZ + 0.75, ground + 7.2, ground + 8.6, PALE, STONE);
    box(buffers, half, midX - 0.6, midZ - 0.78, midX + 0.6, midZ - 0.72, ground + 6.4, ground + 7.0, NIGHT_GLOW);
    box(buffers, half, x0 + 0.4, z0 - 0.16, x1 - 0.4, z0, ground, ground + 0.5, STONE);
    return;
  }

  if (card.form === 'depot') {
    // A long station hall, a platform canopy on posts and a freight shed at one end.
    box(buffers, half, x0, z0 + d * 0.35, x0 + w * 0.66, z1, ground, ground + 4.2, BRICK, ROOF);
    box(buffers, half, x0 + w * 0.66, z0, x1, z1, ground, ground + 3.2, STONE, ROOF);
    box(buffers, half, x0, z0 - 0.05, x1, z0 + d * 0.3, ground + 3.6, ground + 3.9, ROOF);
    for (const at of [0.15, 0.45, 0.75]) {
      const cx = x0 + w * at;
      box(buffers, half, cx - 0.08, z0 + d * 0.3 - 0.1, cx + 0.08, z0 + d * 0.3, ground, ground + 3.6, METAL);
    }
    box(buffers, half, x0 + w * 0.1, z0 + d * 0.4, x0 + w * 0.2, z0 + d * 0.5, ground + 4.2, ground + 4.9, PALE);
    return;
  }

  if (card.form === 'theater') {
    // A tall front with a lit marquee band, a canopy and a rooftop sign board (no lettering).
    box(buffers, half, x0, z0, x1, z1, ground, ground + 6.4, BRICK, ROOF);
    box(buffers, half, x0 - 0.06, z0 - 0.06, x1 + 0.06, z0 + 0.06, ground + 4.2, ground + 5.2, NIGHT_GLOW);
    box(buffers, half, x0 + 0.3, z0 - 0.7, x1 - 0.3, z0, ground + 3.2, ground + 3.5, PALE);
    box(buffers, half, x0 + 0.2, z0 + 0.06, x1 - 0.2, z0 + 0.1, ground + 0.4, ground + 3.0, GLASS);
    box(buffers, half, midX - 0.5, midZ - 0.5, midX + 0.5, midZ + 0.5, ground + 6.4, ground + 8.2, NIGHT_GLOW);
    return;
  }

  // stadium: a green field ringed by four wooden stands, with four floodlight masts.
  box(buffers, half, x0, z0, x1, z1, ground, ground + 0.25, GRASS);
  box(buffers, half, x0 + w * 0.2, z0 + d * 0.2, x1 - w * 0.2, z1 - d * 0.2, ground + 0.25, ground + 0.32, rgbOf('#7a5a3a'));
  const stand = (sx0: number, sz0: number, sx1: number, sz1: number, tall: number) => {
    box(buffers, half, sx0, sz0, sx1, sz1, ground, ground + tall, rgbOf('#a4713a'), ROOF);
  };
  stand(x0, z0, x1, z0 + d * 0.16, 2.4);
  stand(x0, z1 - d * 0.16, x1, z1, 2.4);
  stand(x0, z0 + d * 0.16, x0 + w * 0.12, z1 - d * 0.16, 1.8);
  stand(x1 - w * 0.12, z0 + d * 0.16, x1, z1 - d * 0.16, 1.8);
  for (const [cx, cz] of [
    [x0 + 0.3, z0 + 0.3],
    [x1 - 0.3, z0 + 0.3],
    [x0 + 0.3, z1 - 0.3],
    [x1 - 0.3, z1 - 0.3],
  ]) {
    box(buffers, half, cx - 0.08, cz - 0.08, cx + 0.08, cz + 0.08, ground + 2.4, ground + 11, METAL);
    box(buffers, half, cx - 0.35, cz - 0.2, cx + 0.35, cz + 0.2, ground + 11, ground + 11.6, NIGHT_GLOW);
  }
}

/** Every built landmark: one merged, vertex-coloured buffer. */
export function buildLandmarkMesh(world: TerrainWorld): MeshData {
  const buffers = emptyBuffers();
  const half = (world.size * CELL_METERS) / 2;
  for (const record of world.landmarks) drawLandmark(world, buffers, half, record);
  return toMesh(buffers);
}

export function landmarkMeshEmpty(world: TerrainWorld): boolean {
  return world.landmarks.length === 0;
}

export type { Rgb };
