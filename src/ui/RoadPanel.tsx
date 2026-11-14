import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import balance from '../data/balance.json';
import { ROAD_TABS, ROAD_TYPES, roadUnlocked, type RoadShape, type RoadType } from '../engine/roads';
import type { ModeId } from '../engine/world';
import { RoadGlyph } from './RoadGlyph';

interface Props {
  selected: string;
  armed: boolean;
  mode: ModeId;
  residents: number;
  liveLabel: string;
  liveAllowed: boolean | null;
  /** The drawing shape in use, and a way to step to the next one (the G key does the same). */
  shape: RoadShape;
  onShape: () => void;
  formatMoney: (value: number) => string;
  onPick: (type: RoadType) => void;
  onClose: () => void;
}

export function RoadPanel({ selected, armed, mode, residents, liveLabel, liveAllowed, shape, onShape, formatMoney, onPick, onClose }: Props) {
  const { t } = useTranslation();
  const selectedType = ROAD_TYPES.find((type) => type.id === selected);
  const [tab, setTab] = useState<string>(selectedType?.tab ?? ROAD_TABS[0]);
  const types = ROAD_TYPES.filter((type) => type.tab === tab);

  const [hovered, setHovered] = useState<RoadType | null>(null);
  /** Collapsed panel (this session only): the header, settings row and live line stay, the tiles go. */
  const [collapsed, setCollapsed] = useState(false);
  /** The armed tile was clicked again: say it is already in use instead of doing nothing. */
  const [rePicked, setRePicked] = useState<string | null>(null);
  // The "already in use" hint goes as soon as the tool is used or put away (F-09).
  useEffect(() => {
    if (liveLabel || !armed) setRePicked(null);
  }, [liveLabel, armed]);
  const groups = [...new Set(types.map((type) => type.group ?? ''))];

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
        <h2>{t('bar.roads')}</h2>
        <button
          type="button"
          className="road-collapse"
          data-testid="road-collapse"
          aria-expanded={!collapsed}
          aria-label={collapsed ? t('road.panel.expand') : t('road.panel.collapse')}
          title={collapsed ? t('road.panel.expand') : t('road.panel.collapse')}
          onClick={() => setCollapsed((value) => !value)}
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
        <button type="button" onClick={onClose} data-testid="panel-close">
          {t('common.close')}
        </button>
      </header>

      {collapsed ? null : (
      <div className="terrain-groups road-groups">
        {groups.map((group) => (
          <div className="terrain-group" key={group || 'all'} data-testid={group ? `road-group-${group}` : undefined}>
            {group ? <h3>{t(`road.group.${group}`)}</h3> : null}
            <div className="terrain-tools road-cards">
              {types
                .filter((type) => (type.group ?? '') === group)
                .map((type) => {
                  const unlocked = roadUnlocked(type, mode, residents);
                  const classes = ['terrain-tool', 'road-card'];
                  if (armed && selected === type.id) classes.push('armed');
                  if (!unlocked) classes.push('locked');
                  return (
                    <button
                      key={type.id}
                      type="button"
                      className={classes.join(' ')}
                      aria-pressed={armed && selected === type.id}
                      data-testid={`road-card-${type.id}`}
                      data-locked={!unlocked}
                      title={tooltip(type, unlocked)}
                      onClick={() => {
                        if (armed && selected === type.id) {
                          setRePicked(type.id);
                          return;
                        }
                        setRePicked(null);
                        onPick(type);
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
                      {!unlocked ? <span className="terrain-lock">{t('road.panel.lockedShort', { n: type.unlockResidents })}</span> : null}
                    </button>
                  );
                })}
            </div>
          </div>
        ))}
      </div>
      )}

      {/* Settings row slot: shape buttons + level stepper (step 2.2), surface picker (step 2.5). Hidden while empty. */}
      <div className="terrain-brush road-settings" data-testid="road-settings">
        <button type="button" className="chip" data-testid="road-shape" onClick={onShape} title={String(t('road.panel.shapeKey'))}>
          {t('road.panel.shapeLabel')}: {t(`road.shape.${shape}`)} · G
        </button>
      </div>

      <p
        className={liveState === null ? 'terrain-live' : liveState ? 'terrain-live ok' : 'terrain-live bad'}
        data-testid="road-live"
        aria-live="polite"
      >
        {liveText}
      </p>
    </section>
  );
}
