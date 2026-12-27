import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { badgeById } from '../engine/achievements';

interface Props {
  /** Badge ids waiting to be shown, oldest first. */
  queue: string[];
  onDismiss: (id: string) => void;
}

/** The badge card (achievements.md §5): one at a time, 5 s, dismissable, never pauses the game. */
export function BadgePopup({ queue, onDismiss }: Props) {
  const { t } = useTranslation();
  const current = queue[0] ?? null;
  const [key, setKey] = useState(0);
  // The parent hands in a new function on every HUD tick; depending on it restarted the timer for ever.
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;

  useEffect(() => {
    if (!current) return undefined;
    setKey((value) => value + 1);
    const timer = window.setTimeout(() => dismissRef.current(current), 5000);
    return () => window.clearTimeout(timer);
  }, [current]);

  if (!current) return null;
  const badge = badgeById(current);
  if (!badge) return null;
  return (
    <div
      key={key}
      className="badge-popup"
      role="status"
      aria-live="polite"
      data-testid="badge-popup"
      data-badge-id={current}
    >
      <span className="badge-glyph" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="24" height="24">
          <circle cx="12" cy="9" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M8 14 L6 22 L12 19 L18 22 L16 14" fill="currentColor" opacity="0.75" />
        </svg>
      </span>
      <div className="badge-copy">
        <span className="badge-kicker">{t('achievement.earned')}</span>
        <strong data-testid="badge-popup-name">{t(badge.nameKey)}</strong>
        <span className="badge-why">{t(badge.descKey)}</span>
      </div>
      <button type="button" onClick={() => onDismiss(current)} data-testid="badge-dismiss">
        {t('common.close')}
      </button>
    </div>
  );
}
