import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import balance from '../data/balance.json';
import { TERRAIN_TYPES } from '../engine/world';
import { GRAPHICS_PLANS } from './quality';
import { contrastCurve, cornerShare, createSceneLook, installCurve } from './sceneLook';

const { corners } = balance.light.look;

describe('the look of the finished picture', () => {
  it('makes dark darker and light lighter, and leaves black, middle grey and white alone', () => {
    for (const same of [0, 0.5, 1]) expect(contrastCurve(same)).toBeCloseTo(same, 6);
    expect(contrastCurve(0.25)).toBeLessThan(0.25);
    expect(contrastCurve(0.75)).toBeGreaterThan(0.75);
    // At night none of it applies, so the map stays readable.
    expect(contrastCurve(0.25, 0)).toBe(0.25);
    let before = -1;
    for (let v = 0; v <= 1; v += 0.05) {
      expect(contrastCurve(v)).toBeGreaterThan(before);
      before = contrastCurve(v);
    }
  });

  it('finds its slot in the 3D library, also when asked twice', () => {
    expect(installCurve()).toBe(true);
    expect(installCurve()).toBe(true);
    expect(THREE.ShaderChunk.tonemapping_pars_fragment.match(/vec3 CustomToneMapping/g)).toHaveLength(1);
  });

  it('fades the corner shade out with the distance', () => {
    expect(cornerShare(0)).toBe(1);
    expect(cornerShare(corners.fadeFrom)).toBe(1);
    expect(cornerShare((corners.fadeFrom + corners.fadeTo) / 2)).toBeCloseTo(0.5, 6);
    expect(cornerShare(corners.fadeTo)).toBe(0);
    expect(cornerShare(corners.fadeTo * 3)).toBe(0);
  });

  it('shades corners on High only', () => {
    expect(GRAPHICS_PLANS.high.cornerShade).toBe(true);
    expect(GRAPHICS_PLANS.medium.cornerShade).toBe(false);
    expect(GRAPHICS_PLANS.low.cornerShade).toBe(false);
  });

  it('draws once, straight to the canvas, when corners are not shaded', () => {
    const drawn: unknown[] = [];
    const renderer = { toneMapping: THREE.NoToneMapping, render: (what: unknown) => drawn.push(what) };
    const scene = new THREE.Scene();
    const look = createSceneLook(renderer as unknown as THREE.WebGLRenderer, scene, new THREE.PerspectiveCamera(), false, []);
    look.render(100);
    expect(drawn).toEqual([scene]);
    expect(renderer.toneMapping).toBe(THREE.CustomToneMapping);
  });
});

describe('calm ground', () => {
  const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  const ground = (id: string) => {
    const type = TERRAIN_TYPES.find((item) => item.id === id)!;
    return channels(type.ground ?? type.color);
  };

  it('keeps farmland and clay close to the grass, yet not the same', () => {
    const grass = ground('grass');
    for (const id of ['farmland', 'clay']) {
      const apart = Math.max(...ground(id).map((value, i) => Math.abs(value - grass[i])));
      expect(apart).toBeGreaterThan(8);
      expect(apart).toBeLessThan(32);
      // Green leads: no more orange patches.
      expect(ground(id)[1]).toBeGreaterThanOrEqual(ground(id)[0]);
    }
  });

  it('leaves the swatches of the lists as they were', () => {
    expect(TERRAIN_TYPES.find((type) => type.id === 'farmland')!.color).toBe('#b6a25a');
  });
});
