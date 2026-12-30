import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import balance from '../data/balance.json';
import {
  ROAD_PROFILES,
  ROAD_RULES,
  ROAD_SHAPES,
  ROAD_TABS,
  ROAD_TYPES,
  roadUnlocked,
  type RoadProfile,
  type RoadShape,
  type RoadSide,
  type RoadType,
} from '../engine/roads';
import type { ModeId } from '../engine/world';
import { rememberedFold, rememberFold, useUnfoldCall } from './panelFold';
import { SURFACES } from '../render/roadLook';
import { bindingForAction } from './hotkeys';
import { RoadGlyph } from './RoadGlyph';

interface Props {
  selected: string;
  armed: boolean;
  mode: ModeId;
  residents: number;
  /** Everything the city has unlocked (P-7.4): an unlock is never taken back. */
  unlocked?: string[];
  liveLabel: string;
  liveAllowed: boolean | null;
  /** The roundabout tool (F-2.3): armed state, cheapest price and the cheapest size's lock. */
  roundaboutArmed: boolean;
  roundaboutCost: number;
  roundaboutLockedAt: number | null;
  onPickRoundabout: () => void;
  /** Settings row: the drawing shape, the height profile, the level stepper and the sides. */
  shape: RoadShape;
  onShapeSelect: (shape: RoadShape) => void;
  profile: RoadProfile;
  onProfile: (profile: RoadProfile) => void;
  levelOffset: number;
  onLevelStep: (direction: 1 | -1, step: number) => void;
  side: RoadSide;
  onSide: () => void;
  /** The cosmetic surface new roads are drawn in (F-2.5): asphalt, setts, brick, cobbles, gravel, dirt. */
  surface: string;
  onSurface: (id: string) => void;
  formatMoney: (value: number) => string;
  onPick: (type: RoadType) => void;
  onClose: () => void;
}

/**
 * The roundabout's tile icon: a ring with an island, and one road on each side.
 * Our own drawing, made from plain shapes — no lettering and no real-world sign.
 */
function RoundaboutGlyph() {
  return (
    <svg
      className="road-glyph"
      viewBox="0 0 24 16"
      width="28"
      height="16"
      aria-hidden="true"
      data-testid="roundabout-glyph"
    >
      <line x1="0.5" y1="8" x2="4.5" y2="8" stroke="currentColor" strokeWidth="2.2" />
      <line x1="19.5" y1="8" x2="23.5" y2="8" stroke="currentColor" strokeWidth="2.2" />
      <line x1="12" y1="0.5" x2="12" y2="3" stroke="currentColor" strokeWidth="2.2" />
      <line x1="12" y1="13" x2="12" y2="15.5" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="12" cy="8" r="4.8" fill="none" stroke="currentColor" strokeWidth="3" />
      <circle cx="12" cy="8" r="1.5" fill="currentColor" />
    </svg>
  );
}

