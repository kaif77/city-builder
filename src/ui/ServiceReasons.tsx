import { useTranslation } from 'react-i18next';
import type { ServiceFix, ServiceReason } from '../engine/whoServed';
import { say } from './sentence';

interface Props {
  id: string;
  reasons: ServiceReason[];
  onFix?: (fix: ServiceFix) => void;
}

/** Why a service building covers nobody, or fewer than it could, with a button for what mends it. */
export function ServiceReasons({ id, reasons, onFix }: Props) {
  const { t } = useTranslation();
  if (reasons.length === 0) return null;
  return (
    <span className="service-reasons" data-testid={`service-reasons-${id}`}>
      {reasons.map((reason) => (
        <span key={reason.key} className="service-reason">
          {say(t, reason)}{' '}
          {reason.fix && onFix ? (
            <button type="button" className="chip" data-testid={`service-fix-${id}`} onClick={() => onFix(reason.fix!)}>
              {t(`service.fix.${reason.fix}`)}
            </button>
          ) : null}
        </span>
      ))}
    </span>
  );
}
