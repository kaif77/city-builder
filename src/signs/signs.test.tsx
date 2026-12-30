import { act, fireEvent, render, screen } from '@testing-library/react';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import data from '../data/signs.json';
import type { BuildingRecord } from '../engine/buildings';
import type { CityWarning } from '../engine/cityWarnings';
import { DEATHCARE } from '../engine/deathcare';
import type { ServiceRecord } from '../engine/services';
import { solveUtilities, type UtilityRecord } from '../engine/utilities';
import { standsOnMap } from '../engine/warningLog';
import type { TerrainWorld } from '../engine/world';
import { I18nextProvider } from 'react-i18next';
import { createI18n } from '../i18n';
import { addLateTexts } from '../i18n/late';
import { sitePins } from '../render/sitePins';
import { signKind, signLevel, supplyPins, type SupplyPin } from '../render/supplyPins';
import { flatWorld } from '../test/worlds';
import { SignLayer, type SignState } from './layer';
import { moreSigns, noteLeft, SIGN_OF, stoppedSigns } from './problems';
import { SignBubbles } from './SignBubbles';
import { edgeOf, signWords } from './words';

const i18n = createI18n();
addLateTexts(i18n);

/** Signs and their words, row by row (`docs/specs/building-signs.md` §19), and the bubbles on the page. */
const home = (id: string, x: number, more: Partial<BuildingRecord> = {}): BuildingRecord =>
  ({ id, typeId: 'homes', densityId: 'low', nameKey: 'zone.type.homes', x0: x, z0: 10, x1: x, z1: 10, cells: [{ x, z: 10 }], state: 'built', residents: 10, jobs: 0, capacity: 10, level: 1, floors: 2, placedBy: 'player', daysLeft: 0, builtDay: 1, paid: 0, noSewageDays: 0, ...more }) as unknown as BuildingRecord;
const service = (id: string, cardId: string, x: number): ServiceRecord =>
  ({ id, cardId, serviceId: cardId === 'cemetery' ? 'deathcare' : 'education', x0: x, z0: 14, x1: x + 1, z1: 15, daysLeft: 0, builtDay: 1, paid: 0, switchedOff: false, equipLevel: 0 }) as ServiceRecord;
const plant = (id: string, x: number, more: Partial<UtilityRecord> = {}): UtilityRecord =>
  ({ id, cardId: 'coalPlant', categoryId: 'power', nameKey: 'utility.name.coalPlant', x0: x, z0: 20, x1: x + 3, z1: 22, cells: [{ x, z: 20 }], state: 'running', daysLeft: 0, builtDay: 1, paid: 15000, stored: 0, wear: 0, ...more }) as unknown as UtilityRecord;
const warn = (id: CityWarning['id'], more: Partial<CityWarning> = {}): CityWarning => ({ id, level: 'now', key: `warn.${id}`, spot: { x: 12, z: 10 }, fix: null, ...more });

