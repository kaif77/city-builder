import { useTranslation } from 'react-i18next';
import type { Language } from '../i18n';
import { GRAPHICS_PRESETS, type QualityPreset } from '../render/quality';
import { AUDIO_CHANNELS, clampVolume, type AudioChannel, type AudioVolumes } from '../audio/mixer';
import { UI_SCALE_MAX, UI_SCALE_MIN, UI_SCALE_STEP } from '../prefs';
import { LanguagePicker } from './LanguagePicker';

interface Props {
  language: Language;
  onLanguage: (language: Language) => void;
  uiScale: number;
  onUiScale: (scale: number) => void;
  graphics: QualityPreset;
  onGraphics: (preset: QualityPreset) => void;
  audio: AudioVolumes;
  onAudio: (volumes: AudioVolumes) => void;
  onClose: () => void;
}

const PRESET_LABELS: Record<QualityPreset, string> = {
  low: 'settings.graphicsLow',
  medium: 'settings.graphicsMedium',
  high: 'settings.graphicsHigh',
};

const CHANNEL_LABELS: Record<AudioChannel, string> = {
  master: 'settings.master',
  music: 'settings.music',
  effects: 'settings.effects',
  ambience: 'settings.ambience',
};

export function SettingsModal({
  language,
  onLanguage,
  uiScale,
  onUiScale,
  graphics,
  onGraphics,
  audio,
  onAudio,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const setChannel = (channel: AudioChannel, value: number) =>
    onAudio({ ...audio, [channel]: clampVolume(value) });
  return (
    <div className="overlay" role="dialog" aria-modal="true" data-testid="settings-modal">
      <div className="modal">
        <header className="modal-header">
          <h2>{t('settings.title')}</h2>
          <button type="button" onClick={onClose} data-testid="settings-close">
            {t('common.close')}
          </button>
        </header>
        <section className="settings-section">
          <h3>{t('settings.interface')}</h3>
          <p>{t('settings.language')}</p>
          <LanguagePicker language={language} onChange={onLanguage} />
          <div className="settings-row">
            <label htmlFor="settings-ui-scale">{t('settings.uiScale')}</label>
            <input
              id="settings-ui-scale"
              type="range"
              min={UI_SCALE_MIN}
              max={UI_SCALE_MAX}
              step={UI_SCALE_STEP}
              value={uiScale}
              onChange={(event) => onUiScale(Number(event.target.value))}
              data-testid="settings-ui-scale"
            />
            <span className="settings-value">{uiScale}%</span>
          </div>
          <p className="settings-hint">{t('settings.uiScaleHint')}</p>
        </section>
        <section className="settings-section">
          <h3>{t('settings.graphics')}</h3>
          <div className="chip-row" role="group" aria-label={t('settings.graphics')}>
            {GRAPHICS_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={preset === graphics ? 'chip active' : 'chip'}
                aria-pressed={preset === graphics}
                onClick={() => onGraphics(preset)}
                data-testid={`settings-graphics-${preset}`}
              >
                {t(PRESET_LABELS[preset])}
              </button>
            ))}
          </div>
          <p className="settings-hint">{t('settings.graphicsHint')}</p>
        </section>
        <section className="settings-section">
          <h3>{t('settings.sound')}</h3>
          <div className="settings-row">
            <label htmlFor="settings-audio-mute">{t('settings.mute')}</label>
            <button
              id="settings-audio-mute"
              type="button"
              className={audio.muted ? 'chip active' : 'chip'}
              aria-pressed={audio.muted}
              onClick={() => onAudio({ ...audio, muted: !audio.muted })}
              data-testid="settings-audio-mute"
            >
              {audio.muted ? t('settings.muted') : t('settings.soundOn')}
            </button>
            <span className="settings-value">{audio.muted ? '0%' : `${audio.master}%`}</span>
          </div>
          {AUDIO_CHANNELS.map((channel) => (
            <div className="settings-row" key={channel}>
              <label htmlFor={`settings-audio-${channel}`}>{t(CHANNEL_LABELS[channel])}</label>
              <input
                id={`settings-audio-${channel}`}
                type="range"
                min={0}
                max={100}
                step={5}
                value={audio[channel]}
                disabled={channel !== 'master' && audio.muted}
                onChange={(event) => setChannel(channel, Number(event.target.value))}
                data-testid={`settings-audio-${channel}`}
              />
              <span className="settings-value">{channel === 'master' ? audio.master : audio[channel]}%</span>
            </div>
          ))}
          <p className="settings-hint">{t('settings.audioHint')}</p>
        </section>
      </div>
    </div>
  );
}
