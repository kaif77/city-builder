import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  inspectService,
  placeServiceCommand,
  planServicePlacement,
  serviceCoverage,
  type ServiceInspection,
} from '../engine/services';
import { flatWorld } from '../test/worlds';
import { createI18n } from '../i18n';
import { InspectorPanel } from './InspectorPanel';

/**
 * The building inspector (P-6.3): every figure it prints comes from `inspectService`, so these
 * cases build a real world, read its numbers out of the engine and check the panel repeats them.
 */

const i18n = createI18n();
beforeAll(async () => {
  await i18n.init();
});

/** A finished park beside a street, with adults in reach. */
function inspectionOf(): ServiceInspection {
  const world = flatWorld({ size: 30, mode: 'classic' });
  for (let x = 2; x <= 26; x += 1) world.addRoadCell(x, 9);
  const plan = planServicePlacement(world, 'park', { x: 3, z: 7 }, {
    mode: 'classic',
    money: 50_000,
    residents: 0,
    day: 1,
  })!;
  placeServiceCommand(world, plan, { day: 1 })!.do();
  world.services[0].daysLeft = 0;
  const report = serviceCoverage(world, world.services, { supply: () => 'ok' });
  return inspectService(world, world.services[0].id, report)!;
}

function props(inspection: ServiceInspection) {
  return {
    inspection,
    sandbox: false,
    formatMoney: (value: number) => `◉ ${value}`,
    onEquip: () => undefined,
    onSwitch: () => undefined,
    onClose: () => undefined,
  };
}

describe('the building inspector (P-6.3)', () => {
  it('shows the numbers the engine reports for one building', () => {
    const inspection = inspectionOf();
    render(<InspectorPanel {...props(inspection)} />);

    expect(screen.getByTestId('inspector-name').textContent).toBe('Park');
    expect(screen.getByTestId('inspector-state').textContent).toBe('Working');
    expect(screen.getByTestId('inspector-served').textContent).toBe(
      `Covers ${inspection.served} of ${inspection.capacity}`,
    );
    expect(screen.getByTestId('inspector-reach').textContent).toBe(`Reach ${inspection.reachMeters} m`);
    expect(screen.getByTestId('inspector-load').textContent).toBe(`Load ${Math.round(inspection.load * 100)}%`);
    expect(screen.getByTestId('inspector-parking').textContent).toBe('Enough parking');
    expect(screen.getByTestId('inspector-upkeep').textContent).toContain('100% funding');
    expect(screen.getByTestId('inspector-equip-level').textContent).toBe('Extensions 0 of 2');
    // The panel repeats the engine's own jobs and price figures.
    expect(screen.getByText(`Jobs: ${inspection.jobs}`)).toBeTruthy();
    expect(screen.getByText(`Built for ◉ ${inspection.cost}`)).toBeTruthy();
  });

  it('offers the next extension at its price and reports the click', () => {
    const inspection = inspectionOf();
    const onEquip = vi.fn();
    render(<InspectorPanel {...props(inspection)} onEquip={onEquip} />);

    const button = screen.getByTestId('inspector-equip');
    expect(button.textContent).toBe(`Add an extension · ◉ ${inspection.nextEquipPrice}`);
    fireEvent.click(button);
    expect(onEquip).toHaveBeenCalledTimes(1);
  });

  it('says a fully equipped building cannot take another, and refuses the button', () => {
    const inspection = { ...inspectionOf(), equipLevel: 2, canEquip: false, nextEquipPrice: 0 };
    render(<InspectorPanel {...props(inspection)} />);
    const button = screen.getByTestId('inspector-equip') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.textContent).toBe('This building is fully equipped.');
    expect(screen.getByTestId('inspector-badge-full')).toBeTruthy();
  });

  it('shows a switched-off building as off, with the switch and the close reported', () => {
    const inspection = { ...inspectionOf(), switchedOff: true, blocked: 'off' as const, state: 'off' as const };
    const onSwitch = vi.fn();
    const onClose = vi.fn();
    render(<InspectorPanel {...props(inspection)} onSwitch={onSwitch} onClose={onClose} />);

    expect(screen.getByTestId('inspector-state').textContent).toBe('Switched off');
    const button = screen.getByTestId('inspector-switch');
    expect(button.textContent).toBe('Switch on');
    fireEvent.click(button);
    expect(onSwitch).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('panel-close'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shows the ground\'s land value and band when it is given one (P-7.2)', () => {
    const inspection = inspectionOf();
    render(<InspectorPanel {...props(inspection)} landValue={72.4} landBand="upscale" />);
    const band = screen.getByTestId('inspector-land-band');
    expect(band.textContent).toBe('Land value 72 · upscale');
  });

  it('leaves the band out when there is no grid yet', () => {
    render(<InspectorPanel {...props(inspectionOf())} />);
    expect(screen.queryByTestId('inspector-land-band')).toBeNull();
  });

  it('marks an overloaded building and shows a parking cut when the engine reports one', () => {
    const inspection = {
      ...inspectionOf(),
      load: 1,
      parking: { spaces: 2, needed: 9, short: 7 },
      baseReachMeters: 500,
      reachMeters: 450,
    };
    render(<InspectorPanel {...props(inspection)} />);
    expect(screen.getByTestId('inspector-badge-overloaded')).toBeTruthy();
    expect(screen.getByTestId('inspector-parking').textContent).toContain('7 spaces short');
    expect(screen.getByTestId('inspector-reach').textContent).toContain('450 m');
  });
});
