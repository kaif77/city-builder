import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { TownsfolkPanel } from './TownsfolkPanel';
import { populationReport } from '../engine/population';
import { demandFor } from '../engine/buildings';
import { createI18n } from '../i18n';
import { flatWorld } from '../test/worlds';
import type { TourismReport } from '../engine/tourism';

const i18n = createI18n();

beforeAll(async () => {
  await i18n.init();
});

/**
 * The Tourism tab (Phase 15B, `tourism.md` §5). The panel draws exactly what `tourismReport`
 * gives it: the breakdown, the access, the beds, the cap and the history, plus the module-off note.
 */

function report(overrides: Partial<TourismReport> = {}): TourismReport {
  return {
    enabled: true,
    attraction: {
      rows: [
        { key: 'tourism.row.landmarks', points: 16 },
        { key: 'tourism.row.parks', points: 4 },
        { key: 'tourism.row.safety', points: -2 },
      ],
      subtotal: 18,
      weather: 0.9,
      total: 16,
    },
    access: { road: 1, highway: 0.25, factor: 1.25 },
    numbers: {
      attractiveness: 16,
      access: 1.25,
      requested: 20,
      ceiling: 400,
      visitors: 20,
      overnight: 12,
      dayTrippers: 8,
      beds: 40,
      disaster: false,
      bestBefore: 0,
    },
    rawIncome: 250,
    income: 150,
    cap: 150,
    history: [{ day: 3, visitors: 20, overnight: 12, dayTrippers: 8, income: 150 }],
    disasterDaysLeft: 0,
    sandbox: false,
    ...overrides,
  };
}

function people() {
  const world = flatWorld({ size: 16 });
  return { report: populationReport(world), demand: demandFor(world, 'classic') };
}

describe('the Tourism tab', () => {
  it('starts on the people and shows the tourism numbers on its own tab', () => {
    const { report: peopleReport, demand } = people();
    render(
      <TownsfolkPanel
        report={peopleReport} commuteMinutes={peopleReport.commuteMinutes}
        demand={demand}
        tourism={report()}
        formatMoney={(value) => `◉${value}`}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByTestId('townsfolk-population')).toBeTruthy();
    fireEvent.click(screen.getByTestId('townsfolk-tab-tourism'));
    const tab = screen.getByTestId('tourism-tab');
    expect(within(tab).getByTestId('tourism-visitors').textContent).toContain('20');
    expect(within(tab).getByTestId('tourism-beds').textContent).toContain('40');
    expect(within(tab).getByTestId('tourism-income').textContent).toContain('◉150');
    expect(within(tab).getByTestId('tourism-row-landmarks').textContent).toContain('+16');
    expect(within(tab).getByTestId('tourism-row-safety').textContent).toContain('-2');
    expect(within(tab).getByTestId('tourism-row-weather').textContent).toContain('0.9');
    expect(within(tab).getByTestId('tourism-attractiveness').textContent).toContain('16');
    expect(within(tab).getByTestId('tourism-access-highway').textContent).toContain('0.25');
    expect(within(tab).getByTestId('tourism-day-trippers').textContent).toContain('8');
    expect(within(tab).getByTestId('tourism-history-day').textContent).toContain('20');
  });

  it('says the module is off, and still shows the numbers the engine reports', () => {
    const { report: peopleReport, demand } = people();
    render(
      <TownsfolkPanel
        report={peopleReport} commuteMinutes={peopleReport.commuteMinutes}
        demand={demand}
        tourism={report({ enabled: false, history: [] })}
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByTestId('townsfolk-tab-tourism'));
    expect(screen.getByTestId('tourism-off').textContent).toContain('Settings');
    expect(screen.getByTestId('tourism-history-empty')).toBeTruthy();
  });

  it('tells the player when no hotel holds a bed, and when no road reaches the edge', () => {
    const { report: peopleReport, demand } = people();
    render(
      <TownsfolkPanel
        report={peopleReport} commuteMinutes={peopleReport.commuteMinutes}
        demand={demand}
        tourism={report({
          access: { road: 0, highway: 0, factor: 0 },
          numbers: {
            attractiveness: 16,
            access: 0,
            requested: 0,
            ceiling: 400,
            visitors: 0,
            overnight: 0,
            dayTrippers: 0,
            beds: 0,
            disaster: false,
            bestBefore: 0,
          },
          history: [],
        })}
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByTestId('townsfolk-tab-tourism'));
    expect(screen.getByTestId('tourism-no-access')).toBeTruthy();
    expect(screen.getByTestId('tourism-no-hotels').textContent).toContain('40');
  });

  it('says a Sandbox city charges nothing instead of quoting a cap of zero', () => {
    const { report: peopleReport, demand } = people();
    render(
      <TownsfolkPanel report={peopleReport} commuteMinutes={peopleReport.commuteMinutes} demand={demand} tourism={report({ sandbox: true, cap: 0 })} onClose={vi.fn()} />,
    );
    fireEvent.click(screen.getByTestId('townsfolk-tab-tourism'));
    expect(screen.getByTestId('tourism-sandbox')).toBeTruthy();
    expect(screen.queryByTestId('tourism-cap')).toBeNull();
  });

  it('names the disaster window while it is open', () => {
    const { report: peopleReport, demand } = people();
    render(
      <TownsfolkPanel
        report={peopleReport} commuteMinutes={peopleReport.commuteMinutes}
        demand={demand}
        tourism={report({ disasterDaysLeft: 5 })}
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByTestId('townsfolk-tab-tourism'));
    expect(screen.getByTestId('tourism-disaster').textContent).toContain('5');
  });
});
