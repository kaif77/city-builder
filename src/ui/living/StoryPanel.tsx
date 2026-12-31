import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { APPROVAL } from '../../engine/approval';
import type { ApprovalTip } from '../../engine/approvalTips';
import type { BudgetOverview, DayRecord } from '../../engine/budget';
import type { Demand, DemandTypeId } from '../../engine/buildings';
import type { ApprovalReport } from '../../engine/approval';
import { STORY, STORY_TABS, biggestBill, chartY, daysUntilFull, moneyShare, moneyState, moodBars, supplyShare, type StoryTab } from '../../engine/cityStory';
import type { SmokeSource } from '../../engine/smoke';
import { FAILURE } from '../../engine/ladder';
import type { UtilityMeter } from '../../engine/supplyInfo';
import type { UtilityCategoryId, UtilityRecord } from '../../engine/utilities';
import { UTILITY_MARK } from '../../render/utilityIcons';
import type { ShownPlace } from '../ApprovalPanel';
import { DemandBars } from '../DemandBars';
import { say } from '../sentence';
import { Icon } from './Icon';

interface Props {
  tab: StoryTab;
  onTab: (tab: StoryTab) => void;
  onClose: () => void;
  phone: boolean;
  formatMoney: (value: number) => string;
  formatNumber: (value: number) => string;
  history: readonly DayRecord[];
  treasury: number | null;
  budget: BudgetOverview;
  approval: ApprovalReport;
  /** The city's own tip for the reason that hurts most, when it knows one. */
  tip: ApprovalTip | null;
  smoke: SmokeSource | null;
  meters: readonly UtilityMeter[];
  plants: readonly UtilityRecord[];
  population: number;
  next: { name: string; missing: number } | null;
  workers: number;
  unemployed: number;
  demand: Demand;
  demandOpen: DemandTypeId | null;
  onDemand: (type: DemandTypeId) => void;
  onShow: (place: ShownPlace) => void;
  onBudget: () => void;
  onMood: () => void;
  onChecklist: () => void;
  onAddSupply: (kind: UtilityCategoryId) => void;
  onPeople: () => void;
  onGraphs: () => void;
  onJobs: () => void;
}

interface Action {
  label: string;
  testId: string;
  main?: boolean;
  onClick: () => void;
}

/** The left half of every page: the answer in big words, one plain sentence, and what is wrong with where and why. */
function Lead({ headline, line, bad, note, actions }: { headline: string; line: string; bad?: { title: string; why: string; where: string; next?: string } | null; note?: string; actions: Action[] }) {
  const { t } = useTranslation();
  const buttons = (
    <span className="story-actions">
      {actions.map((action) => (
        <button key={action.testId} type="button" className={action.main ? 'primary' : undefined} data-testid={action.testId} onClick={action.onClick}>
          {action.label}
        </button>
      ))}
    </span>
  );
  return (
    <div className="story-lead">
      <p className="story-headline" data-testid="story-headline">
        {headline}
      </p>
      <p className="story-line" data-testid="story-line">
        {line}
      </p>
      {bad ? (
        <div className="story-box bad" data-testid="story-problem">
          <strong>
            <Icon id="warn" size={20} /> {bad.title}
          </strong>
          <p>
            <b>{t('story.why')}</b> {bad.why}
          </p>
          <p>
            <b>{t('story.where')}</b> {bad.where}
          </p>
          {bad.next ? (
            <p data-testid="story-next">
              <b>{t('story.next')}</b> {bad.next}
            </p>
          ) : null}
          {buttons}
        </div>
      ) : (
        <div className="story-box good" data-testid="story-good">
          <strong>
            <Icon id="check" size={20} /> {t('story.allGood')}
          </strong>
          {note ? <p>{note}</p> : null}
          {buttons}
        </div>
      )}
    </div>
  );
}

