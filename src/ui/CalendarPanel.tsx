import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { comingUp, dateOf, forecastRows } from '../engine/calendar';
import { seasonForMonth, weatherOf, type WeatherId } from '../engine/weather';
import type { TerrainWorld } from '../engine/world';
import { dateText, say } from './sentence';

/** The calendar (`seasons-weather.md` §22): today, the year, the coming five days and what is on its way. */

const CLOUD = <path d="M7 17a4 4 0 0 1 .4-8 5 5 0 0 1 9.4 1.2A3.5 3.5 0 0 1 16.8 17z" />;
const PICTURE: Record<WeatherId, ReactNode> = {
  clear: (
    <>
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3 7 7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7" />
    </>
  ),
  cloudy: CLOUD,
  rain: (
    <>
      <g transform="translate(0 -3)">{CLOUD}</g>
      <path d="m8 17-1 3.5M12.5 17l-1 3.5M17 17l-1 3.5" />
    </>
  ),
  snow: (
    <>
      <g transform="translate(0 -3)">{CLOUD}</g>
      <path d="M8 17.5v3M6.5 19h3M15.5 17.5v3M14 19h3" />
    </>
  ),
  fog: <path d="M4 7h13M7 11h13M4 15h12M8 19h11" />,
  storm: (
    <>
      <g transform="translate(0 -3)">{CLOUD}</g>
      <path d="m13 14.5-3 4h3.5l-2 3.5" />
    </>
  ),
};

/** Our own small drawing of one kind of weather. */
export function WeatherPicture({ state }: { state: WeatherId }) {
  return (
    <svg className={`weather-picture ${state}`} viewBox="0 0 24 24" aria-hidden="true">
      {PICTURE[state]}
    </svg>
  );
}

interface Props {
  world: TerrainWorld;
  day: number;
  onClose: () => void;
}

export function CalendarPanel({ world, day, onClose }: Props) {
  const { t } = useTranslation();
  const today = dateOf(world, day);
  const rows = forecastRows(world, day);
  const coming = comingUp(world, day);
  const weather = weatherOf(world, day);
  return (
    <section className="tool-panel calendar-panel" data-testid="tool-panel" data-panel="calendar">
      <header className="panel-header">
        <h2 data-testid="calendar-today">{t('calendar.today', { date: dateText(t, today), year: today.year, season: t(`calendar.season.${today.season}`) })}</h2>
        <button type="button" onClick={onClose} data-testid="panel-close">
          {t('common.close')}
        </button>
      </header>
      <p className="panel-note">
        {t('calendar.dayOfCity', { day })} · {t('calendar.now', { weather: t(`weather.state.${weather.state}`) })}
      </p>

      <ol className="calendar-year" aria-label={t('calendar.year')}>
        {Array.from({ length: 12 }, (_, index) => {
          const month = index + 1;
          return (
            <li
              key={month}
              className={`calendar-month ${seasonForMonth(month)}${month === today.month ? ' now' : ''}`}
              aria-current={month === today.month ? 'date' : undefined}
              title={`${t(`calendar.month.${month}`)}, ${t(`calendar.season.${seasonForMonth(month)}`)}`}
            >
              {t(`calendar.short.${month}`)}
            </li>
          );
        })}
      </ol>

      <h3>{t('calendar.forecast')}</h3>
      {weather.auto ? (
        <ol className="calendar-forecast">
          {rows.map((row) => (
            <li key={row.ahead} className={row.short ? 'short' : ''} data-testid={`forecast-${row.ahead}`} data-state={row.state}>
              <WeatherPicture state={row.state} />
              <span className="forecast-when">
                <strong>{row.ahead === 1 ? t('calendar.tomorrow') : t('calendar.inDays', { n: row.ahead })}</strong>
                <small>{dateText(t, row.date, true)}</small>
              </span>
              <span>
                {t(row.certain ? 'calendar.sure' : 'calendar.likely', { weather: t(`weather.state.${row.state}`) })} <small>{say(t, row.means)}</small>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="panel-note">{t('calendar.fixed')}</p>
      )}

      <h3>{t('calendar.coming.title')}</h3>
      <ul className="calendar-coming">
        {coming.map((row) => (
          <li key={row.id} data-testid={`coming-${row.id}`}>
            <strong>{t(row.about ? 'calendar.about' : 'calendar.exact', { date: dateText(t, row.date, true) })}</strong> <span>{say(t, row.line)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
