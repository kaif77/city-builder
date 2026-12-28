import { useTranslation } from 'react-i18next';

interface Props {
  saving: boolean;
  onReload: () => void;
  onDismiss: () => void;
}

/**
 * The update toast (pwa-release.md §2g, §5, §6; owner answers 6 and 20).
 *
 * One line, one button, never automatic. It waits until the player asks, and the page saves the city
 * before the reload when one is open. It is announced politely, so a screen reader reads it without
 * the focus being taken away from whatever the player was doing.
 */
export function UpdateToast({ saving, onReload, onDismiss }: Props) {
  const { t } = useTranslation();
  return (
    <div className="update-toast" role="status" aria-live="polite" data-testid="update-toast">
      <span>{saving ? t('update.saving') : t('update.ready')}</span>
      <button type="button" className="primary" onClick={onReload} disabled={saving} data-testid="update-reload">
        {t('update.reload')}
      </button>
      <button type="button" onClick={onDismiss} disabled={saving} data-testid="update-later">
        {t('update.later')}
      </button>
    </div>
  );
}
