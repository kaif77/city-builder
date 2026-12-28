import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ZONE_BRUSHES,
  ZONE_DENSITIES,
  ZONE_TYPES,
  zoneTypeUnlock,
  zoneUnlock,
  type ZoneBrush,
  type ZoneDensityDef,
  type ZoneTypeDef,
} from '../engine/zones';
import type { ModeId } from '../engine/world';
import { usePanelFold } from './panelFold';
import { supplyNumber } from '../engine/supplyInfo';
import type { ZoneNeed } from '../engine/zoneNeeds';
import { bindingForAction } from './hotkeys';

interface Props {
  picked: { typeId: string; densityId: string };
  brush: ZoneBrush;
  lots: { total: number; waiting: number; noAccess: number; built: number };
  zoneArmed: boolean;
  dezoneArmed: boolean;
  mode: ModeId;
  residents: number;
  liveLabel: string;
  liveAllowed: boolean | null;
  /** What the larger office demand still waits for: a few words for the button, the sentence for its hint. */
  officeWait?: { short: string; full: string } | null;
  /** What the empty zoned land, with the stroke in hand, will ask of the utilities. */
  needs?: ZoneNeed[];
  onPickType: (type: ZoneTypeDef) => void;
  onPickDensity: (density: ZoneDensityDef) => void;
  onPickBrush: (brush: ZoneBrush) => void;
  onPickDezone: () => void;
  onClose: () => void;
}

/** Plain geometric marks drawn from our own shapes, one per zone type. */
const GLYPH: Record<string, string> = {
  homes: '⌂',
  shops: '▤',
  offices: '▥',
  industry: '▧',
};

/**
 * The Zones panel (Z): one card per zone type, the three densities under them, and De-zone.
 * Every lock is read from the data file (`zones.json`), so what the tile says and what the
 * engine refuses can never disagree.
 */
