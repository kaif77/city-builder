import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n';
import { flatWorld } from '../test/worlds';
import { markCatalogueSeen } from '../engine/catalogue';
import { CataloguePanel } from './CataloguePanel';

/**
 * The catalogue overlay (`/`) — Phase 13B, P-13.3 (`building-catalog.md` §5, §6, §17; owner answers
 * 4a, 5a and 6a). One search over every card, the saved seen list behind the New badge, and the
 * price each system charges.
 */

const i18n = createI18n();
beforeAll(async () => {
  await i18n.init();
});

const money = (value: number) => `◉ ${value}`;

function panel(query: string, onQuery = vi.fn(), onPick = vi.fn(), world = flatWorld()) {
  render(
    <CataloguePanel
      world={world}
      query={query}
      onQuery={onQuery}
      formatMoney={money}
      onPick={onPick}
      onClose={() => undefined}
    />,
  );
  return { onQuery, onPick, world };
}

describe('the catalogue overlay (P-13.3)', () => {
  it('asks for a search rather than listing every card at once', () => {
    panel('');
    expect(screen.getByTestId('catalogue-count').textContent).toContain('Type a name to search.');
    expect(screen.queryByTestId('catalogue-results')).toBeNull();
  });

  it('finds a landmark by its own name and reports the entry the player picked', () => {
    const { onPick } = panel('monument');
    expect(screen.getByTestId('catalogue-count').textContent).toContain('card');
    const row = screen.getByTestId('catalogue-row-landmark:monument');
    expect(row.textContent).toContain("Founders' Monument");
    expect(row.textContent).toContain('Landmark');
    fireEvent.click(row);
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick.mock.calls[0][0]).toMatchObject({ id: 'landmark:monument', kind: 'landmark' });
  });

  it('finds a yard piece and a surface too, so one search covers the whole game', () => {
    panel('bench');
    expect(screen.getByTestId('catalogue-row-decor:bench')).toBeTruthy();
    screen.getByTestId('catalogue-panel').ownerDocument.body.innerHTML = '';
    panel('asphalt');
    expect(screen.getByTestId('catalogue-row-surface:asphalt')).toBeTruthy();
  });

  it('carries the New badge only until the card is seen', () => {
    const world = flatWorld();
    panel('monument', vi.fn(), vi.fn(), world);
    expect(screen.getByTestId('catalogue-row-landmark:monument').getAttribute('data-new')).toBe('true');
    markCatalogueSeen(world, 'landmark:monument');
    screen.getByTestId('catalogue-panel').ownerDocument.body.innerHTML = '';
    panel('monument', vi.fn(), vi.fn(), world);
    expect(screen.getByTestId('catalogue-row-landmark:monument').getAttribute('data-new')).toBe('false');
  });

  it('says plainly when nothing matches, in the player’s own words', () => {
    panel('zeppelin');
    expect(screen.getByTestId('catalogue-empty').textContent).toContain('zeppelin');
  });

  it('reports every keystroke so the screen owns the query', () => {
    const { onQuery } = panel('');
    fireEvent.change(screen.getByTestId('catalogue-search'), { target: { value: 'school' } });
    expect(onQuery).toHaveBeenCalledWith('school');
  });
});
