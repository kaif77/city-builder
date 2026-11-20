import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n';
import { DEFAULT_AUDIO } from '../audio/mixer';
import { SettingsModal } from './SettingsModal';

const i18n = createI18n();
beforeAll(async () => {
  await i18n.init();
});

function renderModal(overrides: Partial<Parameters<typeof SettingsModal>[0]> = {}) {
  const props = {
    language: 'en' as const,
    onLanguage: vi.fn(),
    uiScale: 100,
    onUiScale: vi.fn(),
    graphics: 'high' as const,
    onGraphics: vi.fn(),
    audio: { ...DEFAULT_AUDIO },
    onAudio: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<SettingsModal {...props} />);
  return props;
}

describe('the settings modal (graphics-settings.md §2, accessibility.md §2)', () => {
  it('shows the three graphics presets with the saved one selected', () => {
    renderModal({ graphics: 'medium' });
    expect(screen.getByTestId('settings-graphics-low')).toBeTruthy();
    expect(screen.getByTestId('settings-graphics-medium').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('settings-graphics-high').getAttribute('aria-pressed')).toBe('false');
  });

  it('reports the chosen preset', () => {
    const props = renderModal();
    fireEvent.click(screen.getByTestId('settings-graphics-low'));
    expect(props.onGraphics).toHaveBeenCalledWith('low');
    fireEvent.click(screen.getByTestId('settings-graphics-medium'));
    expect(props.onGraphics).toHaveBeenCalledWith('medium');
  });

  it('shows the UI scale on its range and reports every step', () => {
    const props = renderModal({ uiScale: 100 });
    const slider = screen.getByTestId('settings-ui-scale') as HTMLInputElement;
    expect(slider.value).toBe('100');
    expect(slider.min).toBe('85');
    expect(slider.max).toBe('130');
    fireEvent.change(slider, { target: { value: '115' } });
    expect(props.onUiScale).toHaveBeenCalledWith(115);
  });

  it('shows the four sound levels at the spec defaults', () => {
    renderModal();
    expect((screen.getByTestId('settings-audio-master') as HTMLInputElement).value).toBe('100');
    expect((screen.getByTestId('settings-audio-music') as HTMLInputElement).value).toBe('70');
    expect((screen.getByTestId('settings-audio-effects') as HTMLInputElement).value).toBe('100');
    expect((screen.getByTestId('settings-audio-ambience') as HTMLInputElement).value).toBe('80');
    expect(screen.getByTestId('settings-audio-mute').getAttribute('aria-pressed')).toBe('false');
  });

  it('reports a moved channel and keeps the others', () => {
    const props = renderModal();
    fireEvent.change(screen.getByTestId('settings-audio-music'), { target: { value: '45' } });
    expect(props.onAudio).toHaveBeenCalledWith({ ...DEFAULT_AUDIO, music: 45 });
  });

  it('mutes without losing the levels', () => {
    const props = renderModal({ audio: { ...DEFAULT_AUDIO, music: 30 } });
    fireEvent.click(screen.getByTestId('settings-audio-mute'));
    expect(props.onAudio).toHaveBeenCalledWith({ ...DEFAULT_AUDIO, music: 30, muted: true });
  });

  it('keeps the language picker and the close button', () => {
    const props = renderModal();
    expect(screen.getByText('Language')).toBeTruthy();
    fireEvent.click(screen.getByTestId('settings-close'));
    expect(props.onClose).toHaveBeenCalled();
  });
});