function town(homes: BuildingRecord[] = [home('a', 12)]): TerrainWorld {
  const world = flatWorld({ size: 64 });
  world.buildings = homes;
  world.population = 100;
  world.touchBuildings();
  world.touchUtilities();
  return world;
}
/** Every utility is there unless a test says otherwise. */
const supplied = (world: TerrainWorld, lacks: string[] = []) => ({
  ...solveUtilities(world), attention: lacks.length ? world.buildings.map((item) => item.id) : [],
  byBuilding: Object.fromEntries(world.buildings.map((item) => [item.id, { power: !lacks.includes('power'), water: !lacks.includes('water'), sewage: !lacks.includes('sewage'), garbage: !lacks.includes('garbage') }])),
}) as unknown as ReturnType<typeof solveUtilities>;
const pinsOf = (world: TerrainWorld, warnings: CityWarning[] = [], lacks: string[] = [], cell = 1, day = 3): SupplyPin[] => supplyPins(world, supplied(world, lacks), cell, moreSigns(world, warnings, day));
const kinds = (pins: SupplyPin[]) => pins.map((pin) => signKind(pin));
const words = (world: TerrainWorld, pin: SupplyPin, warnings: CityWarning[] = []) => signWords(i18n.t, world, pin, warnings);

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('each problem has its sign, its words and its button', () => {
  const one = (world: TerrainWorld, kind: string, warnings: CityWarning[] = [], lacks: string[] = [], day = 3) => {
    const pins = pinsOf(world, warnings, lacks, 1, day);
    expect(kinds(pins)).toEqual([kind]);
    const said = words(world, pins[0], warnings);
    // No raw key and no hole in the text.
    expect(said.text).not.toMatch(/\{|\}|^[a-z]+\.[a-z]/i);
    expect(said.text).toMatch(/[.!?]$/);
    return { ...said, level: signLevel(pins[0]) };
  };

  it('fire: goes by itself, and says when no engine can come', () => {
    const world = town();
    world.fires = [{ buildingId: 'a', out: false } as TerrainWorld['fires'][number]];
    expect(one(world, 'fire')).toMatchObject({ level: 'now', fix: null, label: '', text: 'This building is on fire, and no fire engine can reach it by road.' });
    world.fires = [{ buildingId: 'a', out: true } as TerrainWorld['fires'][number]];
    expect(pinsOf(world)).toEqual([]);
  });

  it.each([['broken', 'now'], ['waitingRoad', 'now']] as const)('a plant that is %s', (state, level) => {
    const world = town([]);
    world.utilities = [plant('p', 12, { state } as Partial<UtilityRecord>)];
    const said = one(world, state === 'broken' ? 'broken' : 'break');
    expect(said.level).toBe(level);
    expect(said.text).toContain('Coal');
    expect(said).toMatchObject(state === 'broken' ? { label: 'Repair', fix: { panel: 'plant', id: 'p' } } : { label: 'Draw a road', fix: { panel: 'roads' } });
  });

  it.each([['poor', 95, 'soon'], ['worn', 60, 'hint']] as const)('a %s plant', (kind, wear, level) => {
    const world = town([]);
    world.utilities = [plant('p', 12, { wear, cardId: 'gasPlant', nameKey: 'utility.name.gasPlant' } as Partial<UtilityRecord>)];
    expect(one(world, kind)).toMatchObject({ level, label: 'Repair', fix: { panel: 'plant', id: 'p' } });
  });

  it.each([['power', 'Add power', 'now'], ['water', 'Add water', 'now'], ['sewage', 'Add treatment', 'now'], ['garbage', 'Add a landfill', 'soon']] as const)('no %s: says why', (kind, label, level) => {
    const said = one(town(), kind, [], [kind]);
    expect(said).toMatchObject({ level, label, fix: { panel: 'utilities', tab: kind } });
    expect(said.text).toContain('No plant of this kind is running yet.');
  });

  it('ill people who left: stays while nobody treats them, goes when somebody does', () => {
    const world = town();
    noteLeft(world, world.buildings, 3);
    expect(one(world, 'ill')).toMatchObject({ level: 'now', label: 'Build a clinic', fix: { panel: 'services', tab: 'health' } });
    world.health = [{ buildingId: 'a', sick: 2, uncoveredDays: 1 }];
    expect(kinds(pinsOf(world, [], [], 1, 4))).toEqual(['ill']);
    world.health = [{ buildingId: 'a', sick: 2, uncoveredDays: 0 }];
    expect(pinsOf(world, [], [], 1, 5)).toEqual([]);
  });

  it('somebody waits to be laid to rest', () => {
    const world = town();
    world.deathcare = [{ buildingId: 'a', waiting: 1, uncoveredDays: DEATHCARE.uncollectedDays - 1 }];
    expect(pinsOf(world)).toEqual([]);
    world.deathcare = [{ buildingId: 'a', waiting: 1, uncoveredDays: DEATHCARE.uncollectedDays }];
    expect(one(world, 'rest')).toMatchObject({ level: 'now', fix: { panel: 'services', tab: 'deathcare' } });
  });

  it('wrong zone: says how many days are left', () => {
    const world = town([home('a', 12, { placedBy: 'growth', zoneValue: 1, wrongZoneDays: 5 } as Partial<BuildingRecord>)]);
    const said = one(world, 'emptying', [warn('emptying')]);
    expect(said).toMatchObject({ level: 'now', fix: { panel: 'zones' } });
    expect(said.text).toContain('2 days');
  });

  it('going downhill and abandoned open the card of the building', () => {
    const card = { label: 'Open the card', fix: { panel: 'card', tile: { x: 12, z: 10 } } };
    expect(one(town([home('a', 12, { declining: true })]), 'declining')).toMatchObject({ level: 'now', ...card });
    const said = one(town([home('a', 12, { state: 'abandoned' })]), 'abandoned');
    expect(said).toMatchObject({ level: 'soon', ...card });
    expect(said.text).toContain('Its zone was changed, or it went too long without what it needs.');
  });

  it.each([['cemeteryFull', 'now', { days: 4 }], ['cemeteryLow', 'soon', { free: 3, n: 9 }]] as const)('%s', (id, level, vars) => {
    const world = town([]);
    world.services = [service('s1', 'cemetery', 20)];
    const warning = warn(id, { level, key: id === 'cemeteryLow' ? 'warn.cemeteryLow.days' : `warn.${id}`, vars });
    expect(one(world, id, [warning])).toMatchObject({ level, label: 'See the choices', fix: { panel: 'service', id: 's1' } });
  });

  it.each([['roadNearFull', 'now', 'warn.road.near'], ['roadFilling', 'soon', 'warn.road.soon']] as const)('%s stands on the road', (id, level, key) => {
    const warning = warn(id, { level, key, vars: { cars: 900, room: 1000, percent: 90, days: 3 }, names: { road: 'bar.roads' }, fix: { panel: 'layers', layer: 'traffic' } });
    expect(one(town([]), id, [warning])).toMatchObject({ level, label: 'Traffic layer', fix: { panel: 'layers', layer: 'traffic' } });
  });

  it('a full school names itself', () => {
    const world = town([]);
    world.services = [service('s1', 'primarySchool', 20)];
    const pin: SupplyPin = { kind: 'schoolFull', x: 21, z: 15, top: 10, count: 1, buildingId: 's1', keys: ['schoolFull:s1'] };
    expect(words(world, pin)).toMatchObject({ label: 'See the choices', fix: { panel: 'service', id: 's1' } });
    expect(words(world, pin).text).toMatch(/^Primary school/i);
  });

  it('tall buildings far from a station, and smoke', () => {
    const world = town();
    const pin = (kind: 'tallFire' | 'smoke'): SupplyPin => ({ kind, x: 12, z: 10, top: 10, count: 1, buildingId: 'a', keys: [`${kind}:a`] });
    expect(words(world, pin('tallFire'))).toMatchObject({ label: 'Add a fire station', fix: { panel: 'services', tab: 'fire' } });
    expect(words(world, pin('smoke'))).toMatchObject({ label: 'Open the card', fix: { panel: 'card' } });
    expect(edgeOf(pin('smoke'))).toBe('soon');
  });

  it('a stopped rebuild turns its hourglass red, or amber when the player paused it; one that only waits stays plain', () => {
    const world = town([home('a', 12, { rebuild: { value: 3, order: 1, perDay: 2 } } as unknown as Partial<BuildingRecord>), home('b', 40, { rebuild: { value: 3, order: 1, perDay: 2 } } as unknown as Partial<BuildingRecord>)]);
    const plain = sitePins(world, 1);
    expect(kinds(plain)).toEqual(['wait', 'wait']);
    expect(words(world, plain[0])).toMatchObject({ label: 'Open Builders', fix: { panel: 'builders' } });
    for (const level of ['now', 'soon'] as const) {
      const pins = sitePins(world, 1, { homes: new Set(['a']), level });
      expect(kinds(pins)).toEqual(['rebuildStopped', 'wait']);
      expect(signLevel(pins[0])).toBe(level);
      const warning = warn('rebuildStopped', { level, key: 'warn.rebuildStopped.road', vars: { n: 1 }, fix: { panel: 'roads' } });
      expect(words(world, pins[0], [warning])).toMatchObject({ label: 'See what to do', fix: { panel: 'roads' } });
    }
    expect(stoppedSigns(world, [])).toBeNull();
  });

  it('building work says who works there and how far it is', () => {
    const world = town([home('z', 12, { state: 'constructing', placedBy: 'growth', daysLeft: 1 })]);
    const [pin] = sitePins(world, 1);
    expect(signLevel(pin)).toBe('work');
    expect(words(world, pin).text).toMatch(/^Zone builders work here\. Done: \d+ %\.$/);
  });

  it('when the game does not know the cause it says so', () => {
    const world = town();
    const pin: SupplyPin = { kind: 'power', x: 12, z: 10, top: 10, count: 1, buildingId: 'gone', keys: ['power:gone'] };
    expect(words(world, pin).text).toContain('The cause is not known yet.');
  });
});

