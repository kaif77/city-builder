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
import type { ModeId } from '../engine/world';

interface Props {
  rates: TaxRates;
  /** What each slider earns today, read from the same engine the close uses. */
  income: Record<TaxZone, number>;
  funding: FundingLevels;
  /** Each service's daily charge at full price and at today's level (`fundingCosts`). */
  costs: Record<string, FundingCost>;
  mode: ModeId;
  money: number | null;
  formatMoney: (value: number) => string;
  onRate: (zone: TaxZone, rate: number) => void;
  onFunding: (id: string, level: number) => void;
  onClose: () => void;
}

type Tab = 'taxes' | 'funding';

/**
 * The Budget panel (P-5.2 taxes, P-5.3 funding). The panel only reports the pick; the engine owns
 * every number, and every label comes from the same rules the daily close uses, so a slider can
 * never promise a mood or a charge the game won't apply.
 */
export function BudgetPanel({
  rates,
  income,
  funding,
  costs,
  mode,
  money,
  formatMoney,
  onRate,
  onFunding,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('taxes');
  const sandbox = mode === 'sandbox' || money === null;
  const angry = TAX_ZONES.some((zone) => taxAngers(rates[zone]));
  const grumbles = grumbling(funding);

  return (
    <section className="tool-panel budget-panel" data-testid="tool-panel" data-panel="budget">
      <header className="panel-header">
        <h2>{t('bank.title')}</h2>
        <button type="button" onClick={onClose} data-testid="panel-close">
          {t('common.close')}
        </button>
      </header>

      <div className="budget-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'taxes'}
          className={tab === 'taxes' ? 'budget-tab active' : 'budget-tab'}
          data-testid="budget-tab-taxes"
          onClick={() => setTab('taxes')}
        >
          {t('bank.taxes')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'funding'}
          className={tab === 'funding' ? 'budget-tab active' : 'budget-tab'}
          data-testid="budget-tab-funding"
          onClick={() => setTab('funding')}
        >
          {t('bank.funding.tab')}
        </button>
      </div>

      {tab === 'taxes' ? (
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
      ) : (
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
      )}
    </section>
  );
}
