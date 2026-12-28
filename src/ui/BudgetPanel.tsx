import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BUDGET,
  FUNDING_SERVICES,
  TAX_ZONES,
  fundingApprovalOf,
  grumbling,
  taxAngers,
  taxApproval,
  type BudgetOverview,
  type DayRecord,
  type FundingCost,
  type FundingLevels,
  type MonthRecord,
  type TaxRates,
  type TaxZone,
} from '../engine/budget';
import type { BudgetGroup, BudgetLine, BudgetLineId } from '../engine/budgetLines';
import { FUNDING, fundingLevel } from '../engine/funding';
import type { FailureReport } from '../engine/ladder';
import { LOANS, type LoansReport } from '../engine/loans';
import { taxDemandCost } from '../engine/population';
import { policyDef, type PoliciesReport } from '../engine/policies';
import type { ModeId } from '../engine/world';

interface Props {
  /** The tab it opens on; the overview unless a button led straight to another one. */
  startTab?: Tab;
  rates: TaxRates;
  /** What each slider earns today, read from the same engine the close uses. */
  income: Record<TaxZone, number>;
  funding: FundingLevels;
  /** Each service's daily charge at full price and at today's level (`fundingCosts`). */
  costs: Record<string, FundingCost>;
  /** The loans, the offers and the rating (P-5.5), all read from `loansReport`. */
  loans: LoansReport;
  /** The policies, the decrees and their cooldowns (P-5.6), all read from `policiesReport`. */
  policies: PoliciesReport;
  /** The Overview tab's numbers (P-5.7), all read from `budgetOverview`. */
  overview: BudgetOverview;
  /** What stands behind each Overview line: counts and lists (`budgetLines`). */
  lines: Record<BudgetLineId, BudgetLine>;
  /** Fly to the next thing of a group. */
  onShowGroup: (group: BudgetGroup) => void;
  /** The closed days, oldest first, and the same days summed into months (`recentDays`, `budgetMonths`). */
  history: DayRecord[];
  months: MonthRecord[];
  /** Which step of the failure ladder the city is on (P-5.8), all read from `failureReport`. */
  failure: FailureReport;
  mode: ModeId;
  money: number | null;
  formatMoney: (value: number) => string;
  onRate: (zone: TaxZone, rate: number) => void;
  onFunding: (id: string, level: number) => void;
  onTakeLoan: (sizeId: string) => void;
  onPayOff: (loanId: string) => void;
  onTogglePolicy: (id: string) => void;
  onUseDecree: (id: string) => void;
  /** Classic → Sandbox, one way (game-modes.md §21). Only offered in Classic. */
  onSwitchToSandbox?: () => void;
  onClose: () => void;
}

type Tab = 'overview' | 'taxes' | 'funding' | 'policies';



interface OpenLineProps {
  id: BudgetLineId;
  line: BudgetLine;
  testId: string;
  name: string;
  amount: number;
  sign: '+' | '−';
  open: boolean;
  formatMoney: (value: number) => string;
  onToggle: () => void;
  onShow: (group: BudgetGroup) => void;
}

/**
 * One Overview line (owner request 2026-12-28): how many things it counts, and a click opens the list
 * behind it, biggest first, each with a button that flies there. A line with nothing behind it stays plain.
 */
