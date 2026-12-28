import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n';
import { ACHIEVEMENT_IDS } from '../engine/achievements';
import { APPROVAL } from '../engine/approval';
import { ApprovalPanel } from './ApprovalPanel';
import { GATES } from '../engine/progression';
import { BadgePopup } from './BadgePopup';
import { NowOpenCard } from './NowOpenCard';
import { StatDelta } from './StatDelta';

const i18n = createI18n();
beforeAll(async () => {
  await i18n.init();
});
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('the badge card (D1)', () => {
  it('leaves after five seconds even when its parent redraws all the time', () => {
    const dismissed: string[] = [];
    const id = ACHIEVEMENT_IDS[0];
    const view = render(<BadgePopup queue={[id]} onDismiss={(item) => dismissed.push(item)} />);
    for (let tick = 0; tick < 24; tick += 1) {
      act(() => void vi.advanceTimersByTime(250));
      view.rerender(<BadgePopup queue={[id]} onDismiss={(item) => dismissed.push(item)} />);
    }
    expect(dismissed).toEqual([id]);
  });
});

describe('the figure beside a HUD number (E1)', () => {
  const at = (value: number | null) => <StatDelta value={value} least={10} format={String} testId="delta" />;
  it('gathers quick changes into one figure, then goes away', () => {
    const view = render(at(100));
    view.rerender(at(150));
    act(() => void vi.advanceTimersByTime(200));
    view.rerender(at(400));
    act(() => void vi.advanceTimersByTime(500));
    expect(screen.getByTestId('delta').textContent).toBe('+300');
    act(() => void vi.advanceTimersByTime(2000));
    expect(screen.queryByTestId('delta')).toBeNull();
    view.rerender(at(200));
    act(() => void vi.advanceTimersByTime(700));
    expect(screen.getByTestId('delta').textContent).toBe('−200');
  });

  it('says nothing for a small change or a Sandbox city', () => {
    const view = render(at(100));
    view.rerender(at(105));
    act(() => void vi.advanceTimersByTime(700));
    expect(screen.queryByTestId('delta')).toBeNull();
    view.rerender(at(null));
    act(() => void vi.advanceTimersByTime(700));
    expect(screen.queryByTestId('delta')).toBeNull();
  });
});

describe('the approval card (C4)', () => {
  it('lists each reason in points, worst first, with what to do about it', () => {
    const reasons = { taxes: 4, funding: 0, pollution: -14, sewage: -3, crime: 0, health: 0, deathcare: 0, landValue: 0, commute: 0, disaster: 0 };
    render(<ApprovalPanel report={{ approval: APPROVAL.base - 13, reasons, gripes: [], people: 10 }} onClose={() => undefined} />);
    const rows = [...screen.getByTestId('approval-lines').querySelectorAll('[data-points]')].map((row) => row.getAttribute('data-points'));
    expect(rows).toEqual(['-14', '-3', '4']);
    expect(screen.getByTestId('approval-line-pollution').textContent).toContain('downwind');
    expect(screen.queryByTestId('approval-line-other')).toBeNull();
  });
});

describe('the Now open card (C8)', () => {
  const gates = [GATES.find((gate) => gate.key === 'placed:townhouse') ?? GATES[0], GATES[1], GATES[2]];
  it('names the first thing, counts the rest, hands it to Show me and leaves by itself', () => {
    const shown: string[] = [];
    let closed = 0;
    const card = () => <NowOpenCard gates={gates} onShow={(gate) => shown.push(gate.key)} onClose={() => (closed += 1)} />;
    const view = render(card());
    expect(screen.getByTestId('now-open').textContent).toContain('and 2 more');
    fireEvent.click(screen.getByTestId('now-open-show'));
    expect(shown).toEqual([gates[0].key]);
    // Redraws must not start the timer again.
    for (let tick = 0; tick < 60; tick += 1) {
      act(() => void vi.advanceTimersByTime(250));
      view.rerender(card());
    }
    expect(closed).toBe(1);
  });

  it('has a real name for everything that can open', () => {
    for (const gate of GATES) expect(i18n.t(gate.nameKey), gate.key).not.toBe(gate.nameKey);
  });
});
