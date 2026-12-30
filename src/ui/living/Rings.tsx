import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ApprovalReport } from '../../engine/approval';
import { moodFace, supplyShare, type MoneyShare, type StoryTab } from '../../engine/cityStory';
import type { UtilityMeter } from '../../engine/supplyInfo';
import { StatDelta } from '../StatDelta';
import { Icon, type IconId } from './Icon';

const ROUND = 2 * Math.PI * 20;

/** One round gauge: how much of the whole, with its icon in the middle. */
export function Ring({ percent, icon, bad = false }: { percent: number; icon: IconId; bad?: boolean }) {
  const part = Math.min(100, Math.max(0, percent));
  return (
    <span className={bad ? 'ring bad' : 'ring'} aria-hidden="true">
      <svg viewBox="0 0 48 48">
        <circle className="ring-track" cx="24" cy="24" r="20" />
        {part > 0 ? <circle className="ring-fill" cx="24" cy="24" r="20" strokeDasharray={`${(ROUND * part) / 100} 200`} transform="rotate(-90 24 24)" /> : null}
      </svg>
      <Icon id={icon} size={20} />
    </span>
  );
}

interface Props {
  open: StoryTab | null;
  population: number;
  /** The next kind of city and how far along the way it is, in percent; null at the top. */
  next: { name: string; percent: number } | null;
  stage: string;
  treasury: number | null;
  money: MoneyShare;
  approval: ApprovalReport;
  /** The top complaints in words, shown when the mood ring is pointed at. */
  moodHint: string;
  meters: readonly UtilityMeter[];
  formatNumber: (value: number) => string;
  onOpen: (tab: StoryTab) => void;
}

/** 84,200 stays as it is; on a phone 84.2K takes its place. */
function brief(value: number): string {
  return new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

/** The four numbers a mayor looks at first. A click tells the story behind the number (hud-toolbar.md). */
export function Rings({ open, population, next, stage, treasury, money, approval, moodHint, meters, formatNumber, onOpen }: Props) {
  const { t } = useTranslation();
  const supply = supplyShare(meters);
  const mood = approval.approval;
  const hurt = approval.gripes[0];
  const worst = supply.worst;
  const inDebt = treasury !== null && treasury < 0;
  const overspent = treasury !== null && money.spent !== null && money.spent > 100;
  // A city nobody lives in yet has no income, and that is no problem.
  const unspent = treasury !== null && population > 0 && money.spent === null && money.moneyOut > 0;

  const ring = (tab: StoryTab, testId: string, gauge: ReactNode, value: ReactNode, line: string, short: { value: string; name: string }, bad = false) => (
    <button
      type="button"
      className={open === tab ? 'ring-button active' : 'ring-button'}
      data-testid={testId}
      data-bad={bad}
      aria-pressed={open === tab}
      title={tab === 'mood' ? moodHint : undefined}
      onClick={() => onOpen(tab)}
    >
      {gauge}
      <span className="ring-text">
        <b>{value}</b>
        <span className={bad ? 'ring-line bad' : 'ring-line'}>{line}</span>
      </span>
      <span className="ring-short" aria-hidden="true">
        <b>{short.value}</b>
        <span className={bad ? 'ring-line bad' : 'ring-line'}>{short.name}</span>
      </span>
    </button>
  );

  return (
    <div className="hud-card rings" role="group" aria-label={t('living.rings.label')}>
      {ring(
        'people',
        'population',
        <Ring percent={next ? next.percent : 100} icon="people" />,
        <>
          <span data-testid="population-value">{t('living.rings.people', { n: formatNumber(population) })}</span>
          <StatDelta value={population} least={10} format={formatNumber} testId="population-delta" />
        </>,
        next ? t('living.rings.peopleNext', { n: next.percent, stage: next.name }) : stage,
        { value: brief(population), name: t('living.rings.short.people') },
      )}
      {ring(
        'money',
        'money',
        <Ring percent={treasury === null ? 100 : (money.spent ?? 0)} icon="money" bad={inDebt || overspent || unspent} />,
        <>
          <span data-testid="money-value">
            {treasury === null
              ? t('living.rings.noLimit')
              : t(inDebt ? 'living.rings.debt' : 'living.rings.saved', { amount: formatNumber(Math.abs(Math.round(treasury))) })}
          </span>
          <StatDelta value={treasury} least={10} format={formatNumber} testId="money-delta" />
        </>,
        treasury === null ? t('living.rings.sandbox') : money.spent === null ? t('living.rings.noIncome') : t('living.rings.spent', { n: money.spent }),
        { value: treasury === null ? t('hud.sandboxMoney') : brief(treasury), name: t('living.rings.short.money') },
        inDebt || overspent || unspent,
      )}
      {ring(
        'mood',
        'approval',
        <Ring percent={mood ?? 0} icon={moodFace(mood)} bad={moodFace(mood) === 'moodDown'} />,
        <span data-testid="approval-value">{mood === null ? t('living.rings.nobody') : t('living.rings.happy', { n: mood })}</span>,
        mood === null ? t('living.rings.nobodyLine') : hurt ? t('living.rings.hurts', { what: t(`living.hurt.${hurt.id}`) }) : t('living.rings.content'),
        { value: mood === null ? t('hud.approvalEmpty') : t('hud.approvalValue', { value: mood }), name: t('living.rings.short.mood') },
        moodFace(mood) === 'moodDown',
      )}
      {ring(
        'supplies',
        'supplies-ring',
        <Ring percent={supply.percent} icon="supplies" bad={supply.bad} />,
        <span data-testid="supplies-value">{t('living.rings.supplies', { n: supply.empty ? 0 : supply.fine })}</span>,
        supply.empty || !worst
          ? t('living.rings.noSupply')
          : worst.state === 'short'
            ? t('living.rings.without', { name: t(`living.supply.${worst.kind}`), n: formatNumber(worst.missing) })
            : t('living.rings.full', { name: t(`living.supply.${worst.kind}`), n: Math.round(worst.percent) }),
        { value: worst && !supply.empty ? t('hud.approvalValue', { value: Math.min(999, Math.round(worst.percent)) }) : t('hud.approvalEmpty'), name: t(`living.supply.${worst?.kind ?? 'power'}`) },
        supply.bad,
      )}
    </div>
  );
}
