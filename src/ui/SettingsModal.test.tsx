import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n';
import { DEFAULT_AUDIO } from '../audio/mixer';
import { DEFAULT_KEYMAP } from './keymap';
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
    colorMode: 'normal' as const,
    onColorMode: vi.fn(),
    keymap: { ...DEFAULT_KEYMAP },
    onKeymap: vi.fn(),
    reducedMotion: false,
    onReducedMotion: vi.fn(),
    showFps: false,
    onShowFps: vi.fn(),
    autoDropFps: true,
    onAutoDropFps: vi.fn(),
    slowForWarnings: false,
    onSlowForWarnings: vi.fn(),
    smokeHaze: true,
    onSmokeHaze: vi.fn(),
    onRestartTutorial: vi.fn(),
    onTour: vi.fn(),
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

  it('switches the smoke haze, and says the pollution view keeps it', () => {
    const props = renderModal();
    const box = screen.getByTestId('settings-smoke-haze') as HTMLInputElement;
    expect(box.checked).toBe(true);
    fireEvent.click(box);
    expect(props.onSmokeHaze).toHaveBeenCalledWith(false);
    expect(screen.getByText(/The Air pollution view always shows it/)).toBeTruthy();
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

  it('restarts the guide from its own section', () => {
    const props = renderModal();
    fireEvent.click(screen.getByTestId('settings-restart-tutorial'));
    expect(props.onRestartTutorial).toHaveBeenCalled();
  });

  it('offers the quick tour again and says when it opens', () => {
    const props = renderModal();
    expect(screen.queryByTestId('settings-tour-asked')).toBeNull();
    fireEvent.click(screen.getByTestId('settings-tour'));
    expect(props.onTour).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('settings-tour-asked').textContent).toContain('next new city');
  });

  it('reports the chosen colour mode and previews its zone colours', () => {
    const props = renderModal();
    expect(screen.getByTestId('settings-color-normal').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByTestId('settings-color-deutan'));
    expect(props.onColorMode).toHaveBeenCalledWith('deutan');
  });

  it('draws the preview in the saved mode', () => {
    renderModal({ colorMode: 'tritan' });
    expect(screen.getByTestId('settings-color-preview').getAttribute('data-mode')).toBe('tritan');
    expect(screen.getByTestId('settings-color-tritan').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('settings-color-preview-homes')).toBeTruthy();
  });

  it('shows the weather effects switch only in a running city (seasons-weather.md §2)', () => {
    renderModal();
    expect(screen.queryByTestId('settings-weather-effects')).toBeNull();
  });

  it('reports the weather effects switch, on by default', () => {
    const props = renderModal({ weatherEffects: true, onWeatherEffects: vi.fn() });
    const toggle = screen.getByTestId('settings-weather-effects') as HTMLInputElement;
    expect(toggle.checked).toBe(true);
    fireEvent.click(toggle);
    expect(props.onWeatherEffects).toHaveBeenCalledWith(false);
  });

  it('reports the reduced-motion switch', () => {
    const props = renderModal();
    expect((screen.getByTestId('settings-reduced-motion') as HTMLInputElement).checked).toBe(false);
    fireEvent.click(screen.getByTestId('settings-reduced-motion'));
    expect(props.onReducedMotion).toHaveBeenCalledWith(true);
  });

  it('remaps a free key at once', () => {
    const props = renderModal();
    fireEvent.click(screen.getByTestId('settings-key-tools.roads'));
    fireEvent.keyDown(window, { key: '8' });
    expect(props.onKeymap).toHaveBeenCalledWith({ ...DEFAULT_KEYMAP, 'tools.roads': '8' });
  });

  it('asks before swapping a key that is already used', () => {
    const props = renderModal();
    fireEvent.click(screen.getByTestId('settings-key-tools.roads'));
    fireEvent.keyDown(window, { key: 'k' });
    expect(screen.getByTestId('settings-key-conflict')).toBeTruthy();
    expect(props.onKeymap).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('settings-key-swap'));
    expect(props.onKeymap).toHaveBeenCalledWith({
      ...DEFAULT_KEYMAP,
      'tools.roads': 'k',
      'tools.parks': 't',
    });
  });

  it('refuses Esc as a remap and keeps the dialog open', () => {
    const props = renderModal();
    fireEvent.click(screen.getByTestId('settings-key-tools.roads'));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(props.onKeymap).not.toHaveBeenCalled();
    expect(props.onClose).not.toHaveBeenCalled();
    expect(props.onColorMode).not.toHaveBeenCalled();
  });

  it('waits for the key that completes a modifier combination', () => {
    const props = renderModal();
    fireEvent.click(screen.getByTestId('settings-key-tools.roads'));
    // Ctrl is pressed first and is not an answer on its own.
    fireEvent.keyDown(window, { key: 'Control', ctrlKey: true });
    expect(props.onKeymap).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: '8', ctrlKey: true });
    expect(props.onKeymap).toHaveBeenCalledWith({ ...DEFAULT_KEYMAP, 'tools.roads': 'mod+8' });
  });

  it('returns focus to the key row after the swap question is answered', () => {
    renderModal();
    const roads = screen.getByTestId('settings-key-tools.roads');
    fireEvent.click(roads);
    fireEvent.keyDown(window, { key: 'k' });
    fireEvent.click(screen.getByTestId('settings-key-cancel'));
    expect(document.activeElement).toBe(roads);
  });

  it('resets the whole key map', () => {
    const props = renderModal();
    fireEvent.click(screen.getByTestId('settings-reset-keys'));
    expect(props.onKeymap).toHaveBeenCalledWith(DEFAULT_KEYMAP);
  });

  it('keeps the language picker and the close button', () => {
    const props = renderModal();
    expect(screen.getByText('Language')).toBeTruthy();
    fireEvent.click(screen.getByTestId('settings-close'));
    expect(props.onClose).toHaveBeenCalled();
  });
});

describe('walk and drive options (walk-mode.md §14, drive-mode.md §14)', () => {
  it('has the gentle-camera and steering-help switches, saved apart from the main preferences', () => {
    localStorage.removeItem('terra-nova.explore');
    renderModal();
    const comfort = screen.getByTestId('settings-walk-comfort') as HTMLInputElement;
    const assist = screen.getByTestId('settings-drive-assist') as HTMLInputElement;
    expect(comfort.checked).toBe(false);
    expect(assist.checked).toBe(false);
    fireEvent.click(comfort);
    fireEvent.click(assist);
    const saved = JSON.parse(localStorage.getItem('terra-nova.explore') ?? '{}');
    expect(saved).toMatchObject({ comfort: true, assist: true });
    localStorage.removeItem('terra-nova.explore');
  });
});
