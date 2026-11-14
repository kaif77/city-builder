import manifest from '../data/americanModels.json';
import { checkModel, fitScale, lodCheck, needsQuarterTurn } from './modelFit';

describe('American Hometown model list', () => {
  it('starts with the three approved test buildings', () => {
    const ids = manifest.models.map((model) => model.id);
    expect(ids.slice(0, 3)).toEqual(['us-clapboard-home', 'us-corner-diner', 'us-water-tank']);
    for (const model of manifest.models.slice(0, 3)) expect(model.approved).toBe('2026-11-14');
  });

  it('keeps every entry complete and sensible', () => {
    for (const model of manifest.models) {
      expect(model.description.length, model.id).toBeLessThanOrEqual(400);
      expect(model.description).toMatch(/No text, no logos/);
      expect(model.description.toLowerCase()).not.toMatch(/cityrt|city rt/);
      expect(model.triangleBudget).toBeGreaterThanOrEqual(100);
      expect(model.triangleBudget).toBeLessThanOrEqual(15000);
      expect(model.footprint.w).toBeGreaterThan(0);
      expect(model.footprint.d).toBeGreaterThan(0);
      expect(model.variants.length).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('fitting a model to its lot', () => {
  it('scales a model down to fit inside a 2x2 lot with a margin', () => {
    const scale = fitScale({ x: 2, y: 3, z: 1 }, { w: 2, d: 2 }, 8);
    expect(2 * scale).toBeCloseTo(16 * 0.88);
    expect(1 * scale).toBeLessThan(16);
  });

  it('uses the tighter side for a long lot', () => {
    const scale = fitScale({ x: 1, y: 1, z: 1 }, { w: 2, d: 1 }, 8);
    expect(scale).toBeCloseTo(8 * 0.88);
  });

  it('turns a deep model a quarter on a wide lot, but not on a square lot', () => {
    expect(needsQuarterTurn({ x: 1, y: 1, z: 2 }, { w: 2, d: 1 })).toBe(true);
    expect(needsQuarterTurn({ x: 2, y: 1, z: 1 }, { w: 2, d: 1 })).toBe(false);
    expect(needsQuarterTurn({ x: 1, y: 1, z: 2 }, { w: 2, d: 2 })).toBe(false);
  });

  it('returns a neutral scale for an empty model', () => {
    expect(fitScale({ x: 0, y: 0, z: 0 }, { w: 1, d: 1 }, 8)).toBe(1);
  });
});

describe('quality-bar checks', () => {
  const good = {
    triangles: 4200,
    size: { x: 14, y: 9, z: 13 },
    textured: true,
    emissive: true,
    meshes: 3,
  };

  it('passes a textured, lit model inside budget and lot', () => {
    const results = checkModel(good, { w: 2, d: 2 }, 8, 5000);
    const byId = Object.fromEntries(results.map((item) => [item.id, item.pass]));
    expect(byId).toMatchObject({ triangles: true, footprint: true, textured: true, night: true });
  });

  it('fails a model over its triangle budget', () => {
    const result = checkModel({ ...good, triangles: 9000 }, { w: 2, d: 2 }, 8, 5000);
    expect(result.find((item) => item.id === 'triangles')?.pass).toBe(false);
  });

  it('fails a model that is too small for its lot or spills over it', () => {
    const tiny = checkModel({ ...good, size: { x: 3, y: 3, z: 3 } }, { w: 2, d: 2 }, 8, 5000);
    expect(tiny.find((item) => item.id === 'footprint')?.pass).toBe(false);
    const big = checkModel({ ...good, size: { x: 20, y: 3, z: 10 } }, { w: 2, d: 2 }, 8, 5000);
    expect(big.find((item) => item.id === 'footprint')?.pass).toBe(false);
  });

  it('passes 3 lighter-and-lighter detail levels and fails anything else', () => {
    expect(lodCheck([3000, 2000, 800]).pass).toBe(true);
    expect(lodCheck([3000, 3000, 800]).pass).toBe(false);
    expect(lodCheck([3000, 2000]).pass).toBe(false);
    expect(lodCheck([]).pass).toBe(false);
  });

  it('needs 2+ colour versions for homes and shops only', () => {
    const one = { ...good, variants: 1 };
    expect(checkModel({ ...one, category: 'housing' }, { w: 2, d: 2 }, 8, 5000).find((c) => c.id === 'variants')?.pass).toBe(false);
    expect(checkModel({ ...one, category: 'utilities' }, { w: 2, d: 2 }, 8, 5000).find((c) => c.id === 'variants')?.pass).toBe(true);
    expect(checkModel({ ...good, variants: 2, category: 'shops' }, { w: 2, d: 2 }, 8, 5000).find((c) => c.id === 'variants')?.pass).toBe(true);
  });

  it('flags missing textures and missing night glow', () => {
    const plain = checkModel({ ...good, textured: false, emissive: false }, { w: 2, d: 2 }, 8, 5000);
    expect(plain.find((item) => item.id === 'textured')?.pass).toBe(false);
    expect(plain.find((item) => item.id === 'night')?.pass).toBe(false);
  });
});
