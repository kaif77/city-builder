import { useTranslation } from 'react-i18next';
import type { Language } from '../i18n';
import { GRAPHICS_PRESETS, type QualityPreset } from '../render/quality';
import { UI_SCALE_MAX, UI_SCALE_MIN, UI_SCALE_STEP } from '../prefs';
import { LanguagePicker } from './LanguagePicker';

interface Props {
  language: Language;
  onLanguage: (language: Language) => void;
  uiScale: number;
  onUiScale: (scale: number) => void;
  graphics: QualityPreset;
  onGraphics: (preset: QualityPreset) => void;
  onClose: () => void;
}

const PRESET_LABELS: Record<QualityPreset, string> = {
  low: 'settings.graphicsLow',
  medium: 'settings.graphicsMedium',
  high: 'settings.graphicsHigh',
};

export function SettingsModal({
  language,
  onLanguage,
  uiScale,
  onUiScale,
  graphics,
  onGraphics,
  onClose,
}: Props) {
  const { t } = useTranslation();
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
      </div>
    </div>
  );
}
