import { useTranslation } from 'react-i18next';

interface Props {
  onResume: () => void;
  onSave: () => void;
  onLoad: () => void;
  onProfile: () => void;
  onSettings: () => void;
  onMainMenu: () => void;
  onNewCity: () => void;
  saving?: boolean;
}

export function PauseMenu({ onResume, onSave, onLoad, onProfile, onSettings, onMainMenu, onNewCity, saving }: Props) {
  const { t } = useTranslation();
  return (
    <div className="overlay" role="dialog" aria-modal="true" data-testid="pause-menu">
      <div className="modal pause-modal">
        <h2>{t('pause.title')}</h2>
        <div className="menu-list">
          <button type="button" className="primary" onClick={onResume} data-testid="pause-resume">
            {t('pause.continue')}
          </button>
          <button type="button" onClick={onSave} disabled={saving} data-testid="pause-save">
            {t('pause.save')}
          </button>
          <button type="button" onClick={onLoad} data-testid="pause-load">
            {t('pause.load')}
          </button>
          <button type="button" onClick={onProfile} data-testid="pause-profile">
            {t('pause.profile')}
          </button>
          <button type="button" onClick={onSettings}>{t('pause.settings')}</button>
          <button type="button" onClick={onMainMenu} data-testid="pause-main-menu">
            {t('pause.mainMenu')}
          </button>
          <button type="button" onClick={onNewCity}>{t('pause.newCity')}</button>
        </div>
      </div>
    </div>
  );
}
