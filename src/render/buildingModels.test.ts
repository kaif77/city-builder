import { beforeEach, describe, expect, it } from 'vitest';
import manifest from '../data/americanModels.json';
import { CommandBus } from '../engine/commands';
import { placeCommand, planPlacement } from '../engine/placed';
import { PLACED_CARDS, modelForCard, placedCard } from '../engine/placedBuildings';
import { CELL_METERS, type TerrainWorld } from '../engine/world';
import { americanModels } from '../models/american';
import { flatWorld } from '../test/worlds';
import { buildBuildingMesh } from './buildingMesh';
import { appendBakedGlow, bakeCount, bakedModel, modelFootprint, resetModelBakeCache } from './buildingModels';
import { emptyGlow, houseWindow, seedOf } from './nightLights';

/**
 * P-3.7: one approved American Hometown model per placed card, at the card's default size.
 *
 * The map in `placedBuildings.json` must be complete and point only at approved models; a model is
 * built once and baked into the merged, vertex-coloured building buffer; a building that has been
 * stretched or re-floored keeps the parametric shape. `src/models/**` is read-only throughout.
 */

const OPTIONS = { mode: 'classic' as const, money: 100_000, residents: 5_000 };
const cottage = placedCard('cottage')!;
const triangleCount = (mesh: ReturnType<typeof buildBuildingMesh>) => mesh.indices.length / 3;

function streetWorld(): TerrainWorld {
  const world = flatWorld();
  for (let x = 8; x <= 20; x += 1) world.addRoadCell(x, 9);
  return world;
}

/** Place a building on the street and finish it, so the mesh draws walls rather than a scaffold. */
function placedAt(to: { x: number; z: number }, floors: number, front: 'N' | 'S' | 'E' | 'W' | null = null): TerrainWorld {
  const world = streetWorld();
  const plan = planPlacement(world, cottage, { x: 10, z: 10 }, to, floors, { ...OPTIONS, front });
  const bus = new CommandBus();
  bus.execute(placeCommand(world, plan, { day: 2, mode: 'classic' })!);
  const building = world.buildings[0];
  building.state = 'built';
  building.daysLeft = 0;
  world.touchBuildings();
  return world;
}

describe('the card → model map (P-3.7)', () => {
  it('gives every placed card an approved model whose lot fits the card default', () => {
    for (const card of PLACED_CARDS) {
      const modelId = modelForCard(card.id);
      expect(modelId, `${card.id} has no model`).toBeTruthy();
      expect(americanModels[modelId!], `${modelId} is not built`).toBeTruthy();
      const catalogue = manifest.models.find((model) => model.id === modelId);
      expect(catalogue, `${modelId} is not in americanModels.json`).toBeTruthy();
      expect(catalogue!.approved, `${modelId} is not approved`).toBeTruthy();
      // A model drawn for a bigger lot is shrunk to fit (never grown), so it stays on its own lot
      // and still uses most of it.
      const model = bakedModel(modelId!)!;
      const lotW = card.default.w * CELL_METERS;
      const lotD = card.default.d * CELL_METERS;
      const scale = Math.min(1, lotW / model.size.x, lotD / model.size.z);
      expect(scale, `${modelId} would shrink too far on ${card.id}`).toBeGreaterThan(0.6);
      expect(model.size.x * scale).toBeLessThanOrEqual(lotW + 0.01);
      expect(model.size.z * scale).toBeLessThanOrEqual(lotD + 0.01);
    }
  });

  it('has no stale model ids left in the map', () => {
    for (const card of PLACED_CARDS) {
      expect(placedCard(card.id)).toBeTruthy();
      expect(Object.keys(americanModels)).toContain(modelForCard(card.id));
    }
  });
});

describe('baking a model into the merged buffer (P-3.7)', () => {
  beforeEach(() => resetModelBakeCache());

  it('keeps one vertex-coloured buffer with unit normals and colours in range', () => {
    const model = bakedModel('us-clapboard-home')!;
    expect(model.triangles).toBeGreaterThan(500);
    expect(model.indices.length).toBe(model.triangles * 3);
    expect(model.positions.length).toBe(model.triangles * 9);
    expect(model.colors.length).toBe(model.positions.length);
    expect(model.normals.length).toBe(model.positions.length);
    for (let i = 0; i < model.normals.length; i += 3) {
      expect(Math.hypot(model.normals[i], model.normals[i + 1], model.normals[i + 2])).toBeCloseTo(1, 3);
    }
    for (const colour of model.colors) {
      expect(colour).toBeGreaterThanOrEqual(0);
      expect(colour).toBeLessThanOrEqual(1);
    }
  });

  it('stands inside its own lot, close to filling it', () => {
    for (const card of PLACED_CARDS) {
      const model = bakedModel(modelForCard(card.id)!)!;
      const footprint = modelFootprint(modelForCard(card.id)!)!;
      expect(model.size.x).toBeLessThanOrEqual(footprint.w * CELL_METERS + 0.01);
      expect(model.size.z).toBeLessThanOrEqual(footprint.d * CELL_METERS + 0.01);
      // A model that only used a corner of its lot would look broken next to the parametric shapes.
      expect(model.size.x).toBeGreaterThan(footprint.w * CELL_METERS * 0.6);
      expect(model.size.z).toBeGreaterThan(footprint.d * CELL_METERS * 0.6);
    }
  });

  it('builds a model once and reuses it, however often the city redraws', () => {
    const first = bakedModel('us-clapboard-home');
    const second = bakedModel('us-clapboard-home');
    expect(second).toBe(first);
    expect(bakeCount('us-clapboard-home')).toBe(1);
    resetModelBakeCache();
    expect(bakeCount('us-clapboard-home')).toBe(0);
  });
});

