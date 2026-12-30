import { useTranslation } from 'react-i18next';
import { useReading } from './messageTiming';
import balance from '../data/balance.json';
import type { Gate } from '../engine/progression';

interface Props {
  gates: Gate[];
  onShow: (gate: Gate) => void;
  onClose: () => void;
  /** False while its reading time stands still: paused, or the mouse is over it. */
  running?: boolean;
}

/** "Now open: Townhouses" (improvement plan C8): what the city has just earned, and a button to it. */
export function NowOpenCard({ gates, onShow, onClose, running = true }: Props) {
  const { t } = useTranslation();
  useReading(gates.map((gate) => gate.nameKey).join(), balance.game.nowOpenSeconds, running, onClose);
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
