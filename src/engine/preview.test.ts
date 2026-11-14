import { describe, expect, it } from 'vitest';
import { DemoWorld } from './demoWorld';
import { previewForTool } from './preview';

describe('placement hover preview', () => {
  const world = new DemoWorld(24);

  it('shows green on an empty buildable tile for every build tool', () => {
    for (const tool of ['roads', 'housing', 'zones', 'utilities', 'bulldoze']) {
      if (tool === 'bulldoze') continue;
      const result = previewForTool(tool, { x: 2, z: 2 }, world);
      expect(result.allowed).toBe(true);
      expect(result.reasonKey).toBeNull();
      expect(result.tiles).toEqual([{ x: 2, z: 2 }]);
    }
  });

  it('snaps to the tile under the pointer', () => {
    const result = previewForTool('housing', { x: 9, z: 4 }, world);
    expect(result.tiles).toEqual([{ x: 9, z: 4 }]);
  });

  it('shows red with a reason over water', () => {
    const result = previewForTool('roads', { x: 17, z: 3 }, world);
    expect(result.allowed).toBe(false);
    expect(result.reasonKey).toBe('msg.place.water');
  });

  it('shows red with a blocker name over a building', () => {
    const result = previewForTool('housing', { x: 6, z: 6 }, world);
    expect(result.allowed).toBe(false);
    expect(result.reasonKey).toBe('msg.place.blocked');
    expect(result.reasonVars?.name).toBe('demo.cottage');
  });

  it('shows red outside the map', () => {
    expect(previewForTool('roads', { x: -1, z: 3 }, world).reasonKey).toBe('msg.place.outOfBounds');
    expect(previewForTool('roads', null, world).reasonKey).toBe('msg.place.offMap');
  });

  it('bulldoze is green over a removable building', () => {
    const result = previewForTool('bulldoze', { x: 8, z: 6 }, world);
    expect(result.allowed).toBe(true);
    expect(result.targetNameKey).toBe('demo.cottage');
  });

  it('bulldoze is red over an empty tile', () => {
    const result = previewForTool('bulldoze', { x: 3, z: 3 }, world);
    expect(result.allowed).toBe(false);
    expect(result.reasonKey).toBe('msg.bulldoze.nothing');
  });

  it('bulldoze is red on a heritage-protected building', () => {
    const result = previewForTool('bulldoze', { x: 6, z: 9 }, world);
    expect(result.allowed).toBe(false);
    expect(result.reasonKey).toBe('msg.place.protected');
    expect(result.reasonVars?.name).toBe('demo.rowhouse');
  });
});
