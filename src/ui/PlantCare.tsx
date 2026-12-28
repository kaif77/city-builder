import { useTranslation } from 'react-i18next';
import type { ReplaceOption, Condition } from '../engine/wear';
import { WEAR } from '../engine/wear';
import { say } from './sentence';

interface Props {
  condition: Condition;
  /** Days to the next condition, null where nothing wears. */
  daysLeft: number | null;
  /** `full`, `normal` or `easy`: how hard plants of this kind work. */
  use: { share: number; rate: number; id: string };
  repairPrice: number;
  all: { count: number; price: number };
  auto: boolean;
  options: ReplaceOption[];
  unit: (output: number) => string;
  formatMoney: (value: number) => string;
  sandbox: boolean;
  onRepair: () => void;
  onRepairAll: () => void;
  onAuto: () => void;
  onReplace: (option: ReplaceOption) => void;
}

const NEXT: Record<Condition, Condition> = { good: 'worn', worn: 'poor', poor: 'broken', broken: 'broken' };

/** The care part of a plant's card: its condition, repair, a better plant on the same spot, automatic repair (utility-wear.md). */
export function PlantCare({ condition, daysLeft, use, repairPrice, all, auto, options, unit, formatMoney, sandbox, onRepair, onRepairAll, onAuto, onReplace }: Props) {
  const { t } = useTranslation();
  const percent = Math.round((1 - WEAR.poorOutput) * 100);
  return (
    <div data-testid="plant-care" data-condition={condition}>
      <p className="panel-title">{t(`wear.condition.${condition}`)}</p>
      <p className="zone-note">
        {t(`wear.effect.${condition}`, { percent })} {daysLeft !== null ? t('wear.next', { n: daysLeft, condition: t(`wear.word.${NEXT[condition]}`) }) : null}
      </p>
      {daysLeft !== null && use.id !== 'normal' ? <p className="zone-note" data-testid="plant-use">{t(`wear.use.${use.id}`, { percent: Math.round(use.share * 100) })}</p> : null}
      <div className="panel-actions">
        {condition !== 'good' ? (
          <button type="button" className="primary" data-testid="plant-repair" onClick={onRepair}>
            {t('wear.repair', { price: formatMoney(repairPrice) })}
          </button>
        ) : null}
        {all.count > 1 ? (
          <button type="button" data-testid="plant-repair-all" onClick={onRepairAll}>
            {t('wear.repairAll', { n: all.count, price: formatMoney(all.price) })}
          </button>
        ) : null}
        {sandbox ? null : (
          <button type="button" data-testid="plant-auto" aria-pressed={auto} onClick={onAuto}>
            {t(auto ? 'wear.autoOn' : 'wear.autoOff', { percent: Math.round(WEAR.automaticExtra * 100) })}
          </button>
        )}
      </div>
      {options.length > 0 ? (
        <>
          <p className="panel-title">{t('wear.replaceTitle')}</p>
          <ul className="supply-list">
            {options.map(({ card, plan }) => (
              <li key={card.id} className="supply-row">
                <span className="supply-main">
                  <strong>{t(card.nameKey)}</strong> {unit(card.output)}
                  {plan.allowed ? null : (
                    <span className="supply-why">{say(t, { key: plan.reasonKey ?? 'msg.place.blocked', vars: { ...plan.reasonVars, ...(typeof plan.reasonVars?.name === 'string' ? { name: t(plan.reasonVars.name) } : {}), ...(typeof plan.reasonVars?.cost === 'number' ? { cost: formatMoney(plan.reasonVars.cost) } : {}) } })}</span>
                  )}
                </span>
                <span className="supply-actions">
                  <button type="button" data-testid={`plant-replace-${card.id}`} disabled={!plan.allowed} onClick={() => onReplace({ card, plan })}>
                    {t('wear.replace', { price: formatMoney(plan.price) })}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
