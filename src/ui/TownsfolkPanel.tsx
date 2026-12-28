import { useState } from 'react';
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
import { TOURISM, type TourismReport } from '../engine/tourism';

/**
 * The Townsfolk panel (`population-demand.md` §5): who lives here, who works, what they do and what
 * the city needs next. Every number comes from the one people model (`populationReport`) and the
 * one demand model (`demandFrom`), so the panel can never disagree with the bars or the growth.
 *
 * Phase 15B adds its second tab, **Tourism** (`tourism.md` §5): the attractiveness breakdown, the
 * access, the beds, the day's income and the last days' visitors. Every figure comes from
 * `tourismReport`, the same function the day tick and the treasury use.
 *
 * Ageing, births and deaths are one aggregate mix for now, and the commute is measured in minutes
 * of street; the two notes at the foot say so in plain words.
 */

const WORK_TYPES: readonly DemandTypeId[] = ['shops', 'offices', 'industry'];

type Tab = 'people' | 'tourism';

interface Props {
  report: PopulationReport;
  /** The drive to work with jams, the same number the Traffic layer and approval use. */
  commuteMinutes: number;
  demand: Demand;
  /** The city's short history, newest first (P-7.5). Empty until something worth a line happens. */
  chronicle?: ChronicleEntry[];
  /** Phase 15B: the Tourism tab's numbers. Omitted in a test that only draws the people. */
  tourism?: TourismReport;
  formatMoney?: (value: number) => string;
  onClose: () => void;
}

export function TownsfolkPanel({ report, commuteMinutes, demand, chronicle = [], tourism, formatMoney, onClose }: Props) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('people');
  const money = formatMoney ?? ((value: number) => String(value));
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

      <div className="chip-row townsfolk-tabs" role="tablist" aria-label={t('townsfolk.title')}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'people'}
          className={tab === 'people' ? 'chip active' : 'chip'}
          data-testid="townsfolk-tab-people"
          onClick={() => setTab('people')}
        >
          {t('townsfolk.tabPeople')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'tourism'}
          className={tab === 'tourism' ? 'chip active' : 'chip'}
          data-testid="townsfolk-tab-tourism"
          onClick={() => setTab('tourism')}
          disabled={!tourism}
        >
          {t('townsfolk.tabTourism')}
        </button>
      </div>

      {tab === 'tourism' && tourism ? (
        <TourismTab report={tourism} money={money} />
      ) : (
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
                  ? t('townsfolk.commuteValue', { minutes: commuteMinutes })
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
              <div className="townsfolk-row" key={tier} data-testid={`townsfolk-education-${tier}`}>
                <span className="townsfolk-row-name">{t(`townsfolk.tier.${tier}`)}</span>
                <span className="townsfolk-row-value">{report.schooling[tier]}</span>
              </div>
            ))}
          </div>

          <h3 className="loan-heading">{t('townsfolk.wealth')}</h3>
          <div className="townsfolk-rows">
            {WEALTH_BANDS.map((band: WealthBand) => (
              <div className="townsfolk-row" key={band} data-testid={`townsfolk-wealth-${band}`}>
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
      )}
    </section>
  );
}

