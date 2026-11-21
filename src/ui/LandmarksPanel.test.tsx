import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n';
import { LANDMARK_CARDS } from '../engine/landmarks';
import { LandmarksPanel } from './LandmarksPanel';

/**
 * The Landmarks panel (N) — Phase 13B, P-13.3 (`building-catalog.md` §2, §19, §20; owner answers 1a,
 * 2a and 9a). Five cards, one of each per city, and every bonus line read from the card itself.
 */

const i18n = createI18n();
beforeAll(async () => {
  await i18n.init();
});

function panelProps(overrides: Partial<Parameters<typeof LandmarksPanel>[0]> = {}) {
  return {
    cardId: null,
    armed: false,
    mode: 'classic' as const,
    money: 100_000,
    residents: 20_000,
    builtIds: [],
    liveLabel: '',
    liveAllowed: null,
    formatMoney: (value: number) => `◉ ${value}`,
    onPick: () => undefined,
    onClose: () => undefined,
    ...overrides,
  };
}

describe('the Landmarks panel (P-13.3)', () => {
  it('prints the placement hint once, not twice', () => {
    render(<LandmarksPanel {...panelProps({ cardId: 'monument', armed: true })} />);
    expect(screen.getAllByText(/anchored at the tile you click/)).toHaveLength(1);
  });

  it('shows the five approved cards with their price and size', () => {
    render(<LandmarksPanel {...panelProps()} />);
    expect(LANDMARK_CARDS).toHaveLength(5);
    for (const card of LANDMARK_CARDS) {
      const row = screen.getByTestId(`landmark-card-${card.id}`);
      expect(row.getAttribute('data-price')).toBe(String(card.cost));
      expect(row.textContent).toContain(`${card.w} × ${card.d}`);
    }
  });

  it('prints only the bonuses the card really carries', () => {
    render(<LandmarksPanel {...panelProps()} />);
    expect(screen.getByTestId('landmark-card-monument').textContent).toContain('Approval +2');
    expect(screen.getByTestId('landmark-card-courthouse').textContent).toContain('Land value +6');
    expect(screen.getByTestId('landmark-card-depot').textContent).toContain('Shops earn +10 %');
  });

  it('disables a landmark the city already has: one of each', () => {
    render(<LandmarksPanel {...panelProps({ builtIds: ['monument'] })} />);
    const row = screen.getByTestId('landmark-card-monument');
    expect(row.getAttribute('data-built')).toBe('true');
    expect((row as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('landmarks-count').textContent).toContain('1 of 5');
  });

  it('grays a card below its population gate and says the gate in plain words', () => {
    render(<LandmarksPanel {...panelProps({ residents: 6000 })} />);
    const courthouse = screen.getByTestId('landmark-card-courthouse');
    expect(courthouse.getAttribute('data-locked')).toBe('true');
    expect(courthouse.textContent).toContain('8,000');
  });

  it('picks a card, and in Sandbox every gate and price is open', () => {
    const onPick = vi.fn();
    render(<LandmarksPanel {...panelProps({ mode: 'sandbox', money: null, residents: 0, onPick })} />);
    const row = screen.getByTestId('landmark-card-stadium');
    expect(row.getAttribute('data-locked')).toBe('false');
    expect(row.textContent).toContain('Free');
    fireEvent.click(row);
    expect(onPick).toHaveBeenCalledWith('stadium');
  });
});
