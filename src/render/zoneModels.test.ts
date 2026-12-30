import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import manifest from '../data/americanModels.json';
import { growCity } from '../engine/buildings';
import { CommandBus } from '../engine/commands';
import { planZoneStroke, zoneCommand, zoneValue } from '../engine/zones';
import { flatWorld } from '../test/worlds';
import { buildBuildingMesh } from './buildingMesh';
import { emptyMotion, yawFor } from './buildingModels';
import { CityModels, cityModel, drawnHeight, modelInfo, paintRatio, reachWithin, tierAt, TIERS, type ModelItem } from './cityModels';
import type { ParkedCar } from './vehicleFleet';
import { modelPaint, MODEL_DETAIL, planPlot, plotGrounds, plotOf, ZONE_MODEL_CLASSES } from './zoneModels';

const DEMAND = { homes: 100, shops: 100, offices: 100, industry: 100 };
const CLASSES = Object.keys(ZONE_MODEL_CLASSES).map((key) => key.split('/') as [string, string]);
const TOP: Record<string, number> = { homes: 5, shops: 3, offices: 3, industry: 3 };

/** Grown, finished buildings along one side of a street. */
function street(side: 'N' | 'S' | 'E' | 'W', type = 'homes', density = 'low') {
  const world = flatWorld({ size: 48 });
  const along = side === 'N' || side === 'S';
  for (let i = 8; i <= 34; i += 1) world.addRoadCell(along ? i : 20, along ? 20 : i);
  const near = side === 'N' || side === 'W' ? 21 : 16;
  const from = along ? { x: 8, z: near } : { x: near, z: 8 };
  const to = along ? { x: 34, z: near + 3 } : { x: near + 3, z: 34 };
  const plan = planZoneStroke(world, 'zone', from, to, zoneValue(type, density), { mode: 'sandbox', residents: 100_000 });
  new CommandBus().execute(zoneCommand(world, plan)!);
  for (let day = 2; day < 14; day += 1) growCity(world, 1, { day, mode: 'sandbox', demand: DEMAND });
  expect(world.buildings.length).toBeGreaterThan(0);
  return world;
}

const drawn = (world: ReturnType<typeof street>, dark?: Set<string>, motion = emptyMotion()) => {
  const models: ModelItem[] = [];
  const mesh = buildBuildingMesh(world, undefined, motion, dark, models);
  return { mesh, models, motion };
};

describe('zones grow the catalogue\'s own models (owner request 2026-12-28)', () => {
  it('knows every model it names, and every zone can fill a one-cell plot', () => {
    expect(CLASSES).toHaveLength(12);
    const sizes = new Map(manifest.models.map((model) => [model.id, model.footprint]));
    for (const [key, list] of Object.entries(ZONE_MODEL_CLASSES)) {
      for (const [id, weight] of Object.entries(list)) {
        expect(sizes.has(id), `${key} ${id}`).toBe(true);
        expect(weight).toBeGreaterThan(0);
      }
      expect(Object.keys(list).some((id) => sizes.get(id)!.w === 1 && sizes.get(id)!.d === 1), key).toBe(true);
      expect(Object.keys(list).length, key).toBeGreaterThanOrEqual(3);
    }
  });

  it('fills the street side of every plot, side by side, with nothing off the plot', () => {
    for (const [type, density] of CLASSES) {
      for (let w = 1; w <= 4; w += 1) {
        for (let d = 1; d <= 4; d += 1) {
          for (let seed = 1; seed <= 30; seed += 1) {
            const pieces = planPlot(type, density, seed * 131, w, d);
            const label = `${type} ${density} ${w}x${d} seed ${seed}`;
            let from = -w * 4;
            for (const piece of pieces) {
              expect(piece.x - piece.w / 2, label).toBeCloseTo(from);
              expect(piece.z + piece.d / 2, label).toBeCloseTo(d * 4);
              expect(piece.d, label).toBeLessThanOrEqual(d * 8);
              from += piece.w;
            }
            expect(from, label).toBeCloseTo(w * 4);
            for (const part of plotGrounds(type, seed * 131, pieces, d)) {
              const inside =
                Math.min(part.w, part.h, part.d) > 0 &&
                Math.abs(part.x) + part.w / 2 <= w * 4 + 0.001 &&
                Math.abs(part.z) + part.d / 2 <= d * 4 + 0.001;
              if (!inside) throw new Error(`${label}: ${JSON.stringify(part)}`);
            }
          }
        }
      }
    }
  });

  it('hands the cars of its car parks to the scene, on their plot and turned to their street', () => {
    for (const side of ['N', 'E'] as const) {
      const world = street(side, 'shops');
      const cars: ParkedCar[] = [];
      buildBuildingMesh(world, undefined, undefined, new Set(), [], [], cars);
      expect(cars.length).toBeGreaterThan(3);
      for (const car of cars) {
        expect(world.zoneValueAt(Math.floor((car.x + 192) / 8), Math.floor((car.z + 192) / 8))).toBeGreaterThan(0);
        expect(Math.abs(side === 'E' ? Math.cos(car.yaw) : Math.sin(car.yaw))).toBeLessThan(0.001);
      }
    }
  });

  it('is the same every time, neighbours differ, and a placed building is left alone', () => {
    expect(planPlot('homes', 'low', 77, 4, 3)).toEqual(planPlot('homes', 'low', 77, 4, 3));
    for (const [type, density] of CLASSES) {
      const looks = new Set(
        Array.from({ length: 40 }, (_, i) =>
          JSON.stringify([planPlot(type, density, i * 977, 2, 2).map((piece) => piece.model), modelPaint({ typeId: type, densityId: density }, i * 977, 0)]),
        ),
      );
      expect(looks.size, `${type} ${density}`).toBeGreaterThan(15);
    }
    const plot = { id: 'a', typeId: 'homes', densityId: 'low', front: 'N' as const, x0: 0, x1: 2, z0: 0, z1: 0, cardId: null };
    expect(plotOf(plot).length).toBeGreaterThan(0);
    expect(plotOf({ ...plot, cardId: 'cottage' })).toEqual([]);
    expect(planPlot('schools', 'low', 1, 2, 2)).toEqual([]);
  });

  it('every other city style leans the colours to its own', () => {
    const home = { typeId: 'homes', densityId: 'low' };
    expect(modelPaint(home, 5, 0).style).toBeNull();
    expect(modelPaint({ ...home, styleId: 'american-hometown' }, 5, 0).style).toBeNull();
    expect(modelPaint({ ...home, styleId: 'lankan-fort-town' }, 5, 0).style).not.toBeNull();
    const plain = paintRatio([0.5, 0.5, 0.5], '#ffffff', undefined);
    expect(plain[0]).toBeCloseTo(2);
    expect(paintRatio([0.5, 0.5, 0.5], '#ffffff', '#000000')[0]).toBeLessThan(plain[0]);
  });
});

