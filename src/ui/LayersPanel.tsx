import { useTranslation } from 'react-i18next';
import type { Sentence } from '../engine/lotReason';
import { layerCss } from '../render/layerMesh';
import type { ColorMode } from '../render/colorBlind';
import { say } from './sentence';
import { LAYERS, type LayerId, type LayerView } from '../engine/layers';

interface Props {
  open: LayerId | null;
  view: LayerView | null;
  /** District names (Phase 13B, owner answer 18a): the switch that draws them over the map. */
  labelsShown: boolean;
  onToggleLabels: () => void;
  onPick: (id: LayerId) => void;
  onClose: () => void;
  onBuild?: () => void;
  colorMode?: ColorMode;
  /** What the engine has to say about this layer today, under the headline. */
  notes?: Sentence[];
}

/**
 * The Layers panel (I). One layer open at a time: the card list on the left of the panel, and the
 * open layer's card underneath — a headline number, a legend in words and one sentence that says
 * what to do about it. Phase 4 owns the six utility layers; the rest arrive with their phases.
 */
export function LayersPanel({ open, view, labelsShown, onToggleLabels, onPick, onClose, onBuild, colorMode = 'normal', notes = [] }: Props) {
  const { t } = useTranslation();
  return (
    <section className="tool-panel layers-panel" data-testid="tool-panel" data-panel="layers">
      <header className="panel-header">
        <h2>{t('bar.layers')}</h2>
        <button type="button" onClick={onClose} data-testid="panel-close">
          {t('common.close')}
        </button>
      </header>

      <div className="brush-row" role="group" aria-label={t('layer.labels.title')}>
        <button
          type="button"
          className={labelsShown ? 'chip active' : 'chip'}
          aria-pressed={labelsShown}
          data-testid="layer-labels"
          onClick={onToggleLabels}
        >
          {t('layer.labels.title')} · {labelsShown ? t('layer.labels.on') : t('layer.labels.off')}
        </button>
      </div>
      <p className="zone-note" data-testid="layer-labels-note">
        {t('layer.labels.sentence')}
      </p>

      <div className="brush-row" role="group" aria-label={t('layer.list')}>
        {LAYERS.map((layer) => (
          <button
            key={layer.id}
            type="button"
            className={layer.id === open ? 'chip active' : 'chip'}
            aria-pressed={layer.id === open}
            data-testid={`layer-${layer.id}`}
            onClick={() => onPick(layer.id)}
          >
            {t(layer.nameKey)}
          </button>
        ))}
      </div>

      {view ? (
        <div className="layer-card" data-testid="layer-card" data-layer={view.id}>
          <p className="panel-title" data-testid="layer-headline">
            {t(`layer.${view.id}.headline`, {
              n: view.n,
              total: view.total,
              produced: view.extra.produced ?? 0,
              collected: view.extra.collected ?? 0,
              days: view.extra.daysLeft ?? -1,
              metres: view.extra.metres ?? 0,
              average: view.extra.average ?? 0,
              covered: view.extra.covered ?? 0,
              uncovered: view.extra.uncovered ?? 0,
              share: view.extra.share ?? 0,
              graduates: view.extra.graduates ?? 0,
              busy: view.extra.busy ?? 0,
              parking: view.extra.parking ?? 0,
              light: view.extra.light ?? 0,
            })}
          </p>
          <p className="zone-note" data-testid="layer-sentence">
            {t(view.def.sentenceKey)}
          </p>
          {notes.map((line) => (
            <p className="zone-note" key={line.key} data-testid="layer-note">
              {say(t, line)}
            </p>
          ))}
          {view.adviceKey ? (
            <p className="zone-note" data-testid="layer-advice">
              {t(view.adviceKey)}
            </p>
          ) : null}
          <ul className="layer-legend" data-testid="layer-legend">
            {view.def.legend.map((key, index) => (
              <li key={key}>
                <span className="legend-swatch" aria-hidden="true" style={{ background: layerCss(view.def.ramp, view.def.legendAt[index], colorMode) }} />
                {t(key)}
              </li>
            ))}
          </ul>
          {view.def.buildCategory && onBuild ? (
            <button type="button" className="primary" data-testid="layer-build" onClick={onBuild}>
              {t(view.def.buildLabelKey ?? 'layer.build')}
            </button>
          ) : null}
        </div>
      ) : (
        <p className="zone-note" data-testid="layer-empty">
          {t('layer.pick')}
        </p>
      )}
    </section>
  );
}
