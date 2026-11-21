import { describe, expect, it } from 'vitest';
import { previewFrame } from './previewFrame';

describe('the grid drawn around a road hover marker (owner report 2026-11-16)', () => {
  it('puts a one-cell road in the middle of a 3 x 3', () => {
    expect(previewFrame([{ x: 10, z: 7 }], 64)).toEqual({ x0: 9, z0: 6, x1: 12, z1: 9 });
  });

  it('puts a two-cell-wide road in the middle of a 4 x 4', () => {
    const tiles = [
      { x: 16, z: 10 },
      { x: 17, z: 10 },
      { x: 16, z: 11 },
      { x: 17, z: 11 },
    ];
    const frame = previewFrame(tiles, 64);
    // One cell of margin on every side, so the green block is centred in the frame.
    expect(frame).toEqual({ x0: 15, z0: 9, x1: 19, z1: 13 });
    const centreX = (frame!.x0 + frame!.x1) / 2;
    const centreZ = (frame!.z0 + frame!.z1) / 2;
    expect(centreX).toBe(17);
    expect(centreZ).toBe(11);
  });

  it('is symmetric about the block wherever the block sits', () => {
    const block = (x: number, z: number) => [
      { x, z },
      { x: x + 1, z },
      { x, z: z + 1 },
      { x: x + 1, z: z + 1 },
    ];
    for (const [x, z] of [
      [16, 10],
      [30, 24],
      [3, 5],
    ]) {
      const frame = previewFrame(block(x, z), 64)!;
      // The block's centre is a cell corner; the frame's centre must be that same corner.
      expect((frame.x0 + frame.x1) / 2).toBe(x + 1);
      expect((frame.z0 + frame.z1) / 2).toBe(z + 1);
    }
  });

  it('keeps the frame on the map at the edge, without flipping it', () => {
    expect(previewFrame([{ x: 0, z: 0 }], 32)).toEqual({ x0: 0, z0: 0, x1: 2, z1: 2 });
    expect(previewFrame([{ x: 31, z: 31 }], 32)).toEqual({ x0: 30, z0: 30, x1: 32, z1: 32 });
  });

  it('draws nothing when there is no footprint', () => {
    expect(previewFrame([], 32)).toBeNull();
  });
});
