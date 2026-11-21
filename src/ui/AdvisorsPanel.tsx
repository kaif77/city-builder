import { useTranslation } from 'react-i18next';
import type { AdvisorReport } from '../engine/advisors';
import { persona } from '../engine/feed';

/**
 * The five advisors (`city-info-feed.md` §2) — Phase 8. Each row is one advisor: who they are, the
 * mood they are in and the one sentence that mood earns, built from the live number in their own
 * domain. Quiet hides the calm ones; the engine decides which rows arrive.
 */

interface Props {
  rows: AdvisorReport[];
  verbosity: string;
  formatMoney: (value: number) => string;
  onClose: () => void;
}

function valueText(row: AdvisorReport, formatMoney: (value: number) => string): string {
  if (row.unit === 'money') return formatMoney(row.value);
  if (row.unit === 'minutes') return `${row.value} min`;
  if (row.unit === 'percent') return `${row.value}%`;
  return String(row.value);
}

export function AdvisorsPanel({ rows, verbosity, formatMoney, onClose }: Props) {
  const { t } = useTranslation();

  return (
    <section className="tool-panel advisors-panel" data-testid="tool-panel" data-panel="advisors">
      <header className="panel-header">
        <h2>{t('advisor.title')}</h2>
        <button type="button" onClick={onClose} data-testid="panel-close">
          {t('common.close')}
        </button>
      </header>
      <p className="panel-note">{t('advisor.subtitle')}</p>

      <div className="advisor-rows">
        {rows.length === 0 ? (
          <p className="panel-note" data-testid="advisors-empty">
            {t('advisor.quietNote')}
          </p>
        ) : (
          rows.map((row) => {
            const person = persona(row.personaId);
            return (
              <div key={row.id} className={`advisor-row ${row.mood}`} data-testid={`advisor-${row.id}`} data-mood={row.mood}>
                <div className="advisor-head">
                  <strong className="advisor-name">{person?.name ?? row.id}</strong>
                  <span className="advisor-role">{t(person?.roleKey ?? 'feed.role.citizen')}</span>
                  <span className={`advisor-mood ${row.mood}`} data-testid={`advisor-mood-${row.id}`}>
                    {t(`advisor.mood.${row.mood}`)}
                  </span>
                </div>
                <p className="advisor-line" data-testid={`advisor-line-${row.id}`}>
                  {t(row.lineKey, row.vars)}
                </p>
                <div className="advisor-value" data-testid={`advisor-value-${row.id}`}>
                  <span>{t(`advisor.value.${row.unit}`)}</span>
                  <strong>{valueText(row, formatMoney)}</strong>
                </div>
              </div>
            );
          })
        )}
      </div>
      {verbosity === 'quiet' ? <p className="panel-note">{t('advisor.quietNote')}</p> : null}
    </section>
  );
}
