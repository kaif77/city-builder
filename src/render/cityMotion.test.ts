import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import motion from '../data/motion.json';
import { placeCommand, planPlacement } from '../engine/placed';
import { placedCard } from '../engine/placedBuildings';
import { CommandBus } from '../engine/commands';
import { placeUtilityCommand, planUtilityPlacement } from '../engine/utilities';
import { flatWorld } from '../test/worlds';
import { americanModels } from '../models/american';
import { buildBuildingMesh, darkBuildings } from './buildingMesh';
import { bakedModel, emptyMotion } from './buildingModels';
import { CityMotion, crumbleHeight, extractFootprint, smokePoints } from './cityMotion';
import { emptyGlow, glowTriangles } from './nightLights';
import { buildUtilityMesh } from './utilityMesh';

const RICH = { money: 1_000_000, mode: 'classic' as const, residents: 100_000, day: 1 };
const FRAME = { time: 0, dt: 0.016, wind: 1, light: 1, pixels: 900 };

function worldWith(cardId: string) {
  const world = flatWorld({ size: 32 });
  world.treasury = 1_000_000;
  new CommandBus().execute(placeUtilityCommand(world, planUtilityPlacement(world, cardId, { x: 6, z: 6 }, RICH)!, { day: 1 })!);
  world.utilities[0].state = 'running';
  world.utilities[0].daysLeft = 0;
  return world;
}

function worldWithHouse() {
  const world = flatWorld({ size: 32 });
  world.treasury = 1_000_000;
  const plan = planPlacement(world, placedCard('cottage')!, { x: 10, z: 10 }, { x: 12, z: 12 }, 2, RICH);
  new CommandBus().execute(placeCommand(world, plan, { day: 1, mode: 'classic' })!);
  Object.assign(world.buildings[0], { state: 'built', daysLeft: 0, residents: 4 });
  return world;
}

describe('the moving parts of our models', () => {
  it.each(motion.movers.map((mover) => [mover.model, mover] as const))('%s has the part motion.json names', (id, mover) => {
    expect(americanModels[id]).toBeDefined();
    const model = bakedModel(id)!;
    expect(model.moving).toHaveLength(1);
    expect(model.moving[0].geometry.indices.length).toBeGreaterThan(0);
    expect(model.moving[0].speed).toBe(mover.speed);
    // Body plus moving part is the whole model: nothing is lost or drawn twice.
    expect(model.still.length + model.moving[0].geometry.indices.length).toBe(model.indices.length);
  });

  it('a rotor turns round its own hub, high on the tower', () => {
    const part = bakedModel('us-wind-turbine')!.moving[0];
    expect(part.pivot[1]).toBeGreaterThan(25);
    let far = 0;
    for (let i = 0; i < part.geometry.positions.length; i += 3) far = Math.max(far, Math.abs(part.geometry.positions[i + 2]));
    expect(far).toBeLessThan(2);
  });

  it('keeps the outlet of a chimney and drops the solid puffs', () => {
    const plant = bakedModel('us-iron-ridge-coal-plant')!;
    expect(plant.smoke.length).toBeGreaterThan(0);
    for (const outlet of plant.smoke) expect(outlet.y).toBeGreaterThan(5);
  });
});

describe('what the mesh builders hand over', () => {
  it('a running turbine gives its rotor away, a stopped one keeps it in the body', () => {
    const world = worldWith('windTurbine');
    const whole = buildUtilityMesh(world).indices.length;
    const motionOn = emptyMotion();
    const body = buildUtilityMesh(world, motionOn).indices.length;
    expect(motionOn.spinners).toHaveLength(1);
    expect(body).toBeLessThan(whole);
    world.utilities[0].state = 'waitingRoad';
    const stopped = emptyMotion();
    expect(buildUtilityMesh(world, stopped).indices.length).toBe(whole);
    expect(stopped.spinners).toHaveLength(0);
  });

  it('a coal plant smokes only while it runs', () => {
    const world = worldWith('coalPlant');
    const on = emptyMotion();
    buildUtilityMesh(world, on);
    expect(on.smoke.length).toBeGreaterThan(0);
    world.utilities[0].state = 'waitingRoad';
    const off = emptyMotion();
    buildUtilityMesh(world, off);
    expect(off.smoke).toHaveLength(0);
  });
});

