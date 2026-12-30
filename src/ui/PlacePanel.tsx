import { useState } from 'react';
import { usePanelFold } from './panelFold';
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
import { isLocked } from '../engine/progression';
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
  /** A click on one of the card's look swatches (owner answer 6a); the stepper stays for the keyboard. */
  onVariantPick: (index: number) => void;
  onRotateFront: () => void;
  /** True while a building is in hand (the Move button's two steps, P-3.5 step 4). */
  moving: boolean;
  onMove: () => void;
  armed: boolean;
  mode: ModeId;
  residents: number;
  /** Everything the city has unlocked (P-7.4): an unlock is never taken back. */
  unlocked?: string[];
  /** `null` in Sandbox: every card is free there. */
  money: number | null;
  liveLabel: string;
  liveAllowed: boolean | null;
  formatMoney: (value: number) => string;
  /** What a card brings in a day once full (`expectedEarnings`); left out where there is no money. */
  earnings?: (typeId: string, people: number) => number;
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

function PeopleIcon() {
  return (
    <svg className="place-icon" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
      <circle cx="6" cy="3" r="2" />
      <path d="M1.5 11c0-2.6 2-4.2 4.5-4.2S10.5 8.4 10.5 11Z" />
    </svg>
  );
}

/**
 * The Buildings panel (Y / U / O / J): four category chips and the cards of the open category.
 *
 * The price, the size limit and the number of people on every card are read from
 * `src/engine/placedBuildings.ts`, the same functions the outline and the command use, so the tile
 * can never promise a price that the click does not charge. The picture on each card is a PNG baked
 * once from the card's own approved model (`scripts/gen-thumbs.mjs`).
 */
export function PlacePanel({
  categoryId,
  pickedCardId,
  floors,
  variant,
  front,
  onFloors,
  onVariant,
  onVariantPick,
  onRotateFront,
  moving,
  onMove,
  armed,
  mode,
  unlocked,
  residents,
  money,
  liveLabel,
  liveAllowed,
  formatMoney,
  earnings,
  onPickCategory,
  onPickCard,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const [helpOpen, setHelpOpen] = useState(false);
  const fold = usePanelFold('place');
  const sandbox = mode === 'sandbox';
  const cards = cardsInCategory(categoryId);
  const category = PLACED_CATEGORIES.find((entry) => entry.id === categoryId);
  const heading = category?.nameKey;
  const card = cards.find((entry) => entry.id === pickedCardId) ?? cards[0];
  const showShape = Boolean(card) && (armed || moving);

  const priced = (card: PlacedCard): string => {
    const cells = card.default.w * card.default.d;
    const price = placedPrice(card, cells, card.floors.default);
    if (sandbox || money === null) return String(t('place.free'));
    return formatMoney(price);
  };

  return (
    <section className={fold.folded ? 'tool-panel place-panel folded' : 'tool-panel place-panel'} data-testid="tool-panel" data-panel={categoryId}>
      <header className="panel-header">
        <div className="place-title">
          <h2>{t(heading ?? 'bar.housing')}</h2>
          {category ? <kbd className="place-hotkey">{category.hotkey.toUpperCase()}</kbd> : null}
        </div>
        <div className="brush-row" role="group" aria-label={t('place.category')}>
          {PLACED_CATEGORIES.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={entry.id === categoryId ? 'chip active' : 'chip'}
              aria-pressed={entry.id === categoryId}
              data-testid={`place-category-${entry.id}`}
              onClick={() => onPickCategory(entry.id)}
            >
              <span aria-hidden="true" style={{ marginRight: '0.25rem' }}>
                {GLYPH[entry.id] ?? '▦'}
              </span>
              {t(entry.nameKey)}
              <kbd className="place-chip-key">{entry.hotkey.toUpperCase()}</kbd>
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
            data-testid="place-help-toggle"
            aria-expanded={helpOpen}
            aria-controls="place-help"
            aria-label={t('place.help')}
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
          {cards.map((entry) => {
            const locked = isLocked(unlocked, `placed:${entry.id}`, entry.unlockResidents, residents, sandbox);
            const isPicked = armed && pickedCardId === entry.id;
            const classes = ['place-card'];
            if (isPicked) classes.push('armed');
            if (locked) classes.push('locked');
            const measure = cardMeasure(entry);
            const people = placedCapacity(entry, entry.default.w * entry.default.d, entry.floors.default);
            const modelId = modelForCard(entry.id);
            return (
              <button
                key={entry.id}
                type="button"
                className={classes.join(' ')}
                aria-pressed={isPicked}
                data-testid={`place-card-${entry.id}`}
                data-locked={locked}
                data-price={placedPrice(entry, entry.default.w * entry.default.d, entry.floors.default)}
                title={locked ? t('msg.lock.population', { n: entry.unlockResidents }) : t(entry.nameKey)}
                onClick={() => {
                  onPickCard(entry);
                  fold.foldIfSmall();
                }}
              >
                <span className="place-thumb">
                  {modelId ? (
                    <img src={`${import.meta.env.BASE_URL}thumbs/${modelId}.png`} alt="" loading="lazy" />
                  ) : (
                    <span className="place-thumb-fallback" aria-hidden="true">
                      {GLYPH[entry.categoryId] ?? '▦'}
                    </span>
                  )}
                </span>
                <span className="place-name">{t(entry.nameKey)}</span>
                <span className="place-price" data-testid={`place-price-${entry.id}`}>
                  {priced(entry)}
                </span>
                <span className="place-detail">
                  {t('place.size', { w: entry.default.w, d: entry.default.d })} ·{' '}
                  {t('place.floors', { n: entry.floors.default })}
                </span>
                <span className="place-detail">
                  <PeopleIcon />
                  {measure === 'residents'
                    ? t('place.people', { n: people })
                    : t('place.jobs', { n: people })}
                </span>
                {earnings && !sandbox ? (
                  <span className="place-detail place-earns" data-testid={`place-earns-${entry.id}`}>
                    {t(entry.typeId === 'homes' ? 'place.earnsHome' : 'place.earns', { amount: formatMoney(earnings(entry.typeId, people)) })}
                  </span>
                ) : null}
                {locked ? (
                  <span className="zone-lock">{t('msg.lock.population', { n: entry.unlockResidents })}</span>
                ) : null}
              </button>
            );
          })}
        </div>
        {cards.length > 4 ? (
          <button
            type="button"
            className="place-scroll"
            data-testid="place-scroll"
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

      {showShape ? (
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
            {card.looks.length > 1 ? (
              <div className="brush-row" role="group" aria-label={t('place.variantRow')}>
                {card.looks.map((look, index) => (
                  <button
                    key={look.wall + look.roof + index}
                    type="button"
                    className={variant === index ? 'chip active' : 'chip'}
                    aria-pressed={variant === index}
                    aria-label={t('place.variantValue', { n: index + 1, total: card.looks.length })}
                    data-testid={`place-look-${index}`}
                    onClick={() => onVariantPick(index)}
                  >
                    <span
                      className="surface-swatch small"
                      aria-hidden="true"
                      style={{ background: look.wall }}
                    />
                  </button>
                ))}
              </div>
            ) : null}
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

      <div id="place-help" className="place-help" data-testid="place-help" hidden={!helpOpen}>
        <strong>{t('place.help')}</strong>
        <p className="zone-note" data-testid="place-note">
          {t('place.panelHint', { floors })}
        </p>
        {card && modelForCard(card.id) ? (
          <p className="zone-note" data-testid="place-model-note">
            {t('place.modelNote', { floors: card.floors.default })}
          </p>
        ) : null}
      </div>
    </section>
  );
}
