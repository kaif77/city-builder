import { describe, expect, it } from 'vitest';
import {
  GRAPHICS_PLANS,
  detectPreset,
  detectQuality,
  isGraphicsPreset,
  presetFromQuality,
  resolvePreset,
} from './quality';

function fakeGl(name: string) {
  return {
    RENDERER: 1,
    getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 2 }),
    getParameter: () => name,
  } as unknown as WebGLRenderingContext;
}

describe('graphics quality', () => {
  it('software renderers get low quality (no shadows)', () => {
    expect(detectQuality(fakeGl('Google SwiftShader'))).toBe('low');
    expect(detectQuality(fakeGl('llvmpipe (LLVM 15)'))).toBe('low');
    expect(detectQuality(null)).toBe('low');
  });

  it('a real graphics card gets high quality', () => {
    expect(detectQuality(fakeGl('ANGLE (Apple, Apple M2, OpenGL 4.1)'))).toBe('high');
  });

  it('phones get low quality; a URL flag overrides', () => {
    expect(detectQuality(fakeGl('Adreno 640'), { coarsePointer: true, width: 390 })).toBe('low');
    expect(detectQuality(fakeGl('Google SwiftShader'), { search: '?quality=high' })).toBe('high');
    expect(detectQuality(fakeGl('Apple M2'), { search: '?quality=low' })).toBe('low');
  });
});

describe('graphics presets (graphics-settings.md §2, §19)', () => {
  it('three presets, each turning on more than the last', () => {
    expect(GRAPHICS_PLANS.low.shadows).toBe(false);
    expect(GRAPHICS_PLANS.medium.shadows).toBe(true);
    expect(GRAPHICS_PLANS.high.shadows).toBe(true);
    expect(GRAPHICS_PLANS.low.pixelRatioCap).toBe(1);
    expect(GRAPHICS_PLANS.medium.pixelRatioCap).toBeGreaterThan(GRAPHICS_PLANS.low.pixelRatioCap);
    expect(GRAPHICS_PLANS.high.pixelRatioCap).toBe(2);
    expect(GRAPHICS_PLANS.low.shadowMapSize).toBeLessThan(GRAPHICS_PLANS.high.shadowMapSize);
    expect(GRAPHICS_PLANS.low.roadDetail).toBe('low');
    expect(GRAPHICS_PLANS.high.roadDetail).toBe('high');
  });

  it('recognises only the three presets', () => {
    expect(isGraphicsPreset('medium')).toBe(true);
    expect(isGraphicsPreset('ultra')).toBe(false);
    expect(isGraphicsPreset(null)).toBe(false);
  });

  it('maps the old two-way switch onto low and high', () => {
    expect(presetFromQuality('low')).toBe('low');
    expect(presetFromQuality('high')).toBe('high');
  });

  it('the saved choice wins over the device, and a ?quality= flag wins over both', () => {
    expect(resolvePreset('medium', 'low', '')).toBe('medium');
    expect(resolvePreset(null, 'high', '')).toBe('high');
    expect(resolvePreset('high', 'high', '?quality=low')).toBe('low');
    expect(resolvePreset('low', 'low', '?quality=high')).toBe('high');
    expect(resolvePreset('medium', 'high', '?quality=ultra')).toBe('medium');
  });

  it('the first launch picks from the capability check', () => {
    expect(detectPreset({ gl: fakeGl('Google SwiftShader') })).toBe('low');
    expect(detectPreset({ gl: fakeGl('ANGLE (Apple, Apple M2)') })).toBe('high');
    expect(detectPreset({ gl: null })).toBe('low');
    expect(detectPreset({ gl: fakeGl('Adreno 640'), coarsePointer: true, width: 390 })).toBe('low');
    expect(detectPreset({ gl: fakeGl('SwiftShader'), search: '?quality=high' })).toBe('high');
  });
});