/** Bars above and below a line, one for each day. */
function DayBars({ days, text }: { days: ReadonlyArray<{ day: number; value: number }>; text: (day: number, value: number) => string }) {
  const [picked, setPicked] = useState<number | null>(null);
  const high = Math.max(0, ...days.map((item) => item.value));
  const low = Math.min(0, ...days.map((item) => item.value));
  const zero = chartY(0, low, high, 90);
  const shown = days.find((item) => item.day === picked) ?? days[days.length - 1];
  return (
    <div className="day-bars" data-testid="story-days">
      <div className="day-bars-plot">
        <span className="day-bars-zero" style={{ top: `${zero}px` }} />
        {days.map((item) => {
          const y = chartY(item.value, low, high, 90);
          return (
            <button
              key={item.day}
              type="button"
              className={item.day === shown.day ? 'day-bar picked' : 'day-bar'}
              aria-label={text(item.day, item.value)}
              onPointerEnter={() => setPicked(item.day)}
              onFocus={() => setPicked(item.day)}
              onClick={() => setPicked(item.day)}
            >
              <span className={item.value < 0 ? 'bad' : ''} style={{ top: `${Math.min(y, zero)}px`, height: `${Math.max(2, Math.abs(zero - y))}px` }} />
            </button>
          );
        })}
      </div>
      <p className="chart-say" data-testid="story-day-text">
        {text(shown.day, shown.value)}
      </p>
    </div>
  );
}

/** Rows of bars that share one scale, so their lengths can be compared. */
function Bars({ rows, most, format, bad = false }: { rows: ReadonlyArray<{ id: string; name: string; amount: number }>; most: number; format: (value: number) => string; bad?: boolean }) {
  return (
    <ul className="flow-bars">
      {rows.map((row) => (
        <li key={row.id}>
          <span>{row.name}</span>
          <b>{format(row.amount)}</b>
          <i className={bad ? 'bad' : ''}>
            <i style={{ width: `${most > 0 ? Math.max(1, (row.amount / most) * 100) : 0}%` }} />
          </i>
        </li>
      ))}
    </ul>
  );
}

function MoneyPage({ formatMoney, history, treasury, population, budget, onBudget }: Props) {
  const { t } = useTranslation();
  const { moneyIn, moneyOut, spent } = moneyShare(budget);
  const { net, debt, bad } = moneyState(treasury, population, budget);
  const bill = biggestBill(budget);
  const billText = (key: string) => (bill ? t(key, { bill: t(`story.money.bill.${bill.id}`), amount: formatMoney(bill.amount) }) : t('story.money.noBill'));
  const sandbox = treasury === null;
  const days = history.slice(-STORY.moneyDays).map((record) => ({ day: record.day, value: Math.round(record.net) }));
  const rows = (part: 'income' | 'expense', values: Record<string, number>) =>
    Object.entries(values)
      .filter(([id, amount]) => id !== 'total' && Math.round(amount) > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([id, amount]) => ({ id, amount, name: t(`story.money.${part}.${id}`) }));
  const { homes, shops, offices, industry } = budget.income.byZone;
  const incomes = rows('income', { homes, shops, offices, industry, tourism: budget.tourism, grant: budget.grant, trade: Math.max(0, budget.trade) });
  const expenses = rows('expense', { ...budget.expenses, trade: Math.max(0, -budget.trade) });
  const most = Math.max(1, ...incomes.map((row) => row.amount), ...expenses.map((row) => row.amount));
  const actions = [{ label: t('story.money.budget'), testId: 'story-budget', main: true, onClick: onBudget }];
  return (
    <>
      <Lead
        headline={sandbox ? t('story.money.sandbox') : net === 0 ? t('story.money.even') : t(net > 0 ? 'story.money.plus' : 'story.money.minus', { amount: formatMoney(Math.abs(net)) })}
        line={
          sandbox
            ? t('story.money.sandboxLine')
            : debt && net > 0
              ? t('story.money.debtDays', { n: Math.ceil(-(treasury ?? 0) / net) })
              : net >= 0
                ? t(debt ? 'story.money.debtTitle' : 'story.money.plusLine')
                : !bad
                  ? t('advisor.money.starting')
                  : budget.daysLeft !== null && budget.daysLeft > 0
                    ? t('story.money.minusDays', { n: budget.daysLeft })
                    : t('story.money.minusLine')
        }
        bad={
          bad
            ? {
                title: t(debt ? 'story.money.debtTitle' : 'story.money.badTitle'),
                why: billText('story.money.badWhy'),
                where: bill ? t('story.money.whereBill', { bill: t(`story.money.expense.${bill.id}`) }) : t('story.everywhere'),
                next: t('story.money.next', { days: FAILURE.secondWarningDays, points: -FAILURE.secondWarningApproval }),
              }
            : null
        }
        note={`${spent === null ? '' : `${t('living.rings.spent', { n: spent })}. `}${billText('story.money.goodLine')}`}
        actions={actions}
      />
      <div className="story-charts">
        <h3>{t('story.money.week')}</h3>
        {days.length >= 3 ? <DayBars days={days} text={(day, value) => t('story.money.day', { day, amount: formatMoney(value) })} /> : <p className="story-wait">{t('story.money.weekWait', { n: days.length })}</p>}
        <div className="story-pair">
          <div>
            <h3>
              {t('story.money.in')} <b>{formatMoney(moneyIn)}</b>
            </h3>
            <Bars rows={incomes} most={most} format={formatMoney} />
          </div>
          <div>
            <h3>
              {t('story.money.out')} <b>{formatMoney(moneyOut)}</b>
            </h3>
            <Bars rows={expenses} most={most} format={formatMoney} bad />
          </div>
        </div>
      </div>
    </>
  );
}