/** The Tourism tab (`tourism.md` §5): the score, the access, the beds and the money. */
function TourismTab({ report, money }: { report: TourismReport; money: (value: number) => string }) {
  const { t } = useTranslation();
  const numbers = report.numbers;
  const share = Math.round(TOURISM.incomeCapShare * 100);
  const capToday = !report.sandbox && report.cap > 0 && report.rawIncome > report.cap;

  return (
    <div className="townsfolk-body" data-testid="tourism-tab">
      {!report.enabled ? (
        <p className="panel-note" data-testid="tourism-off">
          {t('tourism.off')}
        </p>
      ) : null}

      <div className="townsfolk-tiles">
        <div className="townsfolk-tile" data-testid="tourism-visitors">
          <span className="townsfolk-tile-label">{t('tourism.visitors')}</span>
          <span className="townsfolk-tile-value">{numbers.visitors}</span>
        </div>
        <div className="townsfolk-tile" data-testid="tourism-beds">
          <span className="townsfolk-tile-label">{t('tourism.beds')}</span>
          <span className="townsfolk-tile-value">{numbers.beds}</span>
        </div>
        <div className="townsfolk-tile" data-testid="tourism-income">
          <span className="townsfolk-tile-label">{t('tourism.income')}</span>
          <span className="townsfolk-tile-value good">{money(report.income)}</span>
        </div>
      </div>

      <h3 className="loan-heading">{t('tourism.attractiveness')}</h3>
      <div className="townsfolk-rows">
        {report.attraction.rows.map((row) => (
          <div className="townsfolk-row" key={row.key} data-testid={`tourism-row-${row.key.split('.').pop()}`}>
            <span className="townsfolk-row-name">{t(row.key)}</span>
            <span className="townsfolk-row-value">
              {row.points > 0 ? `+${row.points}` : String(row.points)}
            </span>
          </div>
        ))}
        <div className="townsfolk-row" data-testid="tourism-row-weather">
          <span className="townsfolk-row-name">{t('tourism.weatherLine')}</span>
          <span className="townsfolk-row-value">{t('tourism.weatherValue', { factor: report.attraction.weather })}</span>
        </div>
        <div className="townsfolk-row" data-testid="tourism-attractiveness">
          <span className="townsfolk-row-name">{t('tourism.total')}</span>
          <span className="townsfolk-row-value">{t('tourism.scoreValue', { n: report.attraction.total })}</span>
        </div>
      </div>

      <h3 className="loan-heading">{t('tourism.access')}</h3>
      <div className="townsfolk-rows">
        {report.access.road === 0 ? (
          <p className="panel-note" data-testid="tourism-no-access">
            {t('tourism.accessNone')}
          </p>
        ) : (
          <>
            <div className="townsfolk-row" data-testid="tourism-access-road">
              <span className="townsfolk-row-name">{t('tourism.accessRoad')}</span>
              <span className="townsfolk-row-value">{t('tourism.accessValue', { factor: report.access.road })}</span>
            </div>
            <div className="townsfolk-row" data-testid="tourism-access-highway">
              <span className="townsfolk-row-name">{t('tourism.accessHighway')}</span>
              <span className="townsfolk-row-value">
                {report.access.highway > 0 ? t('tourism.accessValue', { factor: report.access.highway }) : '—'}
              </span>
            </div>
          </>
        )}
      </div>

      <p className="panel-note" data-testid="tourism-beds-line">
        {t('tourism.bedsValue', { beds: numbers.overnight, visitors: numbers.visitors })}
      </p>
      <p className="panel-note" data-testid="tourism-day-trippers">
        {t('tourism.dayTrippersValue', { n: numbers.dayTrippers, visitors: numbers.visitors })}
      </p>
      {report.sandbox ? (
        <p className="panel-note" data-testid="tourism-sandbox">
          {t('tourism.sandbox')}
        </p>
      ) : (
        <p className="panel-note" data-testid="tourism-cap">
          {t('tourism.cap', { share, amount: money(report.cap) })}
        </p>
      )}
      {capToday ? (
        <p className="panel-note" data-testid="tourism-cap-hit">
          {t('tourism.capHit')}
        </p>
      ) : null}
      {numbers.beds === 0 ? (
        <p className="panel-note" data-testid="tourism-no-hotels">
          {t('tourism.noHotels')} {t('tourism.hotelHint')}
        </p>
      ) : null}
      {report.disasterDaysLeft > 0 ? (
        <p className="panel-note" data-testid="tourism-disaster">
          {t('tourism.disaster', { days: report.disasterDaysLeft })}
        </p>
      ) : null}
      <p className="panel-note" data-testid="tourism-ceiling">
        {t('tourism.ceiling', { n: numbers.ceiling })}
      </p>

      <h3 className="loan-heading">{t('tourism.history')}</h3>
      <ol className="chronicle-list" data-testid="tourism-history">
        {report.history.length === 0 ? (
          <li className="panel-note" data-testid="tourism-history-empty">
            {t('tourism.historyEmpty')}
          </li>
        ) : (
          [...report.history]
            .reverse()
            .map((entry) => (
              <li key={entry.day} data-testid="tourism-history-day">
                {t('tourism.historyDay', {
                  day: entry.day,
                  visitors: entry.visitors,
                  amount: money(entry.income),
                })}
              </li>
            ))
        )}
      </ol>
    </div>
  );
}
