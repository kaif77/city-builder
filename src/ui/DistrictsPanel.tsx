import { neighbourhoods } from '../engine/neighbourhoods';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FoldButton } from './FoldButton';
import { usePanelFold } from './panelFold';
import {
  DISTRICT_RULES,
  districtCellCount,
  districtJobs,
  districtPopulation,
  effectiveTaxRate,
  rebuildNowCost,
  TAX_ZONE_IDS,
  type DistrictRecord,
  type TaxZoneId,
} from '../engine/districts';
import { POLICY_LIST, policyEffectVars, type PolicyResult } from '../engine/policies';
import { STYLES, styleUnlocked, type StyleContext } from '../engine/styles';
import { bindingForAction } from './hotkeys';
import type { TerrainWorld } from '../engine/world';

interface Props {
  world: TerrainWorld;
  selectedId: number | null;
  brushSize: number;
  styleContext: StyleContext;
  /** True while the district brush is in hand. */
  armed: boolean;
  liveLabel: string;
  liveAllowed: boolean | null;
  formatMoney: (value: number) => string;
  onSelect: (id: number | null) => void;
  onNew: (name: string) => PolicyResult | void;
  onRename: (id: number, name: string) => void;
  onColor: (id: number, color: string) => void;
  onStyle: (id: number, styleId: string) => void;
  onTax: (id: number, zone: TaxZoneId, points: number) => void;
  onPolicy: (id: number, policyId: string) => void;
  onPauseGrowth: (id: number, paused: boolean) => void;
  onHeritage: (id: number) => void;
  onRevokeHeritage: (id: number) => void;
  onRebuild: (id: number) => void;
  onDelete: (id: number) => void;
  onBrush: (size: number) => void;
  onArm: () => void;
  onClose: () => void;
}

const ZONE_LABEL: Record<TaxZoneId, string> = {
  homes: 'zone.type.homes',
  shops: 'zone.type.shops',
  offices: 'zone.type.offices',
  industry: 'zone.type.industry',
};

/**
 * The Districts panel (Phase 13, P-13.1 and P-13.2).
 *
 * Three parts, top to bottom: the style pens, the district list and the card for the district the
 * player picked. Every number it shows comes from the engine's own functions — `effectiveTaxRate`,
 * `rebuildNowCost`, `districtPopulation` — so a panel can never promise a price the click does not
 * charge (`districts.md` §17).
 */
