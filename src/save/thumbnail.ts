import savesConfig from '../data/saves.json';
import { TERRAIN_TYPES, type TerrainWorld } from '../engine/world';

/**
 * The album card's picture (saves.md §16): a flat top-down map of the city's ground, drawn when it
 * is saved. It is our own drawing — ground colours, water, roads, buildings and trees, no text — and
 * it is cheap: one small canvas, one pixel a cell, scaled to 256 × 160.
 */
export function renderThumbnail(world: TerrainWorld): string {
  const width = savesConfig.thumbnail.width;
  const height = savesConfig.thumbnail.height;
  if (typeof document === 'undefined') return '';
  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    const image = ctx.createImageData(width, height);
    const typeColours = TERRAIN_TYPES.map((type) => hexToRgb(type.color));
    const water = { r: 62, g: 116, b: 158 };
    const road = { r: 92, g: 92, b: 96 };
    const building = { r: 176, g: 158, b: 128 };
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const gx = Math.min(world.size - 1, Math.floor((x / width) * world.size));
        const gz = Math.min(world.size - 1, Math.floor((y / height) * world.size));
        const cell = gz * world.size + gx;
        const offset = (y * width + x) * 4;
        let colour = typeColours[world.types[cell]] ?? typeColours[0];
        if (Number.isFinite(world.waterLevels[cell])) colour = water;
        else if (world.roadCells.has(cell)) colour = road;
        else if (world.buildingCells.has(cell)) colour = building;
        image.data[offset] = colour.r;
        image.data[offset + 1] = colour.g;
        image.data[offset + 2] = colour.b;
        image.data[offset + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.split('').map((part) => part + part).join('') : value;
  const number = Number.parseInt(full.slice(0, 6), 16);
  if (!Number.isFinite(number)) return { r: 120, g: 150, b: 110 };
  return { r: (number >> 16) & 255, g: (number >> 8) & 255, b: number & 255 };
}

/** The cells the thumbnail draws: a test can count them without a canvas. */
export function thumbnailCells(world: TerrainWorld): number {
  return world.size * world.size;
}