function OpenLine({ id, line, testId, name, amount, sign, open, formatMoney, onToggle, onShow }: OpenLineProps) {
  const { t } = useTranslation();
  const tone = sign === '+' ? 'in' : 'out';
  const total = (
    <span className={`budget-line-value ${tone}`}>
      {sign}
      {formatMoney(amount)}
    </span>
  );
  if (line.groups.length === 0) {
    return (
      <div className="budget-line" data-testid={testId}>
        <span className="budget-line-name">{name}</span>
        {total}
      </div>
    );
  }
  return (
    <div className="budget-fold" data-testid={testId}>
      <button type="button" className="budget-line budget-line-open" aria-expanded={open} onClick={onToggle} data-testid={`${testId}-open`}>
        <span className="budget-line-name">
          <span className="budget-line-arrow" aria-hidden="true">
            {open ? '▾' : '▸'}
          </span>
          {name}
          <span className="budget-line-count" data-testid={`${testId}-count`}>
            {t(`bank.overview.count.${id}`, { n: line.count, people: line.people })}
          </span>
        </span>
        {total}
      </button>
      {open ? (
        <ul className="budget-groups" data-testid={`${testId}-list`}>
          {line.groups.map((group) => (
            <li key={group.key} className="budget-group">
              <span className="budget-group-name">
                {t(id === 'roads' ? 'bank.overview.group.road' : group.count > 1 ? 'bank.overview.group.many' : 'bank.overview.group.one', {
                  name: t(group.nameKey),
                  n: group.count,
                })}
                <span className="budget-line-count">
                  {group.note
                    ? t(`bank.overview.note.${group.note}`)
                    : group.count > 1 && id !== 'roads'
                      ? t('bank.overview.group.each', { amount: formatMoney(group.amount / group.count) })
                      : ''}
                </span>
              </span>
              <span className={`budget-line-value ${tone}`}>
                {group.amount > 0 ? sign : ''}
                {formatMoney(group.amount)}
              </span>
              {group.spots.length > 0 ? (
                <button
                  type="button"
                  className="budget-group-show"
                  aria-label={String(t('bank.overview.group.show', { name: t(group.nameKey) }))}
                  onClick={() => onShow(group)}
                >
                  {t(group.spots.length > 1 ? 'supply.showNext' : 'common.show')}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/**
 * The Budget panel (P-5.2 taxes, P-5.3 funding, P-5.5 loans). The panel only reports the pick; the
 * engine owns every number, and every label comes from the same rules the daily close uses, so a
 * slider or a loan card can never promise a mood or a charge the game won't apply.
 *
 * Sandbox has no loans at all (loans-credit §9), so its tab does not exist there.
 */
export function BudgetPanel({
  startTab = 'overview',
  rates,
  income,
  funding,
  costs,
  loans,
  policies,
  overview,
  lines,
  onShowGroup,
  history,
  months,
  failure,
  mode,
  money,
  formatMoney,
  onRate,
  onFunding,
  onTakeLoan,
  onPayOff,
  onTogglePolicy,
  onUseDecree,
  onSwitchToSandbox,
  onClose,
}: Props) {
  const { t } = useTranslation();
  // The panel opens on the summary (budget-taxes §5), which is the tax tab in Sandbox because a
  // Sandbox city has no money to summarise.
  const [tab, setTab] = useState<Tab>(startTab);
  /** The one-way switch asks once (§11): the first press only shows what it will do. */
  const [confirmingSwitch, setConfirmingSwitch] = useState(false);
  /** The Overview line whose list is open; one at a time keeps the panel short. */
  const [openId, setOpenId] = useState<BudgetLineId | null>(null);
  const sandbox = mode === 'sandbox' || money === null;
  // Only residents have an opinion, so only the homes tax can make them angry (play-test 20k: 115).
  const angry = taxAngers(rates.homes);
  const grumbles = grumbling(funding);
  const activeTab: Tab = sandbox && (tab === 'overview' || tab === 'policies') ? 'taxes' : tab;
  const tabs: Array<{ id: Tab; labelKey: string; testId: string }> = [];
  if (!sandbox) tabs.push({ id: 'overview', labelKey: 'bank.overview.tab', testId: 'budget-tab-overview' });
  tabs.push({ id: 'taxes', labelKey: 'bank.taxes', testId: 'budget-tab-taxes' });
  tabs.push({ id: 'funding', labelKey: 'bank.funding.tab', testId: 'budget-tab-funding' });
  // Sandbox is free and unpoliced (policies.md §9), so its tab does not exist there.
  if (!sandbox) tabs.push({ id: 'policies', labelKey: 'bank.policies.tab', testId: 'budget-tab-policies' });

  const openLine = (id: BudgetLineId, testId: string, labelKey: string, amount: number, sign: '+' | '−') => (
    <OpenLine
      key={id}
      id={id}
      line={lines[id]}
      testId={testId}
      name={String(t(labelKey))}
      amount={amount}
      sign={sign}
      open={openId === id}
      formatMoney={formatMoney}
      onToggle={() => setOpenId((current) => (current === id ? null : id))}
      onShow={onShowGroup}
    />
  );

  return (
    <section className="tool-panel budget-panel" data-testid="tool-panel" data-panel="budget">
      <header className="panel-header">
        <h2>{t('bank.title')}</h2>
        <button type="button" onClick={onClose} data-testid="panel-close">
          {t('common.close')}
        </button>
      </header>

      <div className="budget-tabs" role="tablist">
        {tabs.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            aria-selected={activeTab === entry.id}
            className={activeTab === entry.id ? 'budget-tab active' : 'budget-tab'}
            data-testid={entry.testId}
            onClick={() => setTab(entry.id)}
          >
            {t(entry.labelKey)}
          </button>
        ))}
      </div>

      {/* The failure ladder (P-5.8): the same state that refuses a new build, so the player can
          see which step they are on from any tab. Hidden while the treasury is fine. */}
      {failure.stage !== 'none' ? (
        <div className={`budget-failure ${failure.stage}`} data-testid="budget-failure" role="status">
          <strong>{t('bank.failure.title')}</strong>
          <p>
            {failure.stage === 'first'
              ? t('bank.failure.first', { days: failure.days, need: failure.needDays })
              : t('bank.failure.second', { days: failure.days, points: Math.abs(failure.approval) })}
          </p>
        </div>
      ) : null}

      {activeTab === 'overview' ? (
        <>
          <div className="budget-tiles">
            <div className="budget-tile" data-testid="overview-income">
              <span className="budget-tile-label">{t('bank.overview.in')}</span>
              <span className="budget-tile-value in">
                +{formatMoney(overview.income.total + overview.tourism + overview.grant + Math.max(0, overview.trade))}
              </span>
            </div>
            <div className="budget-tile" data-testid="overview-expenses">
              <span className="budget-tile-label">{t('bank.overview.out')}</span>
              <span className="budget-tile-value out">−{formatMoney(overview.expenses.total + Math.max(0, -overview.trade))}</span>
            </div>
            <div className="budget-tile" data-testid="overview-net">
              <span className="budget-tile-label">{t('bank.overview.net')}</span>
              <span
                className={overview.net < 0 ? 'budget-tile-value bad' : 'budget-tile-value good'}
                data-testid="overview-net-value"
              >
                {overview.net < 0 ? '−' : '+'}
                {formatMoney(Math.abs(overview.net))}
              </span>
            </div>
          </div>
          <p className="budget-status" data-testid="overview-status">
            {overview.status === 'empty'
              ? t('bank.overview.empty')
              : overview.status === 'lasts'
                ? t('bank.overview.lasts', { days: overview.daysLeft ?? 0 })
                : t('bank.overview.growing')}
          </p>

          <h3 className="loan-heading">{t('bank.overview.moneyIn')}</h3>
          <div className="budget-lines">
            {TAX_ZONES.map((zone) => openLine(zone, `overview-in-${zone}`, `bank.tax.${zone}`, overview.income.byZone[zone], '+'))}
            {overview.income.goodAreas >= 1 ? (
              <p className="zone-note" data-testid="overview-good-areas">
                {t('bank.overview.goodAreas', { amount: formatMoney(overview.income.goodAreas) })}
              </p>
            ) : null}
            {/* Tourism is its own line (Phase 15B): what visitors spent, already capped. */}
            <div className="budget-line" data-testid="overview-in-tourism">
              <span className="budget-line-name">{t('bank.overview.line.tourism')}</span>
              <span className="budget-line-value in">+{formatMoney(overview.tourism)}</span>
            </div>
            {overview.grant > 0 ? (
              <div className="budget-line" data-testid="overview-in-grant">
                <span className="budget-line-name">{t('bank.overview.line.grant')}</span>
                <span className="budget-line-value in">+{formatMoney(overview.grant)}</span>
              </div>
            ) : null}
            {/* Trade is its own line (Phase 9): deals, contracts and goods over the edge. */}
            <div className="budget-line" data-testid="overview-in-trade">
              <span className="budget-line-name">{t('bank.overview.line.trade')}</span>
              <span className={overview.trade < 0 ? 'budget-line-value out' : 'budget-line-value in'}>
                {overview.trade < 0 ? '−' : '+'}
                {formatMoney(Math.abs(overview.trade))}
              </span>
            </div>
          </div>

          <h3 className="loan-heading">{t('bank.overview.moneyOut')}</h3>
          <div className="budget-lines">
            {(
              [
                ['buildings', 'bank.overview.line.buildings'],
                ['utilities', 'bank.overview.line.utilities'],
                ['roads', 'bank.overview.line.roads'],
                ['services', 'bank.overview.line.services'],
                ['policies', 'bank.overview.line.policies'],
                ['loans', 'bank.overview.line.loans'],
              ] as Array<[Exclude<keyof BudgetOverview['expenses'], 'total'>, string]>
            ).map(([id, labelKey]) => openLine(id, `overview-out-${id}`, labelKey, overview.expenses[id], '−'))}
          </div>

          <h3 className="loan-heading">{t('bank.chart.week')}</h3>
          {history.length >= BUDGET.history.chartDays ? (
            <WeekChart
              days={history.slice(-BUDGET.history.chartDays)}
              label={t('bank.chart.week')}
              formatMoney={formatMoney}
            />
          ) : (
            <p className="zone-note" data-testid="chart-waiting">
              {t('bank.chart.waiting', { n: history.length, need: BUDGET.history.chartDays })}
            </p>
          )}

          <h3 className="loan-heading">{t('bank.chart.months')}</h3>
          {months.length > 0 ? (
            <MonthChart months={months} label={t('bank.chart.months')} formatMoney={formatMoney} />
          ) : (
            <p className="zone-note" data-testid="months-waiting">
              {t('bank.chart.noMonths')}
            </p>
          )}

          <h3 className="loan-heading">{t('bank.loans.tab')}</h3>
          {/* The bank lives on the summary since P-5.7: a fifth tab would break the spec's four. */}
          <div className={loans.rating === 'D' ? 'loan-rating bad' : 'loan-rating'} data-testid="credit-rating">
            <span className="loan-rating-badge" data-testid="credit-rating-value">
              {loans.rating}
            </span>
            <span className="loan-rating-word" data-testid="credit-rating-word">
              {t(loans.labelKey)}
            </span>
            <span className="loan-rating-count" data-testid="loan-count">
              {t('bank.loans.count', { n: loans.count, max: loans.max })}
            </span>
          </div>
          <p className="zone-note" data-testid="credit-hint">
            {t('bank.loans.ratingHint', {
              days: loans.onTimeNeeded,
              owed: formatMoney(loans.debt),
              years: LOANS.rating.debtToIncomeYears,
            })}
          </p>

          <h3 className="loan-heading">{t('bank.loans.active')}</h3>
          {loans.loans.length === 0 ? (
            <p className="zone-note" data-testid="loans-empty">
              {t('bank.loans.none')}
            </p>
          ) : (
            <div className="loan-rows">
              {loans.loans.map((loan) => {
                const short = money !== null && money < loan.payoff;
                return (
                  <div key={loan.id} className="loan-row" data-testid={`loan-row-${loan.id}`}>
                    <span className="loan-name">{t(loan.nameKey)}</span>
                    <span className="loan-owed" data-testid={`loan-owed-${loan.id}`}>
                      {t('bank.loans.owed', { amount: formatMoney(loan.remaining) })}
                    </span>
                    <button
                      type="button"
                      className="loan-payoff"
                      data-testid={`loan-payoff-${loan.id}`}
                      disabled={short}
                      title={t('bank.loans.payOffSaves', { amount: formatMoney(loan.interestSaved) })}
                      onClick={() => onPayOff(loan.id)}
                    >
                      {t('bank.loans.payOff', { amount: formatMoney(loan.payoff) })}
                    </button>
                    <span className="loan-detail" data-testid={`loan-detail-${loan.id}`}>
                      {t('bank.loans.detail', {
                        amount: formatMoney(loan.daily),
                        days: loan.daysLeft,
                        paid: formatMoney(loan.interestPaid),
                      })}
                    </span>
                    {short ? (
                      <span className="loan-short" data-testid={`loan-short-${loan.id}`}>
                        {t('msg.loans.short', { amount: formatMoney(loan.payoff - (money ?? 0)) })}
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}

          <h3 className="loan-heading">{t('bank.loans.offer')}</h3>
          <div className="loan-rows">
            {loans.offers.map((offer) => (
              <div
                key={offer.id}
                className={offer.allowed ? 'loan-offer' : 'loan-offer locked'}
                data-testid={`loan-offer-${offer.id}`}
              >
                <span className="loan-name">{t(offer.nameKey)}</span>
                <span className="loan-amount" data-testid={`loan-amount-${offer.id}`}>
                  {formatMoney(offer.amount)}
                </span>
                <button
                  type="button"
                  className="loan-take"
                  data-testid={`loan-take-${offer.id}`}
                  disabled={!offer.allowed}
                  onClick={() => onTakeLoan(offer.id)}
                >
                  {t('bank.loans.take')}
                </button>
                <span className="loan-terms" data-testid={`loan-terms-${offer.id}`}>
                  {t('bank.loans.terms', { pct: offer.interestPct, days: offer.termDays })}
                </span>
                {offer.basis ? (
                  <span className="loan-basis" data-testid={`loan-basis-${offer.id}`}>
                    {t('bank.loans.basis', {
                      days: offer.basis.days,
                      income: formatMoney(offer.basis.income),
                      most: formatMoney(offer.basis.most),
                    })}
                  </span>
                ) : null}
                {offer.allowed ? (
                  <span className="loan-daily" data-testid={`loan-daily-${offer.id}`}>
                    {t('bank.perDay', { amount: formatMoney(offer.daily) })}
                  </span>
                ) : (
                  <span className="loan-short" data-testid={`loan-locked-${offer.id}`}>
                    {t(offer.reasonKey ?? 'msg.loans.rating', offer.reasonVars)}
                  </span>
                )}
              </div>
            ))}
          </div>
          <p className="zone-note">{t('bank.loans.hint', { max: loans.max })}</p>
        </>
      ) : activeTab === 'taxes' ? (
        <>
          <div className="tax-rows">
            {TAX_ZONES.map((zone) => {
              const rate = rates[zone];
              const approval = taxApproval(rate);
              const shown = Math.round(approval);
              const homes = zone === 'homes';
              const demand = taxDemandCost(zone, rate);
              return (
                <div
                  key={zone}
                  className={homes && angry ? 'tax-row angry' : 'tax-row'}
                  data-testid={`tax-row-${zone}`}
                >
                  <span className="tax-name">{t(`bank.tax.${zone}`)}</span>
                  <span className="tax-rate" data-testid={`tax-rate-${zone}`}>
                    {t('bank.rate', { n: rate })}
                  </span>
                  {homes ? (
                    <span
                      className={approval >= 0 ? 'tax-approval ok' : 'tax-approval bad'}
                      data-testid={`tax-approval-${zone}`}
                      title={t('bank.approvalHint')}
                    >
                      {/* The curve is smooth; the panel shows whole points so the row stays readable. */}
                      {t('bank.approval', { value: shown > 0 ? `+${shown}` : `${shown}` })}
                    </span>
                  ) : (
                    <span
                      className={demand > 0 ? 'tax-approval bad' : 'tax-approval ok'}
                      data-testid={`tax-demand-${zone}`}
                      title={t('bank.demandHint')}
                    >
                      {demand > 0 ? t('bank.demandCost', { n: demand }) : t('bank.demandFree')}
                    </span>
                  )}
                  <input
                    className="tax-slider"
                    type="range"
                    min={BUDGET.taxes.minRate}
                    max={BUDGET.taxes.maxRate}
                    step={1}
                    value={rate}
                    aria-label={t(`bank.tax.${zone}`)}
                    data-testid={`tax-slider-${zone}`}
                    onChange={(event) => onRate(zone, Number(event.target.value))}
                  />
                  <span className="tax-money" data-testid={`tax-income-${zone}`}>
                    {sandbox
                      ? t('bank.sandbox')
                      : t('bank.perDay', { amount: formatMoney(income[zone]) })}
                  </span>
                </div>
              );
            })}
          </div>

          {angry ? (
            <p className="terrain-live bad" data-testid="tax-angry">
              {t('bank.angry')}
            </p>
          ) : null}
          <p className="zone-note">{t('bank.hint', { n: BUDGET.taxes.angerAbove, free: BUDGET.taxes.defaultRate })}</p>
        </>
      ) : activeTab === 'funding' ? (
        <>
          <div className="funding-rows">
            {FUNDING_SERVICES.map((service) => {
              const level = fundingLevel(funding, service.id);
              const approval = fundingApprovalOf(funding, service.id);
              const shown = Math.round(approval);
              const low = level < FUNDING.grumbleBelow;
              const cost = costs[service.id] ?? { base: 0, cost: 0 };
              return (
                <div
                  key={service.id}
                  className={low && service.built ? 'funding-row grumble' : 'funding-row'}
                  data-testid={`funding-row-${service.id}`}
                >
                  <span className="funding-name">{t(service.nameKey)}</span>
                  <span className="funding-level" data-testid={`funding-level-${service.id}`}>
                    {t('bank.rate', { n: level })}
                  </span>
                  {service.zeroPenalty === 0 || !service.built ? null : (
                    <span
                      className={approval >= 0 ? 'funding-approval ok' : 'funding-approval bad'}
                      data-testid={`funding-approval-${service.id}`}
                      title={t('bank.approvalHint')}
                    >
                      {t('bank.approval', { value: shown > 0 ? `+${shown}` : `${shown}` })}
                    </span>
                  )}
                  <input
                    className="funding-slider"
                    type="range"
                    min={FUNDING.min}
                    max={FUNDING.max}
                    step={1}
                    value={level}
                    disabled={!service.built}
                    aria-label={t(service.nameKey)}
                    data-testid={`funding-slider-${service.id}`}
                    onChange={(event) => onFunding(service.id, Number(event.target.value))}
                  />
                  <span className="funding-money" data-testid={`funding-cost-${service.id}`}>
                    {!service.built
                      ? t('bank.funding.notBuilt')
                      : sandbox
                        ? t('bank.sandbox')
                        : t('bank.perDay', { amount: formatMoney(cost.cost) })}
                  </span>
                </div>
              );
            })}
          </div>

          {grumbles.length > 0 ? (
            <p className="terrain-live bad" data-testid="funding-grumble">
              {t('bank.funding.grumble', { n: FUNDING.grumbleBelow })}
            </p>
          ) : null}
          <p className="zone-note">{t('bank.funding.hint', { n: FUNDING.grumbleBelow })}</p>
        </>
      ) : (
        <>
          <h3 className="loan-heading">{t('bank.policies.city')}</h3>
          <div className="policy-rows">
            {policies.policies.map((row) => {
              const blocked = !row.on && (!row.built || !row.unlocked);
              return (
                <div
                  key={row.id}
                  className={row.on ? 'policy-row on' : row.built ? 'policy-row' : 'policy-row later'}
                  data-testid={`policy-row-${row.id}`}
                  title={t(row.descriptionKey)}
                >
                  <span className="policy-name">{t(row.nameKey)}</span>
                  <button
                    type="button"
                    className={row.on ? 'policy-toggle on' : 'policy-toggle'}
                    data-testid={`policy-toggle-${row.id}`}
                    aria-pressed={row.on}
                    disabled={blocked}
                    onClick={() => onTogglePolicy(row.id)}
                  >
                    {t(row.on ? 'bank.policies.on' : 'bank.policies.off')}
                  </button>
                  <span className="policy-effect" data-testid={`policy-effect-${row.id}`}>
                    {t(row.effect.key, row.effect.vars)}
                  </span>
                  <span className="policy-cost" data-testid={`policy-cost-${row.id}`}>
                    {row.costPerDay > 0
                      ? t('bank.perDay', { amount: formatMoney(row.costPerDay) })
                      : t('bank.policies.free')}
                  </span>
                  {!row.built ? (
                    <span className="policy-note" data-testid={`policy-later-${row.id}`}>
                      {t(row.laterKey ?? 'msg.policies.later')}
                    </span>
                  ) : !row.unlocked ? (
                    <span className="policy-note" data-testid={`policy-locked-${row.id}`}>
                      {t('msg.lock.population', { n: row.unlockResidents })}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>

          {policies.districtHidden ? (
            <p className="zone-note" data-testid="policy-district-note">
              {t('bank.policies.districtNote')}
            </p>
          ) : null}

          <h3 className="loan-heading">{t('bank.policies.decrees')}</h3>
          <div className="policy-rows">
            {policies.decrees.map((row) => {
              const blocked = !row.built || !row.unlocked || row.cooldownLeft > 0;
              return (
                <div
                  key={row.id}
                  className={row.active ? 'decree-card active' : row.built ? 'decree-card' : 'decree-card later'}
                  data-testid={`decree-card-${row.id}`}
                  title={t(row.descriptionKey)}
                >
                  <span className="policy-name">{t(row.nameKey)}</span>
                  <button
                    type="button"
                    className="decree-use"
                    data-testid={`decree-use-${row.id}`}
                    disabled={blocked}
                    onClick={() => onUseDecree(row.id)}
                  >
                    {t('bank.policies.use')}
                  </button>
                  <span className="policy-effect" data-testid={`decree-effect-${row.id}`}>
                    {t(row.effect.key, row.effect.vars)}
                  </span>
                  <span className="policy-cost" data-testid={`decree-cost-${row.id}`}>
                    {row.costOnce > 0
                      ? t('bank.policies.once', { amount: formatMoney(row.costOnce) })
                      : t('bank.policies.free')}
                  </span>
                  {!row.built ? (
                    <span className="policy-note" data-testid={`decree-later-${row.id}`}>
                      {t(row.laterKey ?? 'msg.policies.later')}
                    </span>
                  ) : !row.unlocked ? (
                    <span className="policy-note" data-testid={`decree-locked-${row.id}`}>
                      {t('msg.lock.population', { n: row.unlockResidents })}
                    </span>
                  ) : row.active ? (
                    <span className="policy-note good" data-testid={`decree-active-${row.id}`}>
                      {t('bank.policies.running')}
                    </span>
                  ) : row.cooldownLeft > 0 ? (
                    <span className="policy-note" data-testid={`decree-cooldown-${row.id}`}>
                      {t('msg.policies.cooldown', { days: row.cooldownLeft })}
                    </span>
                  ) : (
                    <span className="policy-note" data-testid={`decree-ready-${row.id}`}>
                      {t('bank.policies.ready')}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {policies.conflicts.map((pair) => {
            const a = policyDef(pair.a);
            const b = policyDef(pair.b);
            if (!a || !b) return null;
            return (
              <p key={`${pair.a}-${pair.b}`} className="terrain-live bad" data-testid="policy-conflict">
                {t('msg.policies.conflict', { a: t(a.nameKey), b: t(b.nameKey) })}
              </p>
            );
          })}

          <p className="zone-note" data-testid="policies-daily">
            {t('bank.policies.daily', { amount: formatMoney(policies.dailyCost) })}
          </p>
        </>
      )}

      {/* It cannot be undone, so it stands on one tab only, below everything a player clicks often (play-test 13). */}
      {activeTab === 'overview' && mode === 'classic' && onSwitchToSandbox ? (
        <div className="mode-switch" data-testid="mode-switch">
          <p className="panel-note">{t(confirmingSwitch ? 'mode.switchWarn' : 'mode.switchHint')}</p>
          {confirmingSwitch ? (
            <div className="chip-row">
              <button type="button" className="danger" onClick={onSwitchToSandbox} data-testid="mode-switch-confirm">
                {t('mode.switchConfirm')}
              </button>
              <button type="button" onClick={() => setConfirmingSwitch(false)} data-testid="mode-switch-cancel">
                {t('common.cancel')}
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmingSwitch(true)} data-testid="mode-switch-button">
              {t('mode.switchButton')}
            </button>
          )}
        </div>
      ) : null}
    </section>
  );
}

/**
 * The seven-day chart (budget-taxes §2 and §7): two lines, money in and money out, drawn from the
 * close's own records. One `<title>` per day so a hover tells the exact numbers. Own colours, no
 * chart library and no external asset.
 */
function WeekChart({ days, label, formatMoney }: { days: DayRecord[]; label: string; formatMoney: (value: number) => string }) {
  const { t } = useTranslation();
  const width = 240;
  const height = 84;
  const padX = 8;
  const padY = 10;
  const max = Math.max(1, ...days.flatMap((day) => [day.income, day.expenses]));
  const step = days.length > 1 ? (width - padX * 2) / (days.length - 1) : 0;
  const x = (index: number) => padX + index * step;
  const y = (value: number) => height - padY - (value / max) * (height - padY * 2);
  const path = (pick: (day: DayRecord) => number) =>
    days
      .map((day, index) => `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)} ${y(pick(day)).toFixed(1)}`)
      .join(' ');
  return (
    <svg
      className="budget-chart"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      data-testid="chart-7"
    >
      <line className="chart-base" x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} />
      <path className="chart-income" d={path((day) => day.income)} />
      <path className="chart-expense" d={path((day) => day.expenses)} />
      {days.map((day, index) => (
        <g key={day.day}>
          <circle className="chart-income" cx={x(index)} cy={y(day.income)} r={2.2} />
          <circle className="chart-expense" cx={x(index)} cy={y(day.expenses)} r={2.2} />
          <title>
            {t('bank.chart.day', {
              day: day.day,
              income: formatMoney(day.income),
              expenses: formatMoney(day.expenses),
            })}
          </title>
        </g>
      ))}
    </svg>
  );
}

/**
 * The year in months (budget-taxes §2's "12-month history"): one bar per finished month, green when
 * the month earned money, red when it lost it. A month is `budget.json → history.daysPerMonth` days.
 */
function MonthChart({ months, label, formatMoney }: { months: MonthRecord[]; label: string; formatMoney: (value: number) => string }) {
  const { t } = useTranslation();
  const width = 240;
  const height = 84;
  const padX = 8;
  const padY = 10;
  const middle = height / 2;
  const max = Math.max(1, ...months.map((month) => Math.abs(month.net)));
  const slot = (width - padX * 2) / Math.max(1, months.length);
  const bar = Math.max(5, slot * 0.55);
  return (
    <svg
      className="budget-chart"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      data-testid="chart-months"
    >
      <line className="chart-base" x1={padX} y1={middle} x2={width - padX} y2={middle} />
      {months.map((month, index) => {
        const size = Math.max(1, (Math.abs(month.net) / max) * (middle - padY));
        return (
          <rect
            key={month.month}
            className={month.net >= 0 ? 'chart-bar good' : 'chart-bar bad'}
            x={padX + index * slot + (slot - bar) / 2}
            y={month.net >= 0 ? middle - size : middle}
            width={bar}
            height={size}
            rx={1.5}
          >
            <title>{t('bank.chart.month', { month: month.month, net: formatMoney(month.net) })}</title>
          </rect>
        );
      })}
    </svg>
  );
}
