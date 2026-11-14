import { describe, expect, it } from 'vitest';
import { detectQuality } from './quality';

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
