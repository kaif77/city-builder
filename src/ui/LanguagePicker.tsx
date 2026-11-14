import { useTranslation } from 'react-i18next';
import { LANGUAGE_LABEL_KEYS, SUPPORTED_LANGUAGES, type Language } from '../i18n';

interface Props {
  language: Language;
  onChange: (language: Language) => void;
}

export function LanguagePicker({ language, onChange }: Props) {
  const { t } = useTranslation();
  return (
    <div className="language-picker" role="group" aria-label={t('language.label')}>
      {SUPPORTED_LANGUAGES.map((lng) => (
        <button
          key={lng}
          type="button"
          className={language === lng ? 'chip active' : 'chip'}
          aria-pressed={language === lng}
          data-testid={`lang-${lng}`}
          onClick={() => onChange(lng)}
        >
          {t(LANGUAGE_LABEL_KEYS[lng])}
        </button>
      ))}
    </div>
  );
}
