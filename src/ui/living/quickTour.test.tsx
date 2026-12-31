import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TOUR } from '../../engine/quickTour';
import { createI18n } from '../../i18n';
import { addLateTexts } from '../../i18n/late';
import { QuickTour } from './QuickTour';

const i18n = createI18n();
addLateTexts(i18n);
afterEach(cleanup);
const open = () => {
  const onEnd = vi.fn();
  render(<I18nextProvider i18n={i18n}><QuickTour onEnd={onEnd} /></I18nextProvider>);
  return onEnd;
};
const at = () => screen.getByTestId('quick-tour').dataset.stop;
const press = (key: string, on: Element = document.activeElement!) => fireEvent.keyDown(on, { key });
const ids = TOUR.stops.map((stop) => stop.id);

describe('the quick tour (tutorial.md §22)', () => {
  it('has the seven cards, each with its words and Skip', () => {
    open();
    expect(ids).toEqual(['welcome', 'money', 'rings', 'wheel', 'time', 'news', 'signs']);
    ids.forEach((id, index) => {
      expect(at()).toBe(id);
      expect(screen.getByTestId('tour-count').textContent).toBe(`Quick tour, ${index + 1} of 7`);
      expect(screen.getByTestId('tour-card').textContent).not.toContain('tour.');
      expect(screen.getByTestId('tour-skip').textContent).toBe('Skip the tour');
      expect(screen.queryByTestId('tour-back') !== null).toBe(index > 0);
      expect(screen.queryByTestId('tour-sign') !== null).toBe(id === 'signs');
      if (index < 6) fireEvent.click(screen.getByTestId('tour-next'));
    });
    expect(screen.getByTestId('tour-next').textContent).toBe('Start building');
  });

  it.each(ids.map((id, index) => [id, index] as const))('ends from the card "%s" with Skip, and with Esc', (id, index) => {
    for (const way of ['skip', 'esc', 'esc outside']) {
      const onEnd = open();
      for (let i = 0; i < index; i += 1) fireEvent.click(screen.getByTestId('tour-next'));
      expect(at()).toBe(id);
      if (way === 'skip') fireEvent.click(screen.getByTestId('tour-skip'));
      else press('Escape', way === 'esc' ? screen.getByTestId('tour-next') : document.body);
      expect(onEnd).toHaveBeenCalledTimes(1);
      cleanup();
    }
  });

  it('goes on and back with the buttons and the arrow keys, and ends with the last button only', () => {
    const onEnd = open();
    press('ArrowLeft');
    expect(at()).toBe('welcome');
    press('ArrowRight');
    expect(at()).toBe('money');
    fireEvent.click(screen.getByTestId('tour-back'));
    expect(at()).toBe('welcome');
    for (let i = 0; i < 9; i += 1) press('ArrowRight');
    expect(at()).toBe('signs');
    expect(onEnd).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('tour-next'));
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('keeps the focus on Next and the game deaf to its keys', () => {
    const game = vi.fn();
    window.addEventListener('keydown', game);
    open();
    expect(document.activeElement).toBe(screen.getByTestId('tour-next'));
    press('t');
    press('Enter');
    press(' ');
    press('t', document.body);
    expect(document.activeElement).toBe(screen.getByTestId('tour-next'));
    expect(game).not.toHaveBeenCalled();
    window.removeEventListener('keydown', game);
  });
});