describe('one sign for each building', () => {
  it('the worst shows, and its words count the rest', () => {
    const world = town();
    world.fires = [{ buildingId: 'a', out: false } as TerrainWorld['fires'][number]];
    const pins = pinsOf(world, [], ['power', 'water']);
    expect(kinds(pins)).toEqual(['fire']);
    expect(pins[0].hidden).toEqual(['power:a', 'water:a']);
    expect(words(world, pins[0]).more).toBe('And 2 more problems here.');
    world.fires = [];
    expect(words(world, pinsOf(world, [], ['power', 'water'])[0]).more).toBe('And 1 more problem here.');
    expect(words(world, pinsOf(world, [], ['water'])[0]).more).toBeNull();
  });

  it('homes with the same trouble share a sign from far away, and the words say how many', () => {
    const world = town([12, 13, 14, 15, 16, 17].map((x) => home(`h${x}`, x)));
    expect(pinsOf(world, [], ['power'])).toHaveLength(6);
    const [pin, ...rest] = pinsOf(world, [], ['power'], 32);
    expect(rest).toEqual([]);
    expect(pin.count).toBe(6);
    expect(words(world, pin).text).toContain('6 buildings have no power');
  });

  it('a building that is gone has no sign, and one that comes back has it again', () => {
    const world = town();
    const kept = world.buildings;
    world.buildings = [];
    expect(pinsOf(world, [], ['power'])).toEqual([]);
    world.buildings = kept;
    expect(kinds(pinsOf(world, [], ['power']))).toEqual(['power']);
  });
});

