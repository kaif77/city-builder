import { useTranslation } from 'react-i18next';
import { FoldButton } from './FoldButton';
import { usePanelFold } from './panelFold';
import { LANDMARK_CARDS, type LandmarkCard } from '../engine/landmarks';
import type { ModeId } from '../engine/world';

interface Props {
  cardId: string | null;
  armed: boolean;
  mode: ModeId;
  money: number | null;
  residents: number;
  /** The card ids the city already holds: one of each, so a built landmark cannot be picked again. */
  builtIds: string[];
  formatMoney: (value: number) => string;
  liveLabel: string;
  liveAllowed: boolean | null;
  onPick: (cardId: string) => void;
  /** What a landmark asks of the builder teams; null without teams. */
  projectNote?: string | null;
  onClose: () => void;
}

/** The bonus lines a card prints, read from the card itself so the panel cannot invent one. */
function bonusKeys(card: LandmarkCard): Array<{ key: string; vars: Record<string, number> }> {
  const rows: Array<{ key: string; vars: Record<string, number> }> = [];
  if (card.approval) rows.push({ key: 'landmark.bonus.approval', vars: { n: card.approval } });
  if (card.landValue) {
    rows.push({
      key: 'landmark.bonus.landValue',
      vars: { n: card.landValue, radius: card.landValueRadiusMeters ?? 0 },
    });
  }
  if (card.shopIncomePercent) rows.push({ key: 'landmark.bonus.shop', vars: { n: card.shopIncomePercent } });
  if (card.attraction) rows.push({ key: 'landmark.bonus.attraction', vars: { n: card.attraction } });
  if (rows.length === 0) rows.push({ key: 'landmark.bonus.none', vars: {} });
  return rows;
}

/**
 * The Landmarks panel (N) — Phase 13B, P-13.3 (owner answers 1a, 2a, 3a and 9a).
 *
 * Five cards, one of each per city. A card lists exactly the bonus it carries in `landmarks.json`:
 * approval, land value around it, a share of every shop's income, or tourism points (Phase 15B,
 * read by `tourism.ts`) — a card never promises something the map does not do.
 */
export function LandmarksPanel({
  cardId,
  armed,
  mode,
  money,
  residents,
  builtIds,
  formatMoney,
  liveLabel,
  liveAllowed,
  projectNote = null,
  onPick,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const fold = usePanelFold('landmarks');
  const sandbox = mode === 'sandbox';

  return (
    <section className={fold.folded ? 'tool-panel place-panel folded' : 'tool-panel place-panel'} data-testid="tool-panel" data-panel="landmarks">
      <header className="panel-header">
        <div className="place-title">
          <h2>{t('landmark.title')}</h2>
          <kbd className="place-hotkey">{t('landmark.hotkey')}</kbd>
        </div>
        <div className="place-header-actions">
          <FoldButton folded={fold.folded} toggle={fold.toggle} />
          <button type="button" className="panel-close" onClick={onClose} data-testid="landmarks-close">
            {t('common.close')}
          </button>
        </div>
      </header>
      <p className="zone-note">{t('landmark.subtitle')}</p>
      {projectNote ? <p className="zone-note" data-testid="landmarks-project">{projectNote}</p> : null}

      <div className="place-card-strip">
        <div className="place-cards">
          {LANDMARK_CARDS.map((card) => {
            const built = builtIds.includes(card.id);
            const locked = !sandbox && residents < card.unlockResidents;
            const isPicked = armed && cardId === card.id;
            const classes = ['place-card landmark-card'];
            if (isPicked) classes.push('armed');
            if (built || locked) classes.push('locked');
            return (
              <button
                key={card.id}
                type="button"
                className={classes.join(' ')}
                aria-pressed={isPicked}
                data-testid={`landmark-card-${card.id}`}
                data-built={built}
                data-locked={locked}
                data-price={card.cost}
                title={
                  locked
                    ? t('msg.lock.population', { n: card.unlockResidents.toLocaleString('en-US') })
                    : t(card.descriptionKey)
                }
                disabled={built}
                onClick={() => onPick(card.id)}
              >
                <span className="place-thumb">
                  <img src={`${import.meta.env.BASE_URL}thumbs/${card.id}.png`} alt="" loading="lazy" />
                </span>
                <span className="place-name">{t(card.nameKey)}</span>
                <span className="place-price">
                  {sandbox || money === null ? t('place.free') : formatMoney(card.cost)}
                </span>
                <span className="place-detail">{t('landmark.size', { w: card.w, d: card.d })}</span>
                {bonusKeys(card).map((row) => (
                  <span className="place-detail" key={row.key}>
                    {t(row.key, row.vars)}
                  </span>
                ))}
                <span className="place-detail">{built ? t('landmark.built') : t('landmark.one')}</span>
                {locked ? (
                  <span className="zone-lock">
                    {t('landmark.unlock', { n: card.unlockResidents.toLocaleString('en-US') })}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <p className="zone-note" data-testid="landmarks-count">
        {t('landmark.count', { n: builtIds.length, max: LANDMARK_CARDS.length })}
      </p>
      <p className="zone-note">{t('landmark.taxFree')}</p>
      <p
        className={liveAllowed === false ? 'terrain-live bad' : liveAllowed ? 'terrain-live ok' : 'terrain-live'}
        data-testid="landmarks-live"
        aria-live="polite"
      >
        {!armed ? t('landmark.pick') : liveLabel || t('landmark.note')}
      </p>
    </section>
  );
}
