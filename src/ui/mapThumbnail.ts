import { buildWorld } from '../engine/mapBuilder';
import { TERRAIN_TYPES, type TerrainWorld } from '../engine/world';
import { DEFAULT_STYLE_ID } from '../engine/wizard';

const TYPE_RGB = TERRAIN_TYPES.map((type) => {
  const value = parseInt(type.color.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
});

/**
 * A top-down "paper map" picture of a world: ground colours, hill shading
 * from the north-west and water by depth. Drawn by us at runtime.
 */
export function renderThumbnail(world: TerrainWorld, pixels = 160): string {
  const canvas = document.createElement('canvas');
  canvas.width = pixels;
  canvas.height = pixels;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const image = ctx.createImageData(pixels, pixels);
  const scale = world.size / pixels;
  for (let py = 0; py < pixels; py += 1) {
    for (let px = 0; px < pixels; px += 1) {
      const cx = Math.min(world.size - 1, Math.floor(px * scale));
      const cz = Math.min(world.size - 1, Math.floor(py * scale));
      const offset = (py * pixels + px) * 4;
      let [r, g, b] = TYPE_RGB[world.types[world.cellIndex(cx, cz)]] ?? TYPE_RGB[0];
      if (world.isWater(cx, cz)) {
        const depth = Math.min(1, (world.waterLevelAt(cx, cz) - world.cellHeight(cx, cz)) / 8);
        r = 92 - depth * 50;
        g = 168 - depth * 55;
        b = 190 - depth * 25;
      } else {
        const west = world.cellHeight(Math.max(0, cx - 1), cz);
        const north = world.cellHeight(cx, Math.max(0, cz - 1));
        const here = world.cellHeight(cx, cz);
        const shade = Math.max(0.7, Math.min(1.25, 1 + ((west - here) + (north - here)) * 0.06));
        r *= shade;
        g *= shade;
        b *= shade;
      }
      // Warm paper tint so all maps read as one family.
      image.data[offset] = Math.min(255, r * 0.92 + 20);
      image.data[offset + 1] = Math.min(255, g * 0.92 + 16);
      image.data[offset + 2] = Math.min(255, b * 0.92 + 8);
      image.data[offset + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas.toDataURL('image/png');
}

const cache = new Map<string, Promise<string>>();

/** Thumbnail of a map at its smallest size, generated once per session. */
export function mapThumbnail(mapId: string, size = 128): Promise<string> {
  const key = `${mapId}:${size}`;
  let pending = cache.get(key);
  if (!pending) {
    pending = buildWorld({
      mapId,
      size,
      cityName: mapId,
      styleId: DEFAULT_STYLE_ID,
      mode: 'sandbox',
      difficulty: 'casual',
      startYear: 1950,
    })
      .then((world) => renderThumbnail(world))
      .catch(() => '');
    cache.set(key, pending);
  }
  return pending;
}
