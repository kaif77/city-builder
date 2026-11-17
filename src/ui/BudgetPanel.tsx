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
  type FundingCost,
  type FundingLevels,
  type TaxRates,
  type TaxZone,
} from '../engine/budget';
import { FUNDING, fundingLevel } from '../engine/funding';
import { LOANS, type LoansReport } from '../engine/loans';
import { policyDef, type PoliciesReport } from '../engine/policies';
import type { ModeId } from '../engine/world';

interface Props {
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
  mode: ModeId;
  money: number | null;
  formatMoney: (value: number) => string;
  onRate: (zone: TaxZone, rate: number) => void;
  onFunding: (id: string, level: number) => void;
  onTakeLoan: (sizeId: string) => void;
  onPayOff: (loanId: string) => void;
  onTogglePolicy: (id: string) => void;
  onUseDecree: (id: string) => void;
  onClose: () => void;
}

type Tab = 'taxes' | 'funding' | 'loans' | 'policies';

/**
 * The Budget panel (P-5.2 taxes, P-5.3 funding, P-5.5 loans). The panel only reports the pick; the
 * engine owns every number, and every label comes from the same rules the daily close uses, so a
 * slider or a loan card can never promise a mood or a charge the game won't apply.
 *
 * Sandbox has no loans at all (loans-credit §9), so its tab does not exist there.
 */
export function BudgetPanel({
  rates,
  income,
  funding,
  costs,
  loans,
  policies,
  mode,
  money,
  formatMoney,
  onRate,
  onFunding,
  onTakeLoan,
  onPayOff,
  onTogglePolicy,
  onUseDecree,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('taxes');
  const sandbox = mode === 'sandbox' || money === null;
  const angry = TAX_ZONES.some((zone) => taxAngers(rates[zone]));
  const grumbles = grumbling(funding);
  const activeTab: Tab = sandbox && (tab === 'loans' || tab === 'policies') ? 'taxes' : tab;
  const tabs: Array<{ id: Tab; labelKey: string; testId: string }> = [
    { id: 'taxes', labelKey: 'bank.taxes', testId: 'budget-tab-taxes' },
    { id: 'funding', labelKey: 'bank.funding.tab', testId: 'budget-tab-funding' },
  ];
  if (!sandbox) {
    tabs.push({ id: 'loans', labelKey: 'bank.loans.tab', testId: 'budget-tab-loans' });
    // Sandbox is free and unpoliced (policies.md §9), so its tab does not exist there.
    tabs.push({ id: 'policies', labelKey: 'bank.policies.tab', testId: 'budget-tab-policies' });
  }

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

      {activeTab === 'taxes' ? (
        <>
          <div className="tax-rows">
            {TAX_ZONES.map((zone) => {
              const rate = rates[zone];
              const approval = taxApproval(rate);
              const shown = Math.round(approval);
              return (
                <div
                  key={zone}
                  className={taxAngers(rate) ? 'tax-row angry' : 'tax-row'}
                  data-testid={`tax-row-${zone}`}
                >
                  <span className="tax-name">{t(`bank.tax.${zone}`)}</span>
                  <span className="tax-rate" data-testid={`tax-rate-${zone}`}>
                    {t('bank.rate', { n: rate })}
                  </span>
                  <span
                    className={approval >= 0 ? 'tax-approval ok' : 'tax-approval bad'}
                    data-testid={`tax-approval-${zone}`}
                    title={t('bank.approvalHint')}
                  >
                    {/* The curve is smooth; the panel shows whole points so the row stays readable. */}
                    {t('bank.approval', { value: shown > 0 ? `+${shown}` : `${shown}` })}
                  </span>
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
          <p className="zone-note">{t('bank.hint', { n: BUDGET.taxes.angerAbove })}</p>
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
      ) : activeTab === 'loans' ? (
        <>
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
    </section>
  );
}
