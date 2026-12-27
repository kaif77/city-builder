import { useTranslation } from 'react-i18next';

/** What a player sees when a screen crashes (pwa-release.md §15). */
export function CrashFallback(): JSX.Element {
  const { t } = useTranslation();
  return (
    <div className="crash-card" role="alert" data-testid="crash-card">
      <h2>{t('error.crashTitle')}</h2>
      <p>{t('error.crashBody')}</p>
      <button type="button" className="primary" onClick={() => window.location.reload()} data-testid="crash-reload">
        {t('error.crashReload')}
      </button>
    </div>
  );
}

