import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n';
import { DECOR_CARDS, DECOR_RULES, DECOR_TABS, decorCardsInTab } from '../engine/decor';
import { YardPanel } from './YardPanel';

/**
 * The Yard panel (V) — Phase 13B, P-13.4 (`decoration-surfaces.md` §2, §17).
 *
 * Seven tabs, the cards of the open one, and a price read from `decor.json` through the same card the
 * placement plan charges. These cases check the panel cannot invent a price or a bonus.
 */

const i18n = createI18n();
beforeAll(async () => {
  await i18n.init();
});

function panelProps(overrides: Partial<Parameters<typeof YardPanel>[0]> = {}) {
  return {
    tab: DECOR_TABS[0].id,
    cardId: null,
    armed: false,
    mode: 'classic' as const,
    money: 10_000,
    count: 0,
    liveLabel: '',
    liveAllowed: null,
    formatMoney: (value: number) => `◉ ${value}`,
    onTab: () => undefined,
    onPick: () => undefined,
    onClose: () => undefined,
    ...overrides,
  };
}

describe('the Yard panel (P-13.4)', () => {
  it('shows the seven approved tabs and the four-or-five pieces each holds', () => {
    render(<YardPanel {...panelProps()} />);
    for (const tab of DECOR_TABS) {
      expect(screen.getByTestId(`yard-tab-${tab.id}`), tab.id).toBeTruthy();
    }
    expect(DECOR_TABS).toHaveLength(7);
    expect(DECOR_CARDS).toHaveLength(32);
    for (const tab of DECOR_TABS) {
      expect(decorCardsInTab(tab.id).length).toBeGreaterThanOrEqual(4);
      expect(decorCardsInTab(tab.id).length).toBeLessThanOrEqual(5);
    }
  });

  it('lists the open tab’s cards with the data file’s own price', () => {
    const tab = DECOR_TABS[0].id;
    render(<YardPanel {...panelProps({ tab })} />);
    for (const card of decorCardsInTab(tab)) {
      const row = screen.getByTestId(`yard-card-${card.id}`);
      expect(row.getAttribute('data-price')).toBe(String(card.price));
      expect(row.textContent).toContain(`◉ ${card.price}`);
    }
  });

  it('reports a tab click and a card click, and marks the card in hand', () => {
    const onTab = vi.fn();
    const onPick = vi.fn();
    const card = DECOR_CARDS[0];
    render(<YardPanel {...panelProps({ onTab, onPick, armed: true, cardId: card.id })} />);
    fireEvent.click(screen.getByTestId(`yard-tab-${DECOR_TABS[1].id}`));
    expect(onTab).toHaveBeenCalledWith(DECOR_TABS[1].id);
    expect(screen.getByTestId(`yard-card-${card.id}`).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByTestId(`yard-card-${card.id}`));
    expect(onPick).toHaveBeenCalledWith(card.id);
  });

  it('prints the approved land-value bonus from the data file, never a copy of it', () => {
    render(<YardPanel {...panelProps()} />);
    const text = screen.getByTestId(`yard-card-${DECOR_CARDS[0].id}`).textContent ?? '';
    expect(text).toContain(String(DECOR_RULES.landValuePerItem));
    expect(text).toContain(String(DECOR_RULES.radiusMeters));
  });

  it('counts the city’s pieces against the limit and shows the pile limit', () => {
    render(<YardPanel {...panelProps({ count: 7 })} />);
    const count = screen.getByTestId('yard-count').textContent ?? '';
    expect(count).toContain('7');
    expect(count).toContain(DECOR_RULES.maxItems.toLocaleString('en-US'));
  });

  it('is free in Sandbox and says so on every card', () => {
    render(<YardPanel {...panelProps({ mode: 'sandbox', money: null })} />);
    expect(screen.getByTestId(`yard-card-${DECOR_CARDS[0].id}`).textContent).toContain('Free');
  });
});
