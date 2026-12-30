import { useTranslation } from 'react-i18next';
import { FoldButton } from './FoldButton';
import { usePanelFold } from './panelFold';
import { DECOR_RULES, DECOR_TABS, decorCardsInTab, decorCard } from '../engine/decor';
import type { ModeId } from '../engine/world';

interface Props {
  tab: string;
  cardId: string | null;
  armed: boolean;
  mode: ModeId;
  money: number | null;
  count: number;
  formatMoney: (value: number) => string;
  liveLabel: string;
  liveAllowed: boolean | null;
  onTab: (tabId: string) => void;
  onPick: (cardId: string) => void;
  onClose: () => void;
}

/**
 * The Yard panel (V) — Phase 13B, P-13.4.
 *
 * Seven tabs, about four or five props each, and every card's price comes from `decor.json` through
 * `decorCard`, the same card the placement plan charges. A piece is one tile, so the card shows the
 * land-value bonus one piece is worth rather than a size.
 */
export function YardPanel({
  tab,
  cardId,
  armed,
  mode,
  money,
  count,
  formatMoney,
  liveLabel,
  liveAllowed,
  onTab,
  onPick,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const fold = usePanelFold('yard');
  const sandbox = mode === 'sandbox';
  const cards = decorCardsInTab(tab);
  const picked = decorCard(cardId);

  return (
    <section className={fold.folded ? 'tool-panel place-panel folded' : 'tool-panel place-panel'} data-testid="tool-panel" data-panel="yard">
      <header className="panel-header">
        <div className="place-title">
          <h2>{t('decor.title')}</h2>
          <kbd className="place-hotkey">{t('decor.hotkey')}</kbd>
        </div>
        <div className="place-header-actions">
          <FoldButton folded={fold.folded} toggle={fold.toggle} />
          <button type="button" className="panel-close" onClick={onClose} data-testid="yard-close">
            {t('common.close')}
          </button>
        </div>
      </header>
      <p className="zone-note">{t('decor.subtitle')}</p>
      <div className="brush-row" role="tablist" aria-label={t('decor.title')}>
        {DECOR_TABS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            aria-selected={tab === entry.id}
            className={tab === entry.id ? 'brush active' : 'brush'}
            data-testid={`yard-tab-${entry.id}`}
            onClick={() => onTab(entry.id)}
          >
            {t(entry.nameKey)}
          </button>
        ))}
      </div>

      <div className="place-card-strip">
        <div className={cards.length <= 4 ? 'place-cards centered' : 'place-cards'}>
          {cards.map((card) => {
            const isPicked = armed && cardId === card.id;
            const classes = isPicked ? 'place-card armed' : 'place-card';
            return (
              <button
                key={card.id}
                type="button"
                className={classes}
                aria-pressed={isPicked}
                data-testid={`yard-card-${card.id}`}
                data-price={card.price}
                title={t(card.nameKey)}
                onClick={() => onPick(card.id)}
              >
                <span className="place-thumb">
                  <span
                    className="decor-dot"
                    aria-hidden="true"
                    style={{ background: card.color, height: `${Math.min(28, 6 + card.height * 4)}px` }}
                  />
                </span>
                <span className="place-name">{t(card.nameKey)}</span>
                <span className="place-price">{sandbox || money === null ? t('place.free') : formatMoney(card.price)}</span>
                <span className="place-detail">
                  {t('decor.bonus', {
                    value: DECOR_RULES.landValuePerItem,
                    radius: DECOR_RULES.radiusMeters,
                  })}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="zone-note" data-testid="yard-count">
        {t('decor.limitNote', { n: count, max: DECOR_RULES.maxItems.toLocaleString('en-US') })}
      </p>
      <p
        className={liveAllowed === false ? 'terrain-live bad' : liveAllowed ? 'terrain-live ok' : 'terrain-live'}
        data-testid="yard-live"
        aria-live="polite"
      >
        {!armed ? t('decor.pick') : liveLabel || (picked ? t(picked.nameKey) : t('decor.note'))}
      </p>
    </section>
  );
}
