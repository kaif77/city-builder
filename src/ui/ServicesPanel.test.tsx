import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { cityCoverage, schoolLines } from '../engine/services';
import { flatWorld } from '../test/worlds';
import { createI18n } from '../i18n';
import { ServicesPanel } from './ServicesPanel';

/**
 * The Services panel (P-6.2): the tabs, the cards, the city's coverage and the switch. Every
 * number in it comes from `cityCoverage`, so these cases feed it a real world and check the panel
 * reports what the engine says.
 */

const i18n = createI18n();
beforeAll(async () => {
  await i18n.init();
});

function worldWithPark() {
  const world = flatWorld({ size: 20, mode: 'classic' });
  for (let x = 2; x <= 18; x += 1) world.addRoadCell(x, 9);
  world.services = [
    {
      id: 's1',
      cardId: 'park',
      serviceId: 'parks',
      x0: 3,
      z0: 7,
      x1: 4,
      z1: 8,
      daysLeft: 0,
      builtDay: 1,
      paid: 1200,
      switchedOff: false,
      equipLevel: 0,
    },
  ];
  return world;
}

function panelProps(world: ReturnType<typeof worldWithPark>) {
  return {
    serviceId: 'parks' as const,
    pickedCardId: null,
    armed: false,
    mode: 'classic' as const,
    residents: 0,
    money: 50_000,
    report: cityCoverage(world),
    schools: schoolLines(world, cityCoverage(world)),
    records: world.services,
    liveLabel: '',
    liveAllowed: null,
    inspectArmed: false,
    formatMoney: (value: number) => `◉ ${value}`,
    onService: () => undefined,
    onPickCard: () => undefined,
    onSwitch: () => undefined,
    onInspect: () => undefined,
    onInspectTool: () => undefined,
    onFillArea: () => undefined,
    fillAreaArmed: false,
    onClose: () => undefined,
  };
}

describe('the Services panel (P-6.2)', () => {
  it('shows one tab per service, the cards of the open one, and reports a tab click', () => {
    const world = worldWithPark();
    const onService = vi.fn();
    render(<ServicesPanel {...panelProps(world)} onService={onService} />);
    expect(screen.getByTestId('service-tab-police')).toBeTruthy();
    expect(screen.getByTestId('service-tab-parks')).toBeTruthy();
    expect(screen.getByTestId('service-card-park')).toBeTruthy();
    // The panel only reports the tab; which cards are drawn is the screen's decision.
    fireEvent.click(screen.getByTestId('service-tab-police'));
    expect(onService).toHaveBeenCalledWith('police');
  });

  it('says nothing is covered while the service has no buildings', () => {
    const world = worldWithPark();
    render(<ServicesPanel {...panelProps(world)} serviceId="police" records={[]} />);
    expect(screen.getByTestId('service-summary').textContent).toBe('No building of this service yet. Nothing is covered.');
    expect(screen.queryByTestId('service-list')).toBeNull();
  });

  it('reports what the engine says, and the switch calls back with the building', () => {
    const world = worldWithPark();
    const onSwitch = vi.fn();
    render(<ServicesPanel {...panelProps(world)} onSwitch={onSwitch} />);
    expect(screen.getByTestId('service-summary').textContent).toContain('1 built');
    // It has a street beside it but no power yet, and the row says so.
    fireEvent.click(screen.getByTestId('service-list-toggle'));
    expect(screen.getByTestId('service-state-s1').textContent).toBe('No power');
    fireEvent.click(screen.getByTestId('service-switch-s1'));
    expect(onSwitch).toHaveBeenCalledWith('s1');
  });

  it('says how many are still being built, so "0 working" is not a riddle (play-test 20k, fair play)', () => {
    const world = worldWithPark();
    const { rerender } = render(<ServicesPanel {...panelProps(world)} />);
    expect(screen.getByTestId('service-summary').textContent).not.toContain('being built');
    world.services[0].daysLeft = 2;
    rerender(<ServicesPanel {...panelProps(world)} />);
    expect(screen.getByTestId('service-summary').textContent).toContain('0 working');
    expect(screen.getByTestId('service-summary').textContent).toContain('1 still being built');
  });

  it('keeps the list of buildings shut until asked, and says on the button when one is not working', () => {
    const world = worldWithPark();
    render(<ServicesPanel {...panelProps(world)} />);
    expect(screen.queryByTestId('service-list')).toBeNull();
    const toggle = screen.getByTestId('service-list-toggle');
    expect(toggle.textContent).toContain('1 not working');
    fireEvent.click(toggle);
    expect(screen.getByTestId('service-list')).toBeTruthy();
    fireEvent.click(toggle);
    expect(screen.queryByTestId('service-list')).toBeNull();
  });

  it('shows a switched-off building as off, with the button reading Switch on', () => {
    const world = worldWithPark();
    world.services[0].switchedOff = true;
    render(<ServicesPanel {...panelProps(world)} report={cityCoverage(world)} />);
    fireEvent.click(screen.getByTestId('service-list-toggle'));
    expect(screen.getByTestId('service-state-s1').textContent).toBe('Switched off');
    expect(screen.getByTestId('service-switch-s1').textContent).toBe('Switch on');
  });

  it('opens a building\u2019s inspector from its row, and arms the inspect tool', () => {
    const world = worldWithPark();
    const onInspect = vi.fn();
    const onInspectTool = vi.fn();
    render(<ServicesPanel {...panelProps(world)} onInspect={onInspect} onInspectTool={onInspectTool} />);
    fireEvent.click(screen.getByTestId('service-list-toggle'));
    fireEvent.click(screen.getByTestId('service-open-s1'));
    expect(onInspect).toHaveBeenCalledWith('s1');
    fireEvent.click(screen.getByTestId('service-inspect-tool'));
    expect(onInspectTool).toHaveBeenCalledTimes(1);
  });

  it('marks a locked card and says the population it waits for', () => {
    const world = worldWithPark();
    render(<ServicesPanel {...panelProps(world)} serviceId="education" residents={0} />);
    const card = screen.getByTestId('service-card-university');
    expect(card.getAttribute('data-locked')).toBe('true');
    expect(card.getAttribute('title')).toContain('6000');
  });

  it('shows a baked picture of each card\'s own service art', () => {
    const world = worldWithPark();
    render(<ServicesPanel {...panelProps(world)} serviceId="parks" />);
    expect(screen.getByTestId('service-card-pocketPark').querySelector('img')?.getAttribute('src')).toBe(
      '/thumbs/pocketPark.png',
    );
    expect(screen.getByTestId('service-card-park').querySelector('img')?.getAttribute('src')).toBe('/thumbs/park.png');
    expect(screen.getByTestId('service-card-tree').querySelector('img')?.getAttribute('src')).toBe('/thumbs/tree.png');
  });

  it('marks the panel folded while the area generator is armed, keeping its button', () => {
    const world = worldWithPark();
    const { container, rerender } = render(<ServicesPanel {...panelProps(world)} serviceId="parks" />);
    expect(container.querySelector('.services-panel')?.classList.contains('filling')).toBe(false);
    rerender(<ServicesPanel {...panelProps(world)} serviceId="parks" fillAreaArmed />);
    expect(container.querySelector('.services-panel')?.classList.contains('filling')).toBe(true);
    expect(screen.getByTestId('parks-fill-area')).toBeTruthy();
  });
});
