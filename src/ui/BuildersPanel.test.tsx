import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { privateBuilders, syncBuilders, waitsForTeam } from '../engine/builders';
import { growCity, startBuilding } from '../engine/buildings';
import { createDistrict } from '../engine/districts';
import { lotsOf } from '../engine/lots';
import { advanceRebuilding, planZoneBrush, zoneBrushCommand } from '../engine/rebuild';
import { workList, type WorkRow } from '../engine/workList';
import type { TerrainWorld } from '../engine/world';
import { zoneValue } from '../engine/zones';
import { createI18n } from '../i18n';
import { sitePins } from '../render/sitePins';
import { SupplyPinLayer, type SupplyPin } from '../render/supplyPins';
import * as THREE from 'three';
import { flatWorld } from '../test/worlds';
import { BuildersPanel } from './BuildersPanel';

/** One list of all work: working now, waiting, stopped (owner request 2026-12-29, builder-teams.md §5). */
const LOW = zoneValue('homes', 'low');
const HIGH = zoneValue('homes', 'high');
const SHOPS = zoneValue('shops', 'low');
let world: TerrainWorld;
const i18n = createI18n();
beforeEach(() => {
  world = flatWorld({ size: 60, mode: 'classic' });
  world.population = 500;
  world.demandNow = { homes: 100, shops: 50, offices: 50, industry: 50 };
  for (const z of [10, 25, 40]) for (let x = 2; x <= 57; x += 1) world.addRoadCell(x, z);
});
afterEach(cleanup);
const paint = (value: number, x0: number, z0: number, x1: number, z1: number) => {
  for (let z = z0; z <= z1; z += 1) for (let x = x0; x <= x1; x += 1) world.setZoneValue(x, z, value);
};
const clinics = (n: number) => {
  for (let i = 0; i < n; i += 1) world.services = [...world.services, { id: `s${i}`, cardId: 'clinic', serviceId: 'health', x0: 4 + i * 3, z0: 41, x1: 5 + i * 3, z1: 42, daysLeft: 2, builtDay: 0, paid: 0, switchedOff: false, equipLevel: 0 } as never];
  syncBuilders(world);
};
/** A street of finished low homes, all painted high. */
const marked = () => {
  paint(LOW, 4, 11, 30, 14);
  for (const lot of [...lotsOf(world)]) Object.assign(startBuilding(world, lot)!, { state: 'built', daysLeft: 0 });
  const plan = planZoneBrush(world, 'zone', { brush: 'rect', start: { x: 4, z: 11 }, end: { x: 30, z: 14 } }, HIGH, { mode: 'classic', residents: 20_000 });
  zoneBrushCommand(world, plan)!.do();
  return plan.homes.mark.length;
};
const row = (rows: WorkRow[], id: string) => rows.find((item) => item.id === id);
const sum = (rows: WorkRow[]) => rows.reduce((total, item) => total + item.n, 0);

