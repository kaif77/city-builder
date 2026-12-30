import { housesServed } from '../engine/supplyInfo';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePanelFold } from './panelFold';
import { isLocked } from '../engine/progression';
import { bindingForAction } from './hotkeys';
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
  /** Everything the city has unlocked (P-7.4): an unlock is never taken back. */
  unlocked?: string[];
  money: number | null;
  /** Plants built but with no street within one tile, so they cannot run yet. */
  waitingForRoad: number;
  /** Fly to the first of them. */
  onShowWaiting?: () => void;
  liveLabel: string;
  liveAllowed: boolean | null;
  formatMoney: (value: number) => string;
  onCategory: (category: UtilityCategoryId) => void;
  onPickCard: (cardId: string) => void;
  onPickLine: () => void;
  /** The page with the cards of every tab. */
  onAll?: () => void;
  onClose: () => void;
}

function OutputIcon() {
  return (
    <svg className="place-icon" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
      <circle cx="6" cy="6" r="4.6" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <path d="M6 6 8.6 3.4" fill="none" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

/**
 * The Utilities panel (L): Power, Water, Sewage and Garbage tabs, one card per approved variant and
 * the power-line tool. Every price, output and radius is read from the same data the solver uses,
 * so a card can never promise a number the game does not apply. The picture on each card is baked
 * from the game's own utility art (`scripts/gen-thumbs.mjs`), so it matches what gets placed.
 */
export function UtilityPanel({
  category,
  pickedCardId,
  armed,
  lineArmed,
  mode,
  residents,
  unlocked,
  money,
  waitingForRoad,
  onShowWaiting,
  liveLabel,
  liveAllowed,
  formatMoney,
  onCategory,
  onPickCard,
  onPickLine,
  onAll,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const [helpOpen, setHelpOpen] = useState(false);
  const fold = usePanelFold('utilities');
  const cards = utilityCards(category);
  const sandbox = mode === 'sandbox';
  const unit = (output: number): string => {
    if (category === 'power') return t('utility.unitPower', { n: output });
    if (category === 'garbage') return t('utility.unitGarbage', { n: output });
    return t('utility.unitWater', { n: output });
  };

  const amount = new Intl.NumberFormat('en');

  return (
    <section className={fold.folded ? 'tool-panel utility-panel folded' : 'tool-panel utility-panel'} data-testid="tool-panel" data-panel="utilities">
      <header className="panel-header">
        <div className="place-title">
          <h2>{t('bar.utilities')}</h2>
          <kbd className="place-hotkey">{bindingForAction('tools.utilities') ?? ''}</kbd>
        </div>
        <div className="brush-row" role="group" aria-label={t('utility.category')}>
          {onAll ? (
            <button type="button" className="chip" aria-pressed={false} data-testid="utility-tab-all" onClick={onAll}>
              {t('living.tabs.all')}
            </button>
          ) : null}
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
        <div className="place-header-actions">
          <button
            type="button"
            className="place-icon-button"
            data-testid="panel-fold"
            aria-pressed={fold.folded}
            aria-label={fold.folded ? t('panel.unfold') : t('panel.fold')}
            title={fold.folded ? t('panel.unfold') : t('panel.fold')}
            onClick={fold.toggle}
          >
            {fold.folded ? '▴' : '▾'}
          </button>
          <button
            type="button"
            className="place-icon-button"
            data-testid="utility-help-toggle"
            aria-expanded={helpOpen}
            aria-controls="utility-help"
            aria-label={t('utility.help')}
            onClick={() => setHelpOpen((open) => !open)}
          >
            ?
          </button>
          <button
            type="button"
            className="place-icon-button"
            data-testid="panel-close"
            aria-label={t('common.close')}
            onClick={onClose}
          >
            ×
          </button>
        </div>
      </header>

      <div className="place-card-strip">
        <div className={cards.length <= 4 ? 'place-cards centered' : 'place-cards'}>
          {cards.map((card) => {
            const locked = isLocked(unlocked, `utility:${card.id}`, card.unlockResidents, residents, sandbox);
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
                <span className="place-thumb">
                  <img src={`${import.meta.env.BASE_URL}thumbs/${card.id}.png`} alt="" loading="lazy" />
                </span>
                <span className="place-name">{t(card.nameKey)}</span>
                <span className="place-price" data-testid={`utility-price-${card.id}`}>
                  {sandbox || money === null ? t('place.free') : formatMoney(card.cost)}
                </span>
                <span className="place-detail">
                  <OutputIcon />
                  {unit(card.output)}
                </span>
                {sandbox || money === null ? null : (
                  <span className="place-detail" data-testid={`utility-upkeep-${card.id}`}>
                    {t('utility.upkeep', { cost: formatMoney(card.upkeep) })}
                  </span>
                )}
                {housesServed(card) !== null ? (
                  <span className="place-detail" data-testid={`utility-serves-${card.id}`}>
                    {t('utility.serves', { n: amount.format(housesServed(card) ?? 0) })}
                  </span>
                ) : null}
                <span className="place-detail">
                  {t('utility.size', { w: card.w, d: card.d })} ·{' '}
                  {card.radiusTiles > 0
                    ? t('utility.reach', { n: card.radiusTiles })
                    : t('utility.reachNone')}
                </span>
                {locked ? (
                  <span className="zone-lock">{t('msg.lock.population', { n: card.unlockResidents })}</span>
                ) : null}
              </button>
            );
          })}
        </div>
        {cards.length > 4 ? (
          <button
            type="button"
            className="place-scroll"
            data-testid="utility-scroll"
            aria-label={t('place.more')}
            onClick={(event) => {
              const strip = event.currentTarget.previousElementSibling as HTMLElement | null;
              strip?.scrollBy({ left: 240, behavior: 'smooth' });
            }}
          >
            ›
          </button>
        ) : null}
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
          {t('utility.waitingRoad', { n: waitingForRoad })}{' '}
          <button type="button" data-testid="utility-waiting-show" onClick={onShowWaiting}>
            {t('common.show')}
          </button>
        </p>
      ) : null}
      <div id="utility-help" className="place-help" data-testid="utility-help" hidden={!helpOpen}>
        <strong>{t('utility.help')}</strong>
        <p className="zone-note" data-testid="utility-note">
          {t('utility.note')}
        </p>
        {['utility.helpRoads', 'utility.helpReach', 'utility.helpLines', 'utility.helpShare'].map((key) => (
          <p key={key} className="zone-note">
            {t(key)}
          </p>
        ))}
      </div>
    </section>
  );
}