function MoodPage({ approval, tip, smoke, onShow, onMood }: Props) {
  const { t } = useTranslation();
  const worst = approval.gripes[0] ?? null;
  const bars = moodBars(approval);
  const most = Math.max(1, ...bars.map((bar) => Math.abs(bar.points)));
  const place: ShownPlace | null = tip?.place ?? (worst?.id === 'pollution' && smoke ? { x: Math.floor(smoke.x), z: Math.floor(smoke.z), tiles: smoke.tiles } : null);
  const source = worst?.id === 'pollution' && smoke ? t(`approval.smoke.${smoke.kind}`, { name: t(smoke.nameKey), n: smoke.count, homes: smoke.homes }) : t(place ? 'story.marked' : 'story.everywhere');
  const actions: Action[] = [{ label: t('story.mood.more'), testId: 'story-mood-more', main: true, onClick: onMood }];
  if (worst && place) actions.push({ label: t('story.showMe'), testId: 'story-show', onClick: () => onShow(place) });
  if (approval.approval === null) return <Lead headline={t('story.mood.empty')} line={t('story.mood.emptyLine')} actions={actions} />;
  return (
    <>
      <Lead
        headline={t('story.mood.headline', { n: approval.approval })}
        line={t('story.mood.line', { base: APPROVAL.base })}
        bad={worst ? { title: t('story.mood.badTitle', { what: t(`approval.line.${worst.id}`) }), why: tip ? say(t, tip.title) : t(`approval.fix.${worst.id}`), where: source } : null}
        note={t('story.mood.goodLine')}
        actions={actions}
      />
      <div className="story-charts">
        <h3>{t('story.mood.chart')}</h3>
        <ul className="mood-bars" data-testid="story-mood">
          {bars.map((bar) => {
            const points = `${bar.points > 0 ? '+' : '−'}${Math.abs(bar.points)}`;
            const width = `${(Math.abs(bar.points) / most) * 50}%`;
            return (
              <li key={bar.id} data-points={bar.points} title={t('story.mood.points', { n: points })}>
                <span>{t(`approval.line.${bar.id}`)}</span>
                <i>
                  <i className={bar.points < 0 ? 'bad' : ''} style={bar.points < 0 ? { right: '50%', width } : { left: '50%', width }} />
                </i>
                <b>{points}</b>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}

function SuppliesPage({ meters, plants, population, history, formatNumber, onShow, onAddSupply, onChecklist }: Props) {
  const { t } = useTranslation();
  const { fine, worst, bad, empty } = supplyShare(meters);
  const name = worst ? t(`living.supply.${worst.kind}`) : '';
  const amount = (meter: UtilityMeter) => t(`supply.amount.${meter.kind}`, { used: formatNumber(Math.round(meter.used * 10) / 10), made: formatNumber(Math.round(meter.made * 10) / 10) });
  // Short with room to spare means it does not get there, which more plants would not mend.
  const reach = worst?.state === 'short' && worst.used <= worst.made;
  const days = worst?.state === 'near' && !worst.weather ? daysUntilFull(worst, population, history) : null;
  const plant = worst ? plants.find((record) => record.categoryId === worst.kind) : undefined;
  const line = empty
    ? t('story.supplies.lineNone')
    : !bad || !worst
      ? t('story.supplies.lineFine')
      : worst.state === 'short'
        ? t(reach ? 'story.supplies.lineReach' : 'story.supplies.lineShort', { name, n: formatNumber(worst.missing) })
        : worst.weather
          ? t('story.supplies.lineWeather', { name })
          : days !== null
            ? t('story.supplies.lineDays', { name, n: days })
            : t('story.supplies.lineNear', { name });
  const figures = worst ? { used: formatNumber(Math.round(worst.used * 10) / 10), made: formatNumber(Math.round(worst.made * 10) / 10) } : {};
  const actions: Action[] = [];
  if (worst && (bad || empty)) actions.push({ label: t(`supply.add.${worst.kind}`), testId: 'story-add-supply', main: true, onClick: () => onAddSupply(worst.kind) });
  if (bad && plant) actions.push({ label: t('story.showMe'), testId: 'story-show', onClick: () => onShow({ x: Math.floor((plant.x0 + plant.x1) / 2), z: Math.floor((plant.z0 + plant.z1) / 2), tiles: plant.cells }) });
  actions.push({ label: t('story.supplies.check'), testId: 'story-checklist', onClick: onChecklist });
  return (
    <>
      <Lead
        headline={empty ? t('story.supplies.none') : fine === meters.length ? t('story.supplies.allFine') : t('story.supplies.fine', { n: fine })}
        line={line}
        bad={
          bad && worst
            ? {
                title: t(worst.state === 'short' ? 'story.supplies.titleShort' : 'story.supplies.titleNear', { name }),
                why: t(reach ? 'story.supplies.whyReach' : worst.state === 'short' ? 'story.supplies.whyShort' : 'story.supplies.whyNear', figures),
                where: plant ? t(plant.nameKey) : t('story.supplies.noPlant'),
              }
            : null
        }
        actions={actions}
      />
      <div className="story-charts">
        <h3>{t('story.supplies.chart')}</h3>
        <ul className="supply-bars" data-testid="supply-meters">
          {meters.map((meter) => {
            const trouble = meter.state === 'near' || meter.state === 'short';
            return (
              <li key={meter.kind} data-testid={`supply-meter-${meter.kind}`} data-state={meter.state}>
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                  <path d={UTILITY_MARK[meter.kind].path} fill="currentColor" />
                </svg>
                <b>{t('story.supplies.row', { name: t(`living.supply.${meter.kind}`), n: Math.round(meter.percent) })}</b>
                <span className={trouble ? 'supply-state bad' : 'supply-state'}>
                  <Icon id={trouble ? 'warn' : 'check'} size={16} />
                  {t(`story.supplies.state.${meter.state}`, { n: formatNumber(meter.missing) })}
                </span>
                <i className={trouble ? 'bad' : ''}>
                  <i style={{ width: `${Math.min(100, Math.max(0, meter.percent))}%` }} />
                </i>
                <small>{amount(meter)}</small>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}

function GrowthLine({ days, text }: { days: ReadonlyArray<{ day: number; value: number }>; text: (day: number, value: number) => string }) {
  const [picked, setPicked] = useState<number | null>(null);
  const width = 440;
  const height = 100;
  const high = Math.max(1, ...days.map((item) => item.value));
  const low = Math.min(...days.map((item) => item.value));
  // A city that hardly changes is a flat line, not a mountain made of three people.
  const floor = Math.max(0, Math.min(low, high * 0.8));
  const first = days[0].day;
  const span = Math.max(1, days[days.length - 1].day - first);
  const at = (item: { day: number; value: number }) => ({ x: ((item.day - first) / span) * width, y: chartY(item.value, floor, high, height - 8) + 4 });
  const points = days.map(at);
  const index = picked ?? days.length - 1;
  const mark = points[index];
  const path = points.map((point, i) => `${i ? 'L' : 'M'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join('');
  const pick = (clientX: number, box: DOMRect) => {
    const x = ((clientX - box.left) / box.width) * width;
    setPicked(points.reduce((best, point, i) => (Math.abs(points[best].x - x) > Math.abs(point.x - x) ? i : best), 0));
  };
  return (
    <div className="growth" data-testid="story-growth">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${text(days[0].day, days[0].value)}. ${text(days[days.length - 1].day, days[days.length - 1].value)}`}
        onPointerMove={(event) => pick(event.clientX, event.currentTarget.getBoundingClientRect())}
        onPointerDown={(event) => pick(event.clientX, event.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setPicked(null)}
      >
        <path className="growth-fill" d={`${path}L${width} ${height}L0 ${height}Z`} />
        <path className="growth-line" d={path} />
      </svg>
      <span className="growth-dot" style={{ left: `${(mark.x / width) * 100}%`, top: `${mark.y}px` }} />
      <p className="chart-say">{text(days[index].day, days[index].value)}</p>
    </div>
  );
}

function PeoplePage({ population, next, history, workers, unemployed, demand, demandOpen, formatNumber, onDemand, onPeople, onGraphs, onJobs }: Props) {
  const { t } = useTranslation();
  const days = history.filter((record) => typeof record.population === 'number').slice(-STORY.peopleDays).map((record) => ({ day: record.day, value: record.population ?? 0 }));
  const idle = workers > 0 && unemployed / workers > STORY.unemployedShare;
  const actions: Action[] = [];
  if (idle) actions.push({ label: t('story.people.jobs'), testId: 'story-jobs', main: true, onClick: onJobs });
  actions.push({ label: t('story.people.meet'), testId: 'story-people', main: !idle, onClick: onPeople }, { label: t('story.people.graphs'), testId: 'story-graphs', onClick: onGraphs });
  return (
    <>
      <Lead
        headline={t('story.people.headline', { n: formatNumber(population) })}
        line={next ? t(next.missing > 0 ? 'story.people.next' : 'story.people.soon', { n: formatNumber(next.missing), stage: next.name }) : t('story.people.top')}
        bad={idle ? { title: t('story.people.badTitle'), why: t('story.people.badWhy', { n: formatNumber(unemployed) }), where: t('story.everywhere') } : null}
        note={population > 0 ? t('story.people.goodLine', { n: formatNumber(unemployed) }) : t('story.people.emptyLine')}
        actions={actions}
      />
      <div className="story-charts">
        <h3>{t('story.people.chart')}</h3>
        {days.length >= 3 ? <GrowthLine days={days} text={(day, value) => t('story.people.day', { day, n: formatNumber(value) })} /> : <p className="story-wait">{t('story.people.chartWait', { n: days.length })}</p>}
        <h3>
          {t('story.people.wanted')} <small>{t('story.people.wantedHint')}</small>
        </h3>
        <DemandBars demand={demand} open={demandOpen} onOpen={onDemand} />
      </div>
    </>
  );
}

const PAGES: Record<StoryTab, (props: Props) => ReactNode> = { money: MoneyPage, mood: MoodPage, supplies: SuppliesPage, people: PeoplePage };

/** The story behind the numbers (hud-toolbar.md, Living Map): one page for each ring, words first, then the charts. */
export function StoryPanel(props: Props) {
  const { t } = useTranslation();
  const { tab, onTab, onClose, phone } = props;
  const tabsRef = useRef<HTMLDivElement>(null);
  const Page = PAGES[tab];
  const move = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    const index = (STORY_TABS.indexOf(tab) + step + STORY_TABS.length) % STORY_TABS.length;
    onTab(STORY_TABS[index]);
    (tabsRef.current?.children[index] as HTMLElement | undefined)?.focus();
  };
  return (
    <section className="tool-panel story-panel" data-testid="tool-panel" data-panel="story" data-tab={tab}>
      <header className="panel-header">
        <h2>{t(phone ? 'story.titlePhone' : 'story.title')}</h2>
        <div className="story-tabs" role="tablist" aria-label={t('story.title')} ref={tabsRef} onKeyDown={move}>
          {STORY_TABS.map((id) => (
            <button key={id} type="button" role="tab" id={`story-tab-${id}`} aria-selected={tab === id} aria-controls="story-page" tabIndex={tab === id ? 0 : -1} className={tab === id ? 'active' : ''} data-testid={`story-tab-${id}`} onClick={() => onTab(id)}>
              {t(`story.tabs.${id}`)}
            </button>
          ))}
        </div>
        <button type="button" className="place-icon-button" data-testid="panel-close" aria-label={t('common.close')} onClick={onClose}>
          <Icon id="close" />
        </button>
      </header>
      <div className="story-page" id="story-page" role="tabpanel" aria-labelledby={`story-tab-${tab}`}>
        <Page {...props} />
      </div>
    </section>
  );
}