export function DistrictsPanel({
  world,
  selectedId,
  brushSize,
  styleContext,
  armed,
  liveLabel,
  liveAllowed,
  formatMoney,
  onSelect,
  onNew,
  onRename,
  onColor,
  onStyle,
  onTax,
  onPolicy,
  onPauseGrowth,
  onHeritage,
  onRevokeHeritage,
  onRebuild,
  onDelete,
  onBrush,
  onArm,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const fold = usePanelFold('districts');
  const [draftName, setDraftName] = useState('');
  const [renaming, setRenaming] = useState(false);
  const selected: DistrictRecord | null = selectedId ? (world.districts.find((d) => d.id === selectedId) ?? null) : null;

  const wants = selected ? neighbourhoods(world).get(selected.id) : undefined;
  const districtPolicies = POLICY_LIST.filter((def) => def.scope === 'district');
  const selectedPolicies = selectedId ? (world.economy.policies.districts[String(selectedId)] ?? []) : [];

  return (
    <section className={fold.folded ? 'tool-panel district-panel folded' : 'tool-panel district-panel'} data-testid="tool-panel" data-panel="districts">
      <header className="panel-header">
        <div className="place-title">
          <h2>{t('district.title')}</h2>
          <kbd className="place-hotkey">{(bindingForAction('tools.districts') ?? 'x').toUpperCase()}</kbd>
        </div>
        <div className="place-header-actions">
          <FoldButton folded={fold.folded} toggle={fold.toggle} />
          <button type="button" className="place-icon-button" data-testid="panel-close" aria-label={t('common.close')} onClick={onClose}>
            ×
          </button>
        </div>
      </header>

      <div className="district-styles" role="group" aria-label={t('district.stylesTitle')}>
        {STYLES.map((style) => {
          const unlocked = styleUnlocked(style, styleContext);
          const active = selected ? selected.styleId === style.id : false;
          return (
            <button
              key={style.id}
              type="button"
              className={active ? 'chip active' : 'chip'}
              data-testid={`district-style-${style.id}`}
              data-locked={!unlocked}
              disabled={!unlocked}
              title={unlocked ? t(style.descKey) : t('msg.lock.style', { n: style.unlockResidents })}
              onClick={() => {
                if (selected) onStyle(selected.id, style.id);
              }}
            >
              <span className="district-swatch" aria-hidden="true" style={{ background: style.palette.accent }} />
              {t(style.nameKey)}
              {!unlocked ? <span className="zone-lock">{t('msg.lock.style', { n: style.unlockResidents })}</span> : null}
            </button>
          );
        })}
      </div>
      <p className="zone-note">{t('district.styleHint')}</p>

      <div className="brush-row" role="group" aria-label={t('district.brush')}>
        {DISTRICT_RULES.brushSizes.map((size) => (
          <button
            key={size}
            type="button"
            className={brushSize === size ? 'chip active' : 'chip'}
            aria-pressed={brushSize === size}
            data-testid={`district-brush-${size}`}
            onClick={() => onBrush(size)}
          >
            {t('district.brushSize', { n: size })}
          </button>
        ))}
        <button type="button" className={armed ? 'chip active' : 'chip'} aria-pressed={armed} data-testid="district-arm" onClick={onArm}>
          {t('district.hint')}
        </button>
      </div>

      <div className="district-list" data-testid="district-list">
        <h3>{t('district.list')}</h3>
        <button
          type="button"
          className={selectedId === null ? 'chip active' : 'chip'}
          data-testid="district-city"
          onClick={() => onSelect(null)}
        >
          {t('district.city')}
        </button>
        {world.districts.length === 0 ? <p className="zone-note">{t('district.empty')}</p> : null}
        {world.districts.map((district) => (
          <button
            key={district.id}
            type="button"
            className={selectedId === district.id ? 'chip active' : 'chip'}
            data-testid={`district-row-${district.id}`}
            onClick={() => onSelect(district.id)}
          >
            <span className="district-swatch" aria-hidden="true" style={{ background: district.color }} />
            {district.name}
            {district.heritage ? <span aria-hidden="true"> ★</span> : null}
            {district.pauseGrowth ? <span title={t('district.growthPaused')}> ⏸</span> : null}
            <span className="district-row-count"> {districtPopulation(world, district.id)}</span>
          </button>
        ))}
      </div>

      {selected ? (
        <div className="district-card" data-testid="district-card">
          {renaming ? (
            <form
              className="district-name-row"
              onSubmit={(event) => {
                event.preventDefault();
                onRename(selected.id, draftName);
                setRenaming(false);
              }}
            >
              <input
                className="district-input"
                data-testid="district-rename-input"
                value={draftName}
                maxLength={DISTRICT_RULES.nameMaxChars}
                onChange={(event) => setDraftName(event.target.value)}
                aria-label={t('district.name')}
              />
              <button type="submit" className="chip" data-testid="district-rename-save">
                {t('district.rename')}
              </button>
            </form>
          ) : (
            <button
              type="button"
              className="district-name-button"
              data-testid="district-rename-open"
              onClick={() => {
                setDraftName(selected.name);
                setRenaming(true);
              }}
            >
              {selected.name}
            </button>
          )}

          <p className="zone-note">
            {t('district.cells', { n: districtCellCount(world, selected.id) })} ·{' '}
            {t('district.population', { n: districtPopulation(world, selected.id) })} ·{' '}
            {t('district.jobs', { n: districtJobs(world, selected.id) })}
          </p>

          {wants ? (
            <p className="zone-note" data-testid="district-wants" data-kind={wants.kind}>
              {t(`district.kind.${wants.kind}`)} {wants.wishes.map((wish) => `${wish.met ? '✓' : '✗'} ${t(`district.wish.${wish.id}.${wish.met ? 'yes' : 'no'}`)}`).join(' ')}{' '}
              {wants.points !== 0 ? t('district.mood', { points: wants.points > 0 ? `+${wants.points}` : `−${-wants.points}` }) : null}
            </p>
          ) : null}
          <div className="brush-row" role="group" aria-label={t('district.color')}>
            {DISTRICT_RULES.palette.map((color) => (
              <button
                key={color}
                type="button"
                className={selected.color === color ? 'district-color active' : 'district-color'}
                style={{ background: color }}
                data-testid={`district-color-${color.slice(1)}`}
                aria-label={color}
                aria-pressed={selected.color === color}
                onClick={() => onColor(selected.id, color)}
              />
            ))}
          </div>

          <h3>{t('district.growth')}</h3>
          <button
            type="button"
            className={selected.pauseGrowth ? 'chip active' : 'chip'}
            aria-pressed={selected.pauseGrowth === true}
            data-testid="district-pause-growth"
            onClick={() => onPauseGrowth(selected.id, !selected.pauseGrowth)}
          >
            {t(selected.pauseGrowth ? 'district.growthResume' : 'district.growthPause')}
          </button>
          <p className="zone-note" data-testid="district-growth-state">
            {t(selected.pauseGrowth ? 'district.growthPausedNote' : 'district.growthNote')}
          </p>

          <h3>{t('district.taxes')}</h3>
          <p className="zone-note">{t('district.taxHint')}</p>
          {TAX_ZONE_IDS.map((zone) => {
            const override = selected.taxOverrides[zone] ?? 0;
            const rate = effectiveTaxRate(world, zone, selected.id);
            return (
              <div className="district-tax-row" key={zone} data-testid={`district-tax-${zone}`}>
                <span>{t(ZONE_LABEL[zone])}</span>
                <button
                  type="button"
                  className="step"
                  data-testid={`district-tax-${zone}-down`}
                  aria-label={`${t(ZONE_LABEL[zone])} −1`}
                  disabled={override <= -DISTRICT_RULES.taxRangePoints}
                  onClick={() => onTax(selected.id, zone, override - 1)}
                >
                  −
                </button>
                <span data-testid={`district-tax-${zone}-value`}>
                  {override > 0 ? `+${override}` : override} · {rate.toFixed(1)}%
                </span>
                <button
                  type="button"
                  className="step"
                  data-testid={`district-tax-${zone}-up`}
                  aria-label={`${t(ZONE_LABEL[zone])} +1`}
                  disabled={override >= DISTRICT_RULES.taxRangePoints}
                  onClick={() => onTax(selected.id, zone, override + 1)}
                >
                  +
                </button>
              </div>
            );
          })}

          <h3>{t('district.policies')}</h3>
          {districtPolicies.map((def) => {
            const on = selectedPolicies.includes(def.id);
            return (
              <button
                key={def.id}
                type="button"
                title={t(`policy.${def.id}.effect`, policyEffectVars(def))}
                className={on ? 'chip active' : 'chip'}
                data-testid={`district-policy-${def.id}`}
                data-locked={!def.built}
                disabled={!def.built}
                aria-pressed={on}
                onClick={() => onPolicy(selected.id, def.id)}
              >
                {t(def.nameKey)}
                {!def.built ? <span className="zone-lock">{t(def.laterKey ?? 'msg.policies.later')}</span> : null}
              </button>
            );
          })}

          <h3>{t('district.heritage')}</h3>
          <p className="zone-note">{t('district.heritageNote')}</p>
          <div className="brush-row">
            {selected.heritage ? (
              <button type="button" className="chip" data-testid="district-heritage-revoke" onClick={() => onRevokeHeritage(selected.id)}>
                {t('district.revokeHeritage')}
              </button>
            ) : (
              <button type="button" className="chip" data-testid="district-heritage-make" onClick={() => onHeritage(selected.id)}>
                {t('district.makeHeritage')}
              </button>
            )}
            <span className="zone-note" data-testid="district-heritage-state">
              {selected.heritage ? '★' : '–'}
            </span>
          </div>

          <h3>{t('district.rebuild')}</h3>
          <p className="zone-note">{t('district.rebuildNote')}</p>
          <button type="button" className="chip" data-testid="district-rebuild" onClick={() => onRebuild(selected.id)}>
            {t('district.rebuild')} · {formatMoney(rebuildNowCost(world, selected.id))}
          </button>

          <button type="button" className="chip" data-testid="district-delete" onClick={() => onDelete(selected.id)}>
            {t('district.delete')}
          </button>
        </div>
      ) : (
        <div className="district-card">
          <form
            className="district-name-row"
            onSubmit={(event) => {
              event.preventDefault();
              onNew(draftName);
              setDraftName('');
            }}
          >
            <input
              className="district-input"
              data-testid="district-new-name"
              value={draftName}
              maxLength={DISTRICT_RULES.nameMaxChars}
              placeholder={t('district.namePlaceholder')}
              onChange={(event) => setDraftName(event.target.value)}
              aria-label={t('district.name')}
            />
            <button type="submit" className="chip" data-testid="district-new-save">
              {t('district.newDistrict')}
            </button>
          </form>
          <p className="zone-note">{t('district.cityNote')}</p>
          <p className="zone-note">{t('district.manager')}: {t('district.managerLocked')}</p>
        </div>
      )}

      <p className={liveAllowed === false ? 'terrain-live bad' : liveAllowed ? 'terrain-live ok' : 'terrain-live'} data-testid="district-live" aria-live="polite">
        {liveLabel || t('district.hint')}
      </p>
    </section>
  );
}
