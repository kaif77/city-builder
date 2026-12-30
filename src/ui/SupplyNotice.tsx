import { useTranslation } from 'react-i18next';
import { useReading } from './messageTiming';
import balance from '../data/balance.json';
import { supplyNumber, type UtilityMeter } from '../engine/supplyInfo';

interface Props {
  meter: UtilityMeter;
  onBuild: () => void;
  onClose: () => void;
  /** False while its reading time stands still: paused, or the mouse is over it. */
  running?: boolean;
}

/** "Power is nearly full: 3.6 of 4 MW." Said before buildings go dark, with a button to the right cards. */
export function SupplyNotice({ meter, onBuild, onClose, running = true }: Props) {
  const { t } = useTranslation();
  useReading(meter.kind, balance.game.nowOpenSeconds, running, onClose);
  const over = meter.used > meter.made;
  const text = meter.weather ? (over ? 'weatherNow' : 'weather') : over ? 'full' : 'near';
  return (
    <div className="now-open supply-notice" data-testid="supply-notice" data-kind={meter.kind} role="status">
      <span>
        {t(`supply.notice.${text}`, {
          used: supplyNumber(meter.used),
          made: supplyNumber(meter.made),
          worst: supplyNumber(meter.worst),
          name: t(`supply.kind.${meter.kind}`),
          amount: t(`supply.amount.${meter.kind}`, { used: supplyNumber(meter.used), made: supplyNumber(meter.made) }),
        })}
      </span>
      <button type="button" className="toast-action" data-testid="supply-notice-build" onClick={onBuild}>
        {t(`supply.add.${meter.kind}`)}
      </button>
      <button type="button" className="toast-action" data-testid="supply-notice-close" aria-label={t('common.close')} onClick={onClose}>
        ×
      </button>
    </div>
  );
}
