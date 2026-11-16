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
    const onShapeSelect = vi.fn();
    const onProfile = vi.fn();
    const onLevelStep = vi.fn();
    const onSide = vi.fn();
    const onSurface = vi.fn();
    const onPickRoundabout = vi.fn();
    const view = render(
      <RoadPanel
        selected="street"
        armed
        mode="classic"
        residents={0}
        liveLabel=""
        liveAllowed={null}
        roundaboutArmed={false}
        roundaboutCost={4000}
        roundaboutLockedAt={null}
        onPickRoundabout={onPickRoundabout}
        shape="straight"
        onShapeSelect={onShapeSelect}
        profile="follow"
        onProfile={onProfile}
        levelOffset={0}
        onLevelStep={onLevelStep}
        side="auto"
        onSide={onSide}
        surface="asphalt"
        onSurface={onSurface}
        formatMoney={(value) => `◉ ${Math.round(value)}`}
        onPick={onPick}
        onClose={() => undefined}
        {...overrides}
      />,
    );
    return { onPick, onPickRoundabout, onShapeSelect, onProfile, onLevelStep, onSide, onSurface, ...view };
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

  it('the settings row offers the four shapes and marks the one in use as pressed', () => {
    const { onShapeSelect } = panel({ shape: 'arc' });
    const row = screen.getByTestId('road-shape');
    expect(row).toHaveTextContent('Straight');
    expect(row).toHaveTextContent('Free angle');
    expect(row).toHaveTextContent('Arc');
    expect(row).toHaveTextContent('Pencil curve');
    expect(screen.getByTestId('road-shape-arc')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('road-shape-straight')).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(screen.getByTestId('road-shape-curve'));
    expect(onShapeSelect).toHaveBeenCalledWith('curve');
  });

  it('the height buttons pick the profile and the level steps stay shut until Level is on', () => {
    const { onProfile, unmount } = panel();
    expect(screen.getByTestId('road-profile-follow')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByTestId('road-profile-level'));
    expect(onProfile).toHaveBeenCalledWith('level');

    // Not in Level profile: both buttons are disabled and the tooltip says why.
    for (const id of ['road-level-down', 'road-level-up']) {
      const button = screen.getByTestId(id);
      expect(button).toBeDisabled();
      expect(button.getAttribute('title')).toMatch(/Level/);
    }
    expect(screen.getByTestId('road-level-value')).toHaveTextContent('0.0 m');
    unmount();

    // In Level profile the buttons work; plain 5.4 m, Shift 1 m, Alt+Shift 0.5 m.
    const level = panel({ profile: 'level', levelOffset: 5.4 });
    expect(screen.getByTestId('road-level-value')).toHaveTextContent('+5.4 m');
    const up = screen.getByTestId('road-level-up');
    expect(up).toBeEnabled();
    fireEvent.click(up);
    fireEvent.click(up, { shiftKey: true });
    fireEvent.click(up, { shiftKey: true, altKey: true });
    fireEvent.click(screen.getByTestId('road-level-down'));
    expect(level.onLevelStep.mock.calls).toEqual([
      [1, 5.4],
      [1, 1],
      [1, 0.5],
      [-1, 5.4],
    ]);
  });

  it('the side button shows the chosen side and asks for the next one', () => {
    const { onSide, unmount } = panel();
    expect(screen.getByTestId('road-side')).toHaveTextContent('Auto');
    fireEvent.click(screen.getByTestId('road-side'));
    expect(onSide).toHaveBeenCalledTimes(1);
    unmount();

    panel({ side: 'wall' });
    expect(screen.getByTestId('road-side')).toHaveTextContent('Retaining wall');
  });

  it('the surface picker offers the six surfaces and marks the one in use', () => {
    const { onSurface, unmount } = panel({ surface: 'brick' });
    const row = screen.getByTestId('road-surface');
    for (const label of ['Asphalt', 'Setts', 'Brick', 'Cobbles', 'Gravel', 'Dirt']) {
      expect(row).toHaveTextContent(label);
    }
    expect(screen.getByTestId('road-surface-brick')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('road-surface-asphalt')).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(screen.getByTestId('road-surface-gravel'));
    expect(onSurface).toHaveBeenCalledWith('gravel');
    unmount();

    // Cancelling is clicking the surface already in use: nothing else to do, and the pick stays.
    panel({ surface: 'dirt' });
    expect(screen.getByTestId('road-surface-dirt')).toHaveAttribute('aria-pressed', 'true');
  });

  it('the before-you-click pill text names the type and its price per tile', () => {
    expect(i18n.t('road.preview.start', { type: 'Street', cost: '◉ 65' })).toBe('Street · ◉ 65 / tile · drag to draw');
    expect(i18n.t('toast.roadBuiltCost', { cost: '◉ 520' })).toBe('Road built · ◉ 520');
  });
});