describe('a placed card at its default size draws its model (P-3.7)', () => {
  beforeEach(() => resetModelBakeCache());

  it('draws the model at the default size and floors', () => {
    const world = placedAt({ x: 11, z: 11 }, cottage.floors.default);
    const mesh = buildBuildingMesh(world);
    const model = bakedModel(modelForCard('cottage') as string)!;
    expect(triangleCount(mesh)).toBe(model.triangles);
    expect(mesh.positions).toBeInstanceOf(Float32Array);
    expect(mesh.indices).toBeInstanceOf(Uint32Array);
    expect(bakeCount(modelForCard('cottage') as string)).toBe(1);
  });

  it('keeps the parametric shape when the building was stretched', () => {
    const world = placedAt({ x: 12, z: 11 }, cottage.floors.default);
    const mesh = buildBuildingMesh(world);
    const model = bakedModel(modelForCard('cottage') as string)!;
    expect(triangleCount(mesh)).toBeGreaterThan(0);
    expect(triangleCount(mesh)).not.toBe(model.triangles);
  });

  it('keeps the parametric shape when the floors were changed', () => {
    const world = placedAt({ x: 11, z: 11 }, cottage.floors.default + 1);
    const mesh = buildBuildingMesh(world);
    const model = bakedModel(modelForCard('cottage') as string)!;
    expect(triangleCount(mesh)).not.toBe(model.triangles);
  });

  it('draws the model only once, even after a second redraw', () => {
    const world = placedAt({ x: 11, z: 11 }, cottage.floors.default);
    buildBuildingMesh(world);
    world.touchBuildings();
    buildBuildingMesh(world);
    expect(bakeCount(modelForCard('cottage') as string)).toBe(1);
  });
});

describe('the back and side windows of the detached house (owner request 2026-12-28)', () => {
  const house = () => bakedModel('us-clapboard-home')!;
  const lightsOf = (seed: number) => {
    const glow = emptyGlow();
    appendBakedGlow(glow, house(), 0, 0, 0, 'S', 1, undefined, (...pane) => houseWindow(seed, ...pane));
    return house().variedPanes.map((pane) => ({ wall: pane.wall, at: glow.thresholds[pane.start] }));
  };

  it('has four windows on each side and two on the back that can light', () => {
    const perWall = [0, 1, 2].map((wall) => house().variedPanes.filter((pane) => pane.wall === wall).length);
    expect(perWall).toEqual([4, 4, 2]);
    // Back windows look away from the road (-z), side windows to the left and right.
    const { glow, variedPanes } = house();
    const spread = (wall: number, axis: number) => {
      const values = variedPanes.filter((pane) => pane.wall === wall).map((pane) => glow!.positions[pane.start * 3 + axis]);
      return Math.max(...values) - Math.min(...values);
    };
    expect(spread(0, 0)).toBeLessThan(0.1);
    expect(spread(1, 0)).toBeLessThan(0.1);
    expect(spread(2, 2)).toBeLessThan(0.1);
  });

  it('lights at least one window on every such wall of every house, before full night', () => {
    for (let id = 1; id <= 300; id += 1) {
      const lights = lightsOf(seedOf(`b${id}`));
      for (const wall of [0, 1, 2]) expect(lights.some((pane) => pane.wall === wall && pane.at < 0.8), `b${id} wall ${wall}`).toBe(true);
    }
  });

  it('differs from house to house, and is always the same for one house', () => {
    const looks = new Set(Array.from({ length: 40 }, (_, i) => lightsOf(seedOf(`b${i + 1}`)).map((pane) => (pane.at < 1 ? 1 : 0)).join('')));
    expect(looks.size).toBeGreaterThan(20);
    expect(lightsOf(seedOf('b7'))).toEqual(lightsOf(seedOf('b7')));
  });

  it('leaves the front and every other model as they were', () => {
    const glow = emptyGlow();
    appendBakedGlow(glow, house(), 0, 0, 0, 'S', 1, undefined, (...pane) => houseWindow(seedOf('b1'), ...pane));
    const varied = house().variedPanes.reduce((sum, pane) => sum + pane.end - pane.start, 0);
    expect(glow.thresholds.filter((value) => value === 0.12)).toHaveLength(house().glow!.positions.length / 3 - varied);
    for (const card of PLACED_CARDS) {
      const id = modelForCard(card.id)!;
      if (id !== 'us-clapboard-home') expect(bakedModel(id)!.variedPanes, id).toEqual([]);
    }
  });
});