describe('the models on the street', () => {
  it('face the road whichever way it runs, and stay on their own plot', () => {
    for (const side of ['N', 'S', 'E', 'W'] as const) {
      const world = street(side);
      const half = (world.size * world.cellMeters) / 2;
      const { models, mesh } = drawn(world);
      for (const building of world.buildings.filter((item) => item.front === side)) {
        const own = models.filter((item) => item.id === building.id);
        expect(own.length).toBeGreaterThan(0);
        for (const item of own) {
          expect(item.yaw).toBe(yawFor(side));
          const x = (item.x + half) / world.cellMeters;
          const z = (item.z + half) / world.cellMeters;
          const size = manifest.models.find((model) => model.id === item.model)!.footprint;
          const [w, d] = side === 'N' || side === 'S' ? [size.w, size.d] : [size.d, size.w];
          expect(x - w / 2).toBeGreaterThanOrEqual(building.x0 - 0.001);
          expect(x + w / 2).toBeLessThanOrEqual(building.x1 + 1.001);
          expect(z - d / 2).toBeGreaterThanOrEqual(building.z0 - 0.001);
          expect(z + d / 2).toBeLessThanOrEqual(building.z1 + 1.001);
          // Its lot touches the street side of the plot.
          const gap = { N: z - d / 2 - building.z0, S: building.z1 + 1 - z - d / 2, W: x - w / 2 - building.x0, E: building.x1 + 1 - x - w / 2 }[side];
          expect(gap, side).toBeCloseTo(0);
        }
      }
      // Gardens and upgrades leave the plots of this side no more than the models do.
      const xs = mesh.positions.filter((_, i) => i % 3 === 0).map((at) => (at + half) / world.cellMeters);
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(Math.min(...world.buildings.map((b) => b.x0)) - 0.05);
      expect(Math.max(...xs)).toBeLessThanOrEqual(Math.max(...world.buildings.map((b) => b.x1)) + 1.05);
    }
  });

  it('go through every state: a site has no model yet, an empty one goes grey, a dark one keeps its looks', () => {
    const world = street('N');
    const [first] = world.buildings;
    const before = drawn(world).models.filter((item) => item.id === first.id);
    expect(before.every((item) => item.lit)).toBe(true);

    const dark = drawn(world, new Set([first.id])).models.filter((item) => item.id === first.id);
    expect(dark.map((item) => item.paint)).toEqual(before.map((item) => item.paint));
    expect(dark.every((item) => !item.lit)).toBe(true);

    first.state = 'constructing';
    first.daysLeft = 1;
    expect(drawn(world).models.some((item) => item.id === first.id)).toBe(false);

    first.state = 'abandoned';
    const empty = drawn(world).models.filter((item) => item.id === first.id);
    expect(empty.map((item) => item.model)).toEqual(before.map((item) => item.model));
    expect(empty.every((item) => !item.lit && item.paint.style === null)).toBe(true);
    expect(empty[0].paint.wall).not.toBe(before[0].paint.wall);

    first.state = 'built';
    expect(drawn(world).models.filter((item) => item.id === first.id)).toEqual(before);
  });

  it('adds something at every level, for every zone', () => {
    for (const [type, density] of CLASSES) {
      const world = street('N', type, density);
      const [first] = world.buildings;
      let last = -1;
      for (let level = 1; level <= TOP[type]; level += 1) {
        first.level = level;
        const count = drawn(world).mesh.indices.length;
        expect(count, `${type} ${density} level ${level}`).toBeGreaterThan(last);
        last = count;
      }
    }
  });

  it('redraws exactly as before, and a building pulled down takes its garden with it', () => {
    const world = street('S', 'shops', 'medium');
    const first = drawn(world);
    const again = drawn(world);
    expect(again.mesh).toEqual(first.mesh);
    expect(again.models).toEqual(first.models);
    const gone = world.buildings[0].id;
    world.buildings = world.buildings.slice(1);
    const after = drawn(world);
    expect(after.models.some((item) => item.id === gone)).toBe(false);
    expect(after.mesh.indices.length).toBeLessThanOrEqual(first.mesh.indices.length);
  });

  it('smokes from industry only, and never from a place that stands dark', () => {
    for (const [type, density] of CLASSES) {
      const world = street('N', type, density);
      const { motion } = drawn(world);
      if (type !== 'industry') expect(motion.smoke, `${type} ${density}`).toHaveLength(0);
      else expect(motion.smoke.length, density).toBeGreaterThan(0);
      expect(drawn(world, new Set(world.buildings.map((item) => item.id))).motion.smoke).toHaveLength(0);
    }
  });

  it('tells the pins and the flames how high the models really are', () => {
    const world = street('N', 'offices', 'high');
    for (const building of world.buildings) {
      const tallest = Math.max(...plotOf(building).map((piece) => modelInfo(piece.model)!.height));
      expect(drawnHeight(building)).toBeCloseTo(tallest);
    }
  });
});

