import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import pollution from '../data/pollution.json';
import { pollutionGrids, utilityCard, type UtilityRecord } from '../engine/utilities';
import type { TerrainWorld } from '../engine/world';
import { flatWorld } from '../test/worlds';
import { SmokeHaze, hazeCover, wispShare, type HazeFrame } from './smokeHaze';

/** The haze draws the smoke the game already counts (pollution.md §6, trial 2026-12-30). */

const HEAVY = pollution.air.smogThreshold;
const FRAME: HazeFrame = { time: 0, view: 'play', light: 1, moving: true, mayRebuild: true };

let world: TerrainWorld;
let scene: THREE.Scene;
let haze: SmokeHaze;
beforeEach(() => {
  world = flatWorld({ size: 128 });
  scene = new THREE.Scene();
  haze = new SmokeHaze(scene, world);
});

/** What a player sees: the view that is drawn, and how much the thickest spot hides. */
function seen(): { view: 'play' | 'layer' | null; cover: number; time: number } {
  const { on, most, air, time } = haze.state();
  const view = !on ? null : most === pollution.haze.layer.cover ? 'layer' : 'play';
  return { view, cover: view ? hazeCover(air, view) : 0, time };
}

function plant(cardId: string, x = 50): UtilityRecord {
  const card = utilityCard(cardId)!;
  const record = {
    id: `u${world.utilities.length + 1}`, cardId, categoryId: card.categoryId, nameKey: card.nameKey, x0: x, z0: 60, x1: x + card.w - 1, z1: 60 + card.d - 1,
    cells: [{ x, z: 60 }], state: 'running', daysLeft: 0, builtDay: 1, paid: 0, stored: 0,
  } as UtilityRecord;
  world.utilities.push(record);
  world.touchUtilities();
  return record;
}

describe('how thick the haze is', () => {
  it('the normal game has none below heavy smoke, the pollution view starts at light haze', () => {
    expect(hazeCover(0, 'play')).toBe(0);
    expect(hazeCover(HEAVY, 'play')).toBe(0);
    expect(hazeCover(HEAVY * 1.2, 'play')).toBeGreaterThan(0);
    expect(hazeCover(HEAVY * pollution.air.bands[0], 'layer')).toBe(0);
    expect(hazeCover(HEAVY * 0.5, 'layer')).toBeGreaterThan(0);
  });

  it.each(['play', 'layer'] as const)('%s: more smoke is never thinner, and never past the limit', (view) => {
    let before = 0;
    for (let air = 0; air < 400; air += 1) {
      const now = hazeCover(air, view);
      expect(now).toBeGreaterThanOrEqual(before);
      before = now;
    }
    expect(before).toBeCloseTo(pollution.haze[view].cover);
  });

  it('the normal game is fainter than the pollution view, at the 30 % the owner chose', () => {
    expect(pollution.haze.play.cover).toBe(0.3);
    for (const air of [8, 20, 60, 200]) expect(hazeCover(air, 'play')).toBeLessThan(hazeCover(air, 'layer'));
  });
});

describe('the wisps in it', () => {
  it.each([0, 0.5, 1])('has clear gaps and full wisps, never past the limit (smoke at %s of its thickest)', (deep) => {
    expect(wispShare(0.25, deep)).toBeLessThanOrEqual(pollution.haze.wispGap);
    expect(wispShare(0.75, deep)).toBe(1);
    let before = 0;
    for (let wisp = 0; wisp <= 1; wisp += 0.01) {
      const now = wispShare(wisp, deep);
      expect(now).toBeGreaterThanOrEqual(before);
      expect(now).toBeLessThanOrEqual(1);
      before = now;
    }
  });

  it('are wider where there is more smoke', () => {
    expect(wispShare(0.5, 1)).toBeGreaterThan(wispShare(0.5, 0));
    // Not one flat sheet: a middling spot is still well short of a full wisp.
    expect(wispShare(0.45, 1)).toBeLessThan(0.75);
  });
});

describe('what is drawn', () => {
  it('clean air draws nothing', () => {
    haze.update(FRAME);
    expect(seen()).toMatchObject({ view: null, cover: 0 });
  });

  it.each(['coalPlant', 'gasPlant', 'incinerator'])('%s makes haze while it runs, and none when it stops', (cardId) => {
    const record = plant(cardId);
    haze.update(FRAME);
    expect(seen().view).toBe('play');
    expect(seen().cover).toBeGreaterThan(0);
    record.state = 'waitingRoad';
    world.touchUtilities();
    haze.update({ ...FRAME, time: 5 });
    expect(seen().cover).toBe(0);
    haze.update({ ...FRAME, time: 10 });
    expect(pollutionGrids(world).air.every((air) => air === 0)).toBe(true);
  });

  it.each(['windTurbine', 'landfill'])('%s makes no haze', (cardId) => {
    plant(cardId);
    haze.update(FRAME);
    expect(seen().view).toBeNull();
  });

  it('a coal plant is smokier than a gas plant, and two are smokier than one', () => {
    plant('gasPlant');
    haze.update(FRAME);
    const gas = seen().cover;
    world.utilities.length = 0;
    plant('coalPlant');
    haze.update({ ...FRAME, time: 5 });
    const coal = seen().cover;
    plant('coalPlant', 56);
    haze.update({ ...FRAME, time: 10 });
    expect(coal).toBeGreaterThan(gas);
    expect(seen().cover).toBeGreaterThan(coal);
  });

  it('rain thins it', () => {
    plant('coalPlant');
    haze.update(FRAME);
    const dry = seen().cover;
    const rainy = pollutionGrids(world, { rain: true });
    expect(hazeCover(Math.max(...rainy.air), 'play')).toBeLessThan(dry);
    expect(hazeCover(Math.max(...rainy.air), 'play')).toBeGreaterThan(0);
  });

  it('the pollution view is thicker, and hiding it hides it at once', () => {
    plant('coalPlant');
    haze.update(FRAME);
    const play = seen().cover;
    haze.update({ ...FRAME, view: 'layer' });
    expect(seen().view).toBe('layer');
    expect(seen().cover).toBeGreaterThan(play);
    expect(haze.update({ ...FRAME, view: null })).toBe(true);
    expect(seen().view).toBeNull();
  });

  it('stands still with reduced motion, and then asks for no new picture', () => {
    plant('coalPlant');
    expect(haze.update({ ...FRAME, moving: false })).toBe(true);
    expect(haze.update({ ...FRAME, time: 0.5, moving: false })).toBe(false);
    expect(seen()).toMatchObject({ view: 'play', time: 0 });
    expect(haze.update({ ...FRAME, time: 0.6 })).toBe(true);
    expect(seen().time).toBe(0.6);
  });

  it('waits while the scene has no time for new work', () => {
    plant('coalPlant');
    haze.update({ ...FRAME, mayRebuild: false });
    expect(seen().view).toBeNull();
  });

  it('a big city looks at its smoke less often', () => {
    world.population = 1_000_000;
    haze.update(FRAME);
    plant('coalPlant');
    haze.update({ ...FRAME, time: pollution.haze.lookEverySecondsBig - 0.1 });
    expect(seen().view).toBeNull();
    haze.update({ ...FRAME, time: pollution.haze.lookEverySecondsBig });
    expect(seen().view).toBe('play');
  });

  it('leaves nothing behind', () => {
    expect(scene.children).toHaveLength(pollution.haze.liftMeters.length);
    haze.dispose();
    expect(scene.children).toHaveLength(0);
  });
});
