import { render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it } from 'vitest';
import type { BuildingRecord } from '../engine/buildings';
import { demandFor } from '../engine/buildings';
import { populationReport } from '../engine/population';
import { createI18n } from '../i18n';
import { flatWorld } from '../test/worlds';
import { DemandBars } from './DemandBars';
import { TownsfolkPanel } from './TownsfolkPanel';

/**
 * The four demand bars and the Townsfolk panel (P-7.1). Both read the engine and nothing else, so the
 * test builds a real little city and checks the panel says what the model says.
 */

const i18n = createI18n();

function record(
  fields: Pick<BuildingRecord, 'id' | 'typeId'> & { x: number; z: number } & Partial<BuildingRecord>,
): BuildingRecord {
  const { x, z, ...rest } = fields;
  return {
    densityId: 'low',
    nameKey: 'zone.type.homes',
    form: 'house',
    zoneValue: 0,
    floors: 1,
    level: 1,
    state: 'built',
    builtDay: 1,
    daysLeft: 0,
    moveInLeft: 0,
    capacity: 0,
    residents: 0,
    jobs: 0,
    placedBy: 'growth',
    cardId: null,
    variant: 0,
    front: 'N',
    paid: 0,
    placedDay: 1,
    noSewageDays: 0,
    ...rest,
    x0: x,
    z0: z,
    x1: x,
    z1: z,
    cells: [{ x, z }],
  } as BuildingRecord;
}

function littleCity() {
  const world = flatWorld({ size: 40, mode: 'classic' });
  for (let x = 2; x < 38; x += 1) world.addRoadCell(x, 9);
  world.buildings = [
    record({ id: 'h1', typeId: 'homes', x: 10, z: 8, capacity: 20, residents: 20 }),
    record({ id: 's1', typeId: 'shops', x: 12, z: 10, capacity: 7, jobs: 0 }),
  ];
  world.population = 20;
  return world;
}

describe('demand bars and the Townsfolk panel (P-7.1)', () => {
  beforeAll(async () => {
    await i18n.init();
  });

  it('draws one labelled bar per demand type with the model\u2019s own number', () => {
    const world = littleCity();
    const demand = demandFor(world, 'classic');
    render(<DemandBars demand={demand} previous={{ homes: 0, shops: 0, offices: 0, industry: 0 }} />);

    for (const type of ['homes', 'shops', 'offices', 'industry'] as const) {
      expect(screen.getByTestId(`demand-${type}`)).toBeTruthy();
      expect(screen.getByTestId(`demand-value-${type}`).textContent).toBe(`${Math.round(demand[type])}%`);
    }
    // Homes demand rose from 0, so the arrow says so; the number is the bar's own.
    expect(screen.getByTestId('demand-homes').getAttribute('data-trend')).toBe('up');
    expect(screen.getByTestId('demand-offices').getAttribute('data-trend')).toBe('flat');
  });

  it('shows the people, the jobs and the build hint from the one model', () => {
    const world = littleCity();
    const report = populationReport(world);
    const demand = demandFor(world, 'classic');
    render(<TownsfolkPanel report={report} commuteMinutes={report.commuteMinutes} demand={demand} onClose={() => undefined} />);

    expect(screen.getByTestId('townsfolk-population').textContent).toContain('20');
    expect(screen.getByTestId('townsfolk-jobs-value').textContent).toContain('of 7');
    // Most of these people have no work, so the hint is a workplace, not more homes (improvement plan C7).
    expect(screen.getByTestId('townsfolk-hint').textContent).toContain('Industry');
    expect(screen.getByTestId('townsfolk-commute-note').textContent).toContain('60');
    // Nobody holds a job until the model says so: the count and the reason come from the engine.
    expect(report.employed).toBeGreaterThanOrEqual(0);
    expect(screen.getByTestId('townsfolk-out-of-work').textContent).toContain(String(report.unemployed));
  });
});
