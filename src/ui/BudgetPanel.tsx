import { useTranslation } from 'react-i18next';
import { BUDGET, TAX_ZONES, taxAngers, taxApproval, type TaxRates, type TaxZone } from '../engine/budget';
import type { ModeId } from '../engine/world';

interface Props {
  rates: TaxRates;
  /** What each slider earns today, read from the same engine the close uses. */
  income: Record<TaxZone, number>;
  mode: ModeId;
  money: number | null;
  formatMoney: (value: number) => string;
  onRate: (zone: TaxZone, rate: number) => void;
  onClose: () => void;
}

/**
 * The Budget panel, taxes tab (P-5.2): four sliders 0–30 %, each showing what it earns today and
 * what it does to approval. The panel only reports the pick; the engine owns every number, and the
 * labels come from the approved tax curve so a slider can never promise a mood the game won't apply.
 */
export function BudgetPanel({ rates, income, mode, money, formatMoney, onRate, onClose }: Props) {
  const { t } = useTranslation();
  const sandbox = mode === 'sandbox' || money === null;
  const angry = TAX_ZONES.some((zone) => taxAngers(rates[zone]));

  return (
    <section className="tool-panel budget-panel" data-testid="tool-panel" data-panel="budget">
      <header className="panel-header">
        <h2>{t('bank.title')}</h2>
        <button type="button" onClick={onClose} data-testid="panel-close">
          {t('common.close')}
        </button>
      </header>

      <p className="place-shape">{t('bank.taxes')}</p>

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
    </section>
  );
}
