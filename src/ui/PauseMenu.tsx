import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useDialogFocus } from './useDialogFocus';

interface Props {
  onResume: () => void;
  onSave: () => void;
  onLoad: () => void;
  onProfile: () => void;
  onSettings: () => void;
  onMainMenu: () => void;
  onNewCity: () => void;
  /** Turn this city's ground into a map in the editor (map-editor.md §21). */
  onMakeMap?: () => void;
  saving?: boolean;
}

export function PauseMenu({
  onResume,
  onSave,
  onLoad,
  onProfile,
  onSettings,
  onMainMenu,
  onNewCity,
  onMakeMap,
  saving,
}: Props) {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogFocus(dialogRef, onResume);
  return (
    <div className="overlay" role="dialog" aria-modal="true" data-testid="pause-menu" ref={dialogRef}>
      <div className="modal pause-modal">
        <h2>{t('pause.title')}</h2>
        <div className="menu-list">
          <button type="button" className="primary" onClick={onResume} data-testid="pause-resume" data-autofocus>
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
          {onMakeMap ? (
            <button type="button" onClick={onMakeMap} data-testid="pause-make-map">
              {t('pause.makeMap')}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
