import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Language } from '../i18n';
import { GRAPHICS_PRESETS, type QualityPreset } from '../render/quality';
import { AUDIO_CHANNELS, clampVolume, type AudioChannel, type AudioVolumes } from '../audio/mixer';
import { UI_SCALE_MAX, UI_SCALE_MIN, UI_SCALE_STEP } from '../prefs';
import { ZONE_TYPES } from '../engine/zones';
import { COLOR_MODES, COLOR_MODE_LABEL_KEYS, overlayColors, zoneColor, type ColorMode } from '../render/colorBlind';
import { normalizeKeyEvent } from './hotkeys';
import { KEY_GROUPS, describeBinding, remapKey, resetKeymap, type Keymap } from './keymap';
import { LanguagePicker } from './LanguagePicker';
import { useDialogFocus } from './useDialogFocus';
import { loadExplorePrefs, saveExplorePrefs, type ExplorePrefs } from '../explorePrefs';

interface Props {
  language: Language;
  onLanguage: (language: Language) => void;
  uiScale: number;
  onUiScale: (scale: number) => void;
  graphics: QualityPreset;
  onGraphics: (preset: QualityPreset) => void;
  audio: AudioVolumes;
  onAudio: (volumes: AudioVolumes) => void;
  colorMode: ColorMode;
  onColorMode: (mode: ColorMode) => void;
  keymap: Keymap;
  onKeymap: (keymap: Keymap) => void;
  /** Accessibility §2: no panel animations, a stepped camera. */
  reducedMotion: boolean;
  onReducedMotion: (on: boolean) => void;
  /** graphics-settings.md §2/§4: the FPS counter and the auto-drop. */
  showFps: boolean;
  onShowFps: (on: boolean) => void;
  autoDropFps: boolean;
  onAutoDropFps: (on: boolean) => void;
  slowForWarnings: boolean;
  onSlowForWarnings: (on: boolean) => void;
  /** The haze over smoky ground in the normal game (pollution.md §6). */
  smokeHaze: boolean;
  onSmokeHaze: (on: boolean) => void;
  /**
   * Seasons & weather §2: the weather's effects on the city are on unless this is switched off.
   * Only shown in a running city (the weather belongs to the world, not the session), so the
   * title screen's Settings leaves it out.
   */
  weatherEffects?: boolean;
  onWeatherEffects?: (on: boolean) => void;
  /**
   * Tourism §3: the module switch. Like the weather's, it belongs to the running city, so the title
   * screen's Settings leaves it out.
   */
  /** The city cat and the goat (cat-and-goat.md). */
  animals?: boolean;
  onAnimals?: (on: boolean) => void;
  /** Surprises and running jokes (surprises.md). */
  surprises?: boolean;
  onSurprises?: (on: boolean) => void;
  tourismEnabled?: boolean;
  onTourismEnabled?: (on: boolean) => void;
  /** Tutorial section: bring the guide card back at the first step. */
  onRestartTutorial: () => void;
  /** Show the quick tour: at once in a city, with the next new city from the title screen. */
  onTour: () => void;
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

/** A shape mark under every zone swatch, so the preview never relies on colour alone. */
const PATTERN_GLYPH: Record<string, string> = { dots: '·', grid: '#', diag: '/', cross: '+' };

interface Conflict {
  keymap: Keymap;
  binding: string;
  other: string;
}

/** A modifier held on its own; the capture waits for the key that completes the combination. */
const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock', 'OS', 'Fn']);

export function SettingsModal({
  language,
  onLanguage,
  uiScale,
  onUiScale,
  graphics,
  onGraphics,
  audio,
  onAudio,
  colorMode,
  onColorMode,
  keymap,
  onKeymap,
  reducedMotion,
  onReducedMotion,
  showFps,
  onShowFps,
  autoDropFps,
  onAutoDropFps,
  slowForWarnings,
  onSlowForWarnings,
  smokeHaze,
  onSmokeHaze,
  weatherEffects,
  onWeatherEffects,
  animals,
  onAnimals,
  surprises,
  onSurprises,
  tourismEnabled,
  onTourismEnabled,
  onRestartTutorial,
  onTour,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogFocus(dialogRef, onClose);
  // Walk and drive comfort options (walk-mode.md §14, drive-mode.md §14): kept in their own small file.
  const [explorePrefs, setExplorePrefs] = useState<ExplorePrefs>(() => loadExplorePrefs());
  const changeExplore = (next: ExplorePrefs) => {
    setExplorePrefs(next);
    saveExplorePrefs(next);
  };
  const [capturing, setCapturing] = useState<string | null>(null);
  const [tourAsked, setTourAsked] = useState(false);
  const [conflict, setConflict] = useState<Conflict | null>(null);
  /** Where focus goes back to when the swap question is answered, so the list is not lost. */
  const captureButtonRef = useRef<HTMLButtonElement | null>(null);
  const settleConflict = () => {
    setConflict(null);
    captureButtonRef.current?.focus();
  };

  const setChannel = (channel: AudioChannel, value: number) =>
    onAudio({ ...audio, [channel]: clampVolume(value) });

  // A remap captures the next key press. Esc cancels the capture (and is never assignable).
  useEffect(() => {
    if (!capturing) return;
    const onKeyDown = (event: KeyboardEvent) => {
      // Ctrl+Z is pressed one key at a time: a modifier on its own is not an answer, so the capture
      // stays open and the next key completes the combination.
      if (MODIFIER_KEYS.has(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Escape' || event.key === 'Esc') {
        setCapturing(null);
        return;
      }
      const result = remapKey(keymap, capturing, normalizeKeyEvent(event));
      setCapturing(null);
      if (!result) return;
      if (result.swapped) {
        setConflict({ keymap: result.keymap, binding: normalizeKeyEvent(event), other: result.swapped });
        return;
      }
      onKeymap(result.keymap);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [capturing, keymap, onKeymap]);

  const palette = overlayColors(colorMode);

  return (
    <div className="overlay" role="dialog" aria-modal="true" data-testid="settings-modal" ref={dialogRef}>
      <div className="modal">
        <header className="modal-header">
          <h2>{t('settings.title')}</h2>
          <button type="button" onClick={onClose} data-testid="settings-close" data-autofocus>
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

          <h4 className="settings-subhead">{t('settings.colorMode')}</h4>
          <div className="chip-row" role="group" aria-label={t('settings.colorMode')}>
            {COLOR_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                className={mode === colorMode ? 'chip active' : 'chip'}
                aria-pressed={mode === colorMode}
                onClick={() => onColorMode(mode)}
                data-testid={`settings-color-${mode}`}
              >
                {t(COLOR_MODE_LABEL_KEYS[mode])}
              </button>
            ))}
          </div>
          <div
            className="color-swatches"
            data-testid="settings-color-preview"
            data-mode={colorMode}
            role="img"
            aria-label={t('settings.colorPreview')}
          >
            {ZONE_TYPES.map((type) => (
              <span
                key={type.id}
                className="color-swatch"
                style={{ background: zoneColor(colorMode, type.id, type.color) }}
                title={t(type.nameKey)}
                data-testid={`settings-color-preview-${type.id}`}
              >
                <span aria-hidden="true">{PATTERN_GLYPH[type.pattern] ?? '·'}</span>
              </span>
            ))}
          </div>
          <p className="settings-row color-legend">
            <span className="color-key">
              <span className="color-chip" style={{ background: palette.ok }} aria-hidden="true" />
              {t('preview.allowed')}
            </span>
            <span className="color-key">
              <span className="color-chip" style={{ background: palette.bad }} aria-hidden="true" />
              {t('preview.blocked')}
            </span>
          </p>
          <p className="settings-hint">{t('settings.colorModeHint')}</p>
          <label className="settings-toggle">
            <input
              type="checkbox"
              checked={reducedMotion}
              data-testid="settings-reduced-motion"
              onChange={(event) => onReducedMotion(event.target.checked)}
            />
            {t('settings.reducedMotion')}
          </label>
          <p className="settings-hint">{t('settings.reducedMotionHint')}</p>
          <label className="settings-toggle">
            <input
              type="checkbox"
              checked={explorePrefs.comfort}
              data-testid="settings-walk-comfort"
              onChange={(event) => changeExplore({ ...explorePrefs, comfort: event.target.checked })}
            />
            {t('explore.comfort')}
          </label>
          <p className="settings-hint">{t('explore.comfortHint')}</p>
          <label className="settings-toggle">
            <input
              type="checkbox"
              checked={explorePrefs.assist}
              data-testid="settings-drive-assist"
              onChange={(event) => changeExplore({ ...explorePrefs, assist: event.target.checked })}
            />
            {t('explore.assist')}
          </label>
          <p className="settings-hint">{t('explore.assistHint')}</p>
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
          <label className="settings-toggle">
            <input
              type="checkbox"
              checked={showFps}
              data-testid="settings-show-fps"
              onChange={(event) => onShowFps(event.target.checked)}
            />
            {t('settings.showFps')}
          </label>
          <label className="settings-toggle">
            <input
              type="checkbox"
              checked={autoDropFps}
              data-testid="settings-auto-drop"
              onChange={(event) => onAutoDropFps(event.target.checked)}
            />
            {t('settings.autoDrop')}
          </label>
          <p className="settings-hint">{t('settings.autoDropHint')}</p>
          <label className="settings-toggle">
            <input
              type="checkbox"
              checked={slowForWarnings}
              data-testid="settings-slow-warnings"
              onChange={(event) => onSlowForWarnings(event.target.checked)}
            />
            {t('settings.slowWarnings')}
          </label>
          <label className="settings-toggle">
            <input type="checkbox" checked={smokeHaze} data-testid="settings-smoke-haze" onChange={(event) => onSmokeHaze(event.target.checked)} />
            {t('settings.smokeHaze')}
          </label>
          <p className="settings-hint">{t('settings.smokeHazeHint')}</p>
          {onWeatherEffects ? (
            <>
              <label className="settings-toggle">
                <input
                  type="checkbox"
                  checked={weatherEffects !== false}
                  data-testid="settings-weather-effects"
                  onChange={(event) => onWeatherEffects(event.target.checked)}
                />
                {t('settings.weatherEffects')}
              </label>
              <p className="settings-hint">{t('settings.weatherEffectsHint')}</p>
            </>
          ) : null}
        </section>
        <section className="settings-section">
          <h3>{t('settings.game')}</h3>
          {onTourismEnabled ? (
            <>
              <label className="settings-toggle">
                <input
                  type="checkbox"
                  checked={tourismEnabled !== false}
                  data-testid="settings-tourism"
                  onChange={(event) => onTourismEnabled(event.target.checked)}
                />
                {t('settings.tourism')}
              </label>
              <p className="settings-hint">{t('settings.tourismHint')}</p>
            </>
          ) : null}
          {onAnimals ? (
            <>
              <label className="settings-toggle">
                <input type="checkbox" checked={animals !== false} data-testid="settings-animals" onChange={(event) => onAnimals(event.target.checked)} />
                {t('animals.settings')}
              </label>
              <p className="settings-hint">{t('animals.settingsHint')}</p>
            </>
          ) : null}
          {onSurprises ? (
            <>
              <label className="settings-toggle">
                <input type="checkbox" checked={surprises !== false} data-testid="settings-surprises" onChange={(event) => onSurprises(event.target.checked)} />
                {t('surprises.settings')}
              </label>
              <p className="settings-hint">{t('surprises.settingsHint')}</p>
            </>
          ) : null}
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
        <section className="settings-section">
          <h3>{t('settings.controls')}</h3>
          <p className="settings-hint">{t('settings.controlsHint')}</p>
          {conflict ? (
            <div className="key-conflict" role="alert" data-testid="settings-key-conflict">
              <p>
                {t('msg.keys.conflict', {
                  key: describeBinding(conflict.binding),
                  action: t(`keys.actions.${conflict.other}`),
                })}
              </p>
              <div className="settings-row">
                <button
                  type="button"
                  className="chip active"
                  data-testid="settings-key-swap"
                  onClick={() => {
                    onKeymap(conflict.keymap);
                    settleConflict();
                  }}
                >
                  {t('msg.keys.swap')}
                </button>
                <button
                  type="button"
                  className="chip"
                  data-testid="settings-key-cancel"
                  onClick={settleConflict}
                >
                  {t('msg.keys.cancel')}
                </button>
              </div>
            </div>
          ) : null}
          {KEY_GROUPS.map((group) => (
            <div key={group.id}>
              <h4 className="settings-subhead">{t(`settings.keyGroups.${group.id}`)}</h4>
              {group.actions.map((action) => (
                <div className="settings-row key-row" key={action}>
                  <span className="key-label">{t(`keys.actions.${action}`)}</span>
                  <button
                    type="button"
                    className={capturing === action ? 'chip active' : 'chip'}
                    data-testid={`settings-key-${action}`}
                    data-binding={keymap[action]}
                    aria-label={`${t(`keys.actions.${action}`)}: ${describeBinding(keymap[action])}`}
                    onClick={(event) => {
                      captureButtonRef.current = event.currentTarget;
                      setCapturing((current) => (current === action ? null : action));
                    }}
                  >
                    {capturing === action ? t('settings.pressKey') : describeBinding(keymap[action])}
                  </button>
                </div>
              ))}
            </div>
          ))}
          <button
            type="button"
            className="chip"
            data-testid="settings-reset-keys"
            onClick={() => {
              setConflict(null);
              setCapturing(null);
              onKeymap(resetKeymap());
            }}
          >
            {t('settings.resetKeys')}
          </button>
        </section>
        <section className="settings-section">
          <h3>{t('settings.tutorial')}</h3>
          <button type="button" className="chip" data-testid="settings-restart-tutorial" onClick={onRestartTutorial}>
            {t('settings.tutorialRestart')}
          </button>{' '}
          <button type="button" className="chip" data-testid="settings-tour" onClick={() => { onTour(); setTourAsked(true); }}>
            {t('settings.tour')}
          </button>
          {tourAsked ? <p className="settings-hint" role="status" data-testid="settings-tour-asked">{t('settings.tourNext')}</p> : null}
          <p className="settings-hint">{t('settings.tutorialHint')}</p>
        </section>
      </div>
    </div>
  );
}