export function RoadPanel({
  selected,
  armed,
  mode,
  residents,
  unlocked,
  liveLabel,
  liveAllowed,
  roundaboutArmed,
  roundaboutCost,
  roundaboutLockedAt,
  onPickRoundabout,
  shape,
  onShapeSelect,
  profile,
  onProfile,
  levelOffset,
  onLevelStep,
  side,
  onSide,
  surface,
  onSurface,
  formatMoney,
  onPick,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const [helpOpen, setHelpOpen] = useState(false);
  const selectedType = ROAD_TYPES.find((type) => type.id === selected);
  const [tab, setTab] = useState<string>(selectedType?.tab ?? ROAD_TABS[0]);
  const types = ROAD_TYPES.filter((type) => type.tab === tab);

  const [hovered, setHovered] = useState<RoadType | null>(null);
  /** Collapsed panel (remembered until the page is closed): the header, settings row and live line stay, the tiles go. */
  const [collapsed, setCollapsed] = useState(() => rememberedFold('roads'));
  const unfold = useCallback(() => setCollapsed(false), []);
  useUnfoldCall('roads', unfold);
  /** The armed tile was clicked again: say it is already in use instead of doing nothing. */
  const [rePicked, setRePicked] = useState<string | null>(null);
  // The "already in use" hint goes as soon as the tool is used or put away (F-09).
  useEffect(() => {
    if (liveLabel || !armed) setRePicked(null);
  }, [liveLabel, armed]);
  // A narrow screen: this panel would cover the whole map, and the roundabout is picked ON the map
  // (found by playing F-2.3 at 375 px). Fold the types away as soon as the tool is armed; the
  // header, settings row and live line stay, and the chevron opens it again.
  useEffect(() => {
    if (!roundaboutArmed) return;
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const narrow = window.matchMedia('(max-width: 700px)');
    if (narrow.matches) {
      setCollapsed(true);
      return;
    }
    // A window narrowed while the tool is already armed (or a phone turned upright) folds it too.
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setCollapsed(true);
    };
    narrow.addEventListener('change', onChange);
    return () => narrow.removeEventListener('change', onChange);
  }, [roundaboutArmed]);
  const groups = [...new Set(types.map((type) => type.group ?? ''))];
  /** A click on the stepper: 5.4 m, Shift 1 m, Alt+Shift 0.5 m — the same steps the keys use. */
  const levelStep = (event: { shiftKey: boolean; altKey: boolean }) =>
    event.altKey && event.shiftKey
      ? ROAD_RULES.profile.superFineStepMeters
      : event.shiftKey
        ? ROAD_RULES.profile.fineStepMeters
        : ROAD_RULES.profile.levelStepMeters;

  const lanes = (type: RoadType) =>
    type.lanes === 0
      ? t('road.panel.noCars')
      : `${t('road.panel.lanes', { count: type.lanes })}${type.oneWay ? ` · ${t('road.panel.oneWay')}` : ''}`;
  const money = (value: number) => formatMoney(value);
  const upkeep = (type: RoadType) => `${balance.game.currencySymbol} ${type.upkeepPerTile.toFixed(1)}`;
  /** The five numbers a player compares, in one fixed order (tooltip and live strip). */
  const numbers = (type: RoadType) =>
    [
      lanes(type),
      t('road.panel.speed', { speed: type.speedKmh }),
      t('road.panel.capacity', { n: type.capacity }),
      t('road.panel.cost', { cost: money(type.costPerTile) }),
      t('road.panel.upkeep', { cost: upkeep(type) }),
    ].join(' · ');
  const tooltip = (type: RoadType, unlocked: boolean) =>
    [
      unlocked ? t(type.nameKey) : t('road.panel.locked', { n: type.unlockResidents }),
      ...(unlocked ? [] : [t(type.nameKey)]),
      numbers(type),
      ...(mode === 'sandbox' ? [t('road.panel.freeTip')] : []),
    ].join('\n');
  const armedType = armed ? selectedType : undefined;
  const shown = hovered ?? (armedType && !liveLabel ? armedType : null);
  const hintText = armed && rePicked === selected ? String(t('road.panel.alreadyArmed')) : null;
  let liveText: string;
  let liveState: boolean | null = null;
  if (armed && liveLabel) {
    // What the map says about the tile under the pointer (or the road being drawn) wins.
    liveText = liveLabel;
    liveState = liveAllowed;
  } else if (hintText) {
    liveText = hintText;
  } else if (shown) {
    liveText = `${t(shown.nameKey)} · ${numbers(shown)}`;
  } else {
    liveText = armed ? t('road.panel.hint') : t('road.panel.pickHint');
  }

  return (
    <section className="tool-panel terrain-panel road-panel" data-testid="tool-panel" data-panel="roads">
      <header className="panel-header">
        <div className="place-title">
          <h2>{t('bar.roads')}</h2>
          <kbd className="place-hotkey">{bindingForAction('tools.roads') ?? ''}</kbd>
        </div>
        <button
          type="button"
          className="road-collapse"
          data-testid="road-collapse"
          aria-expanded={!collapsed}
          aria-label={collapsed ? t('road.panel.expand') : t('road.panel.collapse')}
          title={collapsed ? t('road.panel.expand') : t('road.panel.collapse')}
          onClick={() => {
            rememberFold('roads', !collapsed);
            setCollapsed(!collapsed);
          }}
        >
          {collapsed ? '▸' : '▾'}
        </button>
        {collapsed ? null : (
          <div className="road-tabs" role="tablist">
            {ROAD_TABS.map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                className={tab === id ? 'chip active' : 'chip'}
                aria-selected={tab === id}
                data-testid={`road-tab-${id}`}
                onClick={() => setTab(id)}
              >
                {t(`road.tab.${id}`)}
              </button>
            ))}
          </div>
        )}
        <div className="place-header-actions">
          <button
            type="button"
            className="place-icon-button"
            data-testid="road-help-toggle"
            aria-expanded={helpOpen}
            aria-controls="road-help"
            aria-label={t('road.help')}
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

      {collapsed ? null : (
      <>
      <div className="terrain-groups road-groups">
        {groups.map((group) => (
          <div className="terrain-group" key={group || 'all'} data-testid={group ? `road-group-${group}` : undefined}>
            {group ? <h3>{t(`road.group.${group}`)}</h3> : null}
            <div className="terrain-tools road-cards">
              {types
                .filter((type) => (type.group ?? '') === group)
                .map((type) => {
                  const open = roadUnlocked(type, mode, residents, unlocked);
                  const classes = ['terrain-tool', 'road-card'];
                  if (armed && selected === type.id) classes.push('armed');
                  if (!open) classes.push('locked');
                  return (
                    <button
                      key={type.id}
                      type="button"
                      className={classes.join(' ')}
                      aria-pressed={armed && selected === type.id}
                      data-testid={`road-card-${type.id}`}
                      data-locked={!open}
                      title={tooltip(type, open)}
                      onClick={() => {
                        if (armed && selected === type.id) setRePicked(type.id);
                        else {
                          setRePicked(null);
                          onPick(type);
                        }
                        // On a small screen the open panel hides the ground you are about to draw on,
                        // so it folds away once a road is chosen; the chevron opens it again.
                        // The road already in hand was only asked about, so on a laptop the panel stays; a phone needs its map.
                        const small = armed && selected === type.id ? '(max-width: 700px)' : '(max-width: 700px), (max-height: 800px)';
                        if (typeof window !== 'undefined' && window.matchMedia?.(small).matches) setCollapsed(true);
                      }}
                      onPointerEnter={() => setHovered(type)}
                      onPointerLeave={() => setHovered(null)}
                      onFocus={() => setHovered(type)}
                      onBlur={() => setHovered(null)}
                    >
                      <RoadGlyph type={type} />
                      <span className="terrain-name">{t(`road.short.${type.id}`)}</span>
                      <span className="road-tile-price">{t('road.tile.price', { cost: money(type.costPerTile) })}</span>
                      {mode === 'sandbox' ? <span className="road-free-tag">{t('road.panel.freeShort')}</span> : null}
                      {!open ? <span className="terrain-lock">{t('road.panel.lockedShort', { n: type.unlockResidents })}</span> : null}
                    </button>
                  );
                })}
            </div>
          </div>
        ))}
      </div>

      {/* The roundabout is a tool, not a road type: it owns a junction instead of drawing a line. */}
      <div className="terrain-groups road-groups" data-testid="road-group-roundabout">
        <div className="terrain-group">
          <h3>{t('road.panel.roundaboutGroup')}</h3>
          <div className="terrain-tools road-cards">
            <button
              type="button"
              className={roundaboutArmed ? 'terrain-tool road-card armed' : 'terrain-tool road-card'}
              aria-pressed={roundaboutArmed}
              data-testid="road-card-roundabout"
              title={String(t('road.panel.roundaboutHint'))}
              onClick={onPickRoundabout}
            >
              <RoundaboutGlyph />
              <span className="terrain-name">{t('road.panel.roundabout')}</span>
              <span className="road-tile-price">
                {t('road.panel.roundaboutFrom', { cost: money(roundaboutCost) })}
              </span>
              {mode === 'sandbox' ? <span className="road-free-tag">{t('road.panel.freeShort')}</span> : null}
              {roundaboutLockedAt !== null ? (
                <span className="terrain-lock">{t('road.panel.lockedShort', { n: roundaboutLockedAt })}</span>
              ) : null}
            </button>
          </div>
        </div>
      </div>
      </>
      )}

      {/* Settings row: the drawing shape, the height profile, the level stepper and the sides.
          The surface picker joins them in step 2.5. */}
      <div className="terrain-brush road-settings" data-testid="road-settings">
        <div className="brush-row" data-testid="road-shape" title={String(t('road.panel.shapeKey'))}>
          <span className="brush-label">{t('road.panel.shapeLabel')}</span>
          {ROAD_SHAPES.map((id) => (
            <button
              key={id}
              type="button"
              className={id === shape ? 'chip active' : 'chip'}
              aria-pressed={id === shape}
              data-testid={`road-shape-${id}`}
              onClick={() => onShapeSelect(id)}
            >
              {t(`road.shape.${id}`)}
            </button>
          ))}
        </div>

        <div className="brush-row" data-testid="road-profile" title={String(t('road.panel.profileKey'))}>
          <span className="brush-label">{t('road.panel.profileLabel')}</span>
          {ROAD_PROFILES.map((id) => (
            <button
              key={id}
              type="button"
              className={id === profile ? 'chip active' : 'chip'}
              aria-pressed={id === profile}
              data-testid={`road-profile-${id}`}
              onClick={() => onProfile(id)}
            >
              {t(`road.profile.${id}`)}
            </button>
          ))}
        </div>

        <div className="brush-row" data-testid="road-level">
          <span className="brush-label">{t('road.panel.levelLabel')}</span>
          <button
            type="button"
            className="chip"
            data-testid="road-level-down"
            disabled={profile !== 'level'}
            title={String(profile === 'level' ? t('road.panel.levelDown') : t('road.panel.levelLocked'))}
            onClick={(event) => onLevelStep(-1, levelStep(event))}
          >
            −
          </button>
          <span className="brush-value" data-testid="road-level-value">
            {t('road.panel.levelValue', { height: `${levelOffset > 0 ? '+' : ''}${levelOffset.toFixed(1)}` })}
          </span>
          <button
            type="button"
            className="chip"
            data-testid="road-level-up"
            disabled={profile !== 'level'}
            title={String(profile === 'level' ? t('road.panel.levelUp') : t('road.panel.levelLocked'))}
            onClick={(event) => onLevelStep(1, levelStep(event))}
          >
            +
          </button>
        </div>

        <div className="brush-row" data-testid="road-sides">
          <span className="brush-label">{t('road.panel.sideLabel')}</span>
          <button type="button" className="chip" data-testid="road-side" title={String(t('road.panel.sideButton'))} onClick={onSide}>
            {t(`road.side.${side}`)}
          </button>
        </div>

        {/* The surface picker (F-2.5): which material a NEW road is drawn in. Cosmetic only —
            the roads spec calls surfaces a look choice, so picking one changes no price. */}
        <div className="brush-row" data-testid="road-surface" title={String(t('road.panel.surfaceTip'))}>
          <span className="brush-label">{t('road.panel.surfaceLabel')}</span>
          {SURFACES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={item.id === surface ? 'chip active' : 'chip'}
              aria-pressed={item.id === surface}
              data-testid={`road-surface-${item.id}`}
              onClick={() => onSurface(item.id)}
            >
              {t(item.nameKey)}
            </button>
          ))}
        </div>
      </div>

      <p
        className={liveState === null ? 'terrain-live' : liveState ? 'terrain-live ok' : 'terrain-live bad'}
        data-testid="road-live"
        aria-live="polite"
      >
        {liveText}
      </p>
      <div id="road-help" className="place-help" data-testid="road-help" hidden={!helpOpen}>
        <strong>{t('road.help')}</strong>
        <p className="zone-note">{t('road.helpText')}</p>
      </div>
    </section>
  );
}
