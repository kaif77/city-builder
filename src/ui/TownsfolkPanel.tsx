import { useTranslation } from 'react-i18next';
import type { ChronicleEntry } from '../engine/chronicle';
import type { Demand, DemandTypeId } from '../engine/buildings';
import {
  EDUCATION_TIERS,
  WEALTH_BANDS,
  demandHint,
  type PopulationReport,
  type WealthBand,
} from '../engine/population';

/**
 * The Townsfolk panel (`population-demand.md` §5): who lives here, who works, what they do and what
 * the city needs next. Every number comes from the one people model (`populationReport`) and the
 * one demand model (`demandFrom`), so the panel can never disagree with the bars or the growth.
 *
 * Ageing, births and deaths are one aggregate mix for now, and the commute is measured in minutes
 * of street; the two notes at the foot say so in plain words.
 */

const WORK_TYPES: readonly DemandTypeId[] = ['shops', 'offices', 'industry'];

interface Props {
  report: PopulationReport;
  demand: Demand;
  /** The city's short history, newest first (P-7.5). Empty until something worth a line happens. */
  chronicle?: ChronicleEntry[];
  onClose: () => void;
}

export function TownsfolkPanel({ report, demand, chronicle = [], onClose }: Props) {
  const { t } = useTranslation();
  // Two of the stored values are themselves locale keys (the stage and the bar), so they are
  // translated here, once, and never saved as English text.
  const chronicleVars = (entry: ChronicleEntry): Record<string, string | number> => {
    const vars = { ...entry.vars };
    if (typeof vars.stage === 'string') vars.stage = t(vars.stage);
    if (typeof vars.what === 'string') vars.what = t(vars.what);
    return vars;
  };
  const hint = demandHint(demand);
  const outOfWork = report.unemployed;

  return (
    <section className="tool-panel townsfolk-panel" data-testid="tool-panel" data-panel="townsfolk">
      <header className="panel-header">
        <h2>{t('townsfolk.title')}</h2>
        <button type="button" onClick={onClose} data-testid="panel-close">
          {t('common.close')}
        </button>
      </header>

      <div className="townsfolk-body">
        <div className="townsfolk-tiles">
          <div className="townsfolk-tile" data-testid="townsfolk-population">
            <span className="townsfolk-tile-label">{t('townsfolk.population')}</span>
            <span className="townsfolk-tile-value">{report.residents}</span>
          </div>
          <div className="townsfolk-tile" data-testid="townsfolk-employed">
            <span className="townsfolk-tile-label">{t('townsfolk.employed')}</span>
            <span className="townsfolk-tile-value good">{report.employed}</span>
          </div>
          <div className={outOfWork > 0 ? 'townsfolk-tile bad' : 'townsfolk-tile'} data-testid="townsfolk-out-of-work">
            <span className="townsfolk-tile-label">{t('townsfolk.outOfWork')}</span>
            <span className="townsfolk-tile-value">{outOfWork}</span>
          </div>
        </div>

        <h3 className="loan-heading">{t('townsfolk.ages')}</h3>
        <div className="townsfolk-rows">
          {(['children', 'adults', 'seniors'] as const).map((group) => (
            <div key={group} className="townsfolk-row" data-testid={`townsfolk-${group}`}>
              <span className="townsfolk-row-name">{t(`townsfolk.${group}`)}</span>
              <span className="townsfolk-row-value">
                {group === 'children' ? report.children : group === 'adults' ? report.adults : report.seniors}
              </span>
            </div>
          ))}
        </div>

        <h3 className="loan-heading">{t('townsfolk.jobs')}</h3>
        <div className="townsfolk-rows">
          <div className="townsfolk-row" data-testid="townsfolk-jobs">
            <span className="townsfolk-row-name">{t('townsfolk.jobsFilled')}</span>
            <span className="townsfolk-row-value" data-testid="townsfolk-jobs-value">
              {t('townsfolk.jobsValue', { filled: report.jobs.filled, total: report.jobs.total })}
            </span>
          </div>
          <div className="townsfolk-row" data-testid="townsfolk-commute">
            <span className="townsfolk-row-name">{t('townsfolk.commute')}</span>
            <span className="townsfolk-row-value" data-testid="townsfolk-commute-value">
              {report.employed > 0
                ? t('townsfolk.commuteValue', { minutes: report.commuteMinutes })
                : t('townsfolk.commuteNone')}
            </span>
          </div>
          {WORK_TYPES.map((type) => (
            <div key={type} className="townsfolk-row" data-testid={`townsfolk-work-${type}`}>
              <span className="townsfolk-row-name">{t(`demand.type.${type}`)}</span>
              <span className="townsfolk-row-value">
                {t('townsfolk.jobsValue', {
                  filled: report.filledByType[type],
                  total: report.slotsByType[type],
                })}
              </span>
            </div>
          ))}
        </div>

        <h3 className="loan-heading">{t('townsfolk.schooling')}</h3>
        <div className="townsfolk-rows">
          {EDUCATION_TIERS.map((tier) => (
            <div key={tier} className="townsfolk-row" data-testid={`townsfolk-education-${tier}`}>
              <span className="townsfolk-row-name">{t(`townsfolk.tier.${tier}`)}</span>
              <span className="townsfolk-row-value">{report.schooling[tier]}</span>
            </div>
          ))}
        </div>

        <h3 className="loan-heading">{t('townsfolk.wealth')}</h3>
        <div className="townsfolk-rows">
          {WEALTH_BANDS.map((band: WealthBand) => (
            <div key={band} className="townsfolk-row" data-testid={`townsfolk-wealth-${band}`}>
              <span className="townsfolk-row-name">{t(`townsfolk.band.${band}`)}</span>
              <span className="townsfolk-row-value">{report.wealth[band]}</span>
            </div>
          ))}
        </div>

        <div className="townsfolk-hint" data-testid="townsfolk-hint">
          <span className="townsfolk-hint-label">{t('townsfolk.buildNext')}</span>
          <strong>{hint ? t(`demand.type.${hint}`) : t('townsfolk.buildNone')}</strong>
        </div>

        {/* The city chronicle (P-7.5): the handful of days worth remembering, newest first. */}
        <h3 className="loan-heading">{t('townsfolk.chronicle')}</h3>
        <ol className="chronicle-list" data-testid="chronicle-list">
          {chronicle.length === 0 ? (
            <li className="panel-note" data-testid="chronicle-empty">
              {t('townsfolk.chronicleEmpty')}
            </li>
          ) : (
            chronicle.map((entry) => (
              <li key={`${entry.day}-${entry.textKey}-${entry.kind}`} data-testid="chronicle-entry">
                <span className="chronicle-year">{t('hud.year', { year: entry.year })}</span>
                <span>{t(entry.textKey, chronicleVars(entry))}</span>
              </li>
            ))
          )}
        </ol>

        <p className="panel-note" data-testid="townsfolk-commute-note">
          {t('townsfolk.commuteNote', { minutes: report.commuteLimitMinutes })}
        </p>
        <p className="panel-note">{t('townsfolk.ageNote')}</p>
        <p className="panel-note">{t('townsfolk.wealthNote')}</p>
      </div>
    </section>
  );
}
