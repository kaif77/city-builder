import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n';
import { NEW_CITY_OFFSET, setWeatherAuto, startNewWeather } from '../engine/weather';
import { flatWorld } from '../test/worlds';
import { CalendarPanel } from './CalendarPanel';

const i18n = createI18n();
beforeAll(async () => {
  await i18n.init();
});
afterEach(cleanup);

function city() {
  const world = flatWorld();
  world.meta.calendarOffset = NEW_CITY_OFFSET;
  startNewWeather(world, 5);
  return world;
}

describe('the calendar', () => {
  it('shows the date, the month, five days and what is coming, and closes', () => {
    const onClose = vi.fn();
    render(<I18nextProvider i18n={i18n}><CalendarPanel world={city()} day={1} onClose={onClose} /></I18nextProvider>);
    expect(screen.getByTestId('calendar-today').textContent).toBe('1 March 1950, spring');
    expect(document.querySelectorAll('.calendar-month')).toHaveLength(12);
    expect(document.querySelector('[aria-current="date"]')?.textContent).toBe('Mar');
    expect(screen.getByTestId('forecast-1').textContent).toContain('Tomorrow2 Mar');
    expect(screen.getByTestId('forecast-3').textContent).not.toContain('likely');
    expect(screen.getByTestId('forecast-4').textContent).toContain('likely');
    expect(screen.getByTestId('forecast-5').textContent).toContain('likely');
    expect(screen.getByTestId('coming-season').textContent).toBe('1 Jun: Summer begins. More sun for solar farms, and more visitors.');
    fireEvent.click(screen.getByTestId('panel-close'));
    expect(onClose).toHaveBeenCalled();
  });

  it('says so when the player holds the weather', () => {
    const world = city();
    setWeatherAuto(world, false);
    render(<I18nextProvider i18n={i18n}><CalendarPanel world={world} day={1} onClose={() => undefined} /></I18nextProvider>);
    expect(screen.queryByTestId('forecast-1')).toBeNull();
    expect(screen.getByText(/The weather stays as you set it/)).toBeTruthy();
  });
});
