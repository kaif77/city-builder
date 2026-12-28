import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FoldButton } from './FoldButton';
import { usePanelFold } from './panelFold';
import { BRUSH_SIZES, TERRAIN_TOOLS, toolUnlocked, type TerrainToolDef } from '../engine/terrainTools';
import { TERRAIN, type ModeId } from '../engine/world';
import { bindingForAction } from './hotkeys';

export interface BrushState {
  brushKey: string;
  strength: number;
  soft: boolean;
  width: number;
}

interface Props {
  armedTool: string | null;
  brush: BrushState;
  mode: ModeId;
  residents: number;
  /** Everything the city has unlocked (P-7.4): an unlock is never taken back. */
  unlocked?: string[];
  elevation: boolean;
  liveLabel: string;
  liveAllowed: boolean | null;
  targetHeight: number | null;
  onArm: (tool: TerrainToolDef) => void;
  onBrush: (change: Partial<BrushState>) => void;
  onToggleElevation: () => void;
  onClearTarget: () => void;
  onClose: () => void;
}

const GROUPS: Array<TerrainToolDef['group']> = ['land', 'water', 'landforms'];

/** Glyphs drawn from plain shapes (our own), so every tool has a recognisable mark. */
const GLYPH: Record<string, string> = {
  raise: '▲',
  lower: '▼',
  level: '▬',
  smooth: '≈',
  slope: '◢',
  'flat-lot': '▭',
  pond: '◍',
  lake: '◉',
  canal: '║',
  'fill-water': '◌',
  beach: '◠',
  hill: '⌒',
  mountain: '⋀',
  erosion: '∴',
};