describe('what stays at the side', () => {
  it('only what is about the whole city', () => {
    for (const id of Object.keys(SIGN_OF) as CityWarning['id'][]) expect(standsOnMap(warn(id))).toBe(true);
    for (const id of ['moneyLow', 'approvalDrop', 'coldTomorrow', 'decision', 'buildersBusy', 'slowGrowth', 'rubbishFull'] as const) expect(standsOnMap(warn(id, { spot: null }))).toBe(false);
    expect(standsOnMap(warn('needSchool'))).toBe(false);
  });
});

describe('the bubbles on the page', () => {
  const calm: SignState = { tool: false, quiet: false, phone: false, running: true };
  /** A camera straight above cell 32, 32, with the whole map in view. */
  function setUp(state: SignState = calm) {
    vi.useFakeTimers();
    Object.assign(window, { innerWidth: 1000, innerHeight: 800 });
    const world = town([home('a', 32, { z0: 32, z1: 32, cells: [{ x: 32, z: 32 }] }), home('b', 20, { z0: 32, z1: 32, cells: [{ x: 20, z: 32 }] })]);
    const sound = vi.fn();
    let hour = 1;
    const layer = new SignLayer(world, { warnings: () => [], clock: () => ({ day: 1, hour }), text: (pin) => words(world, pin).text, sound });
    const camera = new THREE.PerspectiveCamera(45, 1000 / 800, 1, 4000);
    const look = (x: number, height = 700) => {
      const m = world.cellMeters;
      camera.position.set((x - 32) * m, height, 1);
      camera.lookAt((x - 32) * m, 0, 0);
      camera.updateMatrixWorld();
      layer.frame({ camera, width: 1000, height: 800, yaw: 0, x, z: 32, mark: `${x}:${height}` });
    };
    look(32);
    layer.sync([]);
    const onFix = vi.fn();
    const onFly = vi.fn();
    const ui = (next: SignState) => <I18nextProvider i18n={i18n}><SignBubbles layer={layer} world={world} warnings={[]} state={next} onFix={onFix} onFly={onFly} /></I18nextProvider>;
    const view = render(ui(state));
    const run = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
    const lose = (lacks: string[]) => act(() => { hour += 1; layer.sync(pinsOf(world, [], lacks)); });
    return { layer, world, look, run, lose, sound, onFix, onFly, set: (next: SignState) => view.rerender(ui(next)) };
  }

  it('says what is wrong, reads it out once, makes one sound, and closes by itself', () => {
    const { run, lose, sound, layer } = setUp();
    lose(['power']);
    run(200);
    expect(screen.getAllByTestId('sign-bubble')).toHaveLength(2);
    expect(screen.getAllByTestId('sign-bubble')[0]).toHaveTextContent('No power here');
    expect(screen.getByTestId('sign-said')).toHaveTextContent('No power here');
    expect(sound).toHaveBeenCalledTimes(1);
    run(10_500);
    expect(screen.queryByTestId('sign-bubble')).toBeNull();
    expect(layer.turns.open).toEqual([]);
  });

  it('two bubbles side by side never cover each other, whatever the camera does', () => {
    const { run, lose, look } = setUp();
    lose(['power']);
    run(200);
    for (const [x, height] of [[32, 700], [30, 600], [26, 900], [34, 800]]) {
      look(x, height);
      run(100);
      const spots = screen.getAllByTestId('sign-bubble').map((item) => item.parentElement!.style).filter((style) => style.visibility !== 'hidden').map((style) => style.transform.match(/-?\d+/g)!.map(Number));
      expect(spots.length).toBeGreaterThan(0);
      if (spots.length === 2) expect(Math.abs(spots[0][0] - spots[1][0]) >= data.bubble.width || Math.abs(spots[0][1] - spots[1][1]) >= data.bubble.height).toBe(true);
    }
  });

  it('the fix button opens what helps and closes the words; × only closes them', () => {
    const { run, lose, onFix } = setUp();
    lose(['water']);
    run(200);
    fireEvent.click(screen.getAllByTestId('sign-fix')[0]);
    expect(onFix).toHaveBeenCalledWith({ panel: 'utilities', tab: 'water' });
    expect(screen.getAllByTestId('sign-bubble')).toHaveLength(1);
    fireEvent.click(screen.getByTestId('sign-close'));
    expect(screen.queryByTestId('sign-bubble')).toBeNull();
    expect(onFix).toHaveBeenCalledTimes(1);
  });

  it('Esc closes the words first, but an open panel comes before them', () => {
    const { run, lose } = setUp();
    const after = vi.fn();
    window.addEventListener('keydown', after);
    lose(['power']);
    run(200);
    const panel = document.createElement('div');
    panel.className = 'tool-panel';
    document.body.append(panel);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(after).toHaveBeenCalledTimes(1);
    panel.remove();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(after).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('sign-bubble')).toBeNull();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(after).toHaveBeenCalledTimes(2);
    window.removeEventListener('keydown', after);
  });

  it('hover: 0.2 s to open, held while the mouse is on it, 0.4 s to close', () => {
    const { run, layer, world } = setUp();
    const worn: SupplyPin = { kind: 'worn', x: 32, z: 32, top: 14, count: 1, buildingId: '', plantId: 'p', keys: ['worn:p'] };
    world.utilities = [plant('p', 32, { wear: 60 } as Partial<UtilityRecord>)];
    act(() => layer.sync([worn]));
    // The mouse has been elsewhere for a while.
    run(3000);
    layer.hover(worn);
    run(data.hover.openSeconds * 1000 - 100);
    expect(screen.queryByTestId('sign-bubble')).toBeNull();
    run(100);
    expect(screen.getByTestId('sign-bubble')).toHaveAttribute('data-by', 'hover');
    layer.hover(null);
    layer.hold('worn:p');
    run(3000);
    expect(screen.getByTestId('sign-bubble')).toBeInTheDocument();
    layer.hold(null);
    run(data.hover.closeSeconds * 1000 - 100);
    expect(screen.getByTestId('sign-bubble')).toBeInTheDocument();
    run(200);
    expect(screen.queryByTestId('sign-bubble')).toBeNull();
  });

  it('never opens under the mouse by itself', () => {
    const { run, lose, layer } = setUp();
    layer.noteMouse({ x: 600, y: 300 });
    lose(['power']);
    run(200);
    // Home a opens under its sign instead; nothing covers the mouse.
    for (const item of screen.getAllByTestId('sign-bubble')) {
      const [left, top] = item.parentElement!.style.transform.match(/-?\d+/g)!.map(Number);
      expect(600 < left || 600 > left + data.bubble.width || 300 < top || 300 > top + data.bubble.height).toBe(true);
    }
    layer.noteMouse(null);
    run(200);
    expect(layer.turns.open).toHaveLength(2);
  });

  it('a first tap reads the sign, a second one is left to the map', () => {
    const { run, layer, lose } = setUp({ ...calm, quiet: true, phone: true });
    lose(['garbage']);
    run(200);
    const pin = layer.turns.near(32, 32, 3)!;
    act(() => expect(layer.tap(pin, true)).toBe(true));
    expect(screen.getByTestId('sign-bubble')).toHaveTextContent('Nobody picks up the rubbish');
    expect(layer.tap(pin, true)).toBe(false);
  });

  it('Show opens the words once the place is in sight and puts the keyboard in them; Esc gives it back', () => {
    const { run, layer, look } = setUp();
    const button = document.createElement('button');
    document.body.append(button);
    button.focus();
    const worn: SupplyPin = { kind: 'worn', x: 32, z: 32, top: 14, count: 1, buildingId: '', keys: ['worn:p'] };
    act(() => layer.sync([worn]));
    look(300);
    layer.show({ x: 32, z: 32 }, 'worn');
    run(300);
    expect(screen.queryByTestId('sign-bubble')).toBeNull();
    look(32);
    run(200);
    expect(screen.getByTestId('sign-bubble')).toHaveAttribute('data-by', 'show');
    expect(screen.getByTestId('sign-bubble').contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(document.activeElement).toBe(button);
    button.remove();
  });

  it('an arrow points to a serious problem out of sight, and flies there', () => {
    const { run, lose, look, onFly } = setUp();
    look(300);
    lose(['power', 'garbage']);
    run(200);
    const arrow = screen.getByTestId('sign-arrow');
    expect(arrow).toHaveAttribute('data-sign', 'power');
    // To the left, where the homes are.
    expect(arrow.style.transform).toMatch(/^translate\((8|9|1\d)px/);
    fireEvent.click(arrow);
    expect(onFly.mock.calls[0][0].buildingId).toBe('a');
    look(32);
    run(200);
    expect(screen.queryByTestId('sign-arrow')).toBeNull();
  });

  it('an arrow never stands on open words', () => {
    const { run, layer, look } = setUp();
    look(32);
    const near: SupplyPin = { kind: 'power', x: 32, z: 32, top: 14, count: 1, buildingId: 'a', keys: ['power:a'] };
    // Out of sight at the right, level with the words.
    const away: SupplyPin = { kind: 'fire', x: 300, z: 32, top: 14, count: 1, buildingId: 'b', keys: ['fire:b'] };
    act(() => layer.sync([near, away]));
    run(200);
    // The sign wanders to the right edge, and its words with it.
    for (let x = 32; x > 10; x -= 1) {
      look(x);
      run(100);
      const spot = (id: string) => screen.queryByTestId(id)?.closest<HTMLElement>('[style*="translate"]')?.style.transform.match(/-?\d+/g)?.map(Number);
      const [words, arrow] = [spot('sign-bubble'), spot('sign-arrow')];
      if (!words || !arrow) continue;
      const clear = arrow[0] >= words[0] + data.bubble.width || arrow[0] + data.arrows.size <= words[0] || arrow[1] >= words[1] + data.bubble.height || arrow[1] + data.arrows.size <= words[1];
      expect(clear).toBe(true);
    }
  });

  it('with a tool in hand arrows stay and words wait', () => {
    const { run, lose, look, set } = setUp({ ...calm, tool: true });
    lose(['power']);
    run(200);
    expect(screen.queryByTestId('sign-bubble')).toBeNull();
    look(300);
    run(200);
    expect(screen.getByTestId('sign-arrow')).toBeInTheDocument();
    look(32);
    set(calm);
    run(200);
    expect(screen.getAllByTestId('sign-bubble')).toHaveLength(2);
  });

  it('good news: green, 4 seconds, one every 20 seconds, only in sight, and never on Quiet or with a tool', () => {
    const { run, layer } = setUp();
    const near = { text: 'Homes grew to level 2', x0: 32, z0: 32, x1: 32, z1: 32, height: 6 };
    const far = { ...near, x0: 5000, x1: 5000 };
    run(100);
    act(() => {
      expect(layer.cheer([near], { tool: true, quiet: false })).toBeNull();
      expect(layer.cheer([near], { tool: false, quiet: true })).toBeNull();
      expect(layer.cheer([far], { tool: false, quiet: false })).toBeNull();
      expect(layer.cheer([far, near], { tool: false, quiet: false })).toBe(near);
    });
    expect(screen.getByTestId('sign-good')).toHaveTextContent('Homes grew to level 2');
    run(data.good.seconds * 1000);
    expect(screen.queryByTestId('sign-good')).toBeNull();
    expect(layer.cheer([near], { tool: false, quiet: false })).toBeNull();
    run((data.good.gapSeconds - data.good.seconds) * 1000);
    act(() => expect(layer.cheer([near], { tool: false, quiet: false })).toBe(near));
  });

  it('picking up a tool hides open words at once, before the next look', () => {
    const { run, lose, set } = setUp();
    lose(['power']);
    run(200);
    expect(screen.getAllByTestId('sign-bubble')).toHaveLength(2);
    set({ ...calm, tool: true });
    expect(screen.queryByTestId('sign-bubble')).toBeNull();
  });

  it('photo mode, Walk and Drive show none of it', () => {
    const { run, lose, layer } = setUp();
    lose(['power']);
    run(200);
    act(() => layer.setShown(false));
    run(200);
    expect(screen.queryByTestId('sign-bubble')).toBeNull();
    expect(screen.queryByTestId('sign-arrow')).toBeNull();
  });
});
