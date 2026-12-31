import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import categories from '../../data/categories.json';
import { APPROVAL_REASONS, type ApprovalReport } from '../../engine/approval';
import type { BudgetOverview, DayRecord } from '../../engine/budget';
import { STORY_TABS, moneyState, type StoryTab } from '../../engine/cityStory';
import type { UtilityMeter } from '../../engine/supplyInfo';
import { createI18n } from '../../i18n';
import { addLateTexts } from '../../i18n/late';
import { AllCards } from './AllCards';
import { GroupTabs } from './GroupTabs';
import { MapLabels } from './MapLabels';
import { MoreMenu } from './MoreMenu';
import { Rings } from './Rings';
import { StoryPanel } from './StoryPanel';
import { ToolWheel } from './ToolWheel';
import { GROUPS, firstPanel, groupOf, wheelSpots, type GroupId } from './groups';

const i18n = createI18n();
addLateTexts(i18n);
afterEach(cleanup);
const wrapped = (node: ReactElement) => <I18nextProvider i18n={i18n}>{node}</I18nextProvider>;
const show = (node: ReactElement) => {
  return render(wrapped(node));
};
const none = () => undefined;
const plain = (value: number) => String(value);

const meter = (kind: UtilityMeter['kind'], state: UtilityMeter['state'] = 'ok', used = 40, missing = 0): UtilityMeter => ({ kind, state, used, made: 100, percent: used, missing, worst: 100, weather: false });
const FINE = [meter('power'), meter('water', 'ok', 60), meter('sewage'), meter('garbage')];
const SHORT = [meter('power', 'short', 205, 473), ...FINE.slice(1)];
const mood = (approval: number | null, reasons: Record<string, number> = {}): ApprovalReport =>
  ({
    approval, people: 10, reasons: { ...Object.fromEntries(APPROVAL_REASONS.map((id) => [id, 0])), ...reasons },
    gripes: Object.keys(reasons).filter((id) => Math.sign(reasons[id]) === -1).map((id) => ({ id, points: reasons[id] })),
  }) as unknown as ApprovalReport;
const budget = (income: number, roads: number, daysLeft: number | null = null): BudgetOverview =>
  ({
    income: { total: income, byZone: { homes: income, shops: 0, offices: 0, industry: 0 } }, tourism: 0, grant: 0, trade: 0,
    expenses: { roads, total: roads }, net: income - roads, status: 'ok', daysLeft,
  }) as unknown as BudgetOverview;
const history = [1, 2, 3, 4].map((day) => ({ day, net: day === 2 ? -30 : day * 10, population: day * 100 })) as unknown as DayRecord[];

