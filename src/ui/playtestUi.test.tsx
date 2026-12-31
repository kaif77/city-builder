import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n';
import { ACHIEVEMENT_IDS } from '../engine/achievements';
import { APPROVAL } from '../engine/approval';
import type { ApprovalTip } from '../engine/approvalTips';
import { ApprovalPanel } from './ApprovalPanel';
import messages from '../data/messages.json';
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
  it('leaves after its reading time even when its parent redraws all the time', () => {
    const dismissed: string[] = [];
    const id = ACHIEVEMENT_IDS[0];
    const view = render(<BadgePopup queue={[id]} running onDismiss={(item) => dismissed.push(item)} />);
    for (let tick = 0; tick < messages.popupSeconds * 4; tick += 1) {
      act(() => void vi.advanceTimersByTime(250));
      view.rerender(<BadgePopup queue={[id]} running onDismiss={(item) => dismissed.push(item)} />);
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
    act(() => void vi.advanceTimersByTime(3100));
    expect(screen.queryByTestId('delta')).toBeNull();
    view.rerender(at(200));
    act(() => void vi.advanceTimersByTime(700));
    expect(screen.getByTestId('delta').textContent).toBe('−200');
  });

  it('is red for a day that lost money, and calm when the player paid for something', () => {
    const money = (value: number, alarm: number) => <StatDelta value={value} least={10} format={String} testId="delta" alarm={alarm} />;
    const view = render(money(1000, 0));
    const change = (value: number, alarm: number) => {
      view.rerender(money(value, alarm));
      act(() => void vi.advanceTimersByTime(700));
      return screen.getByTestId('delta').className;
    };
    expect(change(800, 0)).toBe('stat-delta calm');
    expect(change(700, 3)).toBe('stat-delta down');
    expect(change(500, 3)).toBe('stat-delta calm');
    expect(change(900, 3)).toBe('stat-delta up');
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
    const reasons = { taxes: 4, funding: 0, pollution: -14, sewage: -3, crime: 0, health: 0, deathcare: 0, needs: 0, decisions: 0, district: 0, landValue: 0, commute: 0, disaster: 0 };
    const opened: unknown[] = [];
    const tip: ApprovalTip = {
      id: 'taxes', reason: 'taxes', title: { key: 'tip.title.taxes', vars: { rate: 20 } }, place: { x: 3, z: 4 }, points: 6, size: 'large',
      options: [
        { id: 'taxStep', points: 6, size: 'large', cost: { kind: 'coins', once: 0, daily: 120 }, action: { kind: 'panel', panel: 'budget' } },
        { id: 'solarInstead', points: 1, size: 'small', cost: { kind: 'varies' }, action: { kind: 'utility', category: 'power' }, unlockAt: 1000 },
      ],
    };
    render(
      <ApprovalPanel
        report={{ approval: APPROVAL.base - 13, reasons, gripes: [], people: 10 }}
        tips={{ tips: Array.from({ length: 7 }, (_, index) => ({ ...tip, id: `t${index}` })), next: null }}
        done={[{ tip: { ...tip, id: 'old' }, gained: 6 }, { tip: { ...tip, id: 'older' }, gained: 0 }]}
        smoke={{ points: -14, smokePoints: -14, noisePoints: 0, bands: [0, 0, 0, 1, 0], homes: 1, overloaded: 0, sources: [{ id: 'u:1', kind: 'plant', nameKey: 'tip.show', count: 1, x: 5.5, z: 6.5, tiles: [], homes: 3, points: 2 }] }}
        unemployed={12}
        formatMoney={(value) => `$${value}`}
        onShow={(place) => opened.push(place)}
        onOpen={(action) => opened.push(action)}
        onUnhappiest={() => opened.push('home')}
        onClose={() => undefined}
      />,
    );
    const rows = [...screen.getByTestId('approval-lines').querySelectorAll('[data-points]')].map((row) => row.getAttribute('data-points'));
    expect(rows).toEqual(['-14', '-3', '4']);
    expect(screen.getByTestId('approval-line-pollution').textContent).toContain('downwind');
    expect(screen.queryByTestId('approval-line-other')).toBeNull();
    // Out of work is said, with the fact that it costs no approval (play-test 31), and the smoke has a source.
    expect(screen.getByTestId('approval-jobs').textContent).toContain('12');
    fireEvent.click(screen.getByTestId('smoke-show'));
    fireEvent.click(screen.getByTestId('approval-unhappiest'));
    expect(opened).toEqual([{ x: 5, z: 6, tiles: [] }, 'home']);

    // The tips: five first, then all; a locked one cannot be pressed; a finished one says its real gain.
    fireEvent.click(screen.getByTestId('approval-tab-tips'));
    expect(screen.getAllByTestId('tip')).toHaveLength(5);
    expect(screen.getByTestId('tips-done').textContent).toContain('Done: +6');
    expect(screen.getByTestId('tips-done').textContent).toContain('next days');
    const [lower, solar] = screen.getAllByTestId('tip-option');
    expect(lower.textContent).toContain('Large gain');
    expect(lower.textContent).toContain('$120 a day');
    expect(solar.textContent).toContain('Opens at 1,000 residents');
    expect(solar.querySelector('button')!.disabled).toBe(true);
    fireEvent.click(lower.querySelector('button')!);
    expect(opened[2]).toEqual({ kind: 'panel', panel: 'budget' });
    fireEvent.click(screen.getByTestId('tips-all'));
    expect(screen.getAllByTestId('tip')).toHaveLength(7);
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
