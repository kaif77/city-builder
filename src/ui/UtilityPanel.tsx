import { useTranslation } from 'react-i18next';
import {
  UTILITY_CATEGORIES,
  UTILITY_RULES,
  utilityCards,
  type UtilityCategoryId,
} from '../engine/utilities';
import type { ModeId } from '../engine/world';

interface Props {
  category: UtilityCategoryId;
  pickedCardId: string | null;
  armed: boolean;
  lineArmed: boolean;
  mode: ModeId;
  residents: number;
  money: number | null;
  /** Plants built but with no street within one tile, so they cannot run yet. */
  waitingForRoad: number;
  liveLabel: string;
  liveAllowed: boolean | null;
  formatMoney: (value: number) => string;
  onCategory: (category: UtilityCategoryId) => void;
  onPickCard: (cardId: string) => void;
  onPickLine: () => void;
  onClose: () => void;
}

/**
 * The Utilities panel (L): Power, Water, Sewage and Garbage tabs, one card per approved variant and
 * the power-line tool. Every price, output and radius is read from the same data the solver uses,
 * so a card can never promise a number the game does not apply.
 */
export function UtilityPanel({
  category,
  pickedCardId,
  armed,
  lineArmed,
  mode,
  residents,
  money,
  waitingForRoad,
  liveLabel,
  liveAllowed,
  formatMoney,
  onCategory,
  onPickCard,
  onPickLine,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const cards = utilityCards(category);
  const sandbox = mode === 'sandbox';
  const unit = (output: number): string => {
    if (category === 'power') return t('utility.unitPower', { n: output });
    if (category === 'garbage') return t('utility.unitGarbage', { n: output });
    return t('utility.unitWater', { n: output });
  };

  return (
    <section className="tool-panel utility-panel" data-testid="tool-panel" data-panel="utilities">
      <header className="panel-header">
        <h2>{t('bar.utilities')}</h2>
        <button type="button" onClick={onClose} data-testid="panel-close">
          {t('common.close')}
        </button>
      </header>

      <div className="brush-row" role="group" aria-label={t('utility.category')}>
        {UTILITY_CATEGORIES.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={tab.id === category ? 'chip active' : 'chip'}
            aria-pressed={tab.id === category}
            data-testid={`utility-tab-${tab.id}`}
            onClick={() => onCategory(tab.id)}
          >
            {t(tab.nameKey)}
          </button>
        ))}
      </div>

      <div className="place-cards">
        {cards.map((card) => {
          const locked = !sandbox && residents < card.unlockResidents;
          const picked = armed && pickedCardId === card.id;
          const classes = ['place-card'];
          if (picked) classes.push('armed');
          if (locked) classes.push('locked');
          return (
            <button
              key={card.id}
              type="button"
              className={classes.join(' ')}
              aria-pressed={picked}
              data-testid={`utility-card-${card.id}`}
              data-price={sandbox ? 0 : card.cost}
              title={locked ? t('msg.lock.population', { n: card.unlockResidents }) : t(card.nameKey)}
              onClick={() => onPickCard(card.id)}
            >
              <span className="place-name">{t(card.nameKey)}</span>
              <span className="place-price" data-testid={`utility-price-${card.id}`}>
                {sandbox || money === null ? t('place.free') : formatMoney(card.cost)}
              </span>
              <span className="place-detail">{unit(card.output)}</span>
              <span className="place-detail">
                {t('utility.size', { w: card.w, d: card.d })} ·{' '}
                {card.radiusTiles > 0
                  ? t('utility.reach', { n: card.radiusTiles })
                  : t('utility.reachNone')}
              </span>
              {locked ? <span className="zone-lock">{t('msg.lock.population', { n: card.unlockResidents })}</span> : null}
            </button>
          );
        })}
      </div>

      {category === 'power' ? (
        <div className="place-shape">
          <button
            type="button"
            className={lineArmed ? 'chip active' : 'chip'}
            aria-pressed={lineArmed}
            data-testid="utility-line"
            onClick={onPickLine}
          >
            {t('utility.lineTool', { cost: UTILITY_RULES.lineCostPerTile })}
          </button>
        </div>
      ) : null}

      <p
        className={liveAllowed === false ? 'terrain-live bad' : liveAllowed ? 'terrain-live ok' : 'terrain-live'}
        data-testid="utility-live"
        aria-live="polite"
      >
        {lineArmed ? t('utility.lineHowTo') : armed ? liveLabel || t('utility.howTo') : t('utility.pick')}
      </p>
      {waitingForRoad > 0 ? (
        <p className="terrain-live bad" data-testid="utility-waiting-road">
          {t('utility.waitingRoad', { n: waitingForRoad })}
        </p>
      ) : null}
      <p className="zone-note" data-testid="utility-note">
        {t('utility.note')}
      </p>
    </section>
  );
}
