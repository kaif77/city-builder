import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import data from '../data/nature.json';
import { growCity } from '../engine/buildings';
import { CommandBus } from '../engine/commands';
import { TERRAIN_TYPES } from '../engine/world';
import { planZoneStroke, zoneCommand, zoneValue } from '../engine/zones';
import { flatWorld } from '../test/worlds';
import { buildBuildingMesh } from './buildingMesh';
import { groundPlants, groundShape, mapTrees, Nature, TREE_HEIGHT, treeShape, treeTier, type Plant } from './nature';

const KINDS = ['pine', 'broad', 'slim'] as const;
const PRESETS = ['high', 'medium', 'low'] as const;
const triangles = (shape: THREE.BufferGeometry) => shape.getAttribute('position').count / 3;
const cellOf = (at: number, size: number) => Math.floor((at + (size * 8) / 2) / 8);

describe('the shapes', () => {
  for (const kind of KINDS) {
    it(`draws a ${kind} lighter at each level, on the ground, about as tall and inside its room`, () => {
      const tiers = [0, 1, 2].map((tier) => treeShape(kind, tier));
      expect(triangles(tiers[0])).toBeGreaterThan(triangles(tiers[1]));
      expect(triangles(tiers[1])).toBeGreaterThan(triangles(tiers[2]));
      expect(triangles(tiers[0])).toBeLessThan(800);
      expect(triangles(tiers[2])).toBeLessThan(40);
      for (const shape of tiers) {
        shape.computeBoundingBox();
        const box = shape.boundingBox!;
        expect(box.min.y).toBeCloseTo(0, 1);
        expect(box.max.y).toBeGreaterThan(TREE_HEIGHT * 0.85);
        expect(box.max.y).toBeLessThan(TREE_HEIGHT * 1.15);
        for (const side of [-box.min.x, box.max.x, -box.min.z, box.max.z]) expect(side).toBeLessThan(3.7);
        for (const name of ['position', 'normal', 'color']) expect([...shape.getAttribute(name).array].every(Number.isFinite)).toBe(true);
      }
    });
  }

  it('keeps bushes, flowers and tufts small and light', () => {
    for (const kind of ['bush', 'flowers', 'tuft'] as const) {
      const shape = groundShape(kind);
      shape.computeBoundingBox();
      expect(shape.boundingBox!.max.y).toBeLessThan(1.7);
      expect(triangles(shape)).toBeLessThanOrEqual(240);
    }
  });

  it('gives fewer leaves with the distance, and sooner on lower graphics', () => {
    for (const preset of PRESETS) {
      const { full, middle } = data.detail[preset];
      expect([0, full - 1, full, middle - 1, middle, 9000].map((at) => treeTier(at, preset))).toEqual([0, 0, 1, 1, 2, 2]);
    }
    expect(data.detail.low.full).toBeLessThan(data.detail.medium.full);
    expect(data.detail.medium.full).toBeLessThan(data.detail.high.full);
  });
});

describe('the trees of the map', () => {
  it('draws each tree where it stands, and none under a road or a building', () => {
    const world = flatWorld({ size: 32 });
    world.trees.length = 0;
    for (const [i, x] of [4, 5, 6, 7].entries()) world.trees.push({ x: x + 0.5, z: 8.5, height: 2, variant: i % 3 });
    world.addRoadCell(5, 8);
    const trees = mapTrees(world);
    expect(trees.map((tree) => cellOf(tree.x, 32))).toEqual([4, 6, 7]);
    expect(trees.map((tree) => tree.kind)).toEqual(['pine', 'broad', 'pine']);
    expect(world.trees).toHaveLength(4);
  });
});

describe('bushes, flowers and tufts', () => {
  const around = (world: ReturnType<typeof flatWorld>, woods = new Set<number>()) => groundPlants(world, 0, 0, 200, woods);

  it('are the same every time, and of all three kinds', () => {
    const world = flatWorld({ size: 64 });
    const plants = around(world);
    expect(around(world)).toEqual(plants);
    expect(new Set(plants.map((plant) => plant.kind))).toEqual(new Set(['bush', 'flowers', 'tuft']));
  });

  it('stay off roads, water and paint, and come back when the tile is free', () => {
    const world = flatWorld({ size: 64, water: [{ x: 30, z: 30 }] });
    const before = around(world);
    const taken = before.slice(0, 40).map((plant) => ({ x: cellOf(plant.x, 64), z: cellOf(plant.z, 64) }));
    taken.slice(0, 20).forEach(({ x, z }) => world.addRoadCell(x, z));
    world.surfaces = new Uint8Array(64 * 64);
    for (const { x, z } of taken.slice(20)) world.surfaces[world.cellIndex(x, z)] = 1;
    const now = new Set(around(world).map((plant) => `${cellOf(plant.x, 64)}:${cellOf(plant.z, 64)}`));
    for (const { x, z } of taken) expect(now.has(`${x}:${z}`)).toBe(false);
    expect(now.has('30:30')).toBe(false);
    world.surfaces = null;
    const later = new Set(around(world).map((plant) => `${cellOf(plant.x, 64)}:${cellOf(plant.z, 64)}`));
    expect(later.has(`${taken[39].x}:${taken[39].z}`)).toBe(true);
  });

  it('do not grow on rock, snow and gravel', () => {
    for (const id of ['rock', 'snow', 'gravel']) {
      const world = flatWorld({ size: 32 });
      world.types.fill(TERRAIN_TYPES.findIndex((type) => type.id === id));
      expect(around(world)).toEqual([]);
    }
  });

  it('puts more bushes in the woods than in the open', () => {
    const world = flatWorld({ size: 64 });
    const bushes = (woods: Set<number>) => around(world, woods).filter((plant) => plant.kind === 'bush').length;
    expect(bushes(new Set(Array.from({ length: 64 * 64 }, (_, i) => i)))).toBeGreaterThan(bushes(new Set()) * 3);
  });
});

