import { useTranslation } from 'react-i18next';
import { FoldButton } from './FoldButton';
import { usePanelFold } from './panelFold';
import {
  DISASTER_KINDS,
  type DisasterKind,
  type DisasterReport,
} from '../engine/disasters';

/**
 * The Disasters panel (`disasters.md` §5, Phase 10). Five cards, one per disaster, each with the
 * one-line description the spec's §19 table gives it; a switch for random disasters; the two
 * aftermath buttons with their live counts and prices; and the Sandbox restore while its hour runs.
 *
 * The panel arms the map tool; it never applies damage itself.
 */

interface Props {
  report: DisasterReport;
  pickedKind: DisasterKind | null;
  mode: string;
  money: number | null;
  canRestore: boolean;
  /** Sandbox: a disaster has happened and the snapshot is waiting (offered until its hour ends). */
  hasSnapshot: boolean;
  formatMoney: (value: number) => string;
  onPick: (kind: DisasterKind) => void;
  onToggleRandom: () => void;
  onClear: () => void;
  onRepair: () => void;
  onRebuild: () => void;
  onRestore: () => void;
  onClose: () => void;
}

export function DisasterPanel({
  report,
  pickedKind,
  mode,
  money,
  canRestore,
  hasSnapshot,
  formatMoney,
  onPick,
  onToggleRandom,
  onClear,
  onRepair,
  onRebuild,
  onRestore,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const fold = usePanelFold('disasters');
  const price = (value: number) => (money === null ? t('road.panel.freeShort') : formatMoney(value));

  return (
    <section className={fold.folded ? 'tool-panel disaster-panel folded' : 'tool-panel disaster-panel'} data-testid="tool-panel" data-panel="disasters">
      <header className="panel-header">
        <h2>{t('disaster.title')}</h2>
        <div className="place-header-actions">
          <FoldButton folded={fold.folded} toggle={fold.toggle} />
          <button type="button" onClick={onClose} data-testid="panel-close">
            {t('common.close')}
          </button>
        </div>
      </header>
      <p className="panel-note">{t('disaster.subtitle')}</p>

      <div className="disaster-counts" data-testid="disaster-counts">
        {t('disaster.counts', { ruins: report.ruins, wrecked: report.wrecked, closed: report.closed })}
      </div>

      <div className="disaster-cards">
        {DISASTER_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            className={pickedKind === kind ? 'disaster-card active' : 'disaster-card'}
            data-testid={`disaster-card-${kind}`}
            aria-pressed={pickedKind === kind}
            onClick={() => onPick(kind)}
          >
            <strong>{t(`disaster.kind.${kind}`)}</strong>
            <span className="disaster-intro">{t(`disaster.intro.${kind}`)}</span>
          </button>
        ))}
      </div>

      <p className="panel-note" data-testid="disaster-random-state">
        {mode === 'sandbox'
          ? t('disaster.randomOff')
          : mode === 'tough'
            ? t('disaster.randomTough')
            : report.classicRandom
              ? t('disaster.randomOn')
              : t('disaster.randomOff')}
      </p>
      {mode !== 'sandbox' && mode !== 'tough' ? (
        <button type="button" className="wide" data-testid="disaster-random" aria-pressed={report.classicRandom} onClick={onToggleRandom}>
          {t('disaster.randomToggle')}
        </button>
      ) : null}

      <h3 className="panel-title">{t('disaster.aftermath')}</h3>
      <div className="disaster-aftermath">
        <button
          type="button"
          data-testid="disaster-clear"
          disabled={report.ruins === 0}
          onClick={onClear}
        >
          {report.ruins === 0
            ? t('disaster.clearEmpty')
            : `${t('disaster.clear')} · ${t('disaster.clearValue', {
                n: report.ruins,
                price: price(report.ruins * report.clearPrice),
              })}`}
        </button>
        <button
          type="button"
          data-testid="disaster-repair"
          disabled={report.wrecked === 0}
          onClick={onRepair}
        >
          {report.wrecked === 0
            ? t('disaster.repairEmpty')
            : `${t('disaster.repair')} · ${t('disaster.repairValue', {
                n: report.wrecked,
                price: price(report.wrecked * report.repairPrice),
              })}`}
        </button>
        <button type="button" data-testid="disaster-rebuild" disabled={report.ruins === 0} onClick={onRebuild}>
          {t('disaster.rebuild')}
        </button>
        <p className="panel-note">{t('disaster.rebuildHint')}</p>
      </div>

      {mode === 'sandbox' ? (
        <button
          type="button"
          className="primary"
          data-testid="disaster-restore"
          disabled={!canRestore}
          onClick={onRestore}
        >
          {canRestore ? t('disaster.restore') : hasSnapshot ? t('disaster.restoreClosed') : t('disaster.restoreNoSnapshot')}
        </button>
      ) : null}
      {mode === 'sandbox' ? <p className="panel-note">{t('disaster.restoreHint')}</p> : null}
    </section>
  );
}
