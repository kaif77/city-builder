import { useTranslation } from 'react-i18next';
import { FoldButton } from './FoldButton';
import { usePanelFold } from './panelFold';
import { SURFACE_MATERIALS, SURFACE_RULES, type SurfaceTool } from '../engine/surfaces';
import type { ModeId } from '../engine/world';

interface Props {
  materialId: string;
  tool: SurfaceTool;
  armed: boolean;
  mode: ModeId;
  money: number | null;
  paintedCells: number;
  formatMoney: (value: number) => string;
  liveLabel: string;
  liveAllowed: boolean | null;
  onMaterial: (materialId: string) => void;
  onTool: (tool: SurfaceTool) => void;
  onClose: () => void;
}

const TOOLS: SurfaceTool[] = ['brush', 'rect', 'fill'];

/**
 * The Surfaces panel — Phase 13B, P-13.4.
 *
 * Eight materials and the three approved tools (owner answer 14a). Each card is drawn in its
 * material's first colour, because v1 paints one colour a material (owner answer 1a). The price on a
 * card is the material's own per-tile price from `surfaces.json`; the pill over the map multiplies it
 * by the cells in the stroke, so the two can never disagree.
 */
export function SurfacesPanel({
  materialId,
  tool,
  armed,
  mode,
  money,
  paintedCells,
  formatMoney,
  liveLabel,
  liveAllowed,
  onMaterial,
  onTool,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const fold = usePanelFold('surfaces');
  const sandbox = mode === 'sandbox';

  return (
    <section className={fold.folded ? 'tool-panel place-panel folded' : 'tool-panel place-panel'} data-testid="tool-panel" data-panel="surfaces">
      <header className="panel-header">
        <div className="place-title">
          <h2>{t('surface.title')}</h2>
        </div>
        <div className="place-header-actions">
          <FoldButton folded={fold.folded} toggle={fold.toggle} />
          <button type="button" className="panel-close" onClick={onClose} data-testid="surfaces-close">
            {t('common.close')}
          </button>
        </div>
      </header>
      <p className="zone-note">{t('surface.subtitle')}</p>

      <div className="brush-row" role="group" aria-label={t('surface.toolLabel')}>
        {TOOLS.map((id) => (
          <button
            key={id}
            type="button"
            className={tool === id ? 'brush active' : 'brush'}
            aria-pressed={tool === id}
            data-testid={`surface-tool-${id}`}
            onClick={() => onTool(id)}
          >
            {t(`surface.tool.${id}`)}
          </button>
        ))}
      </div>

      <div className="place-card-strip">
        <div className="place-cards">
          {SURFACE_MATERIALS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={armed && materialId === entry.id ? 'place-card armed' : 'place-card'}
              aria-pressed={armed && materialId === entry.id}
              data-testid={`surface-card-${entry.id}`}
              data-price={entry.price}
              onClick={() => onMaterial(entry.id)}
            >
              <span className="place-thumb">
                <span className="surface-swatch" aria-hidden="true" style={{ background: entry.colors[0] }} />
              </span>
              <span className="place-name">{t(entry.nameKey)}</span>
              <span className="place-price">
                {sandbox || money === null
                  ? t('place.free')
                  : t('surface.perTile', { cost: formatMoney(entry.price) })}
              </span>
            </button>
          ))}
        </div>
        <button
          type="button"
          className="place-scroll"
          data-testid="surfaces-scroll"
          aria-label={t('place.more')}
          onClick={(event) => {
            const strip = event.currentTarget.previousElementSibling as HTMLElement | null;
            strip?.scrollBy({ left: 240, behavior: 'smooth' });
          }}
        >
          ›
        </button>
      </div>

      <p className="zone-note" data-testid="surface-hint">
        {t(`surface.hint.${tool}`, { max: SURFACE_RULES.maxFillCells.toLocaleString('en-US') })}
      </p>
      <p className="zone-note" data-testid="surface-count">
        {t('surface.count', { count: paintedCells, n: paintedCells })}
      </p>
      <p
        className={liveAllowed === false ? 'terrain-live bad' : liveAllowed ? 'terrain-live ok' : 'terrain-live'}
        data-testid="surface-live"
        aria-live="polite"
      >
        {!armed ? t('surface.pick') : liveLabel || t('surface.note')}
      </p>
    </section>
  );
}
