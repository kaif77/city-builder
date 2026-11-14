import { useTranslation } from 'react-i18next';
import type { Language } from '../i18n';
import { LanguagePicker } from './LanguagePicker';

interface Props {
  language: Language;
  onLanguage: (language: Language) => void;
  onClose: () => void;
}

export function SettingsModal({ language, onLanguage, onClose }: Props) {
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
        </section>
      </div>
    </div>
  );
}
