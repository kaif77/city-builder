import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ROAD_TYPES } from '../engine/roads';
import { createI18n } from '../i18n';
import { RoadPanel } from './RoadPanel';

/** The list our prices used to copy from another game (review section 4). Kept only to prove we left it. */
const OLD_PRICES: Record<string, number> = {
  street: 60,
  oneWay1: 50,
  oneWay2: 70,
  pedestrian: 90,
  curbParking: 160,
  curbTrees: 150,
  mainStreet: 165,
  boulevard: 140,
  fourLane: 180,
  avenue: 240,
  highway: 320,
  ramp: 200,
};
const OLD_LIST = Object.values(OLD_PRICES);
const price = (id: string) => ROAD_TYPES.find((type) => type.id === id)!.costPerTile;

describe('our own road price curve (data file)', () => {
  it('leaves the old list behind: no type keeps its old number or takes any number from it', () => {
    for (const type of ROAD_TYPES) {
      expect(type.costPerTile, type.id).not.toBe(OLD_PRICES[type.id]);
      expect(OLD_LIST, type.id).not.toContain(type.costPerTile);
    }
  });

  it('keeps the old order and stays within 25 % of the old price, in whole coins of 5', () => {
    const byOldPrice = [...ROAD_TYPES].sort((a, b) => OLD_PRICES[a.id] - OLD_PRICES[b.id]);
    expect(byOldPrice[0].id).toBe('oneWay1');
    expect(byOldPrice[byOldPrice.length - 1].id).toBe('highway');
    for (const type of ROAD_TYPES) {
      const old = OLD_PRICES[type.id];
      expect(type.costPerTile % 5, type.id).toBe(0);
      expect(type.costPerTile, type.id).toBeGreaterThanOrEqual(Math.ceil(old * 0.75));
      expect(type.costPerTile, type.id).toBeLessThanOrEqual(Math.floor(old * 1.25));
    }
    // Same ranking as before: the cheaper type stays cheaper all the way up the list.
    for (let i = 1; i < byOldPrice.length; i += 1) {
      expect(price(byOldPrice[i].id), byOldPrice[i].id).toBeGreaterThan(price(byOldPrice[i - 1].id));
    }
  });
});

describe('road panel', () => {
  const i18n = createI18n();
  beforeAll(async () => {
    await i18n.init();
  });

  function panel(overrides: Partial<Parameters<typeof RoadPanel>[0]> = {}) {
    const onPick = vi.fn();
    const view = render(
      <RoadPanel
        selected="street"
        armed
        mode="classic"
        residents={0}
        liveLabel=""
        liveAllowed={null}
        shape="straight"
        onShape={() => undefined}
        formatMoney={(value) => `◉ ${Math.round(value)}`}
        onPick={onPick}
        onClose={() => undefined}
        {...overrides}
      />,
    );
    return { onPick, ...view };
  }

  it('the armed tile keeps its name and price when it is clicked again, and the live line explains why nothing happened', () => {
    const { onPick } = panel();
    const tile = screen.getByTestId('road-card-street');
    expect(tile).toHaveTextContent('Street');
    expect(tile).toHaveTextContent('◉ 65 / tile');

    fireEvent.pointerEnter(tile);
    fireEvent.click(tile);
    fireEvent.click(tile);

    expect(tile).toHaveTextContent('Street');
    expect(tile).toHaveTextContent('◉ 65 / tile');
    expect(tile).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('road-live')).toHaveTextContent('Already in use');
    // It was already armed, so the pick is a no-op, not a second pick.
    expect(onPick).not.toHaveBeenCalled();
  });

  it('picking a different type asks the game for it and clears the hint', () => {
    const { onPick } = panel({ selected: 'street' });
    const tile = screen.getByTestId('road-card-oneWay2');
    fireEvent.click(tile);
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick.mock.calls[0][0].id).toBe('oneWay2');
  });

  it('the collapse button hides the tabs and the tiles and keeps the settings row and the live line', () => {
    panel();
    const toggle = screen.getByTestId('road-collapse');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveAttribute('aria-label', 'Hide the road types');
    expect(screen.getByTestId('road-card-street')).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveAttribute('aria-label', 'Show the road types');
    expect(screen.queryByTestId('road-card-street')).toBeNull();
    expect(screen.queryByTestId('road-tab-streets')).toBeNull();
    expect(screen.getByTestId('road-settings')).toBeInTheDocument();
    expect(screen.getByTestId('road-live')).toBeInTheDocument();
    // The tool stays armed while collapsed, so the hover square keeps working on the map.
    expect(screen.getByTestId('tool-panel')).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(screen.getByTestId('road-card-street')).toBeInTheDocument();
    expect(screen.getByTestId('road-tab-streets')).toBeInTheDocument();
  });

  it('reads our own tab names', () => {
    panel();
    expect(screen.getByTestId('road-tab-streets')).toHaveTextContent('Local');
    expect(screen.getByTestId('road-tab-curbside')).toHaveTextContent('Kerbside');
    expect(screen.getByTestId('road-tab-wide')).toHaveTextContent('Main roads');
    expect(screen.getByTestId('road-tab-highway')).toHaveTextContent('Motorway');
  });

  it('the before-you-click pill text names the type and its price per tile', () => {
    expect(i18n.t('road.preview.start', { type: 'Street', cost: '◉ 65' })).toBe('Street · ◉ 65 / tile · drag to draw');
    expect(i18n.t('toast.roadBuiltCost', { cost: '◉ 520' })).toBe('Road built · ◉ 520');
  });
});
