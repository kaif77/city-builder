import { useTranslation } from 'react-i18next';
import { supplyNumber, type UtilityMeter } from '../engine/supplyInfo';
import { UTILITY_MARK } from '../render/utilityIcons';

interface Props {
  meters: UtilityMeter[];
  active: boolean;
  onOpen: () => void;
}

/**
 * Four small meters in the top bar (owner decision 2026-12-28): the share of each utility in use, amber
 * when it is nearly full and red, with a "!", when buildings go without. A click opens the checklist.
 */
export function SupplyMeters({ meters, active, onOpen }: Props) {
  const { t } = useTranslation();
  return (
    <div className="supply-meters" role="group" aria-label={t('supply.title')} data-testid="supply-meters">
      {meters.map((meter) => {
        const name = t(`supply.kind.${meter.kind}`);
        const figures = { name, used: supplyNumber(meter.used), made: supplyNumber(meter.made), worst: supplyNumber(meter.worst), n: meter.missing };
        const hint = String(t(`supply.meter.${meter.missing > 0 ? 'short' : meter.state !== 'near' ? 'ok' : meter.weather ? 'weather' : 'near'}`, figures));
        return (
          <button
            key={meter.kind}
            type="button"
            className={`supply-meter ${meter.state}`}
            data-testid={`supply-meter-${meter.kind}`}
            data-state={meter.state}
            aria-label={hint}
            aria-pressed={active}
            title={hint}
            onClick={onOpen}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path d={UTILITY_MARK[meter.kind].path} fill="currentColor" />
            </svg>
            {meter.state === 'short' ? <span className="supply-meter-flag" aria-hidden="true">!</span> : null}
            <span className="supply-meter-bar" aria-hidden="true">
              <span style={{ width: `${Math.min(100, Math.max(0, meter.percent))}%` }} />
            </span>
          </button>
        );
      })}
    </div>
  );
}
