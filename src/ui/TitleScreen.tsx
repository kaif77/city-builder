import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cityCount } from '../save/album';
import type { Language } from '../i18n';
import { LanguagePicker } from './LanguagePicker';

interface Props {
  language: Language;
  onLanguage: (language: Language) => void;
  onNewCity: () => void;
  onContinue: () => void;
  onLoadGame: () => void;
  onProfile: () => void;
  onStyleTest: () => void;
  onMapEditor: () => void;
  onYourMaps: () => void;
  onOpenSettings: () => void;
  onAbout: () => void;
}

export function TitleScreen({
  language,
  onLanguage,
  onNewCity,
  onContinue,
  onLoadGame,
  onProfile,
  onStyleTest,
  onMapEditor,
  onYourMaps,
  onOpenSettings,
  onAbout,
}: Props) {
  const { t } = useTranslation();
  // Continue needs a saved city to open; with none it stays greyed out instead of leading to an empty album.
  const [hasCities, setHasCities] = useState(true);
  useEffect(() => {
    let alive = true;
    cityCount()
      .then((count) => alive && setHasCities(count > 0))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return (
    <div className="title-screen" data-testid="title-screen">
      <div className="title-sky" aria-hidden="true" />
      <div className="title-hills" aria-hidden="true" />
      <main className="title-card">
        <div className="title-mark" aria-hidden="true">◇</div>
        <h1>{t('app.title')}</h1>
        <p className="title-tagline">{t('app.tagline')}</p>
        <p className="title-subtitle">{t('title.subtitle')}</p>
        <div className="title-actions">
          <button type="button" className="primary" data-testid="new-city" onClick={onNewCity}>
            {t('title.newCity')}
          </button>
          <button type="button" data-testid="style-test-open" onClick={onStyleTest}>
            {t('title.styleTest')}
          </button>
          <button type="button" data-testid="map-editor-open" onClick={onMapEditor}>
            {t('title.mapEditor')}
          </button>
          <button type="button" data-testid="map-library-open" onClick={onYourMaps}>
            {t('title.yourMaps')}
          </button>
          <button type="button" onClick={onContinue} data-testid="title-continue" disabled={!hasCities}>
            {t('title.continue')}
          </button>
          <button type="button" onClick={onLoadGame} data-testid="title-load">
            {t('title.loadGame')}
          </button>
          <button type="button" onClick={onProfile} data-testid="title-profile">
            {t('pause.profile')}
          </button>
          <button type="button" onClick={onOpenSettings} data-testid="open-settings">
            {t('title.settings')}
          </button>
          <button type="button" onClick={onAbout} data-testid="title-about">
            {t('title.about')}
          </button>
        </div>
        <LanguagePicker language={language} onChange={onLanguage} />
        <footer className="title-footer">{t('title.footer')}</footer>
      </main>
    </div>
  );
}
