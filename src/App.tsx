import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { changeLanguage, type Language } from './i18n';
import type { NewCityConfig } from './engine/wizard';
import type { ClockState } from './engine/clock';
import { TerrainWorld } from './engine/world';
import { cityToMap, type CustomMap } from './engine/mapEditor';
import { mapWorldInit } from './engine/mapWorld';
import { addStartingRoad } from './engine/cityLink';
import { applyReducedMotion, applyUiScale, loadPreferences, savePreferences, type Preferences } from './prefs';
import { detectPreset, type QualityPreset } from './render/quality';
import type { ColorMode } from './render/colorBlind';
import { setKeymap } from './ui/hotkeys';
import type { Keymap } from './ui/keymap';
import { audio } from './audio';
import type { AudioVolumes } from './audio/mixer';
import { freshCityId, type CityRecord } from './save/album';
import { loadProfile, restartTutorial, saveProfile } from './engine/profile';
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

  // Accessibility §2: the UI scale is a root font size, so panels and the HUD grow and the 3D view does not.
  useEffect(() => {
    applyUiScale(preferences.uiScale);
  }, [preferences.uiScale]);

  // Accessibility §2: reduced motion reaches every panel (CSS) and the camera (the scene's own prop).
  useEffect(() => {
    applyReducedMotion(preferences.reducedMotion);
  }, [preferences.reducedMotion]);

  // Audio §2: the four channels follow the saved volumes (mute included).
  useEffect(() => {
    audio.setVolumes(preferences.audio);
  }, [preferences.audio]);

  // Accessibility §2: every game shortcut reads the player's key map, not `hotkeys.json`.
  useEffect(() => {
    setKeymap(preferences.keymap);
  }, [preferences.keymap]);

  // Audio §4: the browser blocks sound until a gesture, and a hidden tab goes quiet.
  useEffect(() => {
    const unlock = () => {
      audio.unlock();
    };
    const onVisibility = () => audio.setHidden(document.hidden);
    const onClick = (event: MouseEvent) => {
      const target = event.target as Element | null;
      const button = target?.closest('button');
      if (button && !(button as HTMLButtonElement).disabled) audio.effect('click');
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('click', onClick);
    };
  }, []);

  // Graphics §2: the first launch picks a preset from the device, once, and keeps it.
  useEffect(() => {
    if (preferences.graphics) return;
    const graphics = detectPreset({
      search: window.location.search,
      coarsePointer: window.matchMedia?.('(pointer: coarse)').matches,
      width: window.innerWidth,
    });
    const next = { ...preferences, graphics };
    setPreferences(next);
    savePreferences(next);
  }, [preferences]);

  const handleLanguage = useCallback(
    async (language: Language) => {
      const next = { ...preferences, language };
      setPreferences(next);
      savePreferences(next);
      await changeLanguage(i18n, language);
    },
    [preferences, i18n],
  );

  const handleUiScale = useCallback(
    (uiScale: number) => {
      const next = { ...preferences, uiScale };
      setPreferences(next);
      savePreferences(next);
    },
    [preferences],
  );

  const handleGraphics = useCallback(
    (graphics: QualityPreset) => {
      const next = { ...preferences, graphics };
      setPreferences(next);
      savePreferences(next);
    },
    [preferences],
  );

  const handleAudio = useCallback(
    (audioVolumes: AudioVolumes) => {
      const next = { ...preferences, audio: audioVolumes };
      setPreferences(next);
      savePreferences(next);
    },
    [preferences],
  );

  const handleColorMode = useCallback(
    (colorMode: ColorMode) => {
      const next = { ...preferences, colorMode };
      setPreferences(next);
      savePreferences(next);
    },
    [preferences],
  );

  const handleKeymap = useCallback(
    (keymap: Keymap) => {
      const next = { ...preferences, keymap };
      setPreferences(next);
      savePreferences(next);
    },
    [preferences],
  );

  const handleReducedMotion = useCallback(
    (reducedMotion: boolean) => {
      const next = { ...preferences, reducedMotion };
      setPreferences(next);
      savePreferences(next);
    },
    [preferences],
  );

  const handleShowFps = useCallback(
    (showFps: boolean) => {
      const next = { ...preferences, showFps };
      setPreferences(next);
      savePreferences(next);
    },
    [preferences],
  );

  const handleAutoDropFps = useCallback(
    (autoDropFps: boolean) => {
      const next = { ...preferences, autoDropFps };
      setPreferences(next);
      savePreferences(next);
    },
    [preferences],
  );

  const handleRestartTutorial = useCallback(() => {
    saveProfile(restartTutorial(loadProfile()));
  }, []);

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
          uiScale={preferences.uiScale}
          onUiScale={handleUiScale}
          graphics={preferences.graphics ?? 'high'}
          onGraphics={handleGraphics}
          audio={preferences.audio}
          onAudio={handleAudio}
          colorMode={preferences.colorMode}
          onColorMode={handleColorMode}
          keymap={preferences.keymap}
          onKeymap={handleKeymap}
          reducedMotion={preferences.reducedMotion}
          onReducedMotion={handleReducedMotion}
          showFps={preferences.showFps}
          onShowFps={handleShowFps}
          autoDropFps={preferences.autoDropFps}
          onAutoDropFps={handleAutoDropFps}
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
          uiScale={preferences.uiScale}
          onUiScale={handleUiScale}
          graphics={preferences.graphics ?? 'high'}
          onGraphics={handleGraphics}
          audio={preferences.audio}
          onAudio={handleAudio}
          colorMode={preferences.colorMode}
          onColorMode={handleColorMode}
          keymap={preferences.keymap}
          onKeymap={handleKeymap}
          reducedMotion={preferences.reducedMotion}
          onReducedMotion={handleReducedMotion}
          showFps={preferences.showFps}
          onShowFps={handleShowFps}
          autoDropFps={preferences.autoDropFps}
          onAutoDropFps={handleAutoDropFps}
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
          uiScale={preferences.uiScale}
          onUiScale={handleUiScale}
          graphics={preferences.graphics ?? 'high'}
          onGraphics={handleGraphics}
          audio={preferences.audio}
          onAudio={handleAudio}
          colorMode={preferences.colorMode}
          onColorMode={handleColorMode}
          keymap={preferences.keymap}
          onKeymap={handleKeymap}
          reducedMotion={preferences.reducedMotion}
          onReducedMotion={handleReducedMotion}
          showFps={preferences.showFps}
          onShowFps={handleShowFps}
          autoDropFps={preferences.autoDropFps}
          onAutoDropFps={handleAutoDropFps}
          onRestartTutorial={handleRestartTutorial}
          onClose={() => setSettingsOpen(false)}
        />
      ) : null}
    </>
  );
}
