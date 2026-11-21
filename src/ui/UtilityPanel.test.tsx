import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it } from 'vitest';
import { createI18n } from '../i18n';
import { UtilityPanel } from './UtilityPanel';

const i18n = createI18n();

const baseProps = {
  category: 'power' as const,
  pickedCardId: 'windTurbine',
  armed: true,
  lineArmed: false,
  mode: 'classic' as const,
  residents: 0,
  money: 100_000,
  waitingForRoad: 0,
  liveLabel: '',
  liveAllowed: null as boolean | null,
  formatMoney: (value: number) => `◉ ${value}`,
  onCategory: () => undefined,
  onPickCard: () => undefined,
  onPickLine: () => undefined,
  onClose: () => undefined,
};

describe('Utilities panel look', () => {
  beforeAll(async () => {
    await i18n.init();
  });

  it('shows a baked picture of each card from the game\'s own utility art', () => {
    render(<UtilityPanel {...baseProps} />);
    expect(screen.getByTestId('utility-card-windTurbine').querySelector('img')?.getAttribute('src')).toBe(
      '/thumbs/windTurbine.png',
    );
    expect(screen.getByTestId('utility-card-coalPlant').querySelector('img')?.getAttribute('src')).toBe(
      '/thumbs/coalPlant.png',
    );
  });

  it('keeps the note behind a help toggle', () => {
    render(<UtilityPanel {...baseProps} />);
    expect(screen.getByTestId('utility-help').hasAttribute('hidden')).toBe(true);
    fireEvent.click(screen.getByTestId('utility-help-toggle'));
    expect(screen.getByTestId('utility-help').hasAttribute('hidden')).toBe(false);
    expect(screen.getByTestId('utility-note').textContent).toContain('never blocked');
    fireEvent.click(screen.getByTestId('utility-help-toggle'));
    expect(screen.getByTestId('utility-help').hasAttribute('hidden')).toBe(true);
  });

  it('only paints the coin when money is charged', () => {
    const { rerender } = render(<UtilityPanel {...baseProps} />);
    expect(screen.getByTestId('utility-price-windTurbine').querySelector('.place-coin')).toBeTruthy();
    rerender(<UtilityPanel {...baseProps} mode="sandbox" />);
    expect(screen.getByTestId('utility-price-windTurbine').textContent).toContain('Free');
    expect(screen.getByTestId('utility-price-windTurbine').querySelector('.place-coin')).toBeNull();
  });

  it('keeps the waiting-for-road warning and the power line tool', () => {
    render(<UtilityPanel {...baseProps} waitingForRoad={2} />);
    expect(screen.getByTestId('utility-waiting-road').textContent).toContain('2');
    expect(screen.getByTestId('utility-line')).toBeTruthy();
  });
});
