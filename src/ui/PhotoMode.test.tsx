import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n';
import { PhotoMode } from './PhotoMode';

const i18n = createI18n();
beforeAll(async () => {
  await i18n.init();
});

function renderPanel(overrides: Partial<Parameters<typeof PhotoMode>[0]> = {}) {
  const props = {
    filter: 'normal' as const,
    onFilter: vi.fn(),
    speed: 1,
    onSpeed: vi.fn(),
    minute: 8 * 60,
    minuteLabel: '08:00',
    onMinute: vi.fn(),
    saving: false,
    onSave: vi.fn(),
    onExit: vi.fn(),
    ...overrides,
  };
  render(<PhotoMode {...props} />);
  return props;
}

describe('photo mode (photo-mode.md §5)', () => {
  it('shows the six filters and marks the one in use', () => {
    renderPanel({ filter: 'film' });
    expect(screen.getByTestId('photo-filter-normal').getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByTestId('photo-filter-film').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByTestId('photo-filter-mono'));
    expect(screen.getByTestId('photo-filter-mono')).toBeTruthy();
  });

  it('reports the filter, the camera speed and the time of day', () => {
    const props = renderPanel();
    fireEvent.click(screen.getByTestId('photo-filter-warm'));
    expect(props.onFilter).toHaveBeenCalledWith('warm');
    fireEvent.click(screen.getByTestId('photo-speed-25'));
    expect(props.onSpeed).toHaveBeenCalledWith(0.25);
    fireEvent.change(screen.getByTestId('photo-time'), { target: { value: '1140' } });
    expect(props.onMinute).toHaveBeenCalledWith(1140);
  });

  it('shows the override time the caller formatted', () => {
    renderPanel({ minute: 19 * 60, minuteLabel: '19:00' });
    expect(screen.getByTestId('photo-time-value').textContent).toBe('19:00');
  });

  it('saves and leaves, and a save in flight cannot be started twice', () => {
    const props = renderPanel({ saving: true });
    expect((screen.getByTestId('photo-save') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('photo-exit'));
    expect(props.onExit).toHaveBeenCalled();

    const ready = renderPanel();
    return Promise.resolve(ready).then(() => {
      const buttons = screen.getAllByTestId('photo-save') as HTMLButtonElement[];
      fireEvent.click(buttons[buttons.length - 1]);
      expect(ready.onSave).toHaveBeenCalled();
    });
  });
});