describe('drawing thousands of models', () => {
  const used = [...new Set(Object.values(ZONE_MODEL_CLASSES).flatMap((list) => Object.keys(list)))];

  it('has every model in every detail level, each lighter than or as light as the one before', () => {
    for (const id of used) {
      let last = Infinity;
      for (let tier = 0; tier < TIERS; tier += 1) {
        const model = cityModel(id, tier)!;
        expect(model.triangles, `${id} ${tier}`).toBeGreaterThan(0);
        expect(model.triangles, `${id} ${tier}`).toBeLessThanOrEqual(last);
        last = model.triangles;
      }
      // The furthest version is what a whole city is drawn with.
      expect(last, id).toBeLessThan(1500);
    }
  });

  it('gives up detail, never buildings, when a view is too full', () => {
    const { metres, triangles } = MODEL_DETAIL.high;
    expect(tierAt(0, metres)).toBe(0);
    expect(tierAt(metres[2] + 1, metres)).toBe(TIERS - 1);
    const near = (count: number) => Array.from({ length: count }, (_, i) => ({ model: used[i % used.length], distance: 100 }));
    expect(reachWithin(near(10), metres, triangles)).toBe(1);
    const full = reachWithin(near(4000), metres, triangles);
    expect(full).toBeLessThan(1);
    for (const preset of [MODEL_DETAIL.high, MODEL_DETAIL.medium, MODEL_DETAIL.low]) expect(preset.metres).toHaveLength(TIERS - 1);
  });

  it('draws what the camera sees, lets go of the rest, and hands over the pieces of a falling house', () => {
    const world = street('N');
    const { models } = drawn(world);
    const scene = new THREE.Scene();
    const city = new CityModels(scene, { value: 0 }, false, 'high');
    city.set(models);
    const camera = new THREE.PerspectiveCamera(50, 1, 1, 4000);
    camera.position.set(0, 900, 1);
    camera.lookAt(0, 0, 0);
    expect(city.update(camera, null)).toBe(true);
    expect(city.stats().buildings).toBe(models.length);
    // Nothing moved: no work at all.
    expect(city.update(camera, null)).toBe(false);
    camera.lookAt(0, 5000, 0);
    expect(city.update(camera, null)).toBe(true);
    expect(city.stats()).toMatchObject({ buildings: 0, triangles: 0, placed: models.length });

    const pieces = city.piecesOf(models[0].id)!;
    expect(pieces.positions.length).toBeGreaterThan(0);
    expect(pieces.colors.length).toBe(pieces.positions.length);
    expect(city.piecesOf('nobody')).toBeNull();
    city.dispose();
    expect(scene.children).toHaveLength(0);
  });
});
