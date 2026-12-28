import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import balance from '../data/balance.json';
import { supplyNumber, type UtilityMeter } from '../engine/supplyInfo';

interface Props {
  meter: UtilityMeter;
  onBuild: () => void;
  onClose: () => void;
}

/** "Power is nearly full: 3.6 of 4 MW." Said before buildings go dark, with a button to the right cards. */
export function SupplyNotice({ meter, onBuild, onClose }: Props) {
  const { t } = useTranslation();
  // The parent redraws several times a second: the timer must not start again each time.
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const timer = window.setTimeout(() => close.current(), balance.game.nowOpenSeconds * 1000);
    return () => window.clearTimeout(timer);
  }, [meter.kind]);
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