describe('garden trees', () => {
  it('come out of the building mesh for the scene to draw, the same on every redraw', () => {
    const world = flatWorld({ size: 48 });
    for (let x = 8; x <= 34; x += 1) world.addRoadCell(x, 20);
    const plan = planZoneStroke(world, 'zone', { x: 8, z: 21 }, { x: 30, z: 24 }, zoneValue('homes', 'low'), { mode: 'sandbox', residents: 100_000 });
    new CommandBus().execute(zoneCommand(world, plan)!);
    for (let day = 2; day < 14; day += 1) growCity(world, 1, { day, mode: 'sandbox', demand: { homes: 100, shops: 100, offices: 100, industry: 100 } });
    const draw = () => {
      const plants: Plant[] = [];
      buildBuildingMesh(world, undefined, undefined, new Set(), [], plants);
      return plants;
    };
    const plants = draw();
    expect(plants.length).toBeGreaterThan(3);
    expect(draw()).toEqual(plants);
    for (const plant of plants) {
      expect(world.zoneValueAt(cellOf(plant.x, 48), cellOf(plant.z, 48))).toBeGreaterThan(0);
      expect(plant.size * TREE_HEIGHT).toBeLessThan(9);
    }
  });
});

describe('what is drawn', () => {
  const setUp = (preset: (typeof PRESETS)[number] = 'high') => {
    const world = flatWorld({ size: 64 });
    const nature = new Nature(new THREE.Scene(), world, preset, true, () => {});
    const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 14000);
    camera.position.set(0, 60, 60);
    camera.lookAt(0, 0, 0);
    return { nature, camera };
  };
  const plant = (x: number, z: number): Plant => ({ kind: 'broad', x, y: 0, z, size: 1, seed: 7 });

  it('draws the trees in view, and nothing again while nothing changes', () => {
    const { nature, camera } = setUp();
    nature.set('map', [plant(0, 0), plant(0, 900)]);
    expect(nature.update(camera, 0, 0, 80)).toBe(true);
    expect(nature.counts()).toMatchObject({ trees: 2, full: 1 });
    expect(nature.counts().bushes).toBeGreaterThan(0);
    expect(nature.update(camera, 0, 0, 80)).toBe(false);
    nature.set('gardens', [plant(5, 5)]);
    expect(nature.update(camera, 0, 0, 80)).toBe(true);
    expect(nature.counts()).toMatchObject({ trees: 3, full: 2 });
    nature.set('gardens', []);
    nature.update(camera, 0, 0, 80);
    expect(nature.counts()).toMatchObject({ trees: 2, full: 1 });
  });

  it('has every tree in view on the screen wherever a moving camera is', () => {
    const { nature, camera } = setUp();
    const trees = Array.from({ length: 1600 }, (_, i) => plant((i % 40) * 20 - 400, Math.floor(i / 40) * 20 - 400));
    nature.set('map', trees);
    const group = (nature as unknown as { group: THREE.Group }).group;
    const matrix = new THREE.Matrix4();
    for (let step = 0; step < 60; step += 1) {
      camera.position.set(step * 3, 60, 60 - step);
      camera.lookAt(step * 5, 0, -step * 2);
      nature.update(camera, 0, 0, 80);
      const shown = new Set<string>();
      for (const mesh of group.children as THREE.InstancedMesh[]) {
        if (!mesh.visible) continue;
        for (let i = 0; i < mesh.count; i += 1) {
          mesh.getMatrixAt(i, matrix);
          shown.add(`${matrix.elements[12]}:${matrix.elements[14]}`);
        }
      }
      const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const tree of trees) if (frustum.containsPoint(new THREE.Vector3(tree.x, 5, tree.z))) expect(shown.has(`${tree.x}:${tree.z}`)).toBe(true);
    }
  });

  it('leaves the small plants out when the camera is far up', () => {
    const { nature, camera } = setUp();
    nature.update(camera, 0, 0, 80);
    nature.update(camera, 0, 0, 2000);
    expect(nature.counts()).toMatchObject({ bushes: 0, flowers: 0, tufts: 0 });
    nature.update(camera, 0, 0, 80);
    expect(nature.counts().tufts).toBeGreaterThan(0);
  });

  it('grows fewer of them on Low', () => {
    const tufts = PRESETS.map((preset) => {
      const { nature, camera } = setUp(preset);
      nature.update(camera, 0, 0, 80);
      return nature.counts().tufts;
    });
    expect(tufts[0]).toBeGreaterThan(tufts[1]);
    expect(tufts[1]).toBeGreaterThan(tufts[2]);
    expect(tufts[2]).toBeGreaterThan(0);
  });
});