describe('the four rings', () => {
  const rings = (over: Partial<Parameters<typeof Rings>[0]> = {}) => {
    const onOpen = vi.fn();
    show(
      <Rings open={null} population={8420} next={{ name: 'Big Town', percent: 56 }} stage="Town" treasury={84200} money={moneyState(84200, 8420, budget(100, 62))} lossDay={0} approval={mood(78, { crime: -4 })}
        moodHint="Too much traffic" meters={SHORT} formatNumber={(value) => value.toLocaleString('en-US')} onOpen={onOpen} {...over} />,
    );
    return onOpen;
  };
  it('say the number and one plain line each', () => {
    rings();
    expect(screen.getByTestId('population').textContent).toContain('8,420 people');
    expect(screen.getByTestId('population').textContent).toContain('56% to Big Town');
    expect(screen.getByTestId('money').textContent).toContain('84,200 coins+38 a day');
    expect(screen.getByTestId('approval').textContent).toContain('78% happy');
    expect(screen.getByTestId('supplies-ring').textContent).toContain('3 of 4 fine');
    expect(screen.getByTestId('supplies-ring').textContent).toContain('Power: 473 without');
  });
  it('turn to a warning only where something is wrong', () => {
    rings();
    expect(['population', 'money', 'approval', 'supplies-ring'].map((id) => screen.getByTestId(id).dataset.bad)).toEqual(['false', 'false', 'false', 'true']);
    cleanup();
    rings({ treasury: -50, money: moneyState(-50, 8420, budget(100, 62)), approval: mood(20), meters: FINE });
    expect(['money', 'approval', 'supplies-ring'].map((id) => screen.getByTestId(id).dataset.bad)).toEqual(['true', 'true', 'false']);
    cleanup();
    rings({ money: moneyState(84200, 8420, budget(100, 150)) });
    expect(screen.getByTestId('money').dataset.bad).toBe('true');
  });
  it('put money first, as a coin and not a ring', () => {
    rings();
    expect(within(screen.getByRole('group')).getAllByRole('button').map((item) => item.dataset.testid)).toEqual(['money', 'population', 'approval', 'supplies-ring']);
    expect(screen.getByTestId('money').querySelector('.money-coin')).not.toBeNull();
    expect(screen.getByTestId('money').querySelector('.ring')).toBeNull();
  });
  it.each([
    ['a gain', 500, 9, budget(100, 62), '500 coins+38 a day', 'Money', 'false'],
    ['an even day', 500, 9, budget(62, 62), '500 coins0 a day', 'Money', 'false'],
    ['a loss far from the end', 9000, 9, budget(100, 150, 180), '9,000 coins−50 a day', 'Money', 'true'],
    ['a loss with the end in sight', 600, 9, budget(100, 150, 12), '600 coins−50 a day, lasts 12 days', '12 days left', 'true'],
    ['one day left', 60, 9, budget(100, 150, 1), '60 coins−50 a day, lasts 1 day', '1 day left', 'true'],
    ['the last evening', 20, 9, budget(100, 150, 0), '20 coins−50 a day, runs out tonight', 'Ends tonight', 'true'],
    ['a debt', -250, 9, budget(100, 150, 0), '250 in debt−50 a day, building is stopped', 'In debt', 'true'],
    ['a debt that shrinks', -250, 9, budget(100, 62, 0), '250 in debt+38 a day, building is stopped', 'In debt', 'true'],
    ['a new city', 100000, 0, budget(0, 24, 4166), '100,000 coins−24 a day', 'Money', 'false'],
    ['a new city that spent it all', 240, 0, budget(0, 24, 10), '240 coins−24 a day, lasts 10 days', '10 days left', 'true'],
    ['a sandbox', null, 9, budget(100, 150), 'No limitSandbox', 'Money', 'false'],
  ] as const)('say how the money moves: %s', (_name, treasury, population, books, words, phone, bad) => {
    rings({ treasury, population, money: moneyState(treasury, population, books) });
    const money = screen.getByTestId('money');
    expect(money.querySelector('.ring-text')!.textContent).toBe(words);
    expect(money.querySelector('.ring-short .ring-line')!.textContent).toBe(phone);
    expect(money.dataset.bad).toBe(bad);
  });
  it('do not guess in an empty city or a sandbox', () => {
    rings({ treasury: null, approval: mood(null), meters: FINE.map((item) => ({ ...item, state: 'idle' as const, used: 0, percent: 0 })) });
    expect(screen.getByTestId('approval').textContent).not.toMatch(/\d/);
    expect(screen.getByTestId('money').dataset.bad).toBe('false');
    expect(screen.getByTestId('supplies-ring').dataset.bad).toBe('false');
  });
  it('open their own page of the story', () => {
    const onOpen = rings();
    for (const id of ['population', 'money', 'approval', 'supplies-ring']) fireEvent.click(screen.getByTestId(id));
    expect(onOpen.mock.calls.flat()).toEqual(['people', 'money', 'mood', 'supplies']);
  });
});

it('has its words for every reason people are unhappy', () => {
  for (const id of APPROVAL_REASONS) for (const key of [`living.hurt.${id}`, `approval.line.${id}`]) expect(i18n.exists(key), key).toBe(true);
});

