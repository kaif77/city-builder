import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ServiceInspection } from '../engine/services';
import { equipCostStep, equipStep } from '../engine/services';
import type { ServiceFix, ServiceReason } from '../engine/whoServed';
import { ServiceReasons } from './ServiceReasons';

interface Props {
  /** One building's numbers, read from the engine (`inspectService`). */
  inspection: ServiceInspection;
  sandbox: boolean;
  formatMoney: (value: number) => string;
  /** The builders' choices, and who built it. */
  extra?: ReactNode;
  onEquip: () => void;
  onSwitch: () => void;
  /** A cemetery can become a memorial park (P-6.8); optional for every other building. */
  onClosePark?: () => void;
  /** The ground's value and band from the land-value grid (P-7.2); null before it is computed. */
  landValue?: number | null;
  landBand?: string | null;
  /** Why it covers nobody, or fewer than it could. */
  reasons?: ServiceReason[];
  onFix?: (fix: ServiceFix) => void;
  onClose: () => void;
}

/**
 * The building inspector (Phase 6, piece P-6.3; `services.md` §5 and §20).
 *
 * It explains one service building: its state and badge, the jobs it wants, who it covers today,
 * its reach (with what parking took from it), its load, its parking, what it cost and costs a day,
 * and its extensions — with the one button that buys the next one and the switch that stops it.
 *
 * Nothing here computes a rule: every figure is handed in by `inspectService`, which reads the same
 * functions the coverage solve uses.
 */
export function InspectorPanel({
  inspection,
  sandbox,
  formatMoney,
  extra = null,
  onEquip,
  onSwitch,
  onClosePark,
  landValue,
  landBand,
  reasons = [],
  onFix,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const stateKey = `service.state.${inspection.blocked === 'ok' ? 'on' : inspection.blocked}`;
  const overloaded = inspection.blocked === 'ok' && inspection.load >= 1;
  const loadPercent = Math.round(inspection.load * 100);
  const reachText =
    inspection.reachMeters !== inspection.baseReachMeters
      ? t('service.inspector.reachCut', { n: inspection.reachMeters, base: inspection.baseReachMeters })
      : t('service.inspector.reach', { n: inspection.reachMeters });
  const parkingText = t('service.inspector.parking', {
    spaces: inspection.parking.spaces,
    needed: inspection.parking.needed,
  });
  const plain = inspection.capacityUnit === 'teams';
  const next = equipStep(inspection.equipLevel + 1);
  const nextCost = equipCostStep(inspection.equipLevel + 1);

  return (
    <section className="tool-panel inspector-panel" data-testid="tool-panel" data-panel="inspector">
      <header className="panel-header">
        <div className="place-title">
          <h2 data-testid="inspector-name">{t(inspection.nameKey)}</h2>
          <span className={`service-badge ${inspection.state}`} data-testid="inspector-state">
            {t(stateKey)}
          </span>
        </div>
        <div className="place-header-actions">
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

      <div className="service-badges" data-testid="inspector-badges">
        {overloaded ? (
          <span className="service-badge overloaded" data-testid="inspector-badge-overloaded">
            {t('service.inspector.badge.overloaded')}
          </span>
        ) : null}
        {!inspection.canEquip && !plain && !inspection.extending ? (
          <span className="service-badge full" data-testid="inspector-badge-full">
            {t('service.inspector.badge.full')}
          </span>
        ) : null}
        {inspection.engines !== null ? (
          <span className="service-badge" data-testid="inspector-engines">
            {t('service.inspector.engines', { n: inspection.engines })}
          </span>
        ) : null}
        {inspection.landValue !== null ? (
          <span className="service-badge" data-testid="inspector-land-value">
            {t('service.inspector.landValue', { n: inspection.landValue })}
          </span>
        ) : null}
        {typeof landValue === 'number' && landBand ? (
          <span className="service-badge" data-testid="inspector-land-band">
            {t('service.inspector.landBand', { value: Math.round(landValue), band: t(`land.band.${landBand}`) })}
          </span>
        ) : null}
      </div>

      <ServiceReasons id={inspection.id} reasons={reasons} onFix={onFix} />

      <dl className="inspector-rows">
        <dt>{t('service.inspector.jobs', { n: inspection.jobs })}</dt>
        <dd data-testid="inspector-served">
          {plain ? t('builders.cardTeams', { n: inspection.capacity }) : t('service.served', { served: inspection.served, capacity: inspection.capacity })}
        </dd>

        {plain ? null : (
          <>
            <dt data-testid="inspector-reach">{reachText}</dt>
            <dd data-testid="inspector-load">{t('service.inspector.load', { percent: loadPercent })}</dd>
          </>
        )}

        <dt>{parkingText}</dt>
        <dd className={inspection.parking.short > 0 ? 'inspector-bad' : 'inspector-ok'} data-testid="inspector-parking">
          {inspection.parking.short > 0
            ? t('service.inspector.parkingShort', {
                n: inspection.parking.short,
                percent: inspection.parkingReachPercent,
              })
            : t('service.inspector.parkingOk')}
        </dd>

        <dt>{t('service.inspector.cost', { cost: formatMoney(inspection.cost) })}</dt>
        <dd>{t('service.inspector.paid', { cost: formatMoney(inspection.paid) })}</dd>

        <dt data-testid="inspector-upkeep">
          {t('service.inspector.upkeep', {
            cost: formatMoney(inspection.upkeep),
            percent: inspection.fundingPercent,
          })}
        </dt>
        <dd data-testid="inspector-equip-level">
          {plain ? null : t('service.inspector.equip', { level: inspection.equipLevel, max: inspection.maxEquip })}
        </dd>

        {inspection.plots ? (
          <>
            <dt data-testid="inspector-plots">
              {t('service.inspector.plots', {
                used: inspection.plots.used,
                capacity: inspection.plots.capacity,
              })}
            </dt>
            <dd data-testid="inspector-park-state">
              {inspection.closedPark ? t('service.inspector.memorialPark') : ''}
            </dd>
          </>
        ) : null}
      </dl>

      {extra}
      <div className="panel-actions">
        <button
          type="button"
          className="chip active"
          data-testid="inspector-equip"
          hidden={plain}
          disabled={!inspection.canEquip}
          onClick={onEquip}
        >
          {inspection.extending
            ? t('msg.builders.extending')
            : !inspection.canEquip
            ? t('msg.services.maxEquip')
            : inspection.nextEquipPrice > 0 && !sandbox
              ? t('service.inspector.equipButton', { cost: formatMoney(inspection.nextEquipPrice) })
              : t('service.inspector.equipFree')}
        </button>
        <button
          type="button"
          className={inspection.switchedOff ? 'chip' : 'chip active'}
          data-testid="inspector-switch"
          disabled={inspection.daysLeft > 0}
          onClick={onSwitch}
        >
          {inspection.switchedOff ? t('service.switchOn') : t('service.switchOff')}
        </button>
        {inspection.plots && !inspection.closedPark && onClosePark ? (
          <button
            type="button"
            className="chip"
            data-testid="inspector-close-park"
            onClick={onClosePark}
          >
            {t('service.closePark')}
          </button>
        ) : null}
      </div>

      {inspection.canEquip ? (
        <p className="panel-note" data-testid="inspector-equip-note">
          {t('service.inspector.equipNote', {
            reach: next.reachPercent,
            capacity: next.capacityPercent,
            upkeep: nextCost.upkeepPercent,
          })}
        </p>
      ) : null}
    </section>
  );
}
