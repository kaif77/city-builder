import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { changeLanguage, type Language } from './i18n';
import type { NewCityConfig } from './engine/wizard';
import type { ClockState } from './engine/clock';
import { TerrainWorld } from './engine/world';
import { cityToMap, type CustomMap } from './engine/mapEditor';
import { mapWorldInit } from './engine/mapWorld';
import { addStartingRoad } from './engine/cityLink';
import { loadPreferences, savePreferences, type Preferences } from './prefs';
import { freshCityId, type CityRecord } from './save/album';
import { loadProfile } from './engine/profile';
import { ProfileScreen } from './ui/ProfileScreen';
import { worldFromSave } from './save/worldState';
import { AlbumScreen } from './ui/AlbumScreen';
import { GameScreen } from './ui/GameScreen';
import { LoadingScreen } from './ui/LoadingScreen';
import { MapEditor } from './ui/MapEditor';
import { MapLibraryScreen } from './ui/MapLibraryScreen';
import { NewCityWizard } from './ui/NewCityWizard';
import { SettingsModal } from './ui/SettingsModal';
import { StyleTestScreen } from './ui/StyleTestScreen';
import { TitleScreen } from './ui/TitleScreen';

type Screen = 'title' | 'wizard' | 'loading' | 'game' | 'styles' | 'album' | 'editor' | 'maps' | 'testplay';

type TestCity = { world: TerrainWorld; runId: number };

interface RunningCity {
  world: TerrainWorld;
  clock: ClockState | null;
  id: string;
  /** Bumped to remount the game screen when a different city starts in the same session. */
  runId: number;
}

export default function App() {
  const { i18n } = useTranslation();
  const [screen, setScreen] = useState<Screen>('title');
  const [preferences, setPreferences] = useState<Preferences>(() => loadPreferences());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [config, setConfig] = useState<NewCityConfig | null>(null);
  const [cityId, setCityId] = useState<string>(() => freshCityId());
  const [city, setCity] = useState<RunningCity | null>(null);
  const [wizardError, setWizardError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  /** The editor's map, kept while a test city plays so going back opens the same map. */
  const [editorMap, setEditorMap] = useState<CustomMap | null>(null);
  const [testCity, setTestCity] = useState<TestCity | null>(null);

  const backToEditor = useCallback(() => {
    setTestCity(null);
    setScreen('editor');
  }, []);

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

  const startNewCity = useCallback(() => {
    setCityId(freshCityId());
    setLoadError(null);
  }, []);

  const playRecord = useCallback(
    (record: CityRecord) => {
      // A record whose save cannot be read is offered its latest autosave (saves.md §15).
      const source = record.save ?? record.autosaves[0]?.save;
      if (!source) {
        setLoadError('msg.save.badFile');
        setScreen('album');
        return;
      }
      try {
        const live = worldFromSave(source);
        setCityId(record.id);
        setCity((current) => ({ world: live.world, clock: live.clock, id: record.id, runId: (current?.runId ?? 0) + 1 }));
        setLoadError(null);
        setScreen('game');
      } catch {
        setLoadError('msg.save.badFile');
        setScreen('album');
      }
    },
    [],
  );

  return (
    <>
      {screen === 'title' ? (
        <TitleScreen
          language={preferences.language}
          onLanguage={handleLanguage}
          onNewCity={() => {
            startNewCity();
            openWizard();
          }}
          onContinue={() => setScreen('album')}
          onLoadGame={() => setScreen('album')}
          onProfile={() => setProfileOpen(true)}
          onStyleTest={() => setScreen('styles')}
          onMapEditor={() => {
            setEditorMap(null);
            setScreen('editor');
          }}
          onYourMaps={() => setScreen('maps')}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      ) : screen === 'editor' ? (
        <MapEditor
          initialMap={editorMap ?? undefined}
          onBack={() => {
            setEditorMap(null);
            setScreen('title');
          }}
          onTestPlay={(map) => {
            // Test play builds the city straight from the map's arrays: no generation, no save.
            const world = new TerrainWorld(mapWorldInit(map, { cityName: map.name, mode: 'sandbox' }));
            addStartingRoad(world);
            setEditorMap(map);
            setTestCity((current) => ({ world, runId: (current?.runId ?? 0) + 1 }));
            setScreen('testplay');
          }}
        />
      ) : screen === 'maps' ? (
        <MapLibraryScreen
          onOpen={(map) => {
            setEditorMap(map);
            setScreen('editor');
          }}
          onNew={() => {
            setEditorMap(null);
            setScreen('editor');
          }}
          onBack={() => setScreen('title')}
        />
      ) : screen === 'styles' ? (
        <StyleTestScreen onBack={() => setScreen('title')} />
      ) : screen === 'album' ? (
        <AlbumScreen onPlay={playRecord} onBack={() => setScreen('title')} />
      ) : screen === 'wizard' ? (
        <NewCityWizard
          initialError={wizardError ?? loadError}
          onCancel={() => setScreen(city ? 'game' : 'title')}
          onBuild={(next) => {
            setConfig(next);
            setScreen('loading');
          }}
        />
      ) : screen === 'loading' && config ? (
        <LoadingScreen
          config={config}
          onReady={(built) => {
            setCity((current) => ({
              world: built,
              clock: null,
              id: cityId,
              runId: (current?.runId ?? 0) + 1,
            }));
            setScreen('game');
          }}
          onFailed={() => {
            setWizardError('msg.map.loadFailed');
            setScreen('wizard');
          }}
        />
      ) : screen === 'testplay' && testCity ? (
        <GameScreen
          key={`test-${testCity.runId}`}
          world={testCity.world}
          cityId="test-play"
          language={preferences.language}
          onLanguage={handleLanguage}
          onExitToTitle={backToEditor}
          onOpenAlbum={backToEditor}
          onNewCity={backToEditor}
          testPlay
        />
      ) : city ? (
        <GameScreen
          key={city.runId}
          world={city.world}
          cityId={city.id}
          initialClock={city.clock ?? undefined}
          language={preferences.language}
          onLanguage={handleLanguage}
          onExitToTitle={() => setScreen('title')}
          onOpenAlbum={() => setScreen('album')}
          onNewCity={() => {
            startNewCity();
            openWizard();
          }}
          onMakeMap={() => {
            // §21: the ground and water only — no roads, buildings, districts or money.
            const map = cityToMap(
              {
                size: city.world.size,
                seed: city.world.meta.seed,
                heights: city.world.heights,
                types: city.world.types,
                waterLevels: city.world.waterLevels,
                start: city.world.start,
                roadCells: city.world.roadCells,
              },
              { name: city.world.meta.cityName },
            );
            setEditorMap(map);
            setScreen('editor');
          }}
        />
      ) : null}
      {profileOpen ? <ProfileScreen profile={loadProfile()} onClose={() => setProfileOpen(false)} /> : null}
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
