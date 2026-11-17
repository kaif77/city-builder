import { useTranslation } from 'react-i18next';
import {
  PLACED_CATEGORIES,
  cardMeasure,
  cardsInCategory,
  modelForCard,
  placedCapacity,
  placedPrice,
  type PlacedCard,
} from '../engine/placedBuildings';
import type { LotEdge } from '../engine/lots';
import type { ModeId } from '../engine/world';

interface Props {
  /** The category the panel was opened with (housing, shops, offices or industry). */
  categoryId: string;
  pickedCardId: string;
  floors: number;
  /** The look index and the front the player turned (P-3.5 step 3); `null` front = face the street. */
  variant: number;
  front: LotEdge | null;
  onFloors: (direction: 1 | -1) => void;
  onVariant: (direction: 1 | -1) => void;
  onRotateFront: () => void;
  /** True while a building is in hand (the Move button's two steps, P-3.5 step 4). */
  moving: boolean;
  onMove: () => void;
  armed: boolean;
  mode: ModeId;
  residents: number;
  /** `null` in Sandbox: every card is free there. */
  money: number | null;
  liveLabel: string;
  liveAllowed: boolean | null;
  formatMoney: (value: number) => string;
  onPickCategory: (categoryId: string) => void;
  onPickCard: (card: PlacedCard) => void;
  onClose: () => void;
}

/** Plain geometric marks drawn from our own shapes, one per placed category. */
const GLYPH: Record<string, string> = {
  housing: '⌂',
  shops: '▤',
  offices: '▥',
  industry: '▧',
};

/**
 * The Buildings panel (Y / U / O / J): four category chips and the cards of the open category.
 *
 * The price, the size limit and the number of people on every card are read from
 * `src/engine/placedBuildings.ts`, the same functions the outline and the command use, so the tile
 * can never promise a price that the click does not charge.
 */
