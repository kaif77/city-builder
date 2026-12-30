import { beforeEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import data from '../data/fun.json';
import texts from '../i18n/locales/late/fun.json';
import { createI18n } from '../i18n';
import { flatWorld } from '../test/worlds';
import { BUILDERS, applySavedBuilders, dressTeam, outfits, starsOf, syncBuilders, workRate } from '../engine/builders';
import { advanceServiceDays, placeServiceCommand, planServicePlacement } from '../engine/services';
import type { TerrainWorld } from '../engine/world';
import { isCalm } from '../engine/calm';
import { actNow, crewSites, wasFinished } from './crew';
import { addLateTexts } from '../i18n/late';
import { createFun, type FunView } from './index';

let world: TerrainWorld;
const clinic = (x: number) => {
  const plan = planServicePlacement(world, 'clinic', { x, z: 8 }, { mode: 'classic', money: world.treasury, residents: 50_000, day: 5 } as never)!;
  placeServiceCommand(world, plan, { day: 5 })!.do();
  syncBuilders(world);
  return world.services[world.services.length - 1];
};
beforeEach(() => {
  world = flatWorld({ size: 64, mode: 'classic' });
  world.treasury = 1_000_000;
  world.population = 500;
  for (let x = 0; x < 64; x += 1) world.addRoadCell(x, 10);
  syncBuilders(world);
});

describe('what a crew is doing', () => {
  const seconds = Array.from({ length: 4000 }, (_, at) => at);
  it('is mostly plain work, with a tea break, an oops and a joke now and then', () => {
    const acts = seconds.map((at) => actNow('s1', at, 0.2, true).act);
    const share = (act: string) => acts.filter((item) => item === act).length / acts.length;
    expect(share('work')).toBeGreaterThan(0.6);
    for (const act of ['tea', 'oops', 'quirk']) expect(share(act)).toBeGreaterThan(0);
  });
  it('never has an oops late in a job, so it is always put right in time', () => {
    expect(seconds.some((at) => actNow('s1', at, 0.75, true).act === 'oops')).toBe(false);
  });
  it('only works while there is a fire or a disaster', () => {
    expect(seconds.every((at) => actNow('s1', at, 0.2, false).act === 'work')).toBe(true);
    expect(isCalm(world)).toBe(true);
    world.fires = [{ out: false } as never];
    expect(isCalm(world)).toBe(false);
    world.fires = [];
    world.disasters = { active: [{}] } as never;
    expect(isCalm(world)).toBe(false);
  });
  it('shows only sites with a team, the nearest first, and not too many', () => {
    for (let i = 0; i < 7; i += 1) clinic(1 + i * 3);
    const sites = crewSites(world, 1, 8);
    expect(sites).toHaveLength(5);
    expect(sites[0].id).toBe(world.services[0].id);
    expect(sites.every((site) => world.builders.teams.some((team) => team.job === site.id))).toBe(true);
    expect(sites.length).toBeLessThanOrEqual(data.crew.sites);
  });
  it('waves for a finished building, not for one that was taken away', () => {
    const site = clinic(1);
    expect(wasFinished(world, site.id)).toBe(false);
    advanceServiceDays(world, 3);
    expect(wasFinished(world, site.id)).toBe(true);
    world.services = [];
    expect(wasFinished(world, site.id)).toBe(false);
  });
});

describe('outfits', () => {
  it('are unlocked by finished jobs, change nothing else, and are saved', () => {
    expect(outfits(world)).toEqual({ open: [], next: 5 });
    expect(dressTeam(world, 0, 'pink')).toBe(false);
    world.builders.teams[1].built = 15;
    expect(outfits(world)).toEqual({ open: ['pink', 'pirate'], next: 40 });
    const site = clinic(1);
    const before = [workRate(world, site), starsOf(world.builders.teams[0])];
    expect(dressTeam(world, 0, 'pirate')).toBe(true);
    expect(dressTeam(world, 0, 'dino')).toBe(false);
    expect([workRate(world, site), starsOf(world.builders.teams[0])]).toEqual(before);
    applySavedBuilders(world, JSON.parse(JSON.stringify(world.builders)));
    expect(world.builders.teams[0].outfit).toBe('pirate');
    applySavedBuilders(world, { ...world.builders, teams: [{ ...world.builders.teams[0], outfit: 'crown' }] });
    expect(world.builders.teams[0].outfit).toBeNull();
  });
});

describe('the fun layer', () => {
  const i18n = createI18n();
  addLateTexts(i18n);
  const camera = new THREE.PerspectiveCamera(50, 1.6, 1, 2000);
  const m = 8;
  const half = () => (world.size * m) / 2;
  const view = (time: number, more: Partial<FunView> = {}): FunView => ({
    dt: 0.016, time, x: 2, z: 9, zoom: 120, minute: 720, day: 5, running: true, low: false, motion: true, on: true, photo: false, camera, width: 1200, height: 800,
    place: (x, z, out) => void out.set(x * m - half(), 0, z * m - half()), ...more,
  });
  const make = () => {
    const mount = document.createElement('div');
    const sounds: string[] = [];
    const fun = createFun(world, { t: (key, vars) => i18n.t(key, vars), sound: (name) => sounds.push(name), animal: () => undefined }, new THREE.Scene(), mount, false);
    camera.position.set(2 * m - half() + 40, 60, 9 * m - half() + 60);
    camera.lookAt(2 * m - half(), 0, 9 * m - half());
    camera.updateMatrixWorld();
    const said = () => [...mount.querySelectorAll<HTMLElement>('.fun-bubble:not([hidden])')].map((item) => item.textContent);
    return { fun, sounds, said, mount };
  };

  it('answers a click with a line, a squeak and a gesture, and nothing in the city changes', () => {
    const site = clinic(1);
    const { fun, sounds, said } = make();
    fun.update(view(1));
    const before = JSON.stringify([world.builders, site, world.treasury]);
    const { spots } = fun.look();
    expect(spots).toHaveLength(data.crew.workers);
    expect(fun.click(5, 5, camera, 1200, 800)).toBe(false);
    expect(fun.click(spots[0].x, spots[0].y, camera, 1200, 800)).toBe(true);
    fun.update(view(1.1));
    expect(sounds).toEqual(['poke']);
    expect(Object.values(texts.fun.crew.poke)).toContain(said()[0]);
    fun.update(view(20));
    expect(said()).toEqual([]);
    expect(JSON.stringify([world.builders, site, world.treasury])).toBe(before);
  });

  it('jumps up from the tea break when clicked, and works on', () => {
    const site = clinic(1);
    const { fun, said } = make();
    fun.update(view(1));
    fun.perform(site.id, 'tea');
    fun.update(view(1.2));
    const { spots } = fun.look();
    fun.click(spots[1].x, spots[1].y, camera, 1200, 800);
    fun.update(view(1.3));
    expect(Object.values(texts.fun.crew.jump)).toContain(said()[0]);
    expect(fun.look().crews[0].forced).toBeNull();
  });

  it('draws every act of every crew without running out of shapes, and nothing when it is off or far away', () => {
    for (let i = 0; i < 5; i += 1) clinic(1 + i * 3);
    const { fun } = make();
    let most = 0;
    for (let shift = 0; shift < 8; shift += 1) {
      world.builders.teams.forEach((team, at) => (team.id = at + shift));
      fun.update(view(10 + shift * 100));
      for (const act of ['work', 'tea', 'oops', 'quirk'] as const) {
        for (const crew of fun.look().crews) fun.perform(crew.id, act);
        for (const later of [0, 9, 13]) {
          fun.update(view(10.6 + shift * 100 + later, { minute: shift % 2 ? 0 : 720 }));
          most = Math.max(most, fun.look().shapes);
        }
      }
    }
    expect(most).toBeGreaterThan(100);
    expect(most).toBeLessThan(data.maxShapes);
    fun.update(view(2000, { on: false }));
    expect(fun.look().shapes).toBe(0);
    fun.update(view(2001, { zoom: data.maxZoom + 1 }));
    expect(fun.look().shapes).toBe(0);
  });

  it('stands still and says nothing by itself with Reduced motion', () => {
    clinic(1);
    const { fun, said } = make();
    for (let time = 0; time < 600; time += 5) {
      fun.update(view(time, { motion: false }));
      expect(said()).toEqual([]);
    }
  });

  it('waves goodbye and says something of its own when the building is done', () => {
    clinic(1);
    const { fun, said } = make();
    fun.update(view(1));
    advanceServiceDays(world, 3);
    fun.update(view(2));
    expect(Object.values(texts.fun.crew.done.earlyBirds)).toContain(said()[0]);
    expect(fun.look().shapes).toBeGreaterThan(0);
    for (const later of [20, 25, 30]) fun.update(view(later, { dt: 5 }));
    expect(fun.look().shapes).toBe(0);
  });

  it('takes its bubbles away with it', () => {
    const { fun, mount } = make();
    fun.update(view(1));
    fun.dispose();
    expect(mount.children).toHaveLength(0);
  });

  it('has a line for every personality', () => {
    for (const id of BUILDERS.teams) {
      expect(Object.keys((texts.fun.crew.quirk as Record<string, object>)[id])).toHaveLength(3);
      expect(Object.keys((texts.fun.crew.done as Record<string, object>)[id])).toHaveLength(3);
    }
  });
});
