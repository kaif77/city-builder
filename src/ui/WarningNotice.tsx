import { useTranslation } from 'react-i18next';
import type { CityWarning } from '../engine/cityWarnings';
import { say, showLabel } from './sentence';

interface Props {
  warning: CityWarning;
  step?: number;
  onShow: () => void;
  onFix: () => void;
  onClose: () => void;
}

/** One warning before it hurts: what is wrong, a button to the place, and one to what fixes it. */
export function WarningNotice({ warning, step, onShow, onFix, onClose }: Props) {
  const { t } = useTranslation();
  return (
    <div className="now-open supply-notice" data-testid="city-warning" data-warning={warning.id} role="status">
      <span>{say(t, warning)}</span>
      {warning.spot ? (
        <button type="button" className="toast-action" data-testid="city-warning-show" onClick={onShow}>
          {showLabel(t, warning, step)}
        </button>
      ) : null}
      {warning.fix ? (
        <button type="button" className="toast-action" data-testid="city-warning-fix" onClick={onFix}>
          {t(`warn.fix.${warning.id}`)}
        </button>
      ) : null}
      <button type="button" className="toast-action" data-testid="city-warning-close" aria-label={t('common.close')} onClick={onClose}>
        ×
      </button>
    </div>
  );
}