describe('the tool wheel', () => {
  it('holds every tool of the old bar exactly once', () => {
    const tabs = Object.values(GROUPS).flatMap((group) => group.tabs);
    expect(new Set(tabs).size).toBe(tabs.length);
    for (const category of categories) expect(tabs).toContain(category.id);
  });
  it('puts seven buttons on two quarter circles that do not touch', () => {
    const spots = wheelSpots();
    expect(spots.map((spot) => spot.id).sort()).toEqual(Object.keys(GROUPS).sort());
    for (const a of spots) for (const b of spots) if (a !== b) expect(Math.hypot(a.right - b.right, a.bottom - b.bottom)).toBeGreaterThan(82);
  });
  it('knows the group of a panel, and none for a panel that is no tool', () => {
    expect(groupOf('housing')).toBe('build');
    expect(groupOf('all-green')).toBe('green');
    expect(groupOf('budget')).toBeNull();
    expect(groupOf(null)).toBeNull();
    expect([firstPanel('build'), firstPanel('roads')]).toEqual(['all-build', 'roads']);
  });
  it('folds away and marks the open group', () => {
    const calls = { onToggle: vi.fn(), onGroup: vi.fn() };
    const view = show(<ToolWheel shown openPanel="zones" hotkeyOf={() => null} {...calls} />);
    expect(view.container.querySelector('[data-group="build"]')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(view.container.querySelector('[data-group="green"]')!);
    expect(calls.onGroup).toHaveBeenCalledWith('green');
    cleanup();
    const shut = show(<ToolWheel shown={false} openPanel={null} hotkeyOf={() => null} {...calls} />);
    expect(shut.container.querySelectorAll('[data-group]')).toHaveLength(0);
    fireEvent.click(screen.getByTestId('wheel-toggle'));
    expect(calls.onToggle).toHaveBeenCalledTimes(1);
  });
  it('gives a group with several panels its tabs', () => {
    const onPick = vi.fn();
    const view = show(<GroupTabs group="build" openPanel="zones" hotkeyOf={(id) => (id === 'zones' ? 'Z' : null)} onPick={onPick} />);
    expect(view.container.querySelectorAll('button')).toHaveLength(6);
    expect(view.container.querySelector('[data-category="zones"]')).toHaveAttribute('title', 'Zones (Z)');
    fireEvent.click(view.container.querySelector('[data-category="zones"]')!);
    expect(onPick).not.toHaveBeenCalled();
    fireEvent.click(view.container.querySelector('[data-category="shops"]')!);
    expect(onPick).toHaveBeenCalledWith('shops');
    cleanup();
    expect(show(<GroupTabs group="bulldoze" openPanel="bulldoze" hotkeyOf={() => null} onPick={none} />).container.textContent).toBe('');
  });
});

describe('the page with all cards', () => {
  const cards = (group: GroupId, residents = 0) => {
    const calls = { onPick: vi.fn(), onTab: vi.fn(), onClose: vi.fn() };
    show(<AllCards group={group} demand={{ homes: 73, shops: 20, offices: 0, industry: 5 }} residents={residents} unlocked={[]} sandbox={false} formatMoney={plain} {...calls} />);
    return calls;
  };
  it.each(['build', 'supplies', 'services', 'green'] as const)('has a name for every card of %s', (group) => {
    cards(group);
    const all = within(screen.getByTestId('all-cards')).getAllByRole('button');
    expect(all.length).toBeGreaterThan(3);
    for (const card of all) expect(card.textContent).not.toMatch(/\w+\.\w+\.\w+|\{/);
  });
  it('shows what can be built first and says when the rest comes', () => {
    cards('services');
    const shut = within(screen.getByTestId('all-cards')).getAllByRole('button').map((card) => card.dataset.locked);
    expect(shut).toEqual([...shut].sort());
    expect(shut).toContain('true');
  });
  it('says what is wanted most, and hands over the card', () => {
    const calls = cards('build');
    expect(screen.getByTestId('all-hint').textContent).toContain('73');
    fireEvent.click(within(screen.getByTestId('all-cards')).getAllByRole('button')[0]);
    expect(calls.onPick).toHaveBeenCalledWith(expect.objectContaining({ kind: 'placed' }));
  });
  it.each(['build', 'supplies', 'services', 'green'] as const)('finds the pictures of %s when the game sits in a sub-folder', (group) => {
    vi.stubEnv('BASE_URL', '/city-builder/');
    try {
      cards(group);
      const pictures = [...screen.getByTestId('all-cards').querySelectorAll('img')].map((image) => image.getAttribute('src'));
      expect(pictures.length).toBeGreaterThan(0);
      expect(pictures.filter((src) => !src?.startsWith('/city-builder/thumbs/'))).toEqual([]);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('leads to the tabs of services and supplies', () => {
    const calls = cards('supplies');
    fireEvent.click(screen.getByTestId('all-tab-water'));
    expect(calls.onTab).toHaveBeenCalledWith('water');
  });
});

describe('the story behind the numbers', () => {
  const story = (tab: StoryTab, over: Partial<Parameters<typeof StoryPanel>[0]> = {}) => {
    const calls = {
      onTab: vi.fn(), onClose: vi.fn(), onDemand: vi.fn(), onShow: vi.fn(), onBudget: vi.fn(), onMood: vi.fn(), onChecklist: vi.fn(),
      onAddSupply: vi.fn(), onPeople: vi.fn(), onGraphs: vi.fn(), onJobs: vi.fn(),
    };
    show(
      <StoryPanel tab={tab} phone={false} formatMoney={plain} formatNumber={plain} history={history} treasury={500} budget={budget(100, 62)} approval={mood(78, { crime: -4, taxes: 32 })} tip={null} smoke={null}
        meters={SHORT} plants={[]} population={400} next={{ name: 'Village', missing: 600 }} workers={100} unemployed={2} demand={{ homes: 70, shops: 10, offices: 0, industry: 0 }} demandOpen={null} {...calls} {...over} />,
    );
    return calls;
  };
  const headline = () => screen.getByTestId('story-headline').textContent;
  it.each(STORY_TABS)('has words, not keys, on the %s page', (tab) => {
    story(tab);
    expect(screen.getByTestId('tool-panel').textContent).not.toMatch(/(story|living|approval|supply)\.\w+|\{\w+\}/);
    expect(screen.getByTestId(`story-tab-${tab}`)).toHaveAttribute('aria-selected', 'true');
  });
  it('says what is left of the money, and why when it runs out', () => {
    const calls = story('money');
    expect(headline()).toContain('38');
    expect(screen.queryByTestId('story-problem')).toBeNull();
    fireEvent.click(screen.getByTestId('story-budget'));
    expect(calls.onBudget).toHaveBeenCalled();
    cleanup();
    story('money', { budget: budget(100, 150, 12) });
    expect(headline()).toContain('50');
    expect(screen.getByTestId('story-line').textContent).toContain('12');
    expect(screen.getByTestId('story-problem').textContent).toMatch(/road/i);
  });
  it('says what comes next when money runs out, and how a debt ends', () => {
    story('money', { budget: budget(100, 150, 12) });
    expect(screen.getByTestId('story-next').textContent).toMatch(/nothing new can be built.*10 days.*3 points/);
    cleanup();
    story('money', { treasury: -76, budget: budget(100, 62, 0) });
    expect(screen.getByTestId('story-line').textContent).toContain('about 2 days');
    expect(screen.getByTestId('story-problem').textContent).toContain('in debt');
    cleanup();
    story('money');
    expect(screen.queryByTestId('story-next')).toBeNull();
    expect(screen.getByTestId('story-good').textContent).toContain('62% of income spent');
  });
  it('does not alarm a city nobody lives in yet', () => {
    story('money', { population: 0, treasury: 100000, budget: budget(0, 24, 4166) });
    expect(screen.queryByTestId('story-problem')).toBeNull();
    expect(screen.getByTestId('story-line').textContent).toContain('Every new city spends before it earns');
  });
  it('draws the days once three are saved, and tells the one that is touched', () => {
    story('money');
    const bars = within(screen.getByTestId('story-days')).getAllByRole('button');
    expect(bars).toHaveLength(4);
    fireEvent.click(bars[1]);
    expect(screen.getByTestId('story-day-text').textContent).toContain('-30');
    cleanup();
    story('money', { history: history.slice(0, 2) });
    expect(screen.queryByTestId('story-days')).toBeNull();
  });
  it('lists what people like and dislike, and offers a place only when it knows one', () => {
    story('mood');
    const rows = within(screen.getByTestId('story-mood')).getAllByRole('listitem').map((row) => Number(row.dataset.points));
    expect(rows[0]).toBe(-4);
    expect(screen.queryByTestId('story-show')).toBeNull();
    cleanup();
    story('mood', { approval: mood(null) });
    expect(screen.queryByTestId('story-mood')).toBeNull();
  });
  it('says which supply is short and adds a plant for it', () => {
    const calls = story('supplies');
    expect(headline()).toContain('3 of 4');
    expect(screen.getByTestId('supply-meter-power')).toHaveAttribute('data-state', 'short');
    fireEvent.click(screen.getByTestId('story-add-supply'));
    expect(calls.onAddSupply).toHaveBeenCalledWith('power');
    cleanup();
    story('supplies', { meters: FINE });
    expect(screen.queryByTestId('story-add-supply')).toBeNull();
    expect(screen.getByTestId('story-good')).toBeInTheDocument();
  });
  it('blames the wires, not the plants, when there is enough and some still go without', () => {
    story('supplies', { meters: [meter('power', 'short', 50, 7), ...FINE.slice(1)] });
    const reach = screen.getByTestId('story-problem').textContent;
    cleanup();
    story('supplies');
    expect(screen.getByTestId('story-problem').textContent).not.toBe(reach);
  });
  it('tells how many people are missing for the next step, and warns when many have no work', () => {
    story('people');
    expect(screen.getByTestId('story-line').textContent).toContain('600');
    expect(screen.queryByTestId('story-jobs')).toBeNull();
    cleanup();
    const calls = story('people', { unemployed: 40 });
    fireEvent.click(screen.getByTestId('story-jobs'));
    expect(calls.onJobs).toHaveBeenCalled();
    cleanup();
    story('people', { next: { name: 'Village', missing: 0 } });
    expect(screen.getByTestId('story-line').textContent).toContain('about to become a Village');
  });
  it('moves between its pages with the arrow keys', () => {
    const calls = story('money');
    fireEvent.keyDown(screen.getByTestId('story-tab-money'), { key: 'ArrowRight' });
    fireEvent.keyDown(screen.getByTestId('story-tab-money'), { key: 'ArrowLeft' });
    expect(calls.onTab.mock.calls.flat()).toEqual(['mood', 'people']);
  });
});

describe('the menu behind the three lines', () => {
  it('closes after a button, stays after a switch, and closes on Esc and a click outside', () => {
    const onClose = vi.fn();
    const save = vi.fn();
    const flip = vi.fn();
    show(<MoreMenu onClose={onClose} items={[{ id: 'a', testId: 'a', label: 'Save', icon: 'save', onClick: save }, { id: 'b', testId: 'b', label: 'Labels', icon: 'menu', on: true, onClick: flip }]} />);
    expect(screen.getByTestId('a')).toHaveFocus();
    fireEvent.click(screen.getByTestId('b'));
    expect(flip).toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('a'));
    expect(save).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: 'Escape' });
    fireEvent.pointerDown(document.body);
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});

describe('labels on the map', () => {
  const warning = { id: 'supply', key: 'story.allGood', level: 'now', spot: { x: 5, z: 5 }, spots: [{ x: 5, z: 5 }, { x: 9, z: 9 }], fix: { panel: 'utilities', tab: 'power' } } as never;
  it('offer the fix, the place and a way to close them', () => {
    const calls = { onFix: vi.fn(), onShow: vi.fn(), onClose: vi.fn() };
    show(<MapLabels problems={[warning]} facts={[]} mostFacts={3} projectRef={{ current: null }} stepOf={() => undefined} onPlaced={none} {...calls} />);
    fireEvent.click(screen.getByTestId('map-label-fix'));
    fireEvent.click(screen.getByTestId('map-label-show'));
    fireEvent.click(screen.getByTestId('map-label-close'));
    for (const call of Object.values(calls)) expect(call).toHaveBeenCalledWith(warning);
  });
  it('leave a problem without a place to the message column', () => {
    show(<MapLabels problems={[{ ...(warning as object), spot: null } as never]} facts={[]} mostFacts={3} projectRef={{ current: null }} stepOf={() => undefined} onPlaced={none} onFix={none} onShow={none} onClose={none} />);
    expect(screen.queryByTestId('map-label')).toBeNull();
  });
});
