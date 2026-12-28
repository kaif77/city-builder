import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { InfoTarget } from '../engine/mapTarget';
import { say } from './sentence';

/** The simple card: what this thing is called and what it does. */
export function InfoCard({ target, onClose, action, extra }: { target: InfoTarget; onClose: () => void; action?: { label: string; onClick: () => void } | null; extra?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <section className="tool-panel supply-panel" data-testid="tool-panel" data-panel="info">
      <div data-testid="info-card" data-kind={target.kind}>
        <header className="panel-header">
          <h2 data-testid="info-card-name">{t(target.nameKey)}</h2>
          <button type="button" onClick={onClose} data-testid="panel-close">
            {t('common.close')}
          </button>
        </header>
        <div data-testid="info-card-text">
          {(target.lines ?? [{ key: target.textKey, vars: target.textVars }]).map((line) => (
            <p key={line.key} className="zone-note">
              {say(t, line)}
            </p>
          ))}
        </div>
        {extra}
        {action ? (
          <div className="panel-actions">
            <button type="button" className="primary" data-testid="info-action" onClick={action.onClick}>
              {action.label}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