export function ZonePanel({
  picked,
  brush,
  lots,
  zoneArmed,
  dezoneArmed,
  mode,
  residents,
  liveLabel,
  liveAllowed,
  officeWait = null,
  needs = [],
  onPickType,
  onPickDensity,
  onPickBrush,
  onPickDezone,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const [helpOpen, setHelpOpen] = useState(false);
  const fold = usePanelFold('zones');
  const sandbox = mode === 'sandbox';
  const unlocked = (typeId: string, densityId: string) => sandbox || residents >= zoneUnlock(typeId, densityId);
  // Lots that are waiting, lots that lost their road, and lots with a finished building on them
  // (P-3.4). A lot with a building is not waiting for anything, so it is counted on its own.
  const lotText =
    lots.total === 0 && lots.built === 0
      ? t('zone.lots.none')
      : [
          lots.total > 0 ? t('zone.lots.waiting', { lots: lots.waiting }) : null,
          lots.noAccess > 0 ? t('zone.lots.blocked', { blocked: lots.noAccess }) : null,
          lots.built > 0 ? t('zone.lots.built', { built: lots.built }) : null,
        ]
          .filter((part): part is string => Boolean(part))
          .join(' · ');

  return (
    <section className={fold.folded ? 'tool-panel zone-panel folded' : 'tool-panel zone-panel'} data-testid="tool-panel" data-panel="zones">
      <header className="panel-header">
        <div className="place-title">
          <h2>{t('bar.zones')}</h2>
          <kbd className="place-hotkey">{bindingForAction('tools.zones') ?? ''}</kbd>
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
            data-testid="zone-help-toggle"
            aria-expanded={helpOpen}
            aria-controls="zone-help"
            aria-label={t('zone.help')}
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

      <div className="zone-groups">
        <div className="zone-group">
          <h3>{t('zone.heading')}</h3>
          <div className="zone-cards">
            {ZONE_TYPES.map((type) => {
              const isPicked = zoneArmed && picked.typeId === type.id;
              const lockedAt = zoneTypeUnlock(type.id);
              const isLocked = !sandbox && residents < lockedAt;
              const classes = ['zone-card'];
              if (isPicked) classes.push('armed');
              if (isLocked) classes.push('locked');
              return (
                <button
                  key={type.id}
                  type="button"
                  className={classes.join(' ')}
                  aria-pressed={isPicked}
                  data-testid={`zone-card-${type.id}`}
                  data-locked={isLocked}
                  title={
                    isLocked
                      ? t('zone.locked', { n: lockedAt })
                      : type.id === 'offices' && officeWait
                        ? officeWait.full
                        : t(type.nameKey)
                  }
                  onClick={() => onPickType(type)}
                >
                  <span className="zone-glyph" aria-hidden="true" style={{ color: type.color }}>
                    {GLYPH[type.id] ?? '▦'}
                  </span>
                  <span className="zone-name">{t(type.nameKey)}</span>
                  {isLocked ? <span className="zone-lock">{t('zone.locked', { n: lockedAt })}</span> : null}
                  {!isLocked && type.id === 'offices' && officeWait ? (
                    <span className="zone-lock" data-testid="zone-offices-wait">
                      {officeWait.short}
                    </span>
                  ) : null}
                </button>
              );
            })}
            <button
              type="button"
              className={dezoneArmed ? 'zone-card armed' : 'zone-card'}
              aria-pressed={dezoneArmed}
              data-testid="zone-card-dezone"
              title={t('zone.dezone')}
              onClick={onPickDezone}
            >
              <span className="zone-glyph" aria-hidden="true">
                ⌫
              </span>
              <span className="zone-name">{t('zone.dezone')}</span>
            </button>
          </div>
        </div>

        <div className="brush-row" role="group" aria-label={t('zone.brush.label')}>
          <span className="brush-label">{t('zone.brush.label')}</span>
          {ZONE_BRUSHES.map((id) => (
            <button
              key={id}
              type="button"
              className={id === brush ? 'chip active' : 'chip'}
              aria-pressed={id === brush}
              data-testid={`zone-brush-${id}`}
              title={t(`zone.brush.${id}`)}
              onClick={() => onPickBrush(id)}
            >
              {t(`zone.brush.${id}`)}
            </button>
          ))}
        </div>

        <div className="brush-row" role="group" aria-label={t('zone.density.label')}>
          <span className="brush-label">{t('zone.density.label')}</span>
          {ZONE_DENSITIES.map((density) => {
            const isLocked = !unlocked(picked.typeId, density.id);
            const classes = ['chip'];
            if (picked.densityId === density.id) classes.push('active');
            if (isLocked) classes.push('locked');
            return (
              <button
                key={density.id}
                type="button"
                className={classes.join(' ')}
                aria-pressed={picked.densityId === density.id}
                data-testid={`zone-density-${density.id}`}
                data-locked={isLocked}
                title={isLocked ? t('zone.locked', { n: zoneUnlock(picked.typeId, density.id) }) : t(density.nameKey)}
                onClick={() => onPickDensity(density)}
              >
                {t(density.nameKey)}
                {isLocked ? <span className="zone-lock">{t('zone.locked', { n: zoneUnlock(picked.typeId, density.id) })}</span> : null}
              </button>
            );
          })}
        </div>
      </div>

      <p
        className={liveAllowed === false ? 'terrain-live bad' : liveAllowed ? 'terrain-live ok' : 'terrain-live'}
        data-testid="zone-live"
        aria-live="polite"
      >
        {!zoneArmed && !dezoneArmed
          ? t('zone.pick')
          : liveLabel || t(brush === 'fill' ? 'zone.howFill' : brush === 'paint' ? 'zone.howPaint' : 'zone.howTo')}
      </p>
      <p className="zone-note" data-testid="zone-lots">
        {lotText}
      </p>
      {needs.some((item) => item.need > 0) ? (
        <p className="zone-note" data-testid="zone-needs">
          {t('zone.needs.lead')}{' '}
          {needs.map((item) => (
            <span key={item.kind} className={item.enough ? 'zone-need' : 'zone-need bad'} data-testid={`zone-need-${item.kind}`} data-enough={item.enough}>
              {t(`zone.needs.${item.kind}`, { need: supplyNumber(item.need), spare: supplyNumber(item.spare) })}
            </span>
          ))}
        </p>
      ) : null}
      <div id="zone-help" className="place-help" data-testid="zone-help" hidden={!helpOpen}>
        <strong>{t('zone.help')}</strong>
        <p className="zone-note">{t('zone.helpText')}</p>
        <p className="zone-note">{t('zone.utilitiesLater')}</p>
      </div>
    </section>
  );
}