describe('what the list holds', () => {
  it('is empty in a city where nothing is built', () => {
    expect(workList(world)).toEqual({ working: [], waiting: [], stopped: [] });
  });
  it('zone sites work, the plots left over wait, and every one is counted once', () => {
    paint(LOW, 4, 26, 57, 29);
    const plots = lotsOf(world).length;
    for (let i = 0; i < 4; i += 1) growCity(world, 0.1, { day: 5, mode: 'classic', demand: world.demandNow! });
    const list = workList(world);
    expect(row(list.working, 'zone-homes-low')).toMatchObject({ n: privateBuilders(world).busy, line: { key: 'builders.work.zoneSites' } });
    expect(sum(list.working) + sum(list.waiting)).toBe(plots);
    expect(list.waiting[0]).toMatchObject({ line: { key: 'builders.work.plots' }, fix: null });
    expect(list.waiting[0].places).toHaveLength(list.waiting[0].n);
  });
  it('homes to rebuild wait with their pace, then work in a row of their own', () => {
    const homes = marked();
    const waiting = row(workList(world).waiting, 'rebuild-high')!;
    expect(waiting).toMatchObject({ n: homes, progress: 0, line: { vars: { begun: 0, all: homes, nights: Math.ceil(homes / Math.ceil(homes / 10)) } } });
    const { gone, started } = advanceRebuilding(world);
    const next = row(workList(world).waiting, 'rebuild-high')!;
    expect(next.line.vars).toMatchObject({ begun: gone.length, all: homes });
    expect(next.progress).toBeCloseTo(gone.length / homes);
    expect(row(workList(world).working, 'rebuild-homes-high')!.n).toBe(started.length);
    expect(row(workList(world).waiting, 'rebuild-high')!.n).toBe(homes - gone.length);
  });
  it('says why something stands still, with what to open', () => {
    // No demand for shops, no road for homes, a pause, and homes that cannot be rebuilt.
    world.demandNow!.shops = 0;
    paint(SHOPS, 4, 26, 10, 29);
    paint(LOW, 4, 50, 10, 53);
    paint(LOW, 40, 26, 46, 29);
    createDistrict(world, { name: 'East' });
    world.districts[0].pauseGrowth = true;
    for (let z = 26; z <= 29; z += 1) for (let x = 40; x <= 46; x += 1) world.districtCells[world.cellIndex(x, z)] = world.districts[0].id;
    const { stopped } = workList(world);
    expect(row(stopped, 'lot-shops-low-info.lot.noDemand')!.fix).toEqual({ panel: 'demand', type: 'shops' });
    expect(row(stopped, 'lot-homes-low-info.lot.noRoad')!.fix).toEqual({ panel: 'roads' });
    expect(row(stopped, 'lot-homes-low-info.lot.paused')!.fix).toEqual({ panel: 'districts' });
    expect(workList(world).waiting).toEqual([]);
  });
  it('homes whose rebuilding stopped are not in the waiting list', () => {
    const homes = marked();
    world.demandNow!.homes = 5;
    const list = workList(world);
    expect(row(list.stopped, 'rebuild-high-demand')).toMatchObject({ n: homes, fix: { panel: 'demand' }, line: { key: 'rebuild.wait.demand' } });
    expect(row(list.waiting, 'rebuild-high')).toBeUndefined();
  });
  it('a paused big project stands under Stopped and can go on', () => {
    world.landmarks = [{ id: 'l1', cardId: 'monument', x0: 4, z0: 41, x1: 6, z1: 43, left: 6, paused: true } as never];
    expect(workList(world).stopped).toMatchObject([{ id: 'project-l1', resume: 'l1', n: 1 }]);
  });
  it('without teams everything the player placed is in one row for each kind', () => {
    world.builders.on = false;
    clinics(3);
    expect(row(workList(world).working, 'plain-service.building.clinic')!.n).toBe(3);
  });
  it('what a team does or what stands in line is not listed twice', () => {
    clinics(7);
    expect(world.services.filter((item) => waitsForTeam(world, item.id))).toHaveLength(2);
    expect(workList(world)).toEqual({ working: [], waiting: [], stopped: [] });
  });
});

describe('the signs on the map', () => {
  const zones = (cell: number) => sitePins(world, cell).filter((pin) => pin.zone);
  it('a ring over every zone site that fills, one each from close by and joined from further away', () => {
    paint(LOW, 4, 26, 57, 29);
    for (let i = 0; i < 4; i += 1) growCity(world, 0.1, { day: 5, mode: 'classic', demand: world.demandNow! });
    const sites = world.buildings.filter((item) => item.state === 'constructing');
    expect(sites.length).toBeGreaterThan(5);
    expect(zones(1).map((pin) => pin.count)).toEqual(sites.map(() => 1));
    for (const site of sites) site.daysLeft = 0.001;
    expect(zones(1).every((pin) => pin.kind === 'work-7')).toBe(true);
    const far = zones(8);
    expect(far.length).toBeLessThan(sites.length);
    expect(far.reduce((total, pin) => total + pin.count, 0)).toBe(sites.length);
    expect(sites.map((site) => site.id)).toContain(far[0].buildingId);
    for (const site of sites) site.state = 'built';
    expect(zones(1)).toEqual([]);
  });
  it('an hourglass over homes that wait to be rebuilt, gone when their turn comes', () => {
    const homes = marked();
    expect(zones(1)).toHaveLength(homes);
    expect(zones(1).every((pin) => pin.kind === 'wait')).toBe(true);
    // 27 tiles of street: two or three signs, not a forest of them.
    expect(zones(2).length).toBeLessThanOrEqual(3);
    const { gone, started } = advanceRebuilding(world);
    expect(zones(1).filter((pin) => pin.kind === 'wait')).toHaveLength(homes - gone.length);
    expect(zones(1).filter((pin) => pin.kind !== 'wait')).toHaveLength(started.length);
  });
  it('are joined even from close by when a whole city waits', () => {
    paint(LOW, 2, 11, 57, 22);
    for (const lot of [...lotsOf(world)]) Object.assign(startBuilding(world, lot)!, { state: 'built', daysLeft: 0 });
    world.buildings = Array.from({ length: 151 }, (_, i) => ({ ...world.buildings[i % world.buildings.length], id: `w${i}`, rebuild: { value: HIGH, perDay: 1, stroke: 1 } }));
    expect(zones(1).length).toBeLessThan(20);
    world.buildings = world.buildings.slice(0, 150);
    expect(zones(1)).toHaveLength(150);
  });
  it('a click finds the hourglass beside the sign of a missing pipe, and the sign itself', () => {
    const at = { x: 30, z: 30, top: 0, count: 1, buildingId: 'b1' };
    const camera = new THREE.PerspectiveCamera(50, 1, 1, 1000);
    camera.position.set(0, 200, 200);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const hits = (pin: SupplyPin) => {
      const layer = new SupplyPinLayer();
      layer.set([pin], world);
      return Array.from({ length: 200 }, (_, x) => x + 400).filter((x) => layer.hit(x, 480, camera, 1000, 1000));
    };
    const power = hits({ ...at, kind: 'power' });
    const waits = hits({ ...at, kind: 'wait', zone: true });
    expect(power.length).toBeGreaterThan(10);
    expect(waits.length).toBeGreaterThan(10);
    expect(waits[Math.floor(waits.length / 2)]).toBeGreaterThan(power[power.length - 1]);
  });
  it('stay with the teams switched off, and take nothing from the signs of the teams', () => {
    clinics(7);
    marked();
    expect(sitePins(world, 8).filter((pin) => !pin.zone).map((pin) => pin.count)).toEqual(Array(7).fill(1));
    world.builders.on = false;
    expect(sitePins(world, 8).some((pin) => pin.zone)).toBe(true);
    expect(sitePins(world, 8).some((pin) => !pin.zone)).toBe(false);
  });
});