export function TerrainPanel({
  armedTool,
  brush,
  mode,
  residents,
  unlocked,
  elevation,
  liveLabel,
  liveAllowed,
  targetHeight,
  onArm,
  onBrush,
  onToggleElevation,
  onClearTarget,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const fold = usePanelFold('terrain');
  const [helpOpen, setHelpOpen] = useState(false);
  const armed = TERRAIN_TOOLS.find((tool) => tool.id === armedTool);
  const showBrush = !armed || armed.shape === 'brush';

  return (
    <section className={fold.folded ? 'tool-panel terrain-panel folded' : 'tool-panel terrain-panel'} data-testid="tool-panel" data-panel="terrain">
      <header className="panel-header">
        <div className="place-title">
          <h2>{t('bar.terrain')}</h2>
          <kbd className="place-hotkey">{bindingForAction('tools.terrain') ?? ''}</kbd>
        </div>
        <button
          type="button"
          className={elevation ? 'chip active' : 'chip'}
          aria-pressed={elevation}
          onClick={onToggleElevation}
          data-testid="elevation-toggle"
          title={t('terrain.elevationKey')}
        >
          {t('terrain.elevation')}
        </button>
        <div className="place-header-actions">
          <FoldButton folded={fold.folded} toggle={fold.toggle} />
          <button
            type="button"
            className="place-icon-button"
            data-testid="terrain-help-toggle"
            aria-expanded={helpOpen}
            aria-controls="terrain-help"
            aria-label={t('terrain.help')}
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
      <div className="terrain-groups">
        {GROUPS.map((group) => (
          <div className="terrain-group" key={group}>
            <h3>{t(`terrain.group.${group}`)}</h3>
            <div className="terrain-tools">
              {TERRAIN_TOOLS.filter((tool) => tool.group === group).map((tool) => {
                const open = toolUnlocked(tool, mode, residents, unlocked);
                const classes = ['terrain-tool'];
                if (armedTool === tool.id) classes.push('armed');
                if (!open) classes.push('locked');
                return (
                  <button
                    key={tool.id}
                    type="button"
                    className={classes.join(' ')}
                    aria-pressed={armedTool === tool.id}
                    data-testid={`terrain-tool-${tool.id}`}
                    data-locked={!open}
                    title={open ? t(tool.labelKey) : t('msg.lock.population', { n: TERRAIN.unlock.hillMountainResidents })}
                    onClick={() => onArm(tool)}
                  >
                    <span className="terrain-glyph" aria-hidden="true">
                      {GLYPH[tool.id]}
                    </span>
                    <span className="terrain-name">{t(tool.labelKey)}</span>
                    {!open ? (
                      <span className="terrain-lock">
                        {t('terrain.lockedShort', { n: TERRAIN.unlock.hillMountainResidents })}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="terrain-brush">
        {showBrush ? (
          <>
            <div className="brush-row" role="group" aria-label={t('terrain.brush.size')}>
              <span className="brush-label">{t('terrain.brush.size')}</span>
              {BRUSH_SIZES.map((size) => (
                <button
                  key={size.key}
                  type="button"
                  className={brush.brushKey === size.key ? 'chip active' : 'chip'}
                  aria-pressed={brush.brushKey === size.key}
                  data-testid={`brush-${size.key}`}
                  onClick={() => onBrush({ brushKey: size.key })}
                >
                  {t('terrain.brush.sizeOption', { key: size.key, meters: size.meters })}
                </button>
              ))}
            </div>
            <label className="brush-row">
              <span className="brush-label">{t('terrain.brush.strength')}</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={brush.strength}
                data-testid="brush-strength"
                onChange={(event) => onBrush({ strength: Number(event.target.value) })}
              />
              <span className="brush-value" data-testid="brush-strength-value">
                {t('terrain.brush.percent', { value: brush.strength })}
              </span>
            </label>
            <div className="brush-row" role="group" aria-label={t('terrain.brush.edge')}>
              <span className="brush-label">{t('terrain.brush.edge')}</span>
              <button
                type="button"
                className={brush.soft ? 'chip active' : 'chip'}
                aria-pressed={brush.soft}
                data-testid="brush-soft"
                onClick={() => onBrush({ soft: true })}
              >
                {t('terrain.brush.soft')}
              </button>
              <button
                type="button"
                className={!brush.soft ? 'chip active' : 'chip'}
                aria-pressed={!brush.soft}
                data-testid="brush-hard"
                onClick={() => onBrush({ soft: false })}
              >
                {t('terrain.brush.hard')}
              </button>
            </div>
          </>
        ) : null}
        {armed?.id === 'canal' ? (
          <div className="brush-row" role="group" aria-label={t('terrain.brush.width')}>
            <span className="brush-label">{t('terrain.brush.width')}</span>
            {[1, 2].map((width) => (
              <button
                key={width}
                type="button"
                className={brush.width === width ? 'chip active' : 'chip'}
                aria-pressed={brush.width === width}
                data-testid={`canal-width-${width}`}
                onClick={() => onBrush({ width })}
              >
                {t(width === 1 ? 'terrain.brush.widthOne' : 'terrain.brush.widthTwo')}
              </button>
            ))}
          </div>
        ) : null}
        {armed?.id === 'level' && targetHeight !== null ? (
          <div className="brush-row">
            <span className="brush-label">{t('terrain.levelTarget', { height: targetHeight.toFixed(1) })}</span>
            <button type="button" className="chip" onClick={onClearTarget} data-testid="level-target-clear">
              {t('terrain.levelTargetClear')}
            </button>
          </div>
        ) : null}
      </div>

      <p
        className={liveAllowed === false ? 'terrain-live bad' : liveAllowed ? 'terrain-live ok' : 'terrain-live'}
        data-testid="terrain-live"
        aria-live="polite"
      >
        {armed ? liveLabel || t(`terrain.howTo.${armed.shape}`) : t('terrain.pickTool')}
      </p>
      <div id="terrain-help" className="place-help" data-testid="terrain-help" hidden={!helpOpen}>
        <strong>{t('terrain.help')}</strong>
        <p className="zone-note">{t('terrain.helpText')}</p>
      </div>
    </section>
  );
}