export function PlacePanel({
  categoryId,
  pickedCardId,
  floors,
  variant,
  front,
  onFloors,
  onVariant,
  onRotateFront,
  moving,
  onMove,
  armed,
  mode,
  residents,
  money,
  liveLabel,
  liveAllowed,
  formatMoney,
  onPickCategory,
  onPickCard,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const sandbox = mode === 'sandbox';
  const cards = cardsInCategory(categoryId);
  const heading = PLACED_CATEGORIES.find((category) => category.id === categoryId)?.nameKey;
  // The card the shape row acts on: the picked one, or the first card of this category.
  const card = cards.find((entry) => entry.id === pickedCardId) ?? cards[0];

  const priced = (card: PlacedCard): string => {
    // What the card costs at its own default size and default floors: the number on the tile.
    const cells = card.default.w * card.default.d;
    const price = placedPrice(card, cells, card.floors.default);
    if (sandbox || money === null) return String(t('place.free'));
    return formatMoney(price);
  };

  return (
    <section className="tool-panel place-panel" data-testid="tool-panel" data-panel={categoryId}>
      <header className="panel-header">
        <h2>{t(heading ?? 'bar.housing')}</h2>
        <button type="button" onClick={onClose} data-testid="panel-close">
          {t('common.close')}
        </button>
      </header>

      <div className="brush-row" role="group" aria-label={t('place.category')}>
        {PLACED_CATEGORIES.map((category) => (
          <button
            key={category.id}
            type="button"
            className={category.id === categoryId ? 'chip active' : 'chip'}
            aria-pressed={category.id === categoryId}
            data-testid={`place-category-${category.id}`}
            onClick={() => onPickCategory(category.id)}
          >
            <span aria-hidden="true" style={{ marginRight: '0.25rem' }}>
              {GLYPH[category.id] ?? '▦'}
            </span>
            {t(category.nameKey)}
          </button>
        ))}
      </div>

      <div className="place-cards">
        {cards.map((card) => {
          const locked = !sandbox && residents < card.unlockResidents;
          const isPicked = armed && pickedCardId === card.id;
          const classes = ['place-card'];
          if (isPicked) classes.push('armed');
          if (locked) classes.push('locked');
          const measure = cardMeasure(card);
          const people = placedCapacity(card, card.default.w * card.default.d, card.floors.default);
          return (
            <button
              key={card.id}
              type="button"
              className={classes.join(' ')}
              aria-pressed={isPicked}
              data-testid={`place-card-${card.id}`}
              data-locked={locked}
              data-price={placedPrice(card, card.default.w * card.default.d, card.floors.default)}
              title={locked ? t('msg.lock.population', { n: card.unlockResidents }) : t(card.nameKey)}
              onClick={() => onPickCard(card)}
            >
              <span className="place-name">{t(card.nameKey)}</span>
              <span className="place-price" data-testid={`place-price-${card.id}`}>
                {priced(card)}
              </span>
              <span className="place-detail">
                {t('place.size', { w: card.default.w, d: card.default.d })} ·{' '}
                {t('place.floors', { n: card.floors.default })}
              </span>
              <span className="place-detail">
                {measure === 'residents' ? t('place.people', { n: people }) : t('place.jobs', { n: people })}
              </span>
              {locked ? <span className="zone-lock">{t('msg.lock.population', { n: card.unlockResidents })}</span> : null}
            </button>
          );
        })}
      </div>

      {card ? (
        <div className="place-shape" role="group" aria-label={t('place.shape')}>
          <div className="place-step">
            <span className="place-step-label">{t('place.floorsRow')}</span>
            <button
              type="button"
              className="step"
              data-testid="place-floors-down"
              aria-label={t('place.floorsDown')}
              disabled={floors <= card.floors.min}
              onClick={() => onFloors(-1)}
            >
              −
            </button>
            <span className="place-step-value" data-testid="place-floors-value">
              {floors}
            </span>
            <button
              type="button"
              className="step"
              data-testid="place-floors-up"
              aria-label={t('place.floorsUp')}
              disabled={floors >= card.floors.max}
              onClick={() => onFloors(1)}
            >
              +
            </button>
          </div>
          <div className="place-step">
            <span className="place-step-label">{t('place.variantRow')}</span>
            <button
              type="button"
              className="step"
              data-testid="place-variant-prev"
              aria-label={t('place.variantPrev')}
              disabled={card.variants <= 1}
              onClick={() => onVariant(-1)}
            >
              ◀
            </button>
            <span className="place-step-value" data-testid="place-variant-value">
              {variant + 1}/{Math.max(1, card.variants)}
            </span>
            <button
              type="button"
              className="step"
              data-testid="place-variant-next"
              aria-label={t('place.variantNext')}
              disabled={card.variants <= 1}
              onClick={() => onVariant(1)}
            >
              ▶
            </button>
          </div>
          <button type="button" className="chip" data-testid="place-front" onClick={onRotateFront}>
            {t('place.frontValue', {
              side: t(front ? `place.side.${front}` : 'place.frontAuto'),
            })}
          </button>
          <button
            type="button"
            className={moving ? 'chip active' : 'chip'}
            aria-pressed={moving}
            data-testid="place-move"
            onClick={onMove}
          >
            {t('place.move')}
          </button>
        </div>
      ) : null}

      <p
        className={liveAllowed === false ? 'terrain-live bad' : liveAllowed ? 'terrain-live ok' : 'terrain-live'}
        data-testid="place-live"
        aria-live="polite"
      >
        {!armed ? t('place.pick') : liveLabel || t('place.howTo')}
      </p>
      <p className="zone-note" data-testid="place-note">
        {t('place.panelHint', { floors })}
      </p>
      {/* P-3.7: a card at its own size and floors draws its approved model; anything else does not. */}
      {card && modelForCard(card.id) ? (
        <p className="zone-note" data-testid="place-model-note">
          {t('place.modelNote', { floors: card.floors.default })}
        </p>
      ) : null}
    </section>
  );
}