describe('the panel', () => {
  it('shows a bar for each team and for the zones', () => {
    clinics(1);
    paint(LOW, 4, 26, 57, 29);
    growCity(world, 0.1, { day: 5, mode: 'classic', demand: world.demandNow! });
    for (const site of world.buildings) site.daysLeft /= 2;
    show();
    const bars = screen.getAllByRole('progressbar');
    expect(bars.map((bar) => bar.getAttribute('aria-label'))).toEqual(['Clinic', 'Homes, Low']);
    expect(Number(bars[1].getAttribute('aria-valuenow'))).toBeGreaterThanOrEqual(50);
    expect(screen.getByTestId('work-zone-homes-low').textContent).toContain('Zone builders are at work');
  });
  const show = () => {
    const calls = { onPlace: vi.fn(), onFix: vi.fn(), onResume: vi.fn() };
    const none = () => undefined;
    render(<I18nextProvider i18n={i18n}><BuildersPanel world={world} {...calls} onShow={none} onUp={none} onCancel={none} onSecond={none} onRename={() => true} onDress={none} onCareful={none} onSwitch={none} onYard={none} onClose={none} /></I18nextProvider>);
    return calls;
  };
  it('counts teams, line, zones and stops under three headings', () => {
    clinics(7);
    world.demandNow!.shops = 0;
    paint(SHOPS, 4, 26, 10, 29);
    const stopped = sum(workList(world).stopped);
    show();
    expect(screen.getByTestId('work-working').textContent).toBe('Working now: 5');
    expect(screen.getByTestId('work-waiting').textContent).toBe('Waiting: 2');
    expect(screen.getByTestId('work-stopped').textContent).toBe(`Stopped: ${stopped}`);
    expect(within(screen.getByTestId('builders-line')).getAllByRole('listitem')).toHaveLength(2);
  });
  it('Show goes from place to place, and the fix button opens the right panel', () => {
    world.demandNow!.shops = 0;
    paint(SHOPS, 4, 26, 30, 29);
    const { places } = workList(world).stopped[0];
    const calls = show();
    const id = 'lot-shops-low-info.lot.noDemand';
    fireEvent.click(screen.getByTestId(`work-show-${id}`));
    fireEvent.click(screen.getByTestId(`work-show-${id}`));
    expect(calls.onPlace.mock.calls.map(([tile]) => tile)).toEqual(places.slice(0, 2));
    fireEvent.click(screen.getByTestId(`work-fix-${id}`));
    expect(calls.onFix).toHaveBeenCalledWith({ panel: 'demand', type: 'shops' });
  });
  it('works with the teams switched off, and lets a paused project go on', () => {
    world.builders.on = false;
    world.landmarks = [{ id: 'l1', cardId: 'monument', x0: 4, z0: 41, x1: 6, z1: 43, left: 6, paused: true } as never];
    const calls = show();
    fireEvent.click(screen.getByTestId('work-resume-project-l1'));
    expect(calls.onResume).toHaveBeenCalledWith('l1');
  });
});
