import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { changeLanguage, type Language } from './i18n';
import type { NewCityConfig } from './engine/wizard';
import type { TerrainWorld } from './engine/world';
import { loadPreferences, savePreferences, type Preferences } from './prefs';
import { GameScreen } from './ui/GameScreen';
import { LoadingScreen } from './ui/LoadingScreen';
import { NewCityWizard } from './ui/NewCityWizard';
import { SettingsModal } from './ui/SettingsModal';
import { StyleTestScreen } from './ui/StyleTestScreen';
import { TitleScreen } from './ui/TitleScreen';

type Screen = 'title' | 'wizard' | 'loading' | 'game' | 'styles';

export default function App() {
  const { i18n } = useTranslation();
  const [screen, setScreen] = useState<Screen>('title');
  const [preferences, setPreferences] = useState<Preferences>(() => loadPreferences());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [config, setConfig] = useState<NewCityConfig | null>(null);
  const [world, setWorld] = useState<{ world: TerrainWorld; id: number } | null>(null);
  const [wizardError, setWizardError] = useState<string | null>(null);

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

  const openWizard = useCallback(() => {
    setWizardError(null);
    setScreen('wizard');
  }, []);

  return (
    <>
      {screen === 'title' ? (
        <TitleScreen
          language={preferences.language}
          onLanguage={handleLanguage}
          onNewCity={openWizard}
          onStyleTest={() => setScreen('styles')}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      ) : screen === 'styles' ? (
        <StyleTestScreen onBack={() => setScreen('title')} />
      ) : screen === 'wizard' ? (
        <NewCityWizard
          initialError={wizardError}
          onCancel={() => setScreen(world ? 'game' : 'title')}
          onBuild={(next) => {
            setConfig(next);
            setScreen('loading');
          }}
        />
      ) : screen === 'loading' && config ? (
        <LoadingScreen
          config={config}
          onReady={(built) => {
            setWorld((current) => ({ world: built, id: (current?.id ?? 0) + 1 }));
            setScreen('game');
          }}
          onFailed={() => {
            setWizardError('msg.map.loadFailed');
            setScreen('wizard');
          }}
        />
      ) : world ? (
        <GameScreen
          key={world.id}
          world={world.world}
          language={preferences.language}
          onLanguage={handleLanguage}
          onExitToTitle={() => setScreen('title')}
          onNewCity={openWizard}
        />
      ) : null}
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
