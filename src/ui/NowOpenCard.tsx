import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import balance from '../data/balance.json';
import type { Gate } from '../engine/progression';

interface Props {
  gates: Gate[];
  onShow: (gate: Gate) => void;
  onClose: () => void;
}

/** "Now open: Townhouses" (improvement plan C8): what the city has just earned, and a button to it. */
export function NowOpenCard({ gates, onShow, onClose }: Props) {
  const { t } = useTranslation();
  // The parent redraws several times a second: the timer must not start again each time.
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const timer = window.setTimeout(() => close.current(), balance.game.nowOpenSeconds * 1000);
    return () => window.clearTimeout(timer);
  }, [gates]);
  const first = gates[0];
  if (!first) return null;
  return (
    <div className="now-open" data-testid="now-open" role="status">
      <span>
        {t(gates.length > 1 ? 'unlock.nowOpenMore' : 'unlock.nowOpen', { name: t(first.nameKey), n: gates.length - 1 })}
      </span>
      <button type="button" className="toast-action" data-testid="now-open-show" onClick={() => onShow(first)}>
        {t('unlock.show')}
      </button>
      <button type="button" className="toast-action" data-testid="now-open-close" aria-label={t('common.close')} onClick={onClose}>
        ×
      </button>
    </div>
  );
}
