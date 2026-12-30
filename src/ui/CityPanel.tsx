import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { GraphPoint } from '../engine/graphs';
import type { ChronicleEntry, ChronicleReport } from '../engine/chronicle';

/**
 * The City panel (`city-info-feed.md` §2, §5 and §12) — Phase 8.
 *
 * Three tabs: **Graphs**, the three long-term lines (population, money, approval),
 * and **Chronicle**, the city's eras, its old-timers and the history log; **Album**, the photos of the cat and the goat. Every number comes from
 * `budget.economy.history[]` or from the buildings' own `builtDay`, so nothing here is a second
 * record that can drift from the simulation.
 */

interface Props {
  tab: CityTab;
  onTab: (tab: CityTab) => void;
  /** The photos of the city's animals (cat-and-goat.md). */
  album: ReactNode;
  population: GraphPoint[];
  money: GraphPoint[];
  approval: GraphPoint[];
  chronicle: ChronicleReport;
  formatMoney: (value: number) => string;
  formatNumber: (value: number) => string;
  onClose: () => void;
}

export type CityTab = 'graphs' | 'chronicle' | 'album';

/** One line, drawn in our own colours. A day with no value is left out, never drawn as a zero. */
function LineChart({
  points,
  label,
  format,
  tone,
  testId,
}: {
  points: GraphPoint[];
  label: string;
  format: (value: number) => string;
  tone: 'people' | 'money' | 'mood';
  testId: string;
}) {
  const { t } = useTranslation();
  const width = 300;
  const height = 96;
  const padX = 10;
  const padY = 12;
  if (points.length === 0) return null;
  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = points.length > 1 ? (width - padX * 2) / (points.length - 1) : 0;
  const x = (index: number) => padX + index * step;
  const y = (value: number) => height - padY - ((value - min) / span) * (height - padY * 2);
  const path = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)} ${y(point.value).toFixed(1)}`)
    .join(' ');
  return (
    <svg className={`city-chart ${tone}`} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} data-testid={testId}>
      <line className="chart-base" x1={padX} y1={height - padY} x2={width - padX} y2={height - padY} />
      <path className={`chart-line ${tone}`} d={path} />
      {points.map((point, index) => (
        <circle key={`${point.day}-${index}`} className={`chart-dot ${tone}`} cx={x(index)} cy={y(point.value)} r={1.8}>
          <title>{t('city.graph.day', { day: point.day, value: format(point.value) })}</title>
        </circle>
      ))}
    </svg>
  );
}

type Vars = Record<string, string | number>;

function chronicleVars(entry: ChronicleEntry, t: (key: string) => string): Vars {
  const vars = { ...entry.vars };
  if (typeof vars.stage === 'string') vars.stage = t(vars.stage);
  if (typeof vars.what === 'string') vars.what = t(vars.what);
  return vars;
}

export function CityPanel({ tab, onTab: setTab, album, population, money, approval, chronicle, formatMoney, formatNumber, onClose }: Props) {
  const { t } = useTranslation();

  return (
    <section className="tool-panel city-panel" data-testid="tool-panel" data-panel="city">
      <header className="panel-header">
        <h2>{t('city.title')}</h2>
        <button type="button" onClick={onClose} data-testid="panel-close">
          {t('common.close')}
        </button>
      </header>

      <div className="budget-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'graphs'}
          className={tab === 'graphs' ? 'budget-tab active' : 'budget-tab'}
          data-testid="city-tab-graphs"
          onClick={() => setTab('graphs')}
        >
          {t('city.tab.graphs')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'chronicle'}
          className={tab === 'chronicle' ? 'budget-tab active' : 'budget-tab'}
          data-testid="city-tab-chronicle"
          onClick={() => setTab('chronicle')}
        >
          {t('city.tab.chronicle')}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'album'} className={tab === 'album' ? 'budget-tab active' : 'budget-tab'} data-testid="city-tab-album" onClick={() => setTab('album')}>
          {t('animals.title')}
        </button>
      </div>

      {tab === 'album' ? album : tab === 'graphs' ? (
        <>
          <h3 className="loan-heading">{t('city.graph.population')}</h3>
          {population.length > 0 ? (
            <LineChart
              points={population}
              label={t('city.graph.population')}
              format={formatNumber}
              tone="people"
              testId="graph-population"
            />
          ) : (
            <p className="zone-note" data-testid="graph-population-waiting">
              {t('city.graph.waiting')}
            </p>
          )}

          <h3 className="loan-heading">{t('city.graph.money')}</h3>
          {money.length > 0 ? (
            <LineChart points={money} label={t('city.graph.money')} format={formatMoney} tone="money" testId="graph-money" />
          ) : (
            <p className="zone-note" data-testid="graph-money-waiting">
              {t('city.graph.waiting')}
            </p>
          )}

          <h3 className="loan-heading">{t('city.graph.approval')}</h3>
          {approval.length > 0 ? (
            <LineChart
              points={approval}
              label={t('city.graph.approval')}
              format={(value) => t('hud.approvalValue', { value })}
              tone="mood"
              testId="graph-approval"
            />
          ) : (
            <p className="zone-note" data-testid="graph-approval-waiting">
              {t('city.graph.approvalWaiting')}
            </p>
          )}

          <p className="panel-note">
            {t('city.graph.days', { n: population.length })} · {t('city.note')}
          </p>
        </>
      ) : (
        <>
          <p className="city-chronicle-years" data-testid="chronicle-years">
            {t('chronicle.foundedYear', { year: chronicle.foundedYear })} · {t('chronicle.nowYear', { year: chronicle.currentYear })}
          </p>

          <h3 className="loan-heading">{t('chronicle.eras')}</h3>
          {chronicle.eras.length === 0 ? (
            <p className="zone-note" data-testid="chronicle-eras-empty">
              {t('chronicle.erasEmpty')}
            </p>
          ) : (
            <ul className="chronicle-era-list" data-testid="chronicle-eras">
              {chronicle.eras.map((era) => (
                <li key={era.year} data-testid="chronicle-era">
                  {t('chronicle.eraRow', { year: era.year, homes: era.homes, people: formatNumber(era.residents) })}
                </li>
              ))}
            </ul>
          )}

          <h3 className="loan-heading">{t('chronicle.oldTimers')}</h3>
          {chronicle.oldTimers.length === 0 ? (
            <p className="zone-note" data-testid="chronicle-oldtimers-empty">
              {t('chronicle.oldTimersEmpty', { years: 20 })}
            </p>
          ) : (
            <ul className="chronicle-era-list" data-testid="chronicle-oldtimers">
              {chronicle.oldTimers.map((entry, index) => (
                <li key={`${entry.nameKey}-${entry.year}-${index}`}>
                  {t('chronicle.oldTimerRow', { name: t(entry.nameKey), year: entry.year, people: entry.residents })}
                </li>
              ))}
            </ul>
          )}

          <h3 className="loan-heading">{t('chronicle.log')}</h3>
          <ol className="chronicle-list" data-testid="chronicle-log">
            {chronicle.entries.length === 0 ? (
              <li className="panel-note" data-testid="chronicle-log-empty">
                {t('townsfolk.chronicleEmpty')}
              </li>
            ) : (
              chronicle.entries.map((entry) => (
                <li key={`${entry.day}-${entry.textKey}-${entry.kind}`} data-testid="chronicle-entry">
                  <span className="chronicle-year">{t('hud.year', { year: entry.year })}</span>
                  <span>{t(entry.textKey, chronicleVars(entry, t))}</span>
                </li>
              ))
            )}
          </ol>
        </>
      )}
    </section>
  );
}