describe('dark windows (play-test 2026-12-27)', () => {
  it('a home with no power, or nobody in it, shows no light at night', () => {
    const world = worldWithHouse();
    const dark = darkBuildings(world);
    expect(dark.has(world.buildings[0].id)).toBe(true);
    const off = emptyGlow();
    buildBuildingMesh(world, off, undefined, dark);
    expect(glowTriangles(off)).toBe(0);
    const on = emptyGlow();
    buildBuildingMesh(world, on);
    expect(glowTriangles(on)).toBeGreaterThan(0);
  });
});

describe('the long puffs of the Air pollution view', () => {
  it('fly only while that view is open, and never with reduced motion', () => {
    const world = worldWith('coalPlant');
    const sink = emptyMotion();
    buildUtilityMesh(world, sink);
    const city = new CityMotion(new THREE.Scene(), true);
    city.setSources('utilities', sink);
    city.update(FRAME);
    expect(city.counts()).toMatchObject({ trails: false });
    city.update({ ...FRAME, trails: true });
    expect(city.counts()).toMatchObject({ trails: true });
    city.setVisible(false);
    expect(city.counts()).toMatchObject({ trails: false });
    city.dispose();
  });

  it('go both ways: a few puffs of every chimney against the wind, most with it', () => {
    const { puffs } = smokePoints([{ x: 0, y: 0, z: 0, radius: 1 }]);
    const back = Array.from({ length: motion.smoke.puffs }, (_, i) => puffs[i * 3 + 2]).filter((z) => z > 1 - motion.trails.upwindShare).length;
    expect(back).toBeGreaterThan(0);
    expect(back).toBeLessThan(motion.smoke.puffs / 2);
  });
});

describe('the crumble', () => {
  const box = { x0: 0, z0: 0, x1: 10, z1: 10, base: 2 };

  it('lifts out only the triangles inside the footprint, measured from its ground', () => {
    const at = (x: number, z: number) => [x, 5, z, x + 1, 5, z, x, 5, z + 1];
    const source = {
      positions: new Float32Array([...at(4, 4), ...at(40, 40)]),
      normals: new Float32Array(18),
      colors: new Float32Array(18).fill(0.5),
      indices: new Uint32Array([0, 1, 2, 3, 4, 5]),
    };
    const piece = extractFootprint(source, box)!;
    expect(piece.indices).toHaveLength(3);
    expect(piece.positions[1]).toBe(3);
    expect(extractFootprint(source, { ...box, x0: 100, x1: 110 })).toBeNull();
  });

  it('falls from whole to gone and never grows back', () => {
    expect(crumbleHeight(0)).toBe(1);
    expect(crumbleHeight(1)).toBeCloseTo(0);
    for (let t = 0; t < 1; t += 0.1) expect(crumbleHeight(t + 0.1)).toBeLessThan(crumbleHeight(t));
  });

  it('is cleaned up when it is over, and at once under reduced motion', () => {
    const scene = new THREE.Scene();
    const city = new CityMotion(scene, true);
    const before = scene.children.length;
    const old = new THREE.BoxGeometry(6, 6, 6).translate(5, 5, 5);
    old.setAttribute('color', new THREE.BufferAttribute(new Float32Array(old.getAttribute('position').count * 3), 3));
    city.update(FRAME);
    city.crumble(old, box);
    expect(city.update({ ...FRAME, time: 0.1 })).toBe(true);
    expect(city.counts()).toMatchObject({ falling: 1, dust: true });
    city.update({ ...FRAME, time: 10 });
    expect(city.counts()).toMatchObject({ falling: 0, dust: false });
    expect(scene.children.length).toBe(before);
    city.crumble(old, box);
    city.setVisible(false);
    expect(city.counts()).toMatchObject({ falling: 0, dust: false });
    city.dispose();
  });
});

describe('smoke', () => {
  it('spreads each plume over its life and stops at the cap', () => {
    const one = smokePoints([{ x: 1, y: 2, z: 3, radius: 1 }]);
    expect(one.positions).toHaveLength(motion.smoke.puffs * 3);
    const phases = new Set(Array.from({ length: motion.smoke.puffs }, (_, i) => one.puffs[i * 3].toFixed(3)));
    expect(phases.size).toBe(motion.smoke.puffs);
    const many = smokePoints(Array.from({ length: 1000 }, (_, i) => ({ x: i, y: 0, z: 0, radius: 1 })));
    expect(many.positions).toHaveLength(motion.smoke.maxSources * motion.smoke.puffs * 3);
  });
});
