import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n';
import type { BuildingSupplyInfo, BuildingSupplyRow, Checklist, UtilityMeter } from '../engine/supplyInfo';
import { PlacePanel } from './PlacePanel';
import { SupplyMeters } from './SupplyMeters';
import { SupplyNotice } from './SupplyNotice';
import { SupplyPanel } from './SupplyPanel';
import { UtilityPanel } from './UtilityPanel';

/** What a player reads about supply and money before and after building (owner play-test 2026-12-28). */

const i18n = createI18n();
beforeAll(async () => {
  await i18n.init();
});

const nothing = () => undefined;
const money = (value: number) => `◉ ${Math.round(value)}`;
const meter = (over: Partial<UtilityMeter>): UtilityMeter => ({ kind: 'power', used: 3.6, made: 4, percent: 90, missing: 0, worst: over.made ?? 4, weather: false, state: 'near', ...over });

describe('the four meters', () => {
  it('says the figures in words, not only in colour, and opens the checklist', () => {
    const onOpen = vi.fn();
    render(
      <SupplyMeters
        active={false}
        onOpen={onOpen}
        meters={[meter({}), meter({ kind: 'water', state: 'short', missing: 3, used: 14, made: 12, percent: 117 }), meter({ kind: 'garbage', state: 'ok', used: 9, made: 90, percent: 10 })]}
      />,
    );
    expect(screen.getByTestId('supply-meter-power').getAttribute('aria-label')).toBe('Power is nearly full: 3.6 of 4 in use');
    expect(screen.getByTestId('supply-meter-water').getAttribute('aria-label')).toBe('Water is short: 14 asked for, 12 made. Buildings without it: 3');
    expect(screen.getByTestId('supply-meter-water').textContent).toContain('!');
    expect(screen.getByTestId('supply-meter-garbage').textContent).not.toContain('!');
    fireEvent.click(screen.getByTestId('supply-meter-water'));
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('warns early with a button to the right cards, and says "full" when it is', () => {
    const onBuild = vi.fn();
    const { rerender } = render(<SupplyNotice meter={meter({})} onBuild={onBuild} onClose={nothing} />);
    expect(screen.getByTestId('supply-notice').textContent).toContain('Power is nearly full: 3.6 of 4 MW');
    fireEvent.click(screen.getByTestId('supply-notice-build'));
    expect(onBuild).toHaveBeenCalledOnce();
    rerender(<SupplyNotice meter={meter({ kind: 'garbage', used: 95, made: 90 })} onBuild={onBuild} onClose={nothing} />);
    expect(screen.getByTestId('supply-notice').textContent).toContain('Garbage is full: 95 of 90 tonnes a day');
    rerender(<SupplyNotice meter={meter({ used: 3, worst: 2.4, weather: true })} onBuild={onBuild} onClose={nothing} />);
    expect(screen.getByTestId('supply-notice').textContent).toContain('can leave only 2.4 MW, and 3 MW is in use');
    rerender(<SupplyNotice meter={meter({ used: 3, made: 2.4, weather: true })} onBuild={onBuild} onClose={nothing} />);
    expect(screen.getByTestId('supply-notice').textContent).toContain('The weather has cut power to 2.4 MW');
  });
});

describe('a building card', () => {
  const row = (over: Partial<BuildingSupplyRow>): BuildingSupplyRow => ({
    kind: 'power', ok: true, reason: 'ok', used: 4.2, made: 4, hasSource: true, nearestTiles: 50, gap: null, gapTiles: 0, ...over,
  });
  const info: BuildingSupplyInfo = {
    id: 'h1', nameKey: 'building.name.house', inactive: true, state: 'built', typeId: 'homes', people: 0, capacity: 6, tax: 0, upkeep: 0, goodArea: 0, level: null,
    rows: [
      row({ ok: false, reason: 'full' }),
      row({ kind: 'water', ok: false, reason: 'reach' }),
      row({ kind: 'sewage', ok: false, reason: 'noRoad' }),
      row({ kind: 'garbage', ok: false, reason: 'building' }),
    ],
  };
  const checklist: Checklist = { built: 1, allGood: false, rows: [{ kind: 'power', missing: 2, next: true, supply: 4, demand: 4.2, short: 0.2, broken: null, waiting: [], coming: null, covered: false }] };
  const panel = (over: Partial<Parameters<typeof SupplyPanel>[0]> = {}) => (
    <SupplyPanel
      view={{ kind: 'building', info }} checklist={checklist} sandbox={false} formatMoney={money}
      onBuild={nothing} onShow={nothing} onNext={nothing} onShowGap={nothing} onClose={nothing} {...over}
    />
  );

  it('names a broken road and shows it, instead of offering another plant', () => {
    const onShowGap = vi.fn();
    const gap = { tiles: [{ x: 29, z: 70 }] };
    const cut = { ...info, rows: [row({ ok: false, reason: 'gap', gap, gapTiles: 7 }), row({ kind: 'garbage', ok: false, reason: 'gap', gap, gapTiles: 1 })] };
    const { rerender } = render(panel({ view: { kind: 'building', info: cut }, onShowGap }));
    expect(screen.getByTestId('supply-brow-power').textContent).toContain('The road is broken 7 tiles from here, so power cannot pass. Draw road over the missing 1 tile.');
    expect(screen.getByTestId('supply-brow-garbage').textContent).toContain('broken 1 tile from here, so trucks cannot pass');
    expect(screen.queryByTestId('supply-fix-power')).toBeNull();
    fireEvent.click(screen.getByTestId('supply-gap-power'));
    expect(onShowGap).toHaveBeenCalledWith(gap);
    const list = (short: number): Checklist => ({ built: 9, allGood: false, rows: [{ kind: 'power', missing: 7, next: true, supply: 64, demand: 4, short, broken: { gap, buildings: 7 }, waiting: [], coming: null, covered: false }] });
    rerender(panel({ view: { kind: 'checklist' }, checklist: list(0), onShowGap }));
    expect(screen.getByTestId('supply-row-power').textContent).toContain('The road is broken and cuts off 7 buildings.');
    expect(screen.getByTestId('supply-gap-power').className).toBe('primary');
    expect(screen.getByTestId('supply-build-power').className).toBe('');
    // Full plants come first: joining the road would not help yet.
    rerender(panel({ view: { kind: 'checklist' }, checklist: list(3), onShowGap }));
    expect(screen.getByTestId('supply-row-power').textContent).toContain('Your plants are full');
    expect(screen.queryByTestId('supply-gap-power')).toBeNull();
  });

  it('gives the real reason for each utility, and the money', () => {
    render(panel());
    // A full plant 50 tiles away used to read "not reached".
    expect(screen.getByTestId('supply-brow-power').textContent).toContain('Connected, but full: 4.2 of 4 MW');
    expect(screen.getByTestId('supply-brow-water').textContent).toContain('50 tiles away');
    expect(screen.getByTestId('supply-brow-sewage').textContent).toContain('no road beside it');
    expect(screen.getByTestId('supply-brow-garbage').textContent).toContain('going up');
    expect(screen.getByTestId('supply-people').textContent).toBe('0 of 6');
    expect(screen.getByTestId('supply-tax')).toBeTruthy();
  });

  it('says its level and what the next one waits for, and nothing for a placed building', () => {
    const { rerender } = render(panel());
    expect(screen.queryByTestId('supply-level')).toBeNull();
    const level = { level: 2, top: 5, next: 'land' as const, landValue: 31, needed: 40, holds: 8, nextHolds: 10 };
    rerender(panel({ view: { kind: 'building', info: { ...info, level } } }));
    expect(screen.getByTestId('supply-level').textContent).toMatch(/Level 2 of 5.*reaches 40.*it is 31/);
    rerender(panel({ view: { kind: 'building', info: { ...info, level: { ...level, level: 5, next: 'top' } } } }));
    expect(screen.getByTestId('supply-level').textContent).toMatch(/Level 5 of 5/);
  });

  it('goes on to the next building with the same trouble', () => {
    const onNext = vi.fn();
    render(panel({ onNext, view: { kind: 'building', info, lack: 'garbage' } }));
    fireEvent.click(screen.getByTestId('supply-next'));
    expect(onNext).toHaveBeenCalledWith('garbage');
  });

  it('offers Show next from the checklist, and leaves money out in Sandbox', () => {
    const onNext = vi.fn();
    const { rerender } = render(panel({ onNext, view: { kind: 'checklist' } }));
    fireEvent.click(screen.getByTestId('supply-next-power'));
    expect(onNext).toHaveBeenCalledWith('power');
    rerender(panel({ sandbox: true }));
    expect(screen.queryByTestId('supply-tax')).toBeNull();
  });
});

describe('cards that help decide', () => {
  const place = (mode: 'classic' | 'sandbox') => (
    <PlacePanel
      categoryId="housing" pickedCardId="cottage" floors={2} variant={0} front={null} onFloors={nothing} onVariant={nothing}
      onVariantPick={nothing} onRotateFront={nothing} moving={false} onMove={nothing} armed={false} mode={mode} residents={0}
      money={mode === 'sandbox' ? null : 5_000} liveLabel="" liveAllowed={null} formatMoney={money}
      earnings={mode === 'sandbox' ? undefined : (_type, people) => people * 2} onPickCategory={nothing} onPickCard={nothing} onClose={nothing}
    />
  );
  const plants = (mode: 'classic' | 'sandbox') => (
    <UtilityPanel
      category="power" pickedCardId="windTurbine" armed={false} lineArmed={false} mode={mode} residents={0} money={mode === 'sandbox' ? null : 5_000}
      waitingForRoad={0} liveLabel="" liveAllowed={null} formatMoney={money} onCategory={nothing} onPickCard={nothing} onPickLine={nothing} onClose={nothing}
    />
  );

  it('a house says what it earns, and nothing about money in Sandbox', () => {
    const { rerender } = render(place('classic'));
    expect(screen.getByTestId('place-earns-cottage').textContent).toBe('earns about ◉ 12 a day when full, more on good land');
    rerender(place('sandbox'));
    expect(screen.queryByTestId('place-earns-cottage')).toBeNull();
  });

  it('a plant says what it costs a day and how many houses it carries', () => {
    const { rerender } = render(plants('classic'));
    expect(screen.getByTestId('utility-upkeep-windTurbine').textContent).toBe('◉ 25 a day');
    expect(screen.getByTestId('utility-serves-windTurbine').textContent).toBe('Enough for about 33 houses');
    expect(screen.queryByTestId('utility-serves-substation')).toBeNull();
    rerender(plants('sandbox'));
    expect(screen.queryByTestId('utility-upkeep-windTurbine')).toBeNull();
  });
});
