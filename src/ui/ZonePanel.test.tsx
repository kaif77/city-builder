import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n';
import { ZonePanel } from './ZonePanel';

const i18n = createI18n();

const baseProps = {
  picked: { typeId: 'homes', densityId: 'low' },
  brush: 'rect' as const,
  lots: { total: 0, waiting: 0, noAccess: 0, built: 0 },
  zoneArmed: true,
  dezoneArmed: false,
  mode: 'classic' as const,
  residents: 0,
  liveLabel: '',
  liveAllowed: null,
  onPickType: () => undefined,
  onPickDensity: () => undefined,
  onPickBrush: () => undefined,
  onPickDezone: () => undefined,
  onClose: () => undefined,
};

describe('Zones panel (P-3.1)', () => {
  beforeAll(async () => {
    await i18n.init();
  });

  it('shows one card per zone type plus De-zone, and reports the pick', () => {
    const onPickType = vi.fn();
    const onPickDezone = vi.fn();
    render(<ZonePanel {...baseProps} onPickType={onPickType} onPickDezone={onPickDezone} />);
    expect(screen.getByTestId('zone-card-homes')).toBeTruthy();
    expect(screen.getByTestId('zone-card-shops')).toBeTruthy();
    expect(screen.getByTestId('zone-card-offices')).toBeTruthy();
    expect(screen.getByTestId('zone-card-industry')).toBeTruthy();
    fireEvent.click(screen.getByTestId('zone-card-shops'));
    expect(onPickType).toHaveBeenCalledTimes(1);
    expect((onPickType.mock.calls[0][0] as { id: string }).id).toBe('shops');
    fireEvent.click(screen.getByTestId('zone-card-dezone'));
    expect(onPickDezone).toHaveBeenCalledTimes(1);
  });

  it('marks the picked density and reports a change', () => {
    const onPickDensity = vi.fn();
    render(<ZonePanel {...baseProps} onPickDensity={onPickDensity} />);
    expect(screen.getByTestId('zone-density-low').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByTestId('zone-density-medium'));
    expect((onPickDensity.mock.calls[0][0] as { id: string }).id).toBe('medium');
  });

  it('shows the lock from the data file, and clears it in Sandbox', () => {
    const { rerender } = render(<ZonePanel {...baseProps} residents={0} />);
    // Offices start at 1,000 residents (zones.json), so at 0 they are locked.
    expect(screen.getByTestId('zone-card-offices').getAttribute('data-locked')).toBe('true');
    expect(screen.getByTestId('zone-density-medium').getAttribute('data-locked')).toBe('true');
    rerender(<ZonePanel {...baseProps} mode="sandbox" residents={0} />);
    expect(screen.getByTestId('zone-card-offices').getAttribute('data-locked')).toBe('false');
  });

  it('high density in hand does not lock a type whose low density is open', () => {
    render(<ZonePanel {...baseProps} picked={{ typeId: 'homes', densityId: 'high' }} residents={4080} />);
    expect(screen.getByTestId('zone-card-offices').getAttribute('data-locked')).toBe('false');
  });

  it('offers the three brushes, marks the active one and reports a change (P-3.2)', () => {
    const onPickBrush = vi.fn();
    render(<ZonePanel {...baseProps} onPickBrush={onPickBrush} />);
    expect(screen.getByTestId('zone-brush-rect').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('zone-brush-fill').getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByTestId('zone-brush-paint').getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(screen.getByTestId('zone-brush-fill'));
    expect(onPickBrush).toHaveBeenCalledWith('fill');
  });

  it('shows the hint for the brush in hand, and the live line wins over it', () => {
    const { rerender } = render(<ZonePanel {...baseProps} brush="fill" liveLabel="" />);
    expect(screen.getByTestId('zone-live').textContent).toContain('closed off by roads');
    rerender(<ZonePanel {...baseProps} brush="paint" liveLabel="" />);
    expect(screen.getByTestId('zone-live').textContent).toContain('paint a strip');
    rerender(<ZonePanel {...baseProps} brush="paint" liveLabel="Zone: 3 tiles" />);
    expect(screen.getByTestId('zone-live').textContent).toBe('Zone: 3 tiles');
  });

  it('counts the lots, and names the ones that lost their road (P-3.3)', () => {
    const { rerender } = render(<ZonePanel {...baseProps} />);
    expect(screen.getByTestId('zone-lots').textContent).toContain('No lots yet');
    rerender(<ZonePanel {...baseProps} lots={{ total: 3, waiting: 3, noAccess: 0, built: 0 }} />);
    expect(screen.getByTestId('zone-lots').textContent).toContain('Waiting lots: 3');
    rerender(<ZonePanel {...baseProps} lots={{ total: 3, waiting: 1, noAccess: 2, built: 0 }} />);
    expect(screen.getByTestId('zone-lots').textContent).toContain('Waiting lots: 1');
    expect(screen.getByTestId('zone-lots').textContent).toContain('no road: 2');
  });

  it('counts the lots that already have a building, apart from the waiting ones (P-3.4)', () => {
    const { rerender } = render(<ZonePanel {...baseProps} lots={{ total: 2, waiting: 2, noAccess: 0, built: 0 }} />);
    expect(screen.getByTestId('zone-lots').textContent).toBe('Waiting lots: 2');
    rerender(<ZonePanel {...baseProps} lots={{ total: 2, waiting: 2, noAccess: 0, built: 4 }} />);
    expect(screen.getByTestId('zone-lots').textContent).toContain('with a building: 4');
    rerender(<ZonePanel {...baseProps} lots={{ total: 0, waiting: 0, noAccess: 0, built: 4 }} />);
    expect(screen.getByTestId('zone-lots').textContent).toBe('with a building: 4');
  });

  it('says the brush needs a pick before painting', () => {
    render(<ZonePanel {...baseProps} zoneArmed={false} />);
    expect(screen.getByTestId('zone-live').textContent).toContain('Pick a zone type');
  });
});
