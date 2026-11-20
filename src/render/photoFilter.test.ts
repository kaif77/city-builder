import { describe, expect, it } from 'vitest';
import {
  PHOTO_CAMERA_SPEEDS,
  PHOTO_FILTERS,
  applyFilter,
  captureScale,
  filterCss,
  photoFilename,
  photoFilter,
  tintLayer,
  vignetteLayer,
} from './photoFilter';

function frame(width: number, height: number, rgba: [number, number, number, number]): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = rgba[0];
    pixels[i + 1] = rgba[1];
    pixels[i + 2] = rgba[2];
    pixels[i + 3] = rgba[3];
  }
  return pixels;
}

function pixel(pixels: Uint8ClampedArray, width: number, x: number, y: number): number[] {
  const i = (y * width + x) * 4;
  return [pixels[i], pixels[i + 1], pixels[i + 2]];
}

describe('the photo filters (photo-mode.md §19)', () => {
  it('has the five filters the spec names, plus Normal, each with its own numbers', () => {
    expect(PHOTO_FILTERS.map((filter) => filter.id)).toEqual(['normal', 'warm', 'cool', 'film', 'mono', 'tilt']);
    expect(new Set(PHOTO_FILTERS.map((filter) => JSON.stringify(filter))).size).toBe(PHOTO_FILTERS.length);
    expect(PHOTO_CAMERA_SPEEDS).toEqual([1, 0.5, 0.25, 0.1]);
  });

  it('falls back to Normal for an unknown id', () => {
    expect(photoFilter('sepia').id).toBe('normal');
    expect(photoFilter('film').id).toBe('film');
  });

  it('gives the live canvas only the CSS it can do, and the rest as overlays', () => {
    expect(filterCss(photoFilter('normal'))).toBe('none');
    expect(filterCss(photoFilter('mono'))).toBe('saturate(0)');
    expect(tintLayer(photoFilter('normal'))).toBeNull();
    expect(tintLayer(photoFilter('warm'))).toBe('rgba(255, 166, 92, 0.18)');
    expect(vignetteLayer(photoFilter('warm'))).toBeNull();
    expect(vignetteLayer(photoFilter('film'))).toMatch(/^radial-gradient/);
    expect(vignetteLayer(photoFilter('film'))).toContain('0.36');
  });

  it('Mono takes the colour out of every pixel and leaves the alpha alone', () => {
    const pixels = frame(2, 2, [200, 100, 50, 255]);
    applyFilter(pixels, 2, 2, photoFilter('mono'));
    const [r, g, b] = pixel(pixels, 2, 1, 1);
    expect(r).toBe(g);
    expect(g).toBe(b);
    // Luma of 200/100/50 is about 124; a 2×2 frame has no middle pixel, so Mono's light vignette
    // takes every corner down by its 8 %.
    expect(r).toBeCloseTo(124 * 0.92, 0);
    expect(pixels[3]).toBe(255);
  });

  it('Warm pushes red further than blue, Cool does the opposite', () => {
    const warm = frame(1, 1, [120, 120, 120, 255]);
    applyFilter(warm, 1, 1, photoFilter('warm'));
    const [wr, , wb] = pixel(warm, 1, 0, 0);
    expect(wr).toBeGreaterThan(wb);

    const cool = frame(1, 1, [120, 120, 120, 255]);
    applyFilter(cool, 1, 1, photoFilter('cool'));
    const [cr, , cb] = pixel(cool, 1, 0, 0);
    expect(cb).toBeGreaterThan(cr);
  });

  it('the vignette darkens the corner more than the middle, and Normal changes nothing', () => {
    const pixels = frame(3, 3, [180, 180, 180, 255]);
    applyFilter(pixels, 3, 3, photoFilter('film'));
    const middle = pixel(pixels, 3, 1, 1)[0];
    const corner = pixel(pixels, 3, 0, 0)[0];
    expect(corner).toBeLessThan(middle);

    const untouched = frame(2, 2, [180, 90, 40, 255]);
    applyFilter(untouched, 2, 2, photoFilter('normal'));
    expect(Array.from(untouched)).toEqual(Array.from(frame(2, 2, [180, 90, 40, 255])));
  });

  it('grain is a fixed pattern, so the same frame always saves the same picture', () => {
    const first = frame(4, 4, [128, 128, 128, 255]);
    const second = frame(4, 4, [128, 128, 128, 255]);
    applyFilter(first, 4, 4, photoFilter('film'));
    applyFilter(second, 4, 4, photoFilter('film'));
    expect(Array.from(first)).toEqual(Array.from(second));
    expect(pixel(first, 4, 0, 0)).not.toEqual(pixel(first, 4, 3, 2));
  });

  it('saves at 2× on a desktop and 1× on a phone', () => {
    expect(captureScale(false)).toBe(2);
    expect(captureScale(true)).toBe(1);
  });

  it('names the file after the city and the moment, without path characters', () => {
    expect(photoFilename('River/Bend: 1', 12, 14 * 60 + 30)).toBe('RiverBend 1 day 12 14-30.png');
    expect(photoFilename('   ', 3, 5)).toBe('Terra Nova day 3 00-05.png');
  });
});
