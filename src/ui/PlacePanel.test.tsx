import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n';
import { PlacePanel } from './PlacePanel';

/**
 * The Buildings panel (P-3.5). The shape row is step 3: floors, look and the front the player
 * turns. The panel only reports the pick; the engine owns every number.
 */

const i18n = createI18n();

const baseProps = {
  categoryId: 'housing',
  pickedCardId: 'cottage',
  floors: 2,
  variant: 0,
  front: null,
  onFloors: () => undefined,
  onVariant: () => undefined,
  onRotateFront: () => undefined,
  moving: false,
  onMove: () => undefined,
  armed: true,
  mode: 'classic' as const,
  residents: 0,
  money: 100_000,
  liveLabel: '',
  liveAllowed: null as boolean | null,
  formatMoney: (value: number) => `◉ ${value}`,
  onPickCategory: () => undefined,
  onPickCard: () => undefined,
  onClose: () => undefined,
};

describe('Buildings panel (P-3.5 step 3)', () => {
  beforeAll(async () => {
    await i18n.init();
  });

  it('shows the card list, the price and the people for the picked category', () => {
    render(<PlacePanel {...baseProps} />);
    expect(screen.getByTestId('place-card-cottage')).toBeTruthy();
    expect(screen.getByTestId('place-card-townhouse')).toBeTruthy();
    expect(screen.getByTestId('place-card-apartments')).toBeTruthy();
    // 2×2 tiles × 2 floors × 0.75 = 6 residents at 150 each.
    expect(screen.getByTestId('place-price-cottage').textContent).toContain('◉ 900');
    expect(screen.getByTestId('place-card-cottage').getAttribute('data-price')).toBe('900');
  });

  it('steps the floors and stops at the card\'s own limits', () => {
    const onFloors = vi.fn();
    const { rerender } = render(<PlacePanel {...baseProps} onFloors={onFloors} />);
    expect(screen.getByTestId('place-floors-value').textContent).toBe('2');
    fireEvent.click(screen.getByTestId('place-floors-up'));
    expect(onFloors).toHaveBeenCalledWith(1);
    fireEvent.click(screen.getByTestId('place-floors-down'));
    expect(onFloors).toHaveBeenCalledWith(-1);
    // A cottage allows 1–3 floors: the buttons stop at the ends.
    rerender(<PlacePanel {...baseProps} floors={3} onFloors={onFloors} />);
    expect(screen.getByTestId('place-floors-up').hasAttribute('disabled')).toBe(true);
    rerender(<PlacePanel {...baseProps} floors={1} onFloors={onFloors} />);
    expect(screen.getByTestId('place-floors-down').hasAttribute('disabled')).toBe(true);
  });

  it('cycles the card\'s looks and turns the front', () => {
    const onVariant = vi.fn();
    const onRotateFront = vi.fn();
    const { rerender } = render(
      <PlacePanel {...baseProps} onVariant={onVariant} onRotateFront={onRotateFront} />,
    );
    expect(screen.getByTestId('place-variant-value').textContent).toBe('1/3');
    fireEvent.click(screen.getByTestId('place-variant-next'));
    expect(onVariant).toHaveBeenCalledWith(1);
    fireEvent.click(screen.getByTestId('place-variant-prev'));
    expect(onVariant).toHaveBeenCalledWith(-1);

    // A turned front is named; "Auto" means "face the nearest street".
    expect(screen.getByTestId('place-front').textContent).toContain('Auto');
    rerender(<PlacePanel {...baseProps} front="E" onRotateFront={onRotateFront} />);
    expect(screen.getByTestId('place-front').textContent).toContain('East');
    fireEvent.click(screen.getByTestId('place-front'));
    expect(onRotateFront).toHaveBeenCalledTimes(1);
  });

  it('offers Move and reports the click, marking it while a building is in hand', () => {
    const onMove = vi.fn();
    const { rerender } = render(<PlacePanel {...baseProps} onMove={onMove} />);
    expect(screen.getByTestId('place-move').getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(screen.getByTestId('place-move'));
    expect(onMove).toHaveBeenCalledTimes(1);
    rerender(<PlacePanel {...baseProps} onMove={onMove} moving />);
    expect(screen.getByTestId('place-move').getAttribute('aria-pressed')).toBe('true');
  });

  it('says that a card shows its finished model at its own size and floors', () => {
    render(<PlacePanel {...baseProps} />);
    expect(screen.getByTestId('place-model-note').textContent).toContain('finished model');
  });

  it('disables the look arrows for a card with one look', () => {
    render(<PlacePanel {...baseProps} pickedCardId="plant" categoryId="industry" variant={0} />);
    expect(screen.getByTestId('place-variant-value').textContent).toBe('1/1');
    expect(screen.getByTestId('place-variant-next').hasAttribute('disabled')).toBe(true);
  });
});
