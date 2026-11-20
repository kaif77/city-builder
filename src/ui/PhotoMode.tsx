import { useTranslation } from 'react-i18next';
import { PHOTO_CAMERA_SPEEDS, PHOTO_FILTERS, PHOTO_TIME_STEP, type PhotoFilterId } from '../render/photoFilter';

interface Props {
  filter: PhotoFilterId;
  onFilter: (id: PhotoFilterId) => void;
  speed: number;
  onSpeed: (speed: number) => void;
  minute: number;
  /** The override time, already formatted by the caller (the clock owns 24 h / 12 h). */
  minuteLabel: string;
  onMinute: (minute: number) => void;
  saving: boolean;
  onSave: () => void;
  onExit: () => void;
}

/**
 * Photo mode's overlay (photo-mode.md §5): the filters, the camera speed, a time-of-day override
 * that changes only the light, and the save button. The panel is the only thing on screen — the HUD
 * is hidden behind it — so it stays small and out of the frame.
 */
export function PhotoMode({
  filter,
  onFilter,
  speed,
  onSpeed,
  minute,
  minuteLabel,
  onMinute,
  saving,
  onSave,
  onExit,
}: Props) {
  const { t } = useTranslation();
  return (
    <div className="photo-mode" role="dialog" aria-label={t('photo.title')} data-testid="photo-mode">
      <div className="photo-head">
        <h2>{t('photo.title')}</h2>
        <button type="button" className="chip" data-testid="photo-exit" onClick={onExit}>
          {t('photo.exit')}
        </button>
      </div>
      <p className="settings-hint">{t('photo.hint')}</p>

      <h3>{t('photo.filterLabel')}</h3>
      <div className="chip-row" role="group" aria-label={t('photo.filterLabel')}>
        {PHOTO_FILTERS.map((option) => (
          <button
            key={option.id}
            type="button"
            className={option.id === filter ? 'chip active' : 'chip'}
            aria-pressed={option.id === filter}
            data-testid={`photo-filter-${option.id}`}
            onClick={() => onFilter(option.id)}
          >
            {t(`photo.filter.${option.id}`)}
          </button>
        ))}
      </div>

      <h3>{t('photo.speedLabel')}</h3>
      <div className="chip-row" role="group" aria-label={t('photo.speedLabel')}>
        {PHOTO_CAMERA_SPEEDS.map((option) => (
          <button
            key={option}
            type="button"
            className={option === speed ? 'chip active' : 'chip'}
            aria-pressed={option === speed}
            data-testid={`photo-speed-${Math.round(option * 100)}`}
            onClick={() => onSpeed(option)}
          >
            {t('photo.speed', { percent: Math.round(option * 100) })}
          </button>
        ))}
      </div>

      <h3>{t('photo.timeLabel')}</h3>
      <div className="settings-row">
        <input
          type="range"
          min={0}
          max={1439}
          step={PHOTO_TIME_STEP}
          value={minute}
          aria-label={t('photo.timeLabel')}
          data-testid="photo-time"
          onChange={(event) => onMinute(Number(event.target.value))}
        />
        <span className="settings-value" data-testid="photo-time-value">
          {minuteLabel}
        </span>
      </div>
      <p className="settings-hint">{t('photo.timeHint')}</p>

      <p className="settings-hint">{t('photo.saveHint')}</p>
      <button type="button" className="primary" data-testid="photo-save" disabled={saving} onClick={onSave}>
        {saving ? t('photo.saving') : t('photo.save')}
      </button>
    </div>
  );
}
