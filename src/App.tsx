import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { changeLanguage, type Language } from './i18n';
import { loadPreferences, savePreferences, type Preferences } from './prefs';
import { GameScreen } from './ui/GameScreen';
import { SettingsModal } from './ui/SettingsModal';
import { StyleTestScreen } from './ui/StyleTestScreen';
import { TitleScreen } from './ui/TitleScreen';

type Screen = 'title' | 'game' | 'styles';

export default function App() {
  const { i18n } = useTranslation();
  const [screen, setScreen] = useState<Screen>('title');
  const [preferences, setPreferences] = useState<Preferences>(() => loadPreferences());
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    if (preferences.language !== i18n.language) {
      void changeLanguage(i18n, preferences.language);
    }
  }, [preferences.language, i18n]);

  const handleLanguage = useCallback(
    async (language: Language) => {
      const next = { ...preferences, language };
      setPreferences(next);
      savePreferences(next);
      await changeLanguage(i18n, language);
    },
    [preferences, i18n],
  );

  return (
    <>
      {screen === 'title' ? (
        <TitleScreen
          language={preferences.language}
          onLanguage={handleLanguage}
          onNewCity={() => setScreen('game')}
          onStyleTest={() => setScreen('styles')}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      ) : screen === 'styles' ? (
        <StyleTestScreen onBack={() => setScreen('title')} />
      ) : (
        <GameScreen
          language={preferences.language}
          onLanguage={handleLanguage}
          onExitToTitle={() => setScreen('title')}
        />
      )}
      {settingsOpen ? (
        <SettingsModal
          language={preferences.language}
          onLanguage={handleLanguage}
          onClose={() => setSettingsOpen(false)}
        />
      ) : null}
    </>
  );
}
