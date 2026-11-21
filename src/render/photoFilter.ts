import photoData from '../data/photo.json';

/**
 * Photo mode's five filters (photo-mode.md §19, owner answer 2026-11-19: no LUT files, the filter is
 * a canvas tint). One record per filter in `photo.json`; the same values drive the live view (a CSS
 * overlay over the canvas) and the saved PNG (a pixel pass), so what a player sees is what they get.
 */
export type PhotoFilterId = 'normal' | 'warm' | 'cool' | 'film' | 'mono' | 'tilt';

export interface PhotoFilter {
  id: PhotoFilterId;
  /** Colour blended over the frame: r, g, b and how much of it (0–1). */
  tint: [number, number, number, number];
  /** 1 keeps the colours, 0 is black and white. */
  saturation: number;
  /** How dark the corners get, 0–1. */
  vignette: number;
  /** Film grain strength, 0–1. */
  grain: number;
  /** Tilt-shift band blur strength, 0–1. */
  blur: number;
}

export const PHOTO_FILTERS = photoData.filters as PhotoFilter[];
export const PHOTO_CAMERA_SPEEDS = photoData.cameraSpeeds;
export const PHOTO_EXPORT_SCALE = photoData.exportScaleDesktop;
export const PHOTO_TIME_STEP = photoData.timeStepMinutes;
export const PHOTO_FLASH_MS = photoData.flashMs;

export function photoFilter(id: string): PhotoFilter {
  return PHOTO_FILTERS.find((filter) => filter.id === id) ?? PHOTO_FILTERS[0];
}

/** The CSS filter for the live canvas: only the parts CSS can do, the rest is an overlay. */
export function filterCss(filter: PhotoFilter): string {
  return filter.saturation === 1 ? 'none' : `saturate(${filter.saturation})`;
}

/** The tint laid over the canvas, or null when the filter has none. */
export function tintLayer(filter: PhotoFilter): string | null {
  const [r, g, b, a] = filter.tint;
  return a > 0 ? `rgba(${r}, ${g}, ${b}, ${a})` : null;
}

/** The vignette as a radial gradient, or null when the filter has none. */
export function vignetteLayer(filter: PhotoFilter): string | null {
  if (filter.vignette <= 0) return null;
  const edge = Math.round(filter.vignette * 100);
  return `radial-gradient(ellipse at center, rgba(0, 0, 0, 0) 45%, rgba(0, 0, 0, ${(edge / 100).toFixed(2)}) 100%)`;
}

/** 2× only on a desktop pointer; a phone saves at 1× (photo-mode.md §2). */
export function captureScale(coarsePointer: boolean): number {
  return coarsePointer ? 1 : PHOTO_EXPORT_SCALE;
}

function clampByte(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : value;
}

/**
 * Grain is a hash of the pixel position, not `Math.random`, so the same frame always saves the
 * same grain (and a test can predict it).
 */
function grainAt(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return (n - Math.floor(n)) * 2 - 1;
}

/**
 * Paint one filter over a captured frame in place: tint, saturation, vignette and grain. Pure, so
 * the rules are tested without a browser canvas; the caller owns the pixels.
 */
export function applyFilter(pixels: Uint8ClampedArray, width: number, height: number, filter: PhotoFilter): void {
  const [tr, tg, tb, ta] = filter.tint;
  const k = filter.saturation;
  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  const maxDistance = Math.hypot(cx, cy) || 1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      let r = pixels[i];
      let g = pixels[i + 1];
      let b = pixels[i + 2];
      if (k !== 1) {
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        r = luma + (r - luma) * k;
        g = luma + (g - luma) * k;
        b = luma + (b - luma) * k;
      }
      if (ta > 0) {
        r = r * (1 - ta) + tr * ta;
        g = g * (1 - ta) + tg * ta;
        b = b * (1 - ta) + tb * ta;
      }
      if (filter.vignette > 0) {
        const distance = Math.hypot(x - cx, y - cy) / maxDistance;
        const shade = 1 - filter.vignette * distance * distance;
        r *= shade;
        g *= shade;
        b *= shade;
      }
      if (filter.grain > 0) {
        const noise = grainAt(x, y) * 255 * filter.grain;
        r += noise;
        g += noise;
        b += noise;
      }
      pixels[i] = clampByte(r);
      pixels[i + 1] = clampByte(g);
      pixels[i + 2] = clampByte(b);
    }
  }
}

/**
 * Tilt-shift (photo-mode.md §19): the top and bottom bands of the picture are replaced by a blurred
 * copy, which leaves a sharp strip across the middle. A 2D blur, not a depth-of-field pass.
 */
export function tiltShiftBlur(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  strength: number,
): void {
  const band = Math.round(height * 0.24 * strength);
  if (band <= 0) return;
  const blurred = document.createElement('canvas');
  blurred.width = width;
  blurred.height = height;
  const blurContext = blurred.getContext('2d');
  if (!blurContext) return;
  blurContext.filter = `blur(${Math.max(2, height * 0.012 * strength).toFixed(1)}px)`;
  blurContext.drawImage(context.canvas, 0, 0);
  context.save();
  context.drawImage(blurred, 0, 0, width, band, 0, 0, width, band);
  context.drawImage(blurred, 0, height - band, width, band, 0, height - band, width, band);
  context.restore();
}

/** `Terra Nova 2026-11-20 14-30.png` — the city name and the moment, so saves do not collide. */
export function photoFilename(cityName: string, day: number, minute: number): string {
  const hours = Math.floor(minute / 60) % 24;
  const minutes = Math.floor(minute) % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  const safe = cityName.trim().replace(/[\\/:*?"<>|]+/g, '').slice(0, 40) || 'Terra Nova';
  return `${safe} day ${day} ${pad(hours)}-${pad(minutes)}.png`;
}
