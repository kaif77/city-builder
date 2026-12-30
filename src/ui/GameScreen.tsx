import { STATUE, advanceSurprises, isUpsideDown, wrongDelivery, type SurpriseNews } from '../engine/surprises';
import { isCalm } from '../engine/calm';
import { CAT_KINDS, SECRET_PHOTO, catFinds, goatFarm, nameCat } from '../engine/animals';
import type { AnimalNews } from '../fun/animals';
import { CatAlbum } from './CatAlbum';
import { advanceDecisions, answerDecision, setDecisionPace } from '../engine/decisions';
import { advanceStores, canStore, classesCommand, classesPrice, IDEAS, isSchool, landfillFull, landfillParkCommand, landfillParkPrice, storeCommand, storePrice, storeRoom } from '../engine/buildingIdeas';
import { BuildingIdea } from './BuildingIdea';
import { DecisionCard } from './DecisionCard';
import { BUILDERS, dressTeam, buildersOn, advanceBuilders, advanceProjects, pauseProject, renameTeam, secondTeam, speedCommand, teamNameKey, cancelWorkCommand, moveUp, notBegun, setBuilders, siteNote, syncBuilders, teamsOf, type Job } from '../engine/builders';
import { BuildersPanel } from './BuildersPanel';
import { BuilderWork } from './BuilderWork';
import { advanceWear, conditionOf, daysToNext, needRepair, repairAllPrice, repairCommand, repairPrice, replaceCommand, replaceOptions, workloadOf, type ReplaceOption } from '../engine/wear';
import { PlantCare } from './PlantCare';
import { advanceCare, fireNotes } from '../engine/growingCare';
import { advanceNeeds, needStatus, refuseNeed } from '../engine/cityNeeds';
import { dateOf } from '../engine/calendar';
import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import balance from '../data/balance.json';
import categories from '../data/categories.json';
import { CommandBus, MAX_UNDO_STEPS, type Command } from '../engine/commands';
import {
  MINUTES_PER_DAY,
  advanceClock,
  createClock,
  formatClock,
  setCycle,
  setPreset,
  setSpeed,
  shouldClockRun,
  togglePause,
  type ClockState,
  type DayPreset,
  type Speed,
} from '../engine/clock';
import { previewForTool, type PreviewResult, type TileCoord } from '../engine/preview';
import {
  ISLANDS,
  ROUNDABOUT_SIZES,
  ROUNDABOUT_TOOL,
  isRoundaboutTool,
  junctionList,
  planRoundabout,
  roundaboutCommand,
  type JunctionList,
  type JunctionPlan,
} from '../engine/junctions';
import {
  DEFAULT_ROAD_SHAPE,
  ROAD_PROFILES,
  ROAD_SHAPES,
  ROAD_SIDES,
  ROAD_TOOL,
  isRoadTool,
  planRoadShape,
  roadCommand,
  roadBlockStart,
  roadType,
  bulldozeRoadCommand,
  planRoadBulldoze,
  ROAD_RULES,
  type RoadBulldozePlan,
  type RoadProfile,
  type RoadShape,
  type RoadSide,
  type RoadType,
  type TileBox,
  endsInWater,
  looseRoadEnd,
} from '../engine/roads';
import { TerrainEditor } from '../engine/terrainEditor';
import {
  BRUSH_SIZES,
  TOOL_BY_ID,
  isTerrainTool,
  lockReason,
  type TerrainToolDef,
} from '../engine/terrainTools';
import { TERRAIN, type TerrainWorld } from '../engine/world';
import { CityScene, type StrokeModifiers } from '../render/CityScene';
import { actionForEvent, bindingForAction, resolveEscape, roadToolIntent } from './hotkeys';
import { CarPicker, ExploreHud } from './ExploreHud';
import {
  carSpot,
  emptyInput,
  walkSpot,
  type ExploreCommand,
  type ExploreConfig,
  type ExploreStatus,
  type SpotResult,
} from '../engine/explore';
import { loadExplorePrefs, saveExplorePrefs, type ExplorePrefs } from '../explorePrefs';
import { PauseMenu } from './PauseMenu';
import { TakeoverScreen } from './TakeoverScreen';
import { BadgePopup } from './BadgePopup';
import { NowOpenCard } from './NowOpenCard';
import { ProfileScreen } from './ProfileScreen';
import { useCitySave } from './useCitySave';
import { useNightSteps } from './useNightSteps';
import { checkCityEnding } from '../engine/cityEnding';
import { evaluateAchievements, recordCityStats, recordCitiesSaved, recordLoanRepaid, badgeById } from '../engine/achievements';
import type { Profile } from '../engine/profile';
import { cityCount } from '../save/album';
import { RoadPanel } from './RoadPanel';
import { DEFAULT_SURFACE } from '../render/roadLook';
import { RoundaboutPopover } from './RoundaboutPopover';
import { RoadProfileSketch } from './RoadProfileSketch';
import { showRoadSketch } from './roadSketch';
import { SettingsModal } from './SettingsModal';
import { PhotoMode } from './PhotoMode';
import { downloadBlob } from './downloadFile';
import {
  PHOTO_FLASH_MS,
  applyFilter,
  captureScale,
  filterCss,
  photoFilter,
  photoFilename,
  tiltShiftBlur,
  tintLayer,
  vignetteLayer,
  type PhotoFilterId,
} from '../render/photoFilter';
import { TutorialCard } from './TutorialCard';
import { ApprovalPanel, type ApprovalTab, type ShownPlace } from './ApprovalPanel';
import { NeedsTab } from './NeedsTab';
import {
  TUTORIAL_STEPS,
  currentStep,
  doneCount,
  noteSignal,
  skipStep,
  tourOpens,
  tutorialShows,
  type TutorialState,
  type TutorialStep,
} from '../engine/tutorial';
import { TerrainPanel, type BrushState } from './TerrainPanel';
import { ZonePanel } from './ZonePanel';
import { PlacePanel } from './PlacePanel';
import { DistrictsPanel } from './DistrictsPanel';
import { UtilityPanel } from './UtilityPanel';
import { ServicesPanel } from './ServicesPanel';
import { RegionPanel } from './RegionPanel';
import { YardPanel } from './YardPanel';
import { SurfacesPanel } from './SurfacesPanel';
import { LandmarksPanel } from './LandmarksPanel';
import { CataloguePanel } from './CataloguePanel';
import { InfoCard } from './InfoCard';
import { InspectorPanel } from './InspectorPanel';
import { toolBelongsTo } from './toolPanels';
import { advanceIndustryDays, industryReport } from '../engine/industry';
import {
  acceptDeal,
  advanceTowns,
  chipInProject,
  declineDeal,
  declineProject,
  noticeOutfall,
  regionReport,
  setContract,
  spareCapacity,
  type ResourceId,
} from '../engine/region';
import { advanceCrimeDays, crimeNotes } from '../engine/crime';
import { ALREADY_BURNING_KEY, besideStreets, engineReaches, fireReport, nearFireStreets, rollFires, startFire, stepFires } from '../engine/fire';
import {
  DISASTERS,
  DISASTER_TOOL,
  REBUILD_RUIN_TOOL,
  advanceDisasterDays,
  canRestore,
  clearRuins,
  disasterReport,
  impactMeteor,
  maybeRandomDisaster,
  pendingMeteor,
  rebuildRuin,
  ruinRebuildCost,
  repairStreets,
  restoreCity,
  ruinAt,
  runDisaster,
  setClassicRandom,
  snapshotCity,
  type DisasterKind,
  type DisasterResult,
} from '../engine/disasters';
import { seedProgression } from '../engine/progression';
import { DisasterPanel } from './DisasterPanel';
import { DeveloperPanel } from './DeveloperPanel';
import { approvalTips, trackTips, type SeenTips, type TipAction } from '../engine/approvalTips';
import { homeMood, unhappiestHome } from '../engine/homeMood';
import { smokeReport } from '../engine/smoke';
import { serviceReasons, type ServiceFix } from '../engine/whoServed';
import { advanceHealthDays, healthNotes, healthReport } from '../engine/health';
import { advanceEducationDays, educationCoverage, educationReport, enrolPupils } from '../engine/education';
import { advanceDeathcareDays, buryAt, canExtendCemetery, cemeteryOutlook, cemeteryPlots, closeCemetery, DEATHCARE, deathcareReport, extendCemeteryCommand, nextSpaceIn } from '../engine/deathcare';
import { PARK_AREA_TOOL, parkAreaCommand, planParkArea } from '../engine/parks';
import {
  DECOR_TABS,
  DECOR_TOOL,
  decorCard,
  decorCardsInTab,
  removeDecorCommand,
  decorCommand,
  planDecorPlacement,
} from '../engine/decor';
import {
  SURFACE_MATERIALS,
  SURFACE_TOOL,
  planSurface,
  surfaceCommand,
  surfaceStrokeCells,
  type SurfaceTool,
} from '../engine/surfaces';
import {
  LANDMARK_CARDS,
  LANDMARK_TOOL,
  landmarkBuilt,
  landmarkCommand,
  planLandmark,
  landmarkCard,
} from '../engine/landmarks';
import {
  markCatalogueSeen,
  unseenCatalogueCount,
  type CatalogueEntry,
  catalogueEntries,
} from '../engine/catalogue';
import { hireManager, managerOf, managerReport, managerShortfall, returnManager } from '../engine/manager';
import { TransportPanel, type TransportTab } from './TransportPanel';
import { serviceVehicleReport } from '../engine/serviceVehicles';
import { cityCommuteMinutes, trafficReport } from '../engine/traffic';
import { JunctionControlCard, type CardArm } from './JunctionControlCard';
import {
  BUS_STOP_TOOL,
  LINE_PICK_TOOL,
  addStop,
  createLine,
  deleteLine,
  planStop,
  removeStop,
  setLineFare,
  setLinePaused,
  setLineVehicles,
  stopNear,
  stopTile,
  stopById,
  stopIsGone,
  transitEditCommand,
  transitReport,
  transitState,
} from '../engine/transit';
import {
  TRAFFIC_CONTROL_TOOL,
  armsOf,
  controlCommand,
  controlTotals,
  controlPrice,
  controlsOf,
  junctionAtCell,
  planControl,
  type ControlType,
} from '../engine/trafficControl';
import {
  SERVICE_INSPECT_TOOL,
  SERVICE_PLACE_TOOL,
  advanceServiceDays,
  cityCoverage,
  schoolLines,
  equipServiceCommand,
  inspectService,
  placeServiceCommand,
  reachCells,
  planServiceEquip,
  planServicePlacement,
  serviceAtCell,
  serviceCard,
  switchService,
  type ServiceId,
  type ServiceRecord,
} from '../engine/services';
import { approvalOf, approvalReport, biggestFall, type ApprovalReasonId } from '../engine/approval';
import { feedFacts } from '../engine/feedFacts';
import { visibleAdvisors, worriedAdvisors } from '../engine/advisors';
import { cityGraphs } from '../engine/graphs';
import { advanceQuests, questsReport } from '../engine/quests';
import {
  advanceScenario,
  chooseFork,
  scenarioById,
  scenarioReport,
  setApprovalReader,
  setCoverageReader,
  setNetReader,
  setTrafficReader,
  setUtilityReader,
  startScenario,
  utcDateOf,
} from '../engine/scenarios';
import { loadProfile, recordDaily, recordScenario, saveProfile } from '../engine/profile';
import { canSwitchMode } from '../engine/wizard';
import { ScenarioObjectiveCard, ScenarioOverlay, type ScenarioPopup } from './ScenarioPanel';
import { forceScenarioDisaster } from '../engine/disasters';
import {
  FEED,
  emitFeed,
  feedHistory,
  feedOf,
  listNews,
  markFeedRead,
  setVerbosity,
  tickerPosts,
  emitFacts,
  refreshFeed,
  unreadCount,
  visiblePosts,
  type FeedPost,
  type Verbosity,
} from '../engine/feed';
import { BudgetPanel } from './BudgetPanel';
import { TownsfolkPanel } from './TownsfolkPanel';
import { LayersPanel } from './LayersPanel';
import {
  POWER_LINE_TOOL,
  POWER_PLACE_TOOL,
  advanceUtilityDays,
  powerAhead,
  powerTomorrow,
  startJoinedPlants,
  type UtilityRecord,
  buildPowerLineCommand,
  placeUtilityCommand,
  planPowerLine,
  planUtilityPlacement,
  solveUtilities,
  utilityCard,
  type UtilityCategoryId,
} from '../engine/utilities';
import { budgetLines, type BudgetGroup } from '../engine/budgetLines';
import {
  budgetForecast,
  budgetMonths,
  budgetOverview,
  closeDay,
  biggestLines,
  closeSound,
  dayHeadline,
  collectTaxes,
  expectedEarnings,
  fundingCosts,
  recentDays,
  setFunding,
  setTaxRate,
  type TaxZone,
} from '../engine/budget';
import { loansReport, payOffLoan, planLoan, takeLoanCommand } from '../engine/loans';
// `useDecree` is an engine command, not a React hook: the alias keeps the linter's hook rule quiet.
import { failureReport } from '../engine/ladder';
import { policiesReport, policyDef, togglePolicy, useDecree as decreeForToday } from '../engine/policies';
import { layerView, type LayerId } from '../engine/layers';
import { bandOf, landValueAtRect, refreshLandValue } from '../engine/landValue';
import {
  advanceChronicle,
  chronicleEntries,
  chronicleReport,
  chronicleYear,
  foundCity,
  recordStage,
  recordTourism,
} from '../engine/chronicle';
import { LEVEL_RULES, advanceBuildingLevels, levelNews, buildingCondition } from '../engine/levels';
import {
  advanceProgression,
  isUnlocked,
  gateResidents,
  progressionOf,
  type Gate,
  stageReport,
  unlockedNames,
  type StageDef,
} from '../engine/progression';
import {
  PLACE_TOOL,
  placeCommand,
  planEdge,
  planMove,
  planPlacement,
  planStretch,
  rotateFront,
  stretchCommand,
  stretchTarget,
} from '../engine/placed';
import { PLACED_CARDS, cardsInCategory, placedCard, type PlacedCard } from '../engine/placedBuildings';
import {
  advanceDistrictDays,
  brushCells,
  createDistrict,
  deleteDistrict,
  declareHeritage,
  DISTRICT_RULES,
  DISTRICT_TOOL,
  districtCommand,
  districtIdAt,
  planDistrictStroke,
  rebuildNow,
  renameDistrict,
  revokeHeritage,
  setDistrictColor,
  setDistrictStyle,
  setDistrictTax,
  setPauseGrowth,
  type TaxZoneId,
} from '../engine/districts';
import { toggleDistrictPolicy } from '../engine/policies';
import { STYLES } from '../engine/styles';
import { ageLots, lotDecayCommand, lotsSummary, type LotAges, type LotEdge } from '../engine/lots';
import { buildingsSummary, demandFor, growCity, type DemandTypeId } from '../engine/buildings';
import { demandFrom, populationReport } from '../engine/population';
import {
  DEZONE_TOOL,
  ZONE_DENSITIES,
  ZONE_TOOL,
  ZONE_TYPES,
  isZoneBrush,
  isZoneTool,
  zoneAtValue,
  zoneDensity,
  zoneType,
  openDensity,
  zoneTypeUnlock,
  zoneUnlock,
  zoneValue,
  type ZoneBrush,
  type ZoneDensityDef,
  type ZoneTypeDef,
} from '../engine/zones';
import { ToolPanel } from './ToolPanel';
import { SupplyPanel, type SupplyView } from './SupplyPanel';
import { buildingSupplyInfo, lackingBuildings, nextOf, plantInfo, supplyNews, utilityChecklist, utilityMeters, type UtilityMeter } from '../engine/supplyInfo';
import { mapTargetAt } from '../engine/mapTarget';
import { officeWaitSentence, type Sentence } from '../engine/lotReason';
import { dateText, endSentence, say } from './sentence';
import { Icon } from './living/Icon';
import { MoreMenu, type MoreItem } from './living/MoreMenu';
import { Rings } from './living/Rings';
import { GroupTabs } from './living/GroupTabs';
import { ToolWheel } from './living/ToolWheel';
import { GROUPS, firstPanel, groupOf, tabName, type GroupId } from './living/groups';
import type { PickedCard } from './living/AllCards';
import type { ProjectTile } from './living/MapLabels';
import { isNarrow, usePhone } from './living/usePhone';
import { moneyState, type StoryTab } from '../engine/cityStory';
import { LABELS, factsNow, mapFacts } from '../engine/mapLabels';
import { SupplyNotice } from './SupplyNotice';
import { WarningNotice } from './WarningNotice';
import signData from '../data/signs.json';
import { drawnHeight } from '../render/cityModels';
import { DemandCard } from './DemandCard';
import { HandStrip } from './HandStrip';
import messages from '../data/messages.json';
import { newsSentence, queueNews, type CityNews } from '../engine/newsQueue';
import { latestVoices, sayThanks, secondsBetween, speakUp } from '../engine/residents';
import { emptyWarningLog, popupSeconds, stepWarningLog, standsOnMap, warningsOnMap, type WarningLog } from '../engine/warningLog';
import { MessageStack, ReadingTime } from './MessageStack';
import { isSmallScreen, rememberFold, rememberedFold, unfoldPanel } from './panelFold';
import { busiestRoad, cityWarnings, type CityWarning, type WarningId } from '../engine/cityWarnings';
import { advanceDemand, demandReasons } from '../engine/demandPace';
import { snapService, snapUtility } from '../engine/placeSnap';
import { zoneNeeds } from '../engine/zoneNeeds';
import { advanceRebuilding, planZoneBrush, rebuildNote, zoneBrushCommand } from '../engine/rebuild';
import { useTopbarHeight } from './useTopbarHeight';
import { FeedPanel } from './FeedPanel';
import { AdvisorsPanel } from './AdvisorsPanel';
import { CityPanel, type CityTab } from './CityPanel';
import { CalendarPanel } from './CalendarPanel';
import { QuestsPanel } from './QuestsPanel';
import { LeftRail, type RailPanel } from './LeftRail';
import { Ticker } from './Ticker';
import type { QualityPreset } from '../render/quality';
import { weatherLook } from '../render/weatherLook';
import type { ColorMode } from '../render/colorBlind';
import type { Keymap } from './keymap';
import { audio } from '../audio';
import { ambienceForZoom, ambienceToneFor, type AudioVolumes } from '../audio/mixer';
import { isNightMinute, musicSceneFor } from '../audio/music';
import { AutoDrop, FpsMeter, stepDownPreset } from '../render/fpsMeter';
import { bulldozeBoxCommand, bulldozeTarget, bulldozeTargetCommand, planBulldozeBox, type BulldozeBoxPlan, type BulldozeTarget } from '../engine/bulldoze';
import { MemoryWatch, memoryWarning } from '../perf/memoryWatch';
import perfBudgets from '../data/perf-budgets.json';
import { SAVE_NOW_EVENT, setUpdatesBlocked } from '../release/updateGate';
import {
  SEASONS,
  WEATHER_NAMES,
  WEATHER_STATES,
  advanceWeatherDays,
  setSeason,
  setWeatherAuto,
  setWeatherCosmetic,
  setWeatherState,
  weatherEffectsOf,
  weatherOf,
} from '../engine/weather';
import {
  noteTourismDisaster,
  setTourismEnabled,
  tourismChronicleKey,
  tourismEnabled as tourismModuleOn,
  tourismReport,
  visitorsOf,
} from '../engine/tourism';
import type { Language } from '../i18n';

/** Days a building stands on a zone that is not its own before its people leave. */
const DECLINE_DAYS = LEVEL_RULES.decline.wrongZoneDays;
const looseEndKey = (gap: number) => (gap === 0 ? 'msg.roads.looseTouch' : 'msg.roads.looseGap');

interface Props {
  world: TerrainWorld;
  /** The album id this city is saved under (Phase 14). */
  cityId: string;
  /** The clock a loaded city was saved with; a new city starts its own. */
  initialClock?: ClockState;
  language: Language;
  onLanguage: (language: Language) => void;
  /** Settings → Interface: the UI scale, already applied to the page. */
  uiScale: number;
  onUiScale: (scale: number) => void;
  /** Settings → Graphics: the preset the 3D scene uses. */
  graphics: QualityPreset;
  onGraphics: (preset: QualityPreset) => void;
  /** Settings → Sound: the four volumes and mute. */
  audio: AudioVolumes;
  onAudio: (volumes: AudioVolumes) => void;
  /** Settings → Interface: the colour-blind palette for overlays, zones and the preview. */
  colorMode: ColorMode;
  onColorMode: (mode: ColorMode) => void;
  /** Settings → Controls: the player's key map. */
  keymap: Keymap;
  onKeymap: (keymap: Keymap) => void;
  /** Accessibility §2: fewer animations and a stepped camera. */
  reducedMotion: boolean;
  onReducedMotion: (on: boolean) => void;
  /** graphics-settings.md §2: show the frames-per-second counter in the top bar. */
  showFps: boolean;
  onShowFps: (on: boolean) => void;
  /** graphics-settings.md §4: drop a preset once per session when the game stays under 25 FPS. */
  autoDropFps: boolean;
  onAutoDropFps: (on: boolean) => void;
  slowForWarnings: boolean;
  onSlowForWarnings: (on: boolean) => void;
  /** The haze over smoky ground in the normal game (pollution.md §6). */
  smokeHaze: boolean;
  onSmokeHaze: (on: boolean) => void;
  onExitToTitle: () => void;
  onOpenAlbum: () => void;
  onNewCity: () => void;
  /** Turn this city's ground into a map in the editor (map-editor.md §21). */
  onMakeMap?: () => void;
  /** A city on the editor's map, played for a look (map-editor.md §6): nothing is saved. */
  testPlay?: boolean;
}

const CATEGORIES = categories as Array<{ id: string; labelKey: string; hotkey: string | null }>;
/** The parts of the Living Map frame the first picture does not need: they load right after the game. */
const StoryPanel = lazy(() => import('./living/late').then((part) => ({ default: part.StoryPanel })));
const AllCards = lazy(() => import('./living/late').then((part) => ({ default: part.AllCards })));
const MapLabels = lazy(() => import('./living/late').then((part) => ({ default: part.MapLabels })));

const QuickTour = lazy(() => import('./living/late').then((part) => ({ default: part.QuickTour })));

const LABELS_KEY = 'terra-nova.map-labels';
const hotkeyOf = (panel: string) => bindingForAction(`tools.${panel}`) ?? null;

const ACTION_TO_CATEGORY = new Map(
  CATEGORIES.filter((category) => category.hotkey).map((category) => [category.hotkey as string, category.id]),
);

const SPEED_BY_ACTION: Record<string, Speed> = {
  'speed.x1': 1,
  'speed.x2': 2,
  'speed.x4': 4,
};

const SIZE_KEYS: string[] = BRUSH_SIZES.map((size) => size.key);
/** A bulldoze box over more road tiles than this asks once before it goes (bulldoze spec, aspect 2). */
const BULLDOZE_CONFIRM_TILES = 10;

/** Keep the brush on a straight line from where the stroke started (Shift+drag). */
function straighten(start: TileCoord, tile: TileCoord): TileCoord {
  return Math.abs(tile.x - start.x) >= Math.abs(tile.z - start.z) ? { x: tile.x, z: start.z } : { x: start.x, z: tile.z };
}

/**
 * The scenario runner needs five city readings it must not import (each one would make a circle:
 * traffic → pollution → traffic, coverage → services → …). The screen hands the real functions
 * over once, at module load, so `scenarios.ts` stays a leaf module a test can drive on its own.
 */
setApprovalReader(approvalOf);
setNetReader((world) => budgetForecast(world).net);
setTrafficReader((world) => trafficReport(world));
setCoverageReader((world) => cityCoverage(world));
setUtilityReader((world) => solveUtilities(world));

/** The four fixed lights the day-night spec offers, in the order the panel shows them. */
const DAY_PRESETS: readonly DayPreset[] = ['morning', 'afternoon', 'evening', 'night'];

/** The graphics preset names, for the auto-drop toast (graphics-settings.md §4). */
const PRESET_LABEL_KEYS: Record<QualityPreset, string> = {
  low: 'settings.graphicsLow',
  medium: 'settings.graphicsMedium',
  high: 'settings.graphicsHigh',
};

export function GameScreen({
  world,
  cityId,
  initialClock,
  language,
  onLanguage,
  uiScale,
  onUiScale,
  graphics,
  onGraphics,
  audio: audioVolumes,
  onAudio,
  colorMode,
  onColorMode,
  keymap,
  onKeymap,
  reducedMotion,
  onReducedMotion,
  showFps,
  onShowFps,
  autoDropFps,
  onAutoDropFps,
  slowForWarnings,
  onSlowForWarnings,
  smokeHaze,
  onSmokeHaze,
  onExitToTitle,
  onOpenAlbum,
  onNewCity,
  onMakeMap,
  testPlay = false,
}: Props) {
  const { t, i18n } = useTranslation();
  // The small figures that only make people smile come after the game itself has started.
  const [fun, setFun] = useState<{ create: typeof import('../fun').createFun; host: import('../fun').FunHost } | null>(null);
  useEffect(() => {
    let here = true;
    void Promise.all([import('../fun'), import('../i18n/late')])
      .then(([layer, texts]) => {
        texts.addLateTexts(i18n);
        if (here) setTextsReady(true);
        if (here) setFun({ create: layer.createFun, host: { t: (key, vars) => i18n.t(key, vars), sound: (name) => audio.effect(name), animal: (news) => animalRef.current(news) } });
      })
      .catch(() => {
        // Without its words there is no tour, and the city must not wait for it. It comes back with the next new city.
        if (here) setTourOpen(false);
      });
    return () => {
      here = false;
    };
  }, [i18n]);
  // The words over the signs come late too. Until they are here nothing about a building is said twice; if they never come, the side says it.
  type Signs = typeof import('../signs') & { layer: import('../signs').SignLayer };
  const [signs, setSigns] = useState<Signs | 'none' | null>(null);
  const signsRef = useRef<Signs | null>(null);
  signsRef.current = signs === 'none' ? null : signs;
  useEffect(() => {
    let here = true;
    void Promise.all([import('../signs'), import('../i18n/late')])
      .then(([part, texts]) => {
        texts.addLateTexts(i18n);
        const layer = new part.SignLayer(world, {
          warnings: () => warningsRef.current,
          clock: () => ({ day: clockRef.current.day, hour: clockRef.current.day * 24 + Math.floor(clockRef.current.minute / 60) }),
          text: (pin) => part.signWords(i18n.t, world, pin, warningsRef.current).text,
          sound: () => audio.effect('notice'),
        });
        if (here) setSigns({ ...part, layer });
      })
      .catch(() => here && setSigns('none'));
    return () => {
      here = false;
    };
  }, [i18n, world]);
  const warningsRef = useRef<readonly CityWarning[]>([]);
  const animalRef = useRef<(news: AnimalNews) => void>(() => undefined);
  const [cityTab, setCityTab] = useState<CityTab>('graphs');
  const topbarRef = useRef<HTMLElement>(null);
  useTopbarHeight(topbarRef);
  const busRef = useRef<CommandBus>(new CommandBus(MAX_UNDO_STEPS));
  const editorRef = useRef<TerrainEditor>(new TerrainEditor(world, busRef.current));
  /** A brand-new free city waits: its first day starts with the player's first change, not with the loading screen (play-test 1). */
  const waitingRef = useRef(!initialClock && !testPlay && world.meta.mode !== 'scenario' && world.buildings.length === 0);
  const [clock, setClock] = useState<ClockState>(() => initialClock ?? createClock(waitingRef.current ? { speed: 0, resumeSpeed: 1 } : {}));
  /** Photo mode (photo-mode.md §2): its own filter, camera speed and light; never saved. */
  const [photoMode, setPhotoMode] = useState(false);
  const photoRef = useRef(false);
  photoRef.current = photoMode;
  const [photoFilterId, setPhotoFilterId] = useState<PhotoFilterId>('normal');
  const [photoSpeed, setPhotoSpeed] = useState(1);
  const [photoMinute, setPhotoMinute] = useState(() => (initialClock ?? createClock()).minute);
  const [photoSaving, setPhotoSaving] = useState(false);
  const [photoFlash, setPhotoFlash] = useState(false);
  const captureRef = useRef<(() => HTMLCanvasElement | null) | null>(null);
  /**
   * Walk and drive mode (walk-mode.md, drive-mode.md). A session is the scene's whole instruction; the
   * clock waits while one runs, and the rest of the interface is put away like in photo mode.
   */
  const [exploreSession, setExploreSession] = useState<ExploreConfig | null>(null);
  const exploreRef = useRef<ExploreConfig | null>(null);
  exploreRef.current = exploreSession;
  const [drivePicker, setDrivePicker] = useState<{ cell: TileCoord | null } | null>(null);
  const [explorePrefs, setExplorePrefs] = useState<ExplorePrefs>(() => loadExplorePrefs());
  const [exploreStatus, setExploreStatus] = useState<ExploreStatus | null>(null);
  const [exploreNote, setExploreNote] = useState<string | null>(null);
  const exploreSignal = useRef(0);
  const exploreInputRef = useRef(emptyInput());
  const exploreCommandRef = useRef<ExploreCommand | null>(null);
  const pickCellRef = useRef<(() => TileCoord | null) | null>(null);
  const floatRef = useRef<((text: string, good: boolean, x: number, z: number) => void) | null>(null);
  const exploreNoteTimer = useRef<number | undefined>(undefined);
  const lastExploreCount = useRef(0);
  /** H hides the whole interface (photo-mode.md §2); it stays until H or Esc. */
  const [hideUi, setHideUi] = useState(false);
  const hideUiRef = useRef(hideUi);
  hideUiRef.current = hideUi;
  /** Seasons & weather (§5): the state lives on the world; this bumps a redraw after a change. */
  const [weather, setWeather] = useState(() => ({ ...weatherOf(world, clock.day) }));
  const weatherEffects = useMemo(() => weatherEffectsOf(weather), [weather]);
  /** §6, §12: what the sky looks like in the scene, and whether it is tint only. */
  const weatherVisual = weatherLook(weather.state, { preset: graphics, reducedMotion });
  /** Tourism (§5): the module switch lives on the world, so a saved city keeps its choice. */
  const [tourismOn, setTourismOn] = useState(() => tourismModuleOn(world));
  const syncTourism = useCallback(() => setTourismOn(tourismModuleOn(world)), [world]);
  /** Re-read the world's weather block after a change and redraw the panel. */
  const syncWeather = useCallback(() => setWeather({ ...weatherOf(world) }), [world]);
  useEffect(() => {
    setWeather({ ...weatherOf(world, clock.day) });
  }, [world, clock.day]);
  const weatherDayRef = useRef(clock.day);
  const tourismDayRef = useRef(clock.day);
  /** graphics-settings.md §2/§4: the FPS counter and the once-per-session auto-drop. */
  const [fps, setFps] = useState(0);
  const fpsMeterRef = useRef(new FpsMeter());
  const autoDropRef = useRef(new AutoDrop());
  const [timeMenu, setTimeMenu] = useState(false);
  // The Living Map frame (hud-toolbar.md): the story behind a ring, the menu, the tool wheel and the labels.
  const phone = usePhone();
  const [storyTab, setStoryTab] = useState<StoryTab>('money');
  const [moreOpen, setMoreOpen] = useState(false);
  const [wheelShown, setWheelShown] = useState(() => !isNarrow());
  const [textsReady, setTextsReady] = useState(false);
  const [labelsOn, setLabelsOn] = useState(() => {
    try {
      return window.localStorage.getItem(LABELS_KEY) !== 'off';
    } catch {
      return true;
    }
  });
  const [placedLabels, setPlacedLabels] = useState<ReadonlySet<string>>(() => new Set());
  const projectRef = useRef<ProjectTile | null>(null);
  // On a phone the wheel lies over the map, so it folds away as soon as something else needs the room.
  useEffect(() => {
    setWheelShown(!phone);
  }, [phone]);
  const [armedTool, setArmedTool] = useState<string | null>(null);
  const [openPanel, setOpenPanel] = useState<string | null>(null);
  useEffect(() => {
    if (phone && openPanel) setWheelShown(false);
  }, [openPanel, phone]);
  /** Utilities (P-4.2): the open tab and the picked card, and the power-line drag. */
  const [utilityCategory, setUtilityCategory] = useState<UtilityCategoryId>('power');
  const [utilityCardId, setUtilityCardId] = useState<string | null>(null);
  const utilityCardRef = useRef<string | null>(null);
  const lineStartRef = useRef<TileCoord | null>(null);
  /** Services (P-6.2): the open tab and the picked card; the card is in a ref too, for the preview. */
  const [serviceTab, setServiceTab] = useState<ServiceId>('education');
  const [serviceCardId, setServiceCardId] = useState<string | null>(null);
  const serviceCardRef = useRef<string | null>(null);
  /** The building the inspector (P-6.3) is explaining, or null. */
  const [inspectId, setInspectId] = useState<string | null>(null);
  /** The map layer that is open (P-4.5), or null. */
  const [layerId, setLayerId] = useState<LayerId | null>(null);
  /** The utilities card: the checklist, or one building's or plant's supply (R1 and R3). */
  /** The open utilities card. Only the id is kept: its figures are read fresh on every redraw. */
  const [supplyView, setSupplyView] = useState<
    { kind: 'checklist' } | { kind: 'plant'; id: string } | { kind: 'building'; id: string; lack?: UtilityCategoryId } | null
  >(null);
  /** The simple card of a thing with no numbers of its own: a landmark, a bus stop, a decoration. */
  const [infoTile, setInfoTile] = useState<TileCoord | null>(null);
  /** "Power is nearly full", and which utilities have already said so. */
  const [budgetTab, setBudgetTab] = useState<'overview' | 'funding'>('overview');
  const [supplyNotice, setSupplyNotice] = useState<UtilityMeter | null>(null);
  const supplyToldRef = useRef(new Set<UtilityCategoryId>());
  // Any tool panel or armed tool takes the screen back from the utilities card.
  useEffect(() => {
    if (openPanel || armedTool) {
      setSupplyView(null);
      setInfoTile(null);
    }
  }, [openPanel, armedTool]);
  useEffect(() => {
    if (openPanel) setInspectId(null);
  }, [openPanel]);
  /** One card at a time: opening one puts every other card away, and `null` closes them all. */
  const openMapCard = useCallback((tile: TileCoord | null) => {
    const target = tile ? mapTargetAt(world, tile) : null;
    setSupplyView(target && (target.type === 'building' || target.type === 'plant') ? { kind: target.type, id: target.id } : null);
    setInspectId(target?.type === 'service' ? target.id : null);
    setInfoTile(target?.type === 'info' ? tile : null);
    if (target) setApprovalOpen(false);
  }, [world]);
  /** Transport (P-11.4): the open tab, a counter that redraws its numbers, and the new line in hand. */
  const [transportTab, setTransportTab] = useState<TransportTab>('bus');
  const [transportTick, setTransportTick] = useState(0);
  const [linePicking, setLinePicking] = useState(false);
  const [lineDraft, setLineDraft] = useState<string[]>([]);
  const lineDraftRef = useRef<string[]>([]);
  /** Traffic control (P-11.3): the control picked and the junction card that is open. */
  const [controlType, setControlType] = useState<ControlType>('signal');
  const [controlCard, setControlCard] = useState<{ nodeId: string; x: number; y: number } | null>(null);
  /** What the city just earned (P-7.4), and the glow over a new service's reach. */
  const [nowOpen, setNowOpen] = useState<Gate[]>([]);
  const [reachFlash, setReachFlash] = useState<{ cells: ReturnType<typeof reachCells> } | null>(null);
  /** The celebration card a stage change opens (P-7.4); null when nothing was reached. */
  const [celebration, setCelebration] = useState<{
    stage: StageDef;
    from: StageDef;
    unlocks: string[];
  } | null>(null);
  const [paused, setPaused] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [unsavedPrompt, setUnsavedPrompt] = useState(false);
  const [revision, setRevision] = useState(0);
  const [history, setHistory] = useState(0);
  const [preview, setPreview] = useState<{ result: PreviewResult; x: number; y: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  /** Where a toast's Show button flies the camera (P-6.5: the alert for a fire). */
  const [toastFocus, setToastFocus] = useState<TileCoord | null>(null);
  const [toastCount, setToastCount] = useState(0);
  /** Where the camera was last sent; apart from `toastFocus`, or an unrelated message grew a Show button. */
  const [flyTarget, setFlyTarget] = useState<(TileCoord & { side?: number; lift?: number }) | null>(null);
  /** Which thing of each budget group was shown last, so the button walks through them. */
  const budgetShownRef = useRef(new Map<string, string>());
  const [focusSignal, setFocusSignal] = useState(0);
  /** Disasters (Phase 10): the picked disaster, its tornado trail, the alert card, the dev panel. */
  const [disasterKind, setDisasterKind] = useState<DisasterKind | null>(null);
  const disasterKindRef = useRef<DisasterKind | null>(null);
  disasterKindRef.current = disasterKind;
  const disasterPathRef = useRef<TileCoord[]>([]);
  const disasterJustCommittedRef = useRef(false);
  const meteorTimerRef = useRef<number | null>(null);
  const [disasterAlert, setDisasterAlert] = useState<{
    kind: DisasterKind;
    x: number;
    z: number;
    text: string;
  } | null>(null);
  const [devOpen, setDevOpen] = useState(false);
  const [devSpawn, setDevSpawn] = useState<DisasterKind | null>(null);
  const [brush, setBrush] = useState<BrushState>({
    brushKey: TERRAIN.brush.defaultSize,
    strength: TERRAIN.brush.defaultStrength,
    soft: true,
    width: 1,
  });
  const [roadTypeId, setRoadTypeId] = useState<string>(ROAD_RULES.defaultType);
  /** Roundabout tool (F-2.3): the size and island the popover and the hover footprint use. */
  const [roundaboutPick, setRoundaboutPick] = useState<{ sizeId: string; islandId: string }>({
    sizeId: ROUNDABOUT_SIZES[0].id,
    islandId: ISLANDS[0],
  });
  const roundaboutPickRef = useRef(roundaboutPick);
  roundaboutPickRef.current = roundaboutPick;
  /** The open roundabout popover: which junction, and where it was clicked (screen pixels). */
  const [junctionOpen, setJunctionOpen] = useState<{ nodeId: string; x: number; y: number } | null>(null);
  const [targetHeight, setTargetHeight] = useState<number | null>(null);
  const [elevation, setElevation] = useState(false);
  const [homeSignal, setHomeSignal] = useState(0);
  const [demoSignal, setDemoSignal] = useState(0);
  const [stats, setStats] = useState({ money: world.treasury, population: world.population });
  /** Saving (Phase 14): autosave, Ctrl+S, the two-tab lock and the "saved just now" marker. */
  const night = useNightSteps(clock.day, world.population);
  const nightBusyRef = night.busyRef;
  const weatherDay = night.dayOf('weather');
  const tourismDay = night.dayOf('tourism');
  const lotDay = night.dayOf('lots');
  const regionDay = night.dayOf('region');
  const budgetDay = night.dayOf('budget');
  const fireDay = night.dayOf('fire');
  const healthDay = night.dayOf('health');
  const educationDay = night.dayOf('education');
  const needsDay = night.dayOf('needs');
  const progressDay = night.dayOf('progress');
  const scenarioDay = night.dayOf('scenario');
  const questDay = night.dayOf('quests');
  const landDay = night.dayOf('land');
  const feedDay = night.dayOf('feed');
  const demandDay = night.dayOf('demand');
  const deathcareDay = night.dayOf('deathcare');
  const growthDay = night.dayOf('growth');
  const citySave = useCitySave({ world, clock, beforeSave: night.finishNight, cityId, revision, language, persist: !testPlay });
  const saveNowRef = useRef(citySave.saveNow);
  saveNowRef.current = citySave.saveNow;

  // pwa-release.md §2g: the update toast asks for a save before it reloads the page.
  useEffect(() => {
    const saveNow = () => {
      void saveNowRef.current();
    };
    window.addEventListener(SAVE_NOW_EVENT, saveNow);
    return () => window.removeEventListener(SAVE_NOW_EVENT, saveNow);
  }, []);

  // pwa-release.md §5/§20: photo mode and walk/drive own the screen, so the toast waits.
  useEffect(() => {
    setUpdatesBlocked('photo', photoMode);
    return () => setUpdatesBlocked('photo', false);
  }, [photoMode]);

  useEffect(() => {
    setUpdatesBlocked('explore', exploreSession !== null);
    return () => setUpdatesBlocked('explore', false);
  }, [exploreSession]);
  const [unsavedTarget, setUnsavedTarget] = useState<'new' | 'exit'>('new');

  /** Badges (Phase 14): the profile, the popup queue and the real-minutes counter Hour Planner reads. */
  const [profile, setProfile] = useState<Profile>(() => loadProfile());
  // Phase 15A step 3: the first-steps guide. Its signals live in the profile (tutorial.md §10), so
  // a hidden or finished guide stays away in every city, not only this one.
  const [tutorial, setTutorial] = useState<TutorialState>(() => loadProfile().tutorial);
  const tutorialRef = useRef(tutorial);
  const [tutorialCollapsed, setTutorialCollapsed] = useState(false);
  /** The quick tour of the screen (tutorial.md §22): the city waits while it is open. */
  const [tourOpen, setTourOpen] = useState(() => tourOpens(world.meta.mode, tutorial, waitingRef.current, testPlay));
  /** The Approval number's own card: each reason in points. */
  const [approvalOpen, setApprovalOpen] = useState(false);
  const [approvalStart, setApprovalStart] = useState<ApprovalTab>('why');
  useEffect(() => {
    if (!approvalOpen) setApprovalStart('why');
  }, [approvalOpen]);
  // The City panel opens on its graphs too; only a new cat photo asks for the album.
  useEffect(() => {
    if (openPanel !== 'city') setCityTab('graphs');
  }, [openPanel]);
  /** The approval tips this player has seen, so a finished one can say what it really gained. */
  const tipsSeenRef = useRef<SeenTips>(new Map());
  const [tutorialFlash, setTutorialFlash] = useState(false);
  const [tutorialPulse, setTutorialPulse] = useState<{ selector: string; at: number } | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [badgeQueue, setBadgeQueue] = useState<string[]>([]);
  const playedMinutesRef = useRef(0);

  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const settingsRef = useRef(settingsOpen);
  settingsRef.current = settingsOpen || tourOpen;
  const brushRef = useRef(brush);
  brushRef.current = brush;
  const targetRef = useRef(targetHeight);
  targetRef.current = targetHeight;
  const armedRef = useRef(armedTool);
  armedRef.current = armedTool;
  const roadTypeRef = useRef(roadTypeId);
  roadTypeRef.current = roadTypeId;
  /** Drawing shape of the road tool (the panel's shape buttons read and set this; Freebuff wires them in F-2.2). */
  const [roadShape, setRoadShape] = useState<RoadShape>(DEFAULT_ROAD_SHAPE);
  const roadShapeRef = useRef(roadShape);
  roadShapeRef.current = roadShape;
  /** Height profile of the road tool (V), the level stepper's offset, the steep override and the side treatment. */
  const [roadProfile, setRoadProfile] = useState<RoadProfile>('follow');
  const [levelOffset, setLevelOffset] = useState(0);
  const [steepOverride, setSteepOverride] = useState(false);
  const [roadSide, setRoadSide] = useState<RoadSide>('auto');
  /** The surface new roads are drawn in (F-2.5). Cosmetic only, so it never changes a price. */
  const [roadSurface, setRoadSurface] = useState<string>(DEFAULT_SURFACE);
  const roadSurfaceRef = useRef(roadSurface);
  roadSurfaceRef.current = roadSurface;
  const roadProfileRef = useRef(roadProfile);
  roadProfileRef.current = roadProfile;
  const levelOffsetRef = useRef(levelOffset);
  levelOffsetRef.current = levelOffset;
  const steepOverrideRef = useRef(steepOverride);
  steepOverrideRef.current = steepOverride;
  const roadSideRef = useRef(roadSide);
  roadSideRef.current = roadSide;
  const changeShapeRef = useRef<(shape: RoadShape) => void>(() => undefined);
  const chooseProfileRef = useRef<(profile: RoadProfile) => void>(() => undefined);
  const chooseSideRef = useRef<(side: RoadSide) => void>(() => undefined);
  const setLevelExactRef = useRef<(metres: number) => void>(() => undefined);
  /** Arc shape: the point already picked on the curve. The drag start lives in roadDragRef. */
  const arcMidRef = useRef<TileCoord | null>(null);
  /** 0 = nothing picked, 1 = start picked, 2 = start and middle point picked (the next click is the end). */
  const [arcStage, setArcStage] = useState(0);
  /** Goes up when the preview must be redrawn without a pointer move (Shift, the shape key, Esc steps). */
  const [previewSignal, setPreviewSignal] = useState(0);
  const refreshPreviewNow = useCallback(() => setPreviewSignal((value) => value + 1), []);
  const resetArc = useCallback(() => {
    arcMidRef.current = null;
    setArcStage(0);
  }, []);
  /** Shift held: a road drag becomes one straight line at a 15° step. */
  const shiftHeldRef = useRef(false);
  useEffect(() => {
    // The preview is redrawn the moment Shift goes down or up, not on the next pointer move (F-07).
    const track = (event: KeyboardEvent) => {
      if (shiftHeldRef.current !== event.shiftKey) {
        shiftHeldRef.current = event.shiftKey;
        refreshPreviewNow();
      }
    };
    const release = () => {
      if (shiftHeldRef.current) {
        shiftHeldRef.current = false;
        refreshPreviewNow();
      }
    };
    window.addEventListener('keydown', track);
    window.addEventListener('keyup', track);
    window.addEventListener('blur', release);
    window.addEventListener('focus', release);
    return () => {
      window.removeEventListener('keydown', track);
      window.removeEventListener('keyup', track);
      window.removeEventListener('blur', release);
      window.removeEventListener('focus', release);
    };
  }, [refreshPreviewNow]);
  // Test and panel hook for the shape tool state.
  /** The roundabout work, filled in on every render where world and bus are current (C-2.3). */
  const roundaboutApiRef = useRef<{
    plan: (nodeId: string, sizeId: string, islandId: string) => JunctionPlan;
    commit: (nodeId: string, sizeId: string, islandId: string) => boolean;
    junctions: () => JunctionList;
  } | null>(null);
  useEffect(() => {
    const holder = window as unknown as { __terraRoad?: unknown };
    const hook = {
      get shape() {
        return roadShapeRef.current;
      },
      setShape: (shape: RoadShape) => changeShapeRef.current(shape),
      get arcStage() {
        return arcMidRef.current ? 2 : roadDragRef.current ? 1 : 0;
      },
      /** How many tiles the pencil trail has right now (tests and debugging). */
      get trailLength() {
        return trailRef.current?.length ?? 0;
      },
      get profile() {
        return roadProfileRef.current;
      },
      get levelOffset() {
        return levelOffsetRef.current;
      },
      get side() {
        return roadSideRef.current;
      },
      get steepOverride() {
        return steepOverrideRef.current;
      },
      // The panel's settings row writes the same state the keys do (C-2.2.4 built the getters).
      setProfile: (profile: RoadProfile) => chooseProfileRef.current(profile),
      setSide: (side: RoadSide) => chooseSideRef.current(side),
      setLevelOffset: (metres: number) => setLevelExactRef.current(metres),
      // Roundabouts (C-2.3): plan and build on a junction node id; list every junction.
      // The real work lives in roundaboutApiRef, filled in below where world and bus live.
      junctions: () => roundaboutApiRef.current?.junctions() ?? [],
      planRoundabout: (nodeId: string, sizeId: string, islandId: string): JunctionPlan | null =>
        roundaboutApiRef.current?.plan(nodeId, sizeId, islandId) ?? null,
      commitRoundabout: (nodeId: string, sizeId: string, islandId: string): boolean =>
        roundaboutApiRef.current?.commit(nodeId, sizeId, islandId) ?? false,
    };
    holder.__terraRoad = hook;
    return () => {
      if (holder.__terraRoad === hook) delete holder.__terraRoad;
    };
  }, []);
  useEffect(() => {
    if (!armedTool || !isRoadTool(armedTool)) {
      roadDragRef.current = null;
      trailRef.current = null;
      resetArc();
    }
  }, [armedTool, resetArc]);
  const clockRef = useRef(clock);
  clockRef.current = clock;
  /** Where the current road drag began (null when no road is being drawn). */
  const roadDragRef = useRef<TileCoord | null>(null);
  /** Curve shape (the pencil): the tiles the pointer has been over since the press, in order. */
  const trailRef = useRef<TileCoord[] | null>(null);
  const clearTrail = useCallback(() => {
    trailRef.current = null;
  }, []);
  const strokeStartRef = useRef<TileCoord | null>(null);
  /** The parks generator's first cell, while an area is being dragged (P-6.9). */
  const parkAreaStartRef = useRef<TileCoord | null>(null);
  /** True right after a parks drag: the click the browser fires on release must not act again. */
  const parkAreaJustCommittedRef = useRef(false);
  /** Where a bulldoze drag box began (null when no box is being dragged). */
  const bulldozeBoxRef = useRef<TileCoord | null>(null);
  /** Where a zone rectangle began, and the type/density it paints (P-3.1). */
  const zoneDragRef = useRef<TileCoord | null>(null);
  /** The freehand brush's trail, in the order the pointer met the cells (P-3.2). */
  const zoneTrailRef = useRef<TileCoord[] | null>(null);
  const [zoneBrush, setZoneBrush] = useState<ZoneBrush>('rect');
  const zoneBrushRef = useRef(zoneBrush);
  zoneBrushRef.current = zoneBrush;
  // Districts (Phase 13): which district the brush paints (null = the City's own land) and the
  // brush size. A press-and-release paints one square; each stroke is one undo step.
  const [districtId, setDistrictId] = useState<number | null>(null);
  const districtIdRef = useRef<number | null>(districtId);
  districtIdRef.current = districtId;
  const [districtBrush, setDistrictBrush] = useState<number>(DISTRICT_RULES.brushSizes[DISTRICT_RULES.defaultBrushIndex]);
  const districtBrushRef = useRef(districtBrush);
  districtBrushRef.current = districtBrush;
  const districtDragRef = useRef<TileCoord | null>(null);
  /** Idle days per lot, and the last day the lots were counted (P-3.3 decay). */
  const lotAgesRef = useRef<LotAges>({});
  const lotDayRef = useRef(clockRef.current.day);
  const budgetDayRef = useRef(clockRef.current.day);
  const regionDayRef = useRef(clockRef.current.day);
  const fireDayRef = useRef(clockRef.current.day);
  const healthDayRef = useRef(clockRef.current.day);
  const educationDayRef = useRef(clockRef.current.day);
  const needsDayRef = useRef(clockRef.current.day);
  const [, setNeedsTick] = useState(0);
  const deathcareDayRef = useRef(clockRef.current.day);
  const landDayRef = useRef(clockRef.current.day);
  const progressDayRef = useRef(clockRef.current.day);
  const feedDayRef = useRef(clockRef.current.day);
  /** Yesterday's approval lines, so a fall can name what fell. */
  const moodReasonsRef = useRef<Record<ApprovalReasonId, number> | null>(null);
  /** The scenario runner's clock, in game hours (Phase 12). */
  const scenarioHourRef = useRef(clockRef.current.day * 24 + Math.floor(clockRef.current.minute / 60));
  const questDayRef = useRef(clockRef.current.day);
  const [scenarioPopup, setScenarioPopup] = useState<ScenarioPopup>(null);
  /** Bumped whenever the runner moves, so the card redraws. */
  const [scenarioTick, setScenarioTick] = useState(0);
  const [, setScenarioPersist] = useState(0);
  /** Bumped when a slider moves, so the panel redraws the money and mood numbers. */
  const [, setBudgetTick] = useState(0);
  /** Clock progress in days (whole day plus the part of the day gone), for continuous growth. */
  const growthDayRef = useRef(clockRef.current.day + clockRef.current.minute / MINUTES_PER_DAY);
  const [zonePick, setZonePick] = useState({ typeId: ZONE_TYPES[0].id, densityId: ZONE_DENSITIES[0].id });
  const zonePickRef = useRef(zonePick);
  zonePickRef.current = zonePick;
  /**
   * The card being placed, its floors, its look and the front the player turned (P-3.5); a click
   * places the card's own size and `front: null` means "face the nearest street".
   */
  const [placePick, setPlacePick] = useState({
    cardId: PLACED_CARDS[0].id,
    floors: PLACED_CARDS[0].floors.default,
    variant: 0,
    front: null as LotEdge | null,
  });
  const placePickRef = useRef(placePick);
  placePickRef.current = placePick;
  /** Where a placement drag began, so the outline grows from the anchor. */
  const placeDragRef = useRef<TileCoord | null>(null);
  /** The placed building a press began on: letting go stretches it instead of placing a new one. */
  const stretchRef = useRef<string | null>(null);
  /** The front the last preview showed, so R turns it from what is on screen. */
  const lastPlaceFrontRef = useRef<LotEdge | null>(null);
  /** Which resize gesture a press on your own building began (P-3.5 steps 3–4). */
  const edgeModeRef = useRef<'stretch' | 'wing' | 'cut'>('stretch');
  /** Move mode: pick one of your buildings up, then put it down (P-3.5 step 4). */
  const [moveStage, setMoveStage] = useState<'off' | 'pick' | 'place'>('off');
  const moveStageRef = useRef(moveStage);
  moveStageRef.current = moveStage;
  const [movingId, setMovingId] = useState<string | null>(null);
  const movingIdRef = useRef<string | null>(null);
  movingIdRef.current = movingId;
  /** A box over more than 10 road tiles, waiting for the player's Remove. */
  const [confirmBox, setConfirmBox] = useState<{ box: TileBox; plan: BulldozeBoxPlan } | null>(null);
  /** The box question's own tick: take the roads as well. Off each time, so a street is never lost unasked. */
  const [boxRoads, setBoxRoads] = useState(false);
  /** A single road tile that waits for a yes: the clicks before it took buildings (play-test 112). */
  const [confirmRoad, setConfirmRoad] = useState<TileCoord | null>(null);
  const bulldozedRef = useRef<'building' | 'road' | null>(null);
  /** The one building a bulldoze click is asking about, until the player answers. */
  const [confirmTarget, setConfirmTarget] = useState<BulldozeTarget | null>(null);
  // Putting the bulldoze tool away always drops a pending box.
  useEffect(() => {
    if (armedTool !== 'bulldoze') {
      bulldozeBoxRef.current = null;
      bulldozedRef.current = null;
      setConfirmRoad(null);
      setConfirmBox(null);
      setConfirmTarget(null);
    }
  }, [armedTool]);
  /** Change the drawing shape: any half-drawn road is dropped so the two shapes never mix. */
  const changeRoadShape = useCallback(
    (shape: RoadShape) => {
      roadDragRef.current = null;
      trailRef.current = null;
      resetArc();
      setPillNote(null);
      setRoadShape(shape);
      refreshPreviewNow();
    },
    [refreshPreviewNow, resetArc],
  );
  changeShapeRef.current = changeRoadShape;
  const cycleRoadShape = useCallback(() => {
    const index = ROAD_SHAPES.indexOf(roadShapeRef.current);
    changeRoadShape(ROAD_SHAPES[(index + 1) % ROAD_SHAPES.length]);
  }, [changeRoadShape]);
  /** V: follow the ground → one constant grade → one level height. A half-drawn road is dropped. */
  const cycleRoadProfile = useCallback(() => {
    roadDragRef.current = null;
    trailRef.current = null;
    resetArc();
    setRoadProfile((current) => ROAD_PROFILES[(ROAD_PROFILES.indexOf(current) + 1) % ROAD_PROFILES.length]);
    refreshPreviewNow();
  }, [refreshPreviewNow, resetArc]);
  /** M / Shift+M: auto → slope → retaining wall (the choice is stored with the road; the art comes later). */
  const cycleRoadSide = useCallback(() => {
    setRoadSide((current) => ROAD_SIDES[(ROAD_SIDES.indexOf(current) + 1) % ROAD_SIDES.length]);
    refreshPreviewNow();
  }, [refreshPreviewNow]);
  /** The panel's three height buttons (V cycles the same three). A half-drawn road is dropped. */
  const chooseRoadProfile = useCallback(
    (profile: RoadProfile) => {
      roadDragRef.current = null;
      trailRef.current = null;
      resetArc();
      setRoadProfile(profile);
      refreshPreviewNow();
    },
    [refreshPreviewNow, resetArc],
  );
  chooseProfileRef.current = chooseRoadProfile;
  /** The panel's side button writes the chosen side (M / Shift+M cycle the same three). */
  const chooseRoadSide = useCallback(
    (side: RoadSide) => {
      setRoadSide(side);
      refreshPreviewNow();
    },
    [refreshPreviewNow],
  );
  chooseSideRef.current = chooseRoadSide;
  /** The panel's stepper and the test hook set an exact level offset; the keys go through stepLevel. */
  const setLevelExact = useCallback(
    (metres: number) => {
      const limit = ROAD_RULES.profile.levelStepMeters * ROAD_RULES.profile.maxLevelSteps;
      setLevelOffset(Math.max(-limit, Math.min(limit, Math.round(metres * 10) / 10)));
      refreshPreviewNow();
    },
    [refreshPreviewNow],
  );
  setLevelExactRef.current = setLevelExact;
  /** PgUp / PgDn (Shift for 1 m, Alt+Shift for 0.5 m): the level height, in level profile only. */
  const stepLevel = useCallback(
    (direction: 1 | -1, step: number) => {
      if (roadProfileRef.current !== 'level') {
        // Say why nothing happened instead of doing nothing silently.
        setPillNote(String(t('road.preview.levelOnly')));
        return;
      }
      const limit = ROAD_RULES.profile.levelStepMeters * ROAD_RULES.profile.maxLevelSteps;
      setLevelOffset((current) => Math.max(-limit, Math.min(limit, Math.round((current + direction * step) * 10) / 10)));
      refreshPreviewNow();
    },
    [refreshPreviewNow, t],
  );

  const numberFormatter = useMemo(
    () => new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 0 }),
    [i18n.language],
  );
  const formatMoney = useCallback(
    (value: number) => `${balance.game.currencySymbol} ${numberFormatter.format(Math.round(value))}`,
    [numberFormatter],
  );
  const canUndo = useMemo(() => history >= 0 && busRef.current.canUndo(), [history]);
  const canRedo = useMemo(() => history >= 0 && busRef.current.canRedo(), [history]);

  const showToast = useCallback((text: string, focus?: TileCoord | null) => {
    setToast(text);
    // The same words twice are two messages: the second gets its own reading time.
    setToastCount((value) => value + 1);
    setToastFocus(focus ?? null);
  }, []);

  /** News the city brings up by itself waits in line behind the message being read; small news goes to the list only (126). */
  const [newsLine, setNewsLine] = useState<CityNews[]>([]);
  const newsLineRef = useRef<CityNews[]>([]);
  const [newsStep, setNewsStep] = useState(0);
  const newsStamp = () => ({ day: clockRef.current.day, minute: Math.floor(clockRef.current.minute) });
  const smallNews = useCallback(
    (news: Sentence, spot: TileCoord | null = null) => {
      if (listNews(world, { ...news, focus: spot }, newsStamp())) setFeedTick((value) => value + 1);
    },
    [world],
  );
  const tellNews = useCallback(
    (news: Sentence & { many?: string }, places: readonly { x0: number; z0: number }[] = []) => {
      const { line, toList } = queueNews(newsLineRef.current, { ...news, spots: places.slice(0, messages.placesToShow).map((item) => ({ x: item.x0, z: item.z0 })) });
      newsLineRef.current = line;
      setNewsLine(line);
      for (const item of toList) listNews(world, { ...newsSentence(item), focus: item.spots[0] ?? null }, newsStamp(), true);
      if (toList.length > 0) setFeedTick((value) => value + 1);
    },
    [world],
  );
  /** News about buildings that have a sign: the words are there, and the list keeps them. Without the signs it is a pop-up. */
  const tellPlaced = useCallback(
    (news: Sentence & { many?: string }, places: readonly { x0: number; z0: number }[] = []) => {
      if (!signsRef.current) {
        tellNews(news, places);
        return;
      }
      const spots = places.map((item) => ({ x: item.x0, z: item.z0 }));
      listNews(world, { ...newsSentence({ ...news, spots, count: 1 }), focus: spots[0] ?? null }, newsStamp(), true);
      setFeedTick((value) => value + 1);
    },
    [tellNews, world],
  );
  /** Good news about one of these buildings, over its roof when it is in sight. Returns the one that got it. */
  const cheer = useCallback(
    <T extends { x0: number; z0: number; x1: number; z1: number }>(items: readonly T[], text: (item: T) => string, height: (item: T) => number): T | null => {
      const news = items.map((item) => ({ item, x0: item.x0, z0: item.z0, x1: item.x1, z1: item.z1, height: height(item), text: text(item) }));
      return signsRef.current?.layer.cheer(news, { tool: armedRef.current !== null, quiet: feedOf(world).verbosity === 'quiet' })?.item ?? null;
    },
    [world],
  );
  const afterHistoryRef = useRef<() => void>(() => undefined);
  /** surprises.md: a joke is news with a place. On Quiet there are none. */
  const tellSurprise = useCallback(
    (news: SurpriseNews) => {
      const { spot, command, ...line } = news;
      if (command) {
        busRef.current.execute(command);
        afterHistoryRef.current();
      }
      const place = spot ? { x: Math.floor(spot.x), z: Math.floor(spot.z) } : null;
      if (feedOf(world).verbosity === 'quiet') smallNews(line, place);
      else tellNews(line, place ? [{ x0: place.x, z0: place.z }] : []);
    },
    [smallNews, tellNews, world],
  );
  // cat-and-goat.md: the animals live in the fun layer; the news, the prize and the album are written here.
  animalRef.current = (news) => {
    const state = world.animals;
    const names: Record<string, string> = state.name ? {} : { cat: 'fun.cat.that' };
    const cat: Record<string, string> = state.name ? { cat: state.name } : {};
    if (news.kind === 'hint') {
      smallNews({ key: `animals.news.hint.${news.spot.kind}`, vars: cat, names }, news.easy ? { x: Math.floor(news.spot.x), z: Math.floor(news.spot.z) } : null);
    } else if (news.kind === 'escaped' || news.kind === 'home') {
      const line = { key: `animals.news.${news.kind}` };
      const place = { x: Math.floor(news.spot.x), z: Math.floor(news.spot.z) };
      // On Quiet a goat is no reason for a pop-up.
      if (feedOf(world).verbosity === 'quiet') smallNews(line, place);
      else tellNews(line, news.kind === 'escaped' ? [{ x0: place.x, z0: place.z }] : []);
    } else if (news.kind === 'caught') {
      showToast(t(news.prize > 0 ? 'animals.news.caught' : 'animals.news.caughtFree', { money: formatMoney(news.prize) }));
      if (news.prize > 0) audio.effect('coins');
    } else if (news.kind === 'cat' && news.fresh) {
      const place = t(`animals.kind.${news.place}`);
      const count = { n: catFinds(state), of: CAT_KINDS.length };
      if (!state.name) {
        setCityTab('album');
        setOpenPanel('city');
      }
      showToast(news.place === SECRET_PHOTO ? t('animals.news.both') : news.bell ? t('animals.news.foundAll', { ...count, cat: state.name ?? t('fun.cat.that') }) : t('animals.news.found', { ...count, place }));
    }
    setRevision((value) => value + 1);
  };
  const nextNews = useCallback(() => {
    newsLineRef.current = newsLineRef.current.slice(1);
    setNewsLine(newsLineRef.current);
    setNewsStep(0);
  }, []);

  /** A road that was not built keeps its own message: the next road's "built" may not wipe it away (play-test 33). */
  const [notBuilt, setNotBuilt] = useState<{ text: string; tile: TileCoord | null; count: number } | null>(null);
  const showNotBuilt = useCallback(
    (reason: string, tile: TileCoord | null) => {
      setNotBuilt((before) => ({ text: String(t('toast.roadNotBuilt', { reason })), tile, count: (before?.count ?? 0) + 1 }));
      setToast(null);
    },
    [t],
  );

  /** Walk and drive mode: start, refuse with the spec's message, and leave (walk-mode.md §3, §20). */
  const beginExplore = useCallback(
    (mode: 'walk' | 'drive', spot: SpotResult, prefs: ExplorePrefs) => {
      if (!spot.ok) {
        showToast(t(spot.reasonKey));
        return;
      }
      exploreSignal.current += 1;
      exploreInputRef.current = emptyInput();
      exploreCommandRef.current = null;
      lastExploreCount.current = 0;
      setExploreStatus(null);
      setExploreNote(null);
      setArmedTool(null);
      setOpenPanel(null);
      setTimeMenu(false);
      setDrivePicker(null);
      setExploreSession({
        signal: exploreSignal.current,
        mode,
        spot: { x: spot.x, z: spot.z, yaw: spot.yaw },
        carId: prefs.carId,
        colour: prefs.colour,
        look: prefs.look,
        comfort: prefs.comfort,
        assist: prefs.assist,
      });
    },
    // The setters are stable; showToast and t are the only live inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t],
  );
  const startWalk = useCallback(() => {
    if (exploreRef.current || photoRef.current) return;
    // The Settings screen may have changed the comfort options since this screen opened.
    const prefs = loadExplorePrefs();
    setExplorePrefs(prefs);
    beginExplore('walk', walkSpot(world, pickCellRef.current?.() ?? null), prefs);
  }, [beginExplore, world]);
  const openDrivePicker = useCallback(() => {
    if (exploreRef.current || photoRef.current) return;
    const cell = pickCellRef.current?.() ?? null;
    const spot = carSpot(world, null);
    if (!spot.ok) {
      showToast(t(spot.reasonKey));
      return;
    }
    setExplorePrefs(loadExplorePrefs());
    setArmedTool(null);
    setOpenPanel(null);
    setTimeMenu(false);
    setDrivePicker({ cell });
  }, [showToast, t, world]);
  const startDrive = useCallback(() => {
    beginExplore('drive', carSpot(world, drivePicker?.cell ?? null), explorePrefs);
  }, [beginExplore, drivePicker, explorePrefs, world]);
  const leaveExplore = useCallback(() => {
    setExploreSession(null);
    setExploreNote(null);
    exploreInputRef.current = emptyInput();
  }, []);
  const changeExplorePrefs = useCallback((next: ExplorePrefs) => {
    setExplorePrefs(next);
    saveExplorePrefs(next);
    setExploreSession((current) =>
      current
        ? { ...current, carId: next.carId, colour: next.colour, look: next.look, comfort: next.comfort, assist: next.assist }
        : current,
    );
  }, []);
  const handleExploreStatus = useCallback(
    (status: ExploreStatus) => {
      setExploreStatus((current) =>
        current &&
        current.flying === status.flying &&
        current.speedKph === status.speedKph &&
        current.camera === status.camera &&
        current.eventCount === status.eventCount
          ? current
          : status,
      );
      if (status.eventCount !== lastExploreCount.current) {
        lastExploreCount.current = status.eventCount;
        const key =
          status.mode === 'walk'
            ? status.event === 'fell'
              ? 'msg.walk.fell'
              : status.event === 'stuck'
                ? 'msg.walk.stuck'
                : null
            : status.event === 'edge'
              ? 'msg.drive.edge'
              : status.event === 'fell'
                ? 'msg.drive.fell'
                : status.event === 'reset'
                  ? 'msg.drive.reset'
                  : null;
        if (key) {
          setExploreNote(t(key));
          window.clearTimeout(exploreNoteTimer.current);
          exploreNoteTimer.current = window.setTimeout(() => setExploreNote(null), 3500);
        }
      }
    },
    [t],
  );

  const writeTutorial = useCallback((next: TutorialState) => {
    tutorialRef.current = next;
    setTutorial(next);
    saveProfile({ ...loadProfile(), tutorial: next });
  }, []);

  /** One signal per thing the player did; a step ticks when all its signals are seen, in any order. */
  const noteTutorial = useCallback(
    (signal: string) => {
      const before = tutorialRef.current.signals;
      const signals = noteSignal(before, signal);
      if (signals.length === before.length) return;
      writeTutorial({ ...tutorialRef.current, signals });
    },
    [writeTutorial],
  );

  const hideTutorial = useCallback(() => {
    writeTutorial({ ...tutorialRef.current, hidden: true });
  }, [writeTutorial]);

  const skipTutorialStep = useCallback(
    (step: TutorialStep) => writeTutorial(skipStep(tutorialRef.current, step)),
    [writeTutorial],
  );

  const restartTutorialGuide = useCallback(() => {
    writeTutorial({ ...tutorialRef.current, signals: [], hidden: false });
    setTutorialCollapsed(false);
    showToast(t('toast.tutorialRestart'));
  }, [showToast, t, writeTutorial]);

  const endTour = useCallback(() => {
    setTourOpen(false);
    writeTutorial({ ...tutorialRef.current, tour: true });
  }, [writeTutorial]);

  const startTour = useCallback(() => {
    // Nothing may lie over the things the tour points at.
    setSettingsOpen(false);
    setPaused(false);
    setArmedTool(null);
    setOpenPanel(null);
    setMoreOpen(false);
    setTimeMenu(false);
    setTourOpen(true);
  }, []);

  // The two guide steps that are a panel, whichever way the player opened it (button or hotkey).
  useEffect(() => {
    if (openPanel === 'budget') noteTutorial('budget');
    if (openPanel === 'advisors') noteTutorial('approval');
  }, [openPanel, noteTutorial]);

  // A lower preset draws the map anew, and that would drop a road or zone being dragged: it waits for the release.
  const pointerHeldRef = useRef(false);
  useEffect(() => {
    const down = () => void (pointerHeldRef.current = true);
    const up = (event: PointerEvent) => void (pointerHeldRef.current = event.buttons > 0);
    window.addEventListener('pointerdown', down, true);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointerdown', down, true);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, []);

  // graphics-settings.md §2/§4: one loop measures the frame rate for the counter and the auto-drop.
  useEffect(() => {
    if (!showFps && !autoDropFps) return;
    let frame = 0;
    let last = 0;
    const step = (now: number) => {
      const meter = fpsMeterRef.current;
      const before = meter.fps;
      const value = meter.tick(now);
      if (value !== before) setFps(value);
      const delta = last ? now - last : 0;
      last = now;
      if (!document.hidden && autoDropFps && !pointerHeldRef.current) {
        const next = autoDropRef.current.update(delta, meter.fps, graphics, true);
        if (next && next !== graphics) {
          onGraphics(next);
          tellNews({ key: 'settings.autoDropped', names: { preset: PRESET_LABEL_KEYS[next] } });
        }
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [autoDropFps, graphics, onGraphics, showFps, tellNews]);

  // performance.md §15: the memory watchdog. Chrome and Edge report the heap; elsewhere this does
  // nothing, and it never fires twice.
  useEffect(() => {
    if (typeof performance === 'undefined' || !('memory' in performance)) return;
    const watch = new MemoryWatch();
    const everyMs = perfBudgets.memory.watchSeconds * 1000;
    const timer = window.setInterval(() => {
      if (pointerHeldRef.current) return;
      const result = watch.update(everyMs);
      if (!result.over) return;
      console.warn(memoryWarning(result.usedMb ?? 0));
      const next = stepDownPreset(graphics);
      if (!next) return;
      onGraphics(next);
      tellNews({ key: 'settings.autoDropped', names: { preset: PRESET_LABEL_KEYS[next] } });
    }, everyMs);
    return () => window.clearInterval(timer);
  }, [graphics, onGraphics, tellNews]);

  // seasons-weather.md §20: the calendar's season and the weather roll on the day tick.
  useEffect(() => {
    const days = weatherDay - weatherDayRef.current;
    if (days <= 0) return;
    weatherDayRef.current = weatherDay;
    const changes = advanceWeatherDays(world, days, weatherDay);
    if (changes.length === 0) return;
    syncWeather();
    const last = changes[changes.length - 1];
    // A snow spell is said two days before it begins. When it would leave the city short, the warning card says it instead.
    const next = powerAhead(world, weatherDay, 2);
    if (next.weather === 'snow' && next.colder && next.needNow > 0 && next.made >= next.need && powerAhead(world, weatherDay, 1).weather !== 'snow') {
      showToast(t('weather.snowAhead', { more: Math.max(1, Math.ceil(next.need - next.needNow)), spare: Math.floor(next.made - next.needNow) }));
      return;
    }
    if (!last.newSeason && last.from === last.to) return;
    // Everyday weather asks nothing of the player, so it goes to the list, not in the way (126).
    smallNews(
      last.newSeason
        ? { key: 'weather.seasonChanged', names: { season: WEATHER_NAMES[last.season] } }
        : { key: 'weather.changed', names: { state: WEATHER_NAMES[last.to] } },
    );
  }, [weatherDay, showToast, smallNews, syncWeather, t, world]);

  // tourism.md §2/§5: the chronicle gets the two tourism lines worth remembering (the first
  // visitors, then a boom). The day's visitors and their money are written by the midnight close
  // (`closeDay`), so the history row, the panel and the books can never disagree.
  useEffect(() => {
    const days = tourismDay - tourismDayRef.current;
    if (days <= 0) return;
    tourismDayRef.current = tourismDay;
    const line = tourismChronicleKey(visitorsOf(world, tourismDay));
    if (line) recordTourism(world, tourismDay, chronicleYear(world, tourismDay), line.key, line.vars);
  }, [tourismDay, world]);

  // A disaster keeps visitors away for a week (`tourism.md` §4): one window per alert.
  const tourismDisasterRef = useRef<unknown>(null);
  useEffect(() => {
    if (!disasterAlert || tourismDisasterRef.current === disasterAlert) return;
    tourismDisasterRef.current = disasterAlert;
    noteTourismDisaster(world, clockRef.current.day);
  }, [disasterAlert, world]);

  // audio.md §2: the track follows the hour and the mix follows the city.
  useEffect(() => {
    audio.setMusicScene(musicSceneFor(stats.population, clock.minute));
  }, [stats.population, clock.minute]);

  // Once the clock has run, a later pause is the player's own, and building must not end it.
  useEffect(() => {
    if (clock.speed > 0) waitingRef.current = false;
  }, [clock.speed]);

  // day-night.md §6: the city-air filter drops after dusk.
  useEffect(() => {
    audio.setAmbienceTone(ambienceToneFor(isNightMinute(clock.minute)));
  }, [clock.minute]);

  // The guide steps aside by itself once the town stands on its own; one press opens it again.
  const guideFolded = useRef(false);
  const townGrown = stats.population >= balance.game.guideFoldsAt;
  useEffect(() => {
    if (!townGrown || guideFolded.current) return;
    guideFolded.current = true;
    setTutorialCollapsed(true);
  }, [townGrown]);

  useEffect(() => {
    if (openPanel || supplyView) setApprovalOpen(false);
  }, [openPanel, supplyView]);

  // A short flash when a step ticks, so the card shows the tick animation (tutorial.md §6).
  const doneSoFar = doneCount(tutorial.signals);
  const lastDone = useRef(doneSoFar);
  useEffect(() => {
    if (doneSoFar > lastDone.current) {
      setTutorialFlash(true);
      lastDone.current = doneSoFar;
      const timer = window.setTimeout(() => setTutorialFlash(false), 900);
      return () => window.clearTimeout(timer);
    }
    lastDone.current = doneSoFar;
  }, [doneSoFar]);

  // Show me pulses the button and opens its panel, one level deep (owner answer 2026-11-19).
  useEffect(() => {
    if (!tutorialPulse) return;
    const node = document.querySelector(tutorialPulse.selector);
    if (!node) return;
    node.classList.add('tutorial-pulse');
    const timer = window.setTimeout(() => node.classList.remove('tutorial-pulse'), 2000);
    return () => {
      window.clearTimeout(timer);
      node.classList.remove('tutorial-pulse');
    };
  }, [tutorialPulse]);

  // A fire alarm gets its siren once per alert (the engine throttles repeats).
  const alertKind = disasterAlert?.kind;
  useEffect(() => {
    if (alertKind === 'fire') audio.effect('siren');
  }, [alertKind]);

  /** Save the live city (Ctrl+S and the pause menu's Save), and say what happened. */
  const performSave = useCallback(() => {
    void saveNowRef.current().then((outcome) => {
      showToast(
        t(outcome === 'readonly' ? 'msg.save.readOnly' : outcome === 'saved' ? 'msg.saved' : 'msg.save.noSpace'),
      );
    });
  }, [showToast, t]);


  // --- The city feed (Phase 8) ---------------------------------------------------------------
  /** A bump so the rail's badge, the ticker and an open feed redraw after a post arrives. */
  const [, setFeedTick] = useState(0);
  const bumpFeed = useCallback(() => setFeedTick((value) => value + 1), []);

  // tutorial.md §6: the guide says one line in the feed for each step that ticks. The first run
  // seeds the set from the saved signals, so a loaded city does not replay its old posts.
  const postedSignalsRef = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (testPlay) return;
    if (!postedSignalsRef.current) {
      postedSignalsRef.current = new Set(tutorial.signals);
      return;
    }
    for (const signal of tutorial.signals) {
      if (postedSignalsRef.current.has(signal)) continue;
      postedSignalsRef.current.add(signal);
      const step = TUTORIAL_STEPS.find((entry) => (entry.signals as readonly string[]).includes(signal));
      if (!step) continue;
      emitFeed(world, {
        trigger: 'guideStep',
        variant: step.id,
        day: clockRef.current.day,
        minute: clockRef.current.minute,
      });
      bumpFeed();
    }
  }, [bumpFeed, testPlay, tutorial.signals, world]);
  /** Opening the feed clears the badge (spec §2). */
  const openFeed = useCallback(() => {
    markFeedRead(world);
    bumpFeed();
    setOpenPanel('feed');
  }, [bumpFeed, world]);
  const openRailPanel = useCallback(
    (panel: RailPanel) => {
      if (panel === 'feed') {
        openFeed();
        return;
      }
      setOpenPanel((previous) => (previous === panel ? null : panel));
    },
    [openFeed],
  );
  /** A warning card's Show button flies the camera, the same way a toast's Show does. */
  const showFeedPost = useCallback((post: FeedPost) => {
    if (!post.focus) return;
    setFlyTarget(post.focus);
    signsRef.current?.layer.show(post.focus);
    setFocusSignal((value) => value + 1);
  }, []);
  const changeFeedVerbosity = useCallback(
    (verbosity: Verbosity) => {
      setVerbosity(world, verbosity);
      bumpFeed();
    },
    [bumpFeed, world],
  );

  // --- The region (Phase 9) -------------------------------------------------------------------
  /** A bump so the Region panel redraws after a deal, a project or a contract changes. */
  const [, setRegionTick] = useState(0);
  const bumpRegion = useCallback(() => setRegionTick((value) => value + 1), []);
  const handleAcceptDeal = useCallback(
    (dealId: string) => {
      const result = acceptDeal(world, dealId, clockRef.current.day);
      if (result.refusal) {
        const deal = result.deal;
        const spare = deal ? spareCapacity(world).find((row) => row.resource === deal.resource)?.available ?? 0 : 0;
        showToast(String(t(result.refusal, { amount: spare })));
      }
      bumpRegion();
    },
    [bumpRegion, showToast, t, world],
  );
  const handleDeclineDeal = useCallback(
    (dealId: string) => {
      declineDeal(world, dealId, clockRef.current.day);
      bumpRegion();
    },
    [bumpRegion, world],
  );
  const handleChipIn = useCallback(
    (townId: string) => {
      const result = chipInProject(world, townId, clockRef.current.day);
      if (!result.ok) {
        const short = Math.max(0, (result.town?.project?.cost ?? 0) - (world.treasury ?? 0));
        showToast(String(t(result.refusal ?? 'region.project.none', { amount: formatMoney(short) })));
      }
      bumpRegion();
    },
    [bumpRegion, formatMoney, showToast, t, world],
  );
  const handleDeclineProject = useCallback(
    (townId: string) => {
      declineProject(world, townId, clockRef.current.day);
      bumpRegion();
    },
    [bumpRegion, world],
  );
  const handleContract = useCallback(
    (resource: ResourceId, amount: number) => {
      setContract(world, resource, amount);
      bumpRegion();
    },
    [bumpRegion, world],
  );

  /** The numbers every junction plan needs, read fresh from the world (C-2.3 / F-2.3). */
  const junctionOptions = useCallback(
    () => ({
      money: world.treasury,
      mode: world.meta.mode,
      residents: gateResidents(world),
      day: clockRef.current.day,
    }),
    [world],
  );

  /** A short note shown in the map pill itself (a click without a drag: "too short"), for about 2 seconds. */
  const [pillNote, setPillNote] = useState<string | null>(null);
  useEffect(() => {
    if (!pillNote) return;
    const timer = window.setTimeout(() => setPillNote(null), 2000);
    return () => window.clearTimeout(timer);
  }, [pillNote]);

  /** Translate a blocker list like "scenery.stoneBarn, road" into player words. */
  const translateVars = useCallback(
    (vars?: Record<string, string | number>) => {
      if (!vars) return undefined;
      const out: Record<string, string | number> = { ...vars };
      if (typeof out.name === 'string' && out.name) out.name = t(out.name);
      // The refusal for a raw industry card off its resource names it by key (`industry.resource.forest`).
      if (typeof out.resource === 'string' && out.resource.includes('.')) out.resource = t(out.resource);
      if (typeof out.list === 'string') {
        out.list = out.list
          .split(', ')
          .filter(Boolean)
          .map((key) => t(key.includes('.') ? key : `map.blocker.${key}`))
          .join(', ');
      }
      if (typeof out.cost === 'number') out.cost = formatMoney(out.cost);
      // A loan message names money too (`msg.loans.short`), never a bare number.
      if (typeof out.amount === 'number') out.amount = formatMoney(out.amount);
      return out;
    },
    [t, formatMoney],
  );

  const reasonText = useCallback(
    (key: string, vars?: Record<string, string | number>) => String(t(key, translateVars(vars))),
    [t, translateVars],
  );

  // Clock and HUD numbers: at most 4 updates a second (hud-toolbar aspect 12).
  const lastTick = useRef(performance.now());
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = performance.now();
      const delta = Math.min(1, (now - lastTick.current) / 1000);
      lastTick.current = now;
      setStats((current) =>
        current.money === world.treasury && current.population === world.population
          ? current
          : { money: world.treasury, population: world.population },
      );
      // Photo mode freezes the city (photo-mode.md §7): the picture must not age while it is set up.
      if (photoRef.current) return;
      // The clock waits while midnight is being worked out.
      if (nightBusyRef.current) return;
      // Walking and driving pause the city's clock (walk-mode.md §2, owner answer 2026-11-19).
      if (exploreRef.current) return;
      if (!shouldClockRun(pausedRef.current, settingsRef.current, balance.time.pauseInMenus)) return;
      setClock((current) => advanceClock(current, delta));
    }, 250);
    return () => window.clearInterval(timer);
  }, [nightBusyRef, world]);

  const afterHistory = useCallback(() => {
    // A road just drawn may be the one a finished plant waited for: it starts at once, also while paused.
    startJoinedPlants(world);
    syncBuilders(world);
    if (waitingRef.current) {
      waitingRef.current = false;
      setClock((now) => (now.speed === 0 ? setSpeed(now, 1) : now));
    }
    setHistory((value) => value + 1);
    setRevision((value) => value + 1);
    setStats({ money: world.treasury, population: world.population });
  }, [world]);
  afterHistoryRef.current = afterHistory;

  // --- Disasters (Phase 10) -------------------------------------------------------------------
  /** A bump so the panel's counts and the map redraw after a disaster. */
  const [, setDisasterTick] = useState(0);
  const bumpDisaster = useCallback(() => setDisasterTick((value) => value + 1), []);

  /** The feed row a disaster posts through (Phase 8's rules, one row per disaster). */
  const disasterTrigger = useCallback(
    (kind: DisasterKind): 'disasterFire' | 'disasterTornado' | 'disasterEarthquake' | 'disasterMeteor' | 'disasterFlood' => {
      if (kind === 'fire') return 'disasterFire';
      if (kind === 'tornado') return 'disasterTornado';
      if (kind === 'earthquake') return 'disasterEarthquake';
      if (kind === 'meteor') return 'disasterMeteor';
      return 'disasterFlood';
    },
    [],
  );

  /** One card in the feed for what just happened, stamped with the game's own time and place. */
  const postDisaster = useCallback(
    (kind: DisasterKind, result: DisasterResult, tile: TileCoord) => {
      const vars: Record<string, string | number> =
        kind === 'fire'
          ? { name: t(result.nameKey ?? 'disaster.kind.fire') }
          : kind === 'flood'
            ? { n: result.closed.length }
            : {};
      emitFeed(world, {
        trigger: disasterTrigger(kind),
        day: clockRef.current.day,
        minute: clockRef.current.minute,
        vars,
        focus: { x: tile.x, z: tile.z },
      });
      bumpFeed();
    },
    [bumpFeed, disasterTrigger, t, world],
  );

  const alertText = useCallback(
    (kind: DisasterKind, result: DisasterResult): string => {
      if (kind === 'fire') {
        return t('disaster.alertBody.fire', { name: t(result.nameKey ?? 'disaster.kind.fire') });
      }
      if (kind === 'flood') return t('disaster.alertBody.flood', { n: result.closed.length });
      return t(`disaster.alertBody.${kind}`);
    },
    [t],
  );

  /**
   * Run the picked disaster at a cell. Damage is applied in one tick; a meteor only warns here and
   * lands ten seconds later. Sandbox keeps one snapshot first, for its one-hour restore.
   */
  const commitDisaster = useCallback(
    (tile: TileCoord | null, path: TileCoord[] = []) => {
      const kind = disasterKindRef.current;
      if (!kind) return;
      if (!tile) {
        showToast(t('msg.place.offMap'));
        return;
      }
      const day = clockRef.current.day;
      const minute = clockRef.current.minute;
      if (world.meta.mode === 'sandbox') snapshotCity(world, { day, minute });
      const result = runDisaster(world, kind, tile, { day, minute, path });
      if (!result.ok) {
        if (result.reasonKey) showToast(reasonText(result.reasonKey, result.reasonVars));
        return;
      }
      setRevision((value) => value + 1);
      bumpDisaster();
      afterHistory();

      if (result.warning) {
        const warning = result.warning;
        setDisasterAlert({
          kind,
          x: tile.x,
          z: tile.z,
          text: t('disaster.warnMeteor', { seconds: DISASTERS.meteor.warnSeconds }),
        });
        if (meteorTimerRef.current !== null) window.clearTimeout(meteorTimerRef.current);
        // The shadow is real time, not game time, so the warning is the same at every speed.
        meteorTimerRef.current = window.setTimeout(() => {
          meteorTimerRef.current = null;
          const hit = impactMeteor(world, warning.id, { day: clockRef.current.day });
          if (!hit.ok) return;
          postDisaster('meteor', hit, tile);
          setDisasterAlert({ kind: 'meteor', x: tile.x, z: tile.z, text: t('disaster.alertBody.meteor') });
          setRevision((value) => value + 1);
          bumpDisaster();
          afterHistory();
        }, DISASTERS.meteor.warnSeconds * 1000);
        return;
      }

      postDisaster(kind, result, tile);
      setDisasterAlert({ kind, x: tile.x, z: tile.z, text: alertText(kind, result) });
    },
    [afterHistory, alertText, bumpDisaster, postDisaster, reasonText, showToast, t, world],
  );

  // The meteor's timer must not outlive the screen.
  useEffect(() => () => {
    if (meteorTimerRef.current !== null) window.clearTimeout(meteorTimerRef.current);
  }, []);

  /** Picking a card arms the map tool; picking the same card again puts it away. */
  const pickDisaster = useCallback(
    (kind: DisasterKind) => {
      setDevSpawn(null);
      if (disasterKindRef.current === kind && armedRef.current === DISASTER_TOOL) {
        disasterKindRef.current = null;
        setDisasterKind(null);
        setArmedTool(null);
        refreshPreviewNow();
        return;
      }
      disasterKindRef.current = kind;
      setDisasterKind(kind);
      setArmedTool(DISASTER_TOOL);
      refreshPreviewNow();
    },
    [refreshPreviewNow],
  );

  /** "Clear the rubble": every ruin at once, one price (sandbox clears free). */
  const handleClearRuins = useCallback(() => {
    const result = clearRuins(world, { day: clockRef.current.day, free: world.meta.mode === 'sandbox' });
    if (!result.ok) {
      if (result.reasonKey) showToast(reasonText(result.reasonKey, result.reasonVars));
      return;
    }
    showToast(
      t('disaster.toastClear', {
        n: result.count,
        price: result.price > 0 ? formatMoney(result.price) : t('road.panel.freeShort'),
      }),
    );
    if (world.ruins.length === 0) {
      emitFeed(world, {
        trigger: 'disasterRecovered',
        day: clockRef.current.day,
        minute: clockRef.current.minute,
        focus: null,
      });
      bumpFeed();
    }
    setRevision((value) => value + 1);
    bumpDisaster();
    afterHistory();
    refreshPreviewNow();
  }, [afterHistory, bumpDisaster, bumpFeed, formatMoney, reasonText, refreshPreviewNow, showToast, t, world]);

  /** "Repair the streets": every wrecked tile, one price. */
  const handleRepairStreets = useCallback(() => {
    const result = repairStreets(world, { free: world.meta.mode === 'sandbox' });
    if (!result.ok) {
      if (result.reasonKey) showToast(reasonText(result.reasonKey, result.reasonVars));
      return;
    }
    showToast(
      t('disaster.toastRepair', {
        n: result.count,
        price: result.price > 0 ? formatMoney(result.price) : t('road.panel.freeShort'),
      }),
    );
    setRevision((value) => value + 1);
    bumpDisaster();
    afterHistory();
    refreshPreviewNow();
  }, [afterHistory, bumpDisaster, formatMoney, reasonText, refreshPreviewNow, showToast, t, world]);

  /** Classic's own random-disaster switch (disasters.md §9). */
  const toggleRandomDisasters = useCallback(() => {
    setClassicRandom(world, !(world.disasters?.classicRandom ?? false));
    setRevision((value) => value + 1);
    bumpDisaster();
  }, [bumpDisaster, world]);

  /** "Rebuild one ruin": arm the map click, then clear the ruin under the pointer. */
  const armRebuildRuin = useCallback(() => {
    disasterKindRef.current = null;
    setDisasterKind(null);
    setArmedTool(REBUILD_RUIN_TOOL);
    refreshPreviewNow();
  }, [refreshPreviewNow]);

  const commitRebuildRuin = useCallback(
    (tile: TileCoord) => {
      const found = ruinAt(world, tile);
      if (!found) {
        showToast(t('msg.disasters.noRuins'));
        return;
      }
      const result = rebuildRuin(world, found.index, { free: world.meta.mode === 'sandbox' });
      if (!result.ok) {
        if (result.reasonKey) showToast(reasonText(result.reasonKey, result.reasonVars));
        return;
      }
      showToast(
        t('disaster.toastRebuild', {
          name: t(found.ruin.nameKey ?? 'zone.type.homes'),
          price: result.price > 0 ? formatMoney(result.price) : t('road.panel.freeShort'),
        }),
      );
      setRevision((value) => value + 1);
      bumpDisaster();
      afterHistory();
    },
    [afterHistory, bumpDisaster, formatMoney, reasonText, showToast, t, world],
  );

  /** Sandbox's one-hour "put the city back" (disasters.md §11). */
  const handleRestoreCity = useCallback(() => {
    const result = restoreCity(world, { day: clockRef.current.day, minute: clockRef.current.minute });
    if (!result.ok) {
      showToast(t('disaster.restoreClosed'));
      return;
    }
    showToast(t('disaster.toastRestore'));
    setRevision((value) => value + 1);
    bumpDisaster();
    afterHistory();
  }, [afterHistory, bumpDisaster, showToast, t, world]);

  // The developer panel's hotkey (AGENTS.md): Ctrl+Shift+D, nowhere in the normal game.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.shiftKey && (event.key === 'D' || event.key === 'd')) {
        event.preventDefault();
        setDevOpen((value) => !value);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // --- The developer panel (Ctrl+Shift+D) ------------------------------------------------------
  const devMoney = useCallback(() => {
    if (world.treasury === null) return;
    world.treasury += 10_000;
    setStats({ money: world.treasury, population: world.population });
    setRevision((value) => value + 1);
  }, [world]);

  const devSkipDay = useCallback(() => {
    // One game day, whatever the speed or pause: the day pass reads the jump from the clock.
    setClock((current) => ({ ...current, day: current.day + 1 }));
    setRevision((value) => value + 1);
  }, []);

  /** Spawning from the panel arms the same tool a player would use, at the picked disaster. */
  const devSpawnDisaster = useCallback(
    (kind: DisasterKind) => {
      setDevSpawn(kind);
      disasterKindRef.current = kind;
      setDisasterKind(kind);
      setArmedTool(DISASTER_TOOL);
      refreshPreviewNow();
    },
    [refreshPreviewNow],
  );

  const devNextRandom = useCallback(() => {
    // The roll is thrown here, not by the clock, so a tester can see one at once.
    const result = maybeRandomDisaster(world, { day: clockRef.current.day, minute: clockRef.current.minute });
    if (!result) {
      // Nothing rolled: say so rather than pretending a disaster happened.
      showToast(t('dev.nextNone'));
      return;
    }
    postDisaster(result.kind, result, { x: result.x, z: result.z });
    setDisasterAlert({ kind: result.kind, x: result.x, z: result.z, text: alertText(result.kind, result) });
    setRevision((value) => value + 1);
    bumpDisaster();
    afterHistory();
  }, [afterHistory, alertText, bumpDisaster, postDisaster, showToast, t, world]);

  const devUnlock = useCallback(() => {
    world.progression = seedProgression(60_000, world.meta.mode);
    setRevision((value) => value + 1);
  }, [world]);


  /**
   * 60-day idle decay (zoning.md §8): a waiting lot that sees no growth goes back to unzoned,
   * counting only while the clock runs. Every lot that passes the limit on the same day is one
   * undo step, and the undo restores exactly those cells.
   */
  const advanceLotDays = useCallback(
    (days: number) => {
      const cells = ageLots(world, lotAgesRef.current, days);
      if (cells.length === 0) return 0;
      const command = lotDecayCommand(world, cells);
      if (!command) return 0;
      busRef.current.execute(command);
      audio.effect('place');
      tellNews({ key: 'toast.zoneDecayed', vars: { tiles: cells.length } });
      afterHistory();
      return cells.length;
    },
    [afterHistory, tellNews, world],
  );

  /**
   * One game day of growth (buildings §2 and §20): finish construction, move people in, and start
   * building on every waiting lot that has road access and demand. Only the clock can cause this,
   * so construction pauses when time does. Growth is simulation, not a player action: no undo step.
   */
  const advanceBuildingDays = useCallback(
    (days: number) => {
      // Owner rule 2026-11-17: a building with no power or no water is inactive, so nobody moves
      // in until supply arrives. Construction itself never waits for a utility.
      const supply = solveUtilities(world);
      const events = growCity(world, days, {
        day: clockRef.current.day,
        mode: world.meta.mode,
        isActive: (building) => {
          const state = supply.byBuilding[building.id];
          return state ? state.power && state.water : true;
        },
      });
      // Big projects (builder-teams.md §22) go up in stages the player is told about.
      const projects = advanceProjects(world, days);
      for (const record of projects.stages) smallNews({ key: 'builders.toast.stage', names: { name: `landmark.${record.cardId}.name` } }, { x: record.x0, z: record.z0 });
      const projectNews = (key: string) => (record: { cardId: string }) => t(key, { name: t(`landmark.${record.cardId}.name`) });
      if (projects.stages.length > 0) cheer(projects.stages, projectNews('builders.toast.stage'), () => signData.good.projectMeters);
      if (projects.finished.length > 0) cheer(projects.finished, projectNews('builders.toast.project'), () => signData.good.projectMeters);
      for (const record of projects.finished) {
        tellPlaced({ key: 'builders.toast.project', names: { name: `landmark.${record.cardId}.name` } }, [record]);
        audio.effect('place');
        const points = landmarkCard(record.cardId)?.approval;
        if (points) floatRef.current?.(t('hud.floatApproval', { n: points }), true, record.x0, record.z0);
      }
      if (projects.finished.length > 0) afterHistory();
      // Levels, decline and the abandoned state (P-7.3): the same clock, the same supply check.
      const levels = advanceBuildingLevels(world, days, {
        day: clockRef.current.day,
        active: (building) => {
          const state = supply.byBuilding[building.id];
          return state ? state.power && state.water : true;
        },
      });
      if (levels.upgraded.length > 0) {
        // Said once for each level the city reaches, not for every house.
        const up = levelNews(world, levels.upgraded);
        const seen = cheer(levels.upgraded, (item) => t('toast.levelUp', { name: t(item.nameKey), level: item.level }), (item) => drawnHeight(item) + 1);
        const told = up ?? seen;
        if (told) smallNews({ key: 'toast.levelUp', vars: { level: told.level }, names: { name: told.nameKey } }, { x: told.x0, z: told.z0 });
        afterHistory();
      }
      if (levels.declining.length > 0) {
        tellPlaced({ key: 'toast.declining', many: 'toast.decliningMany', names: { name: levels.declining[0].nameKey } }, levels.declining);
      }
      if (levels.abandoned.length > 0) {
        tellPlaced({ key: 'toast.abandoned', many: 'toast.abandonedMany', names: { name: levels.abandoned[0].nameKey } }, levels.abandoned);
        afterHistory();
      }
      // Service buildings (P-6.2) count their construction days down with the same clock.
      const servicesReady = advanceServiceDays(world, days);
      // Crime moves on the same clock (P-6.4): a week to climb when the police cannot help (§4).
      if (advanceCrimeDays(world, days)) setRevision((value) => value + 1);
      // Fire burns in minutes, not days (P-6.5): the risk roll happens at midnight, but the same
      // clock that grows the city lets a fire spread, be reached by the engines, and go out.
      const weatherNow = weatherOf(world, clockRef.current.day);
      const fires = stepFires(world, days * MINUTES_PER_DAY, {
        day: clockRef.current.day,
        rain: weatherNow.state === 'rain',
        weatherFire: weatherEffectsOf(weatherNow).fire,
      });
      const nameOf = (id: string) => {
        const building = world.buildings.find((item) => item.id === id);
        return building ? t(building.nameKey) : t('zone.type.homes');
      };
      if (fires.started.length > 0) {
        const caught = fires.started[0];
        const building = world.buildings.find((item) => item.id === caught.buildingId);
        // A fire is announced once, by the feed (owner answer 2026-11-18), with Show on the card.
        emitFeed(world, {
          trigger: 'fire',
          variant: building && !engineReaches(world, building) ? 'noEngine' : undefined,
          day: clockRef.current.day,
          minute: clockRef.current.minute,
          vars: { name: nameOf(caught.buildingId) },
          focus: building ? { x: building.x0, z: building.z0 } : null,
        });
        bumpFeed();
        afterHistory();
      }
      if (fires.out.length > 0) {
        emitFeed(world, {
          trigger: 'fireOut',
          day: clockRef.current.day,
          minute: clockRef.current.minute,
          vars: { name: nameOf(fires.out[0].buildingId) },
        });
        afterHistory();
      }
      if (fires.ruined.length > 0) {
        const ruin = fires.ruined[0];
        emitFeed(world, {
          trigger: 'ruin',
          variant: engineReaches(world, ruin) ? undefined : 'noEngine',
          day: clockRef.current.day,
          minute: clockRef.current.minute,
          vars: { name: t(ruin.nameKey ?? 'zone.type.homes') },
          focus: { x: ruin.x0, z: ruin.z0 },
        });
        afterHistory();
      }
      if (fires.repaired.length > 0) afterHistory();
      // Disasters (Phase 10): flooded buildings reopen, the approval dip ticks down, a random one
      // may strike — and a meteor saved mid-warning lands now instead of hanging forever.
      const warning = pendingMeteor(world);
      if (warning) {
        const hit = impactMeteor(world, warning.id, { day: clockRef.current.day });
        if (hit.ok) {
          postDisaster('meteor', hit, { x: warning.x, z: warning.z });
          setDisasterAlert({ kind: 'meteor', x: warning.x, z: warning.z, text: alertText('meteor', hit) });
        }
      }
      const disasterDays = advanceDisasterDays(world, days, {
        day: clockRef.current.day,
        minute: clockRef.current.minute,
        onRandom: (result) => {
          postDisaster(result.kind, result, { x: result.x, z: result.z });
          setDisasterAlert({ kind: result.kind, x: result.x, z: result.z, text: alertText(result.kind, result) });
          bumpDisaster();
        },
      });
      if (disasterDays.reopened.length > 0) afterHistory();
      bumpDisaster();
      if (servicesReady.length > 0) {
        const last = servicesReady[servicesReady.length - 1];
        // A ribbon cutting is city news: one card, from City Hall.
        emitFeed(world, {
          trigger: 'ribbonCutting',
          day: clockRef.current.day,
          minute: clockRef.current.minute,
          vars: { name: t(serviceCard(last.cardId)?.nameKey ?? 'bar.services') },
        });
        afterHistory();
      }
      // Sewage is the delayed one: 14 days without it empties the homes, never the building.
      const utility = advanceUtilityDays(world, days);
      if (utility.emptied.length > 0) {
        tellPlaced({ key: 'toast.sewageEmpty', vars: { n: utility.emptied.length } });
        afterHistory();
      }
      if (utility.completed.length > 0) afterHistory();
      // A plant with no street beside it never runs: say so when it finishes, not silently.
      if (utility.waitingRoad.length > 0) {
        tellPlaced({ key: 'toast.utilityNoRoad', many: 'toast.utilityNoRoadMany', names: { name: utility.waitingRoad[0].nameKey } }, utility.waitingRoad);
      }
      if (events.completed.length > 0) {
        // audio.md §2: a finished building makes its own short sound.
        audio.effect('built');
        for (const [key, list] of [
          ['feed.post.homesReady', events.completed.filter((item) => item.typeId === 'homes')],
          ['feed.post.jobsReady', events.completed.filter((item) => item.typeId !== 'homes')],
        ] as const) {
          const last = list[list.length - 1];
          if (last) smallNews({ key, vars: { n: list.length }, names: { name: last.nameKey } }, { x: last.x0, z: last.z0 });
        }
      }
      if (events.started.length > 0 || events.movedIn.length > 0) afterHistory();
      // A finished building that is waiting for a utility says so once, in the feed.
      if (events.completed.length > 0) {
        const report = solveUtilities(world);
        const waiting = events.completed.find((building) => report.byBuilding[building.id]?.inactive);
        if (waiting) tellPlaced({ key: 'toast.utilityWaiting' }, [waiting]);
      }
      return events;
    },
    [afterHistory, alertText, bumpDisaster, bumpFeed, cheer, postDisaster, smallNews, tellPlaced, t, world],
  );

  useEffect(() => {
    const days = lotDay - lotDayRef.current;
    if (days <= 0) return;
    lotDayRef.current = lotDay;
    advanceLotDays(days);
  }, [advanceLotDays, lotDay]);

  // The region's day (Phase 9): chains make goods and shops sell them, the neighbours offer deals
  // and live their lives. One post per kind of news, however many days passed at once.
  useEffect(() => {
    const days = regionDay - regionDayRef.current;
    if (days <= 0) return;
    regionDayRef.current = regionDay;
    const industry = advanceIndustryDays(world, days, regionDay);
    const towns = advanceTowns(world, regionDay, days);
    for (const offer of towns.newOffers) {
      emitFeed(world, {
        trigger: 'dealRequest',
        day: regionDay,
        minute: clock.minute,
        vars: { town: t(offer.town.nameKey) },
      });
    }
    for (const town of towns.newEvents) {
      emitFeed(world, {
        trigger: 'neighbourNews',
        day: regionDay,
        minute: clock.minute,
        vars: { town: t(town.nameKey) },
      });
    }
    if (industry.shelvesBecameEmpty) {
      emitFeed(world, { trigger: 'shelvesEmpty', day: regionDay, minute: clock.minute });
    }
    if (noticeOutfall(world, regionDay)) showToast(t('region.reason.outfall'));
    if (towns.newOffers.length > 0 || towns.newEvents.length > 0 || industry.shelvesBecameEmpty) bumpFeed();
    bumpRegion();
  }, [bumpFeed, bumpRegion, regionDay, clock.minute, showToast, t, world]);

  // The money close runs at midnight (budget-taxes §2): taxes in, upkeep out, one post per day. A
  // Sandbox city has no treasury, so `closeDay` returns null and nothing is charged.
  useEffect(() => {
    const days = budgetDay - budgetDayRef.current;
    if (days <= 0) return;
    budgetDayRef.current = budgetDay;
    let closed = null as ReturnType<typeof closeDay>;
    // The mood goes into the day's record (Phase 8), so the approval graph has a history to draw.
    const mood = approvalOf(world);
    for (let index = days; index >= 1; index -= 1) {
      closed = closeDay(world, budgetDay - index + 1, mood, busiestRoad(world)?.percent ?? null) ?? closed;
    }
    // The failure ladder's last step (game-modes.md §19, answer 16a): a month's last day under
    // 35 % approval counts, and enough months in a row end the city.
    const ending = checkCityEnding(world, budgetDay - 1, mood);
    if (ending) {
      setRevision((value) => value + 1);
      setPaused(true);
    }
    if (!closed) return;
    // City Hall posts the day's books instead of a toast (owner answer 2026-11-18: the feed takes
    // over the world's announcements, so a day is reported once).
    const headline = dayHeadline(closed);
    const gained = headline.variant === 'profit';
    const sound = closeSound(gained ? headline.amount : -headline.amount, world.population);
    if (sound) audio.effect(sound);
    // Every day's result says where it came from; a day without any money has nothing to tell.
    const why = biggestLines(closed.lines[gained ? 'income' : 'expense'], gained ? 1 : 2)
      .map((line) => `${t(`story.money.${gained ? 'income' : 'expense'}.${line.id}`)} ${formatMoney(line.amount)}`)
      .join(', ');
    if (why) emitFeed(world, {
      trigger: 'dailyBalance',
      variant: headline.variant,
      day: closed.day,
      minute: clock.minute,
      vars: { amount: formatMoney(headline.amount), loan: formatMoney(headline.paid), day: closed.day, why },
    });
    // A day that lost a real chunk of mood is worth a citizen's word.
    const history = world.economy.history;
    const previousMood = history[history.length - 2]?.approval;
    const reasons = approvalReport(world).reasons;
    const cause = moodReasonsRef.current ? biggestFall(moodReasonsRef.current, reasons) : null;
    moodReasonsRef.current = { ...reasons };
    if (typeof previousMood === 'number' && typeof mood === 'number' && previousMood - mood >= FEED.approvalDropPoints) {
      emitFeed(world, {
        trigger: 'approvalDrop',
        // The reason that lost the most points names itself; with no clear one the post says so (95).
        ...(cause ? { variant: 'cause', names: { cause: `approval.line.${cause}` } } : {}),
        day: closed.day,
        minute: clock.minute,
        vars: { n: Math.round(previousMood - mood) },
      });
    }
    bumpFeed();
    // The failure ladder speaks once per step (P-5.8): its own line, never a game-over screen.
    if (closed.warning.moved === 'first') tellNews({ key: 'toast.treasuryEmpty', vars: { days: failureReport(world).needDays } });
    if (closed.warning.moved === 'second') {
      tellNews({ key: 'toast.treasuryStillRed', vars: { days: world.economy.warningDays, points: Math.abs(failureReport(world).approval) } });
    }
    // The bank's part of the close (P-5.5): name the payment the player did not have to remember,
    // and speak up when the rating moves.
    if (closed.loans) {
      if (closed.loans.repaid.length > 0) smallNews({ key: 'toast.loanRepaid' });
      if (closed.loans.ratingAfter !== closed.loans.ratingBefore) {
        const up = closed.loans.ratingAfter.length > closed.loans.ratingBefore.length;
        const vars = { rating: closed.loans.ratingAfter };
        if (up) smallNews({ key: 'toast.ratingUp', vars });
        else tellNews({ key: 'toast.ratingDown', vars });
      }
    }
    afterHistory();
  }, [afterHistory, bumpFeed, budgetDay, clock.minute, formatMoney, showToast, smallNews, tellNews, t, world]);

  // Fire risk rolls once a day (fire.md §2): every built building, one roll, and the city says so.
  useEffect(() => {
    const days = fireDay - fireDayRef.current;
    if (days <= 0) return;
    fireDayRef.current = fireDay;
    const started = rollFires(world, days, { day: fireDay, minute: clock.minute });
    if (started.length === 0) return;
    const building = world.buildings.find((item) => item.id === started[0].buildingId);
    emitFeed(world, {
      trigger: 'fire',
      day: fireDay,
      minute: clock.minute,
      vars: { name: t(building?.nameKey ?? 'zone.type.homes') },
      focus: building ? { x: building.x0, z: building.z0 } : null,
    });
    bumpFeed();
    afterHistory();
  }, [afterHistory, bumpFeed, fireDay, clock.minute, showToast, t, world]);

  const healthQueueSaidRef = useRef(-Infinity);
  /** One run of illness: the clock's days and the test hook both go through here, so the city
   *  always says the same thing when people leave or a clinic fills up. */
  const advanceHealth = useCallback(
    (days: number, day: number) => {
      const events = advanceHealthDays(world, days, { day });
      if (events.left.length > 0) {
        signsRef.current?.noteLeft(world, events.left, day);
        tellPlaced({ key: 'toast.healthLeft', many: 'toast.healthLeftMany', names: { name: events.left[0].nameKey } }, events.left);
        afterHistory();
      }
      // Said once, then not again for a while: the same line every day is noise.
      if (events.queued.length > 0 && day - healthQueueSaidRef.current >= balance.game.repeatNewsDays) {
        healthQueueSaidRef.current = day;
        tellNews({ key: 'toast.healthQueue' });
      }
      return events;
    },
    [afterHistory, tellNews, tellPlaced, world],
  );

  // Illness moves once a day (health.md §2): the sick count grows towards its target and the
  // seven uncovered days are counted. It is the one place the coverage solve runs for health.
  useEffect(() => {
    const days = healthDay - healthDayRef.current;
    if (days <= 0) return;
    healthDayRef.current = healthDay;
    advanceHealth(days, healthDay);
  }, [advanceHealth, healthDay]);

  /** One run of school: the clock's days and the test hook both go through here, so a graduation
   *  is announced the same way however it happened. */
  const advanceEducation = useCallback(
    (days: number, day: number) => {
      const events = advanceEducationDays(world, days, { day });
      if (events.finished.length > 0) {
        const graduates = educationReport(world).graduates;
        smallNews({ key: 'toast.educationGraduated', vars: { n: graduates } });
        afterHistory();
      }
      return events;
    },
    [afterHistory, smallNews, world],
  );

  // Pupils move up a year at a time (education.md §2): every level is covered, a whole term on the
  // same coverage, and a graduate moves to the next level. Simulation, never an undo step.
  useEffect(() => {
    const days = educationDay - educationDayRef.current;
    if (days <= 0) return;
    educationDayRef.current = educationDay;
    advanceEducation(days, educationDay);
  }, [advanceEducation, educationDay]);

  // city-needs.md: one more day without the things people asked for, or a day with them.
  useEffect(() => {
    const days = needsDay - needsDayRef.current;
    if (days <= 0) return;
    needsDayRef.current = needsDay;
    advanceNeeds(world, days);
    // builder-teams.md: a milestone brings one more team.
    const joined = advanceBuilders(world);
    if (joined > 0) tellNews({ key: 'builders.toast.joined', vars: { n: teamsOf(world).length } });
    advanceCare(world, days);
    // utility-wear.md: plants age, and with automatic repair on, the city mends them for a little more.
    const wear = advanceWear(world, days);
    if (wear.broken.length > 0) tellPlaced({ key: 'warn.plantBroken.one', vars: { cost: formatMoney(repairPrice(world, wear.broken[0])) }, names: { name: wear.broken[0].nameKey } }, wear.broken);
    if (wear.repaired.count > 0) smallNews({ key: 'wear.toast.auto', vars: { n: wear.repaired.count, price: formatMoney(wear.repaired.price) } });
    if (wear.noMoney) tellNews({ key: 'wear.toast.autoNoMoney' });
    // surprises.md: most days nothing, now and then a joke.
    for (const news of advanceSurprises(world, needsDay, isCalm(world), busRef.current.redoCount === 0)) tellSurprise(news);
    // city-decisions.md: results of earlier answers, a question that ran out, and maybe a new one.
    const asked = advanceDecisions(world, days);
    for (const effect of asked.results) tellNews({ key: `decision.${effect.id}.result.${effect.option}` });
    if (asked.ignored) tellNews({ key: 'decision.ignored', names: { title: `decision.${asked.ignored}.title` } });
    setNeedsTick((value) => value + 1);
  }, [formatMoney, needsDay, smallNews, tellNews, tellPlaced, tellSurprise, world]);

  /** One day of deathcare, shared by the clock and the test hook so the alert is always the same. */
  const advanceDeathcare = useCallback(
    (days: number) => {
      const events = advanceDeathcareDays(world, days, { day: clockRef.current.day });
      if (events.uncollected.length > 0) {
        tellPlaced({ key: 'toast.deathcareUncollected', many: 'toast.deathcareUncollectedMany', names: { name: events.uncollected[0].nameKey } }, events.uncollected);
        afterHistory();
      }
      return events;
    },
    [afterHistory, tellPlaced, world],
  );

  // Stages and unlocks (progression.md §2, §4 and §10): the list only ever grows, and reaching the
  // next stage opens one celebration card and one feed post — never a second lock.
  const runProgressionDay = useCallback(() => {
    const events = advanceProgression(world);
    const year = chronicleYear(world, clockRef.current.day);
    // On a new stage's day it waits behind the stage card, which only has room for four names.
    if (events.unlocked.length > 0 && world.meta.mode !== 'sandbox') setNowOpen(events.unlocked);
    if (events.stage && events.from) {
      setCelebration({
        stage: events.stage,
        from: events.from,
        unlocks: unlockedNames(events.unlocked, 4),
      });
      // The celebration card stays; the feed writes the day down for the record (Phase 8).
      emitFeed(world, {
        trigger: 'stageChange',
        day: clockRef.current.day,
        minute: clockRef.current.minute,
        vars: { stage: t(events.stage.nameKey), city: world.meta.cityName },
      });
      // The same day goes in the chronicle (P-7.5), so the card is not the only record.
      recordStage(world, clockRef.current.day, year, events.stage.nameKey);
      afterHistory();
    }
    // And the ordinary big days: a burst of people, or a bar that moved a long way.
    const written = advanceChronicle(world, clockRef.current.day, year, world.population, demandFor(world, world.meta.mode));
    for (const entry of written) {
      if (entry.kind !== 'arrival') continue;
      emitFeed(world, {
        trigger: 'arrival',
        day: entry.day,
        minute: clockRef.current.minute,
        vars: { n: entry.vars.n ?? 0 },
      });
    }
    bumpFeed();
    return events;
  }, [afterHistory, bumpFeed, t, world]);

  useEffect(() => {
    const days = progressDay - progressDayRef.current;
    if (days <= 0) return;
    progressDayRef.current = progressDay;
    runProgressionDay();
    // Districts take one day too: a Rebuild now finishes, and a heritage revocation's hit lapses.
    advanceDistrictDays(world, progressDay);
    advanceRebuilding(world);
    afterHistory();
  }, [afterHistory, progressDay, runProgressionDay, world]);

  // --- Scenarios (Phase 12) ------------------------------------------------------------------
  /** Save a finished campaign or challenge in the player's profile, once, and never lose a star. */
  const rememberScenario = useCallback(
    (defId: string, kind: 'campaign' | 'challenge' | 'daily', result: { cleared: boolean; stars: number; score?: number }) => {
      const profile = loadProfile();
      const date = utcDateOf(new Date());
      const next =
        kind === 'daily'
          ? recordDaily(profile, world.scenario?.daily?.date ?? date, result.score ?? 0, date)
          : recordScenario(profile, { id: defId, kind }, result);
      saveProfile(next);
      setScenarioPersist((value) => value + 1);
    },
    [world],
  );

  /**
   * One game hour of the scenario runner: goals, holds, deadlines, the fork and the two endings.
   * The clock is the only thing that can move it, so a paused city never loses a stage to time.
   */
  useEffect(() => {
    if (scenarioDay < clockRef.current.day) return;
    const hour = scenarioDay * 24 + Math.floor(clock.minute / 60);
    const previous = scenarioHourRef.current;
    if (hour <= previous) return;
    scenarioHourRef.current = hour;
    if (!world.scenario) return;
    const result = advanceScenario(world, Math.min(48, hour - previous));
    if (result.events.length === 0) return;
    for (const event of result.events) {
      if (event.kind === 'stageCleared') {
        const def = scenarioById(world.scenario?.id ?? '');
        emitFeed(world, {
          trigger: 'scenarioStage',
          day: scenarioDay,
          minute: clock.minute,
          vars: { stage: t(def?.nameKey ?? 'scenario.title') },
        });
        bumpFeed();
      }
      if (event.kind === 'campaignCleared') {
        const state = world.scenario;
        emitFeed(world, {
          trigger: 'scenarioCleared',
          day: scenarioDay,
          minute: clock.minute,
          vars: { stars: event.stars ?? 1 },
        });
        bumpFeed();
        if (state) rememberScenario(state.id, state.kind, { cleared: true, stars: event.stars ?? 1, score: event.score });
        setScenarioPopup('cleared');
      }
      if (event.kind === 'failed') {
        setScenarioPopup('failed');
      }
      if (event.kind === 'starLost') {
        tellNews({ key: 'scenario.toast.overtime' });
      }
      if (event.kind === 'forcedDisaster') {
        const hit = forceScenarioDisaster(world, { day: scenarioDay, minute: clock.minute });
        if (hit) postDisaster(hit.kind, hit, { x: hit.x, z: hit.z });
      }
    }
    const state = world.scenario;
    if (state?.forkOpen) setScenarioPopup('fork');
    setScenarioTick((value) => value + 1);
    setRevision((value) => value + 1);
    afterHistory();
  }, [afterHistory, bumpFeed, scenarioDay, clock.minute, postDisaster, rememberScenario, showToast, tellNews, t, world]);

  // The quests' own day (Phase 12): the season may turn and a met goal pays once.
  useEffect(() => {
    const days = questDay - questDayRef.current;
    if (days <= 0) return;
    questDayRef.current = questDay;
    for (let index = 1; index <= days; index += 1) {
      const result = advanceQuests(world, questDay - days + index);
      if (result.paid) {
        showToast(t('quests.toastPaid', { amount: formatMoney(result.paid.reward) }));
        afterHistory();
      }
    }
    setScenarioTick((value) => value + 1);
  }, [afterHistory, questDay, formatMoney, showToast, t, world]);

  /** A scenario begins its story on the screen the city opens on. */
  useEffect(() => {
    if (world.scenario && world.scenario.status === 'playing') setScenarioPopup('intro');
    // Only on mount: the later stages open their own popups from the runner's events.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleScenarioFork = useCallback(
    (optionId: string) => {
      if (!chooseFork(world, optionId)) return;
      setScenarioPopup('intro');
      setScenarioTick((value) => value + 1);
      afterHistory();
    },
    [afterHistory, world],
  );

  /** Retry the same scenario from the start, on the same map and difficulty. */
  const retryScenario = useCallback(() => {
    const state = world.scenario;
    if (!state) return;
    startScenario(world, state.id, {
      day: clockRef.current.day,
      date: state.daily?.date,
      difficulty: world.meta.difficulty,
    });
    setScenarioPopup('intro');
    setScenarioTick((value) => value + 1);
    afterHistory();
  }, [afterHistory, world]);

  /** Classic → Sandbox, one way and never undoable (game-modes.md §21). */
  const switchToSandbox = useCallback(() => {
    if (!canSwitchMode(world.meta.mode, 'sandbox').ok) {
      showToast(t('msg.modes.noDowngrade'));
      return;
    }
    world.meta.mode = 'sandbox';
    world.treasury = null;
    setRevision((value) => value + 1);
    setScenarioTick((value) => value + 1);
    showToast(t('mode.switched'));
  }, [showToast, t, world]);

  /** Leave the scenario and keep the city as free play (game-modes.md §2). */
  const leaveScenario = useCallback(() => {
    world.scenario = null;
    world.meta.mode = 'classic';
    setScenarioPopup(null);
    setScenarioTick((value) => value + 1);
    showToast(t('scenario.toast.freePlay'));
  }, [showToast, t, world]);

  // Land value is recomputed once a day (land-value.md §2 and §12). The grid is derived, never
  // saved, and yesterday's is kept if the solve fails (§15), so the map never goes blank.
  useEffect(() => {
    const days = landDay - landDayRef.current;
    if (days <= 0) return;
    landDayRef.current = landDay;
    refreshLandValue(world, landDay);
    setRevision((value) => value + 1);
  }, [landDay, world]);

  /**
   * The feed's own daily look at the city (Phase 8). Every post here is caused by a real number the
   * engine already has — a missing utility, the commute, the unemployed, the pupils with no school
   * — and the engine's cooldowns keep the same subject from repeating day after day.
   */
  const runFeedDay = useCallback(
    (day: number, minute: number) => {
      const stamp = { day, minute };
      // The first street and the first zoned land, each said once in a city's life.
      if (world.roadCells.size > 0) emitFeed(world, { trigger: 'firstRoad', ...stamp, vars: { n: world.roadCells.size } });
      let zoned = 0;
      for (const value of world.zones) if (value > 0) zoned += 1;
      if (zoned > 0) emitFeed(world, { trigger: 'firstZone', ...stamp, vars: { n: zoned } });

      // The lasting problems, from the same numbers the panels show.
      const facts = feedFacts(world, { schools: true });
      refreshFeed(world, facts);
      emitFacts(world, facts, stamp);

      // Sandbox says once that it has no money talk (owner answer 2026-11-18).
      if (world.meta.mode === 'sandbox') emitFeed(world, { trigger: 'sandboxMoney', ...stamp });
      bumpFeed();
    },
    [bumpFeed, world],
  );

  useEffect(() => {
    const days = feedDay - feedDayRef.current;
    if (days <= 0) return;
    feedDayRef.current = feedDay;
    runFeedDay(feedDay, clock.minute);
  }, [feedDay, clock.minute, runFeedDay]);

  // Every game hour the headlines are held against the city: a fixed problem leaves at once and the
  // numbers follow (play-test 64, 88, 122). The schools wait for midnight, when pupils move.
  const feedHour = Math.floor(clock.minute / 60);
  // Asking all five advisors means looking at the whole city, so it is done once a game hour and after a change,
  // not on every screen update (docs/reviews/speed-baseline.md: 70 % of the time in a big city).
  // The number stands still until a midnight is finished.
  const worriedRef = useRef({ key: '', count: 0 });
  const worriedKey = `${clock.day}:${feedHour}:${revision}:${history}`;
  if (worriedRef.current.key === '' || (!night.busy && worriedRef.current.key !== worriedKey)) {
    worriedRef.current = { key: worriedKey, count: worriedAdvisors(world) };
  }
  const worriedCount = worriedRef.current.count;
  useEffect(() => {
    if (refreshFeed(world, feedFacts(world, { schools: false }))) bumpFeed();
  }, [bumpFeed, feedHour, world]);

  // The demand bars walk with the clock, so they stand still while the game is paused (play-test 35, 65, 111).
  const demandHourRef = useRef(clock.day * 24 + feedHour);
  const demandHour = demandDay * 24 + feedHour;
  useEffect(() => {
    const hours = demandHour - demandHourRef.current;
    if (hours <= 0 && world.demandNow) return;
    demandHourRef.current = demandHour;
    advanceDemand(world, world.meta.mode, hours);
    if (advanceStores(world, hours)) setRevision((value) => value + 1);
  }, [demandHour, world]);

  // People pass away on the same clock (deathcare.md §2), and a cemetery collects them by road.
  useEffect(() => {
    const days = deathcareDay - deathcareDayRef.current;
    if (days <= 0) return;
    deathcareDayRef.current = deathcareDay;
    advanceDeathcare(days);
  }, [advanceDeathcare, deathcareDay]);

  // Growth follows the clock itself, not only the roll of a day, so a site appears as soon as a lot
  // is ready and a half-day build really takes half a day (owner pacing report, 2026-11-16).
  useEffect(() => {
    if (growthDay < clock.day) return;
    const progress = growthDay + clock.minute / MINUTES_PER_DAY;
    const elapsed = progress - growthDayRef.current;
    if (elapsed <= 0) return;
    growthDayRef.current = progress;
    advanceBuildingDays(elapsed);
  }, [advanceBuildingDays, clock.day, clock.minute, growthDay]);

  // Test hook for the idle decay, like __terraRoad: it runs the real command, toast and undo.
  useEffect(() => {
    const holder = window as unknown as { __terraLots?: unknown };
    const hook = {
      age: (days: number) => advanceLotDays(days),
      summary: () => lotsSummary(world),
      /** Run real growth for these days (construction, move-in and new starts). */
      grow: (days: number) => advanceBuildingDays(days),
      buildings: () => buildingsSummary(world),
      /** Levels, decline and abandonment (P-7.3): the real daily pass, not a shortcut. */
      levels: (days: number) => advanceBuildingDays(days),
      condition: () => buildingCondition(world),
    };
    holder.__terraLots = hook;

    // The same for stages and unlocks (P-7.4): the real daily pass, celebration card and all.
    const progressHolder = window as unknown as { __terraProgress?: unknown };
    const progressHook = {
      advance: () => runProgressionDay(),
      state: () => progressionOf(world),
      stage: () => stageReport(world),
    };
    progressHolder.__terraProgress = progressHook;

    return () => {
      if (holder.__terraLots === hook) delete holder.__terraLots;
      if (progressHolder.__terraProgress === progressHook) delete progressHolder.__terraProgress;
    };
  }, [advanceBuildingDays, advanceLotDays, runProgressionDay, world]);

  // A new city starts with no idle lots.
  useEffect(() => {
    lotAgesRef.current = {};
    lotDayRef.current = clockRef.current.day;
    fireDayRef.current = clockRef.current.day;
    healthDayRef.current = clockRef.current.day;
    educationDayRef.current = clockRef.current.day;
    deathcareDayRef.current = clockRef.current.day;
    landDayRef.current = clockRef.current.day;
    progressDayRef.current = clockRef.current.day;
    feedDayRef.current = clockRef.current.day;
    moodReasonsRef.current = { ...approvalReport(world).reasons };
    growthDayRef.current = clockRef.current.day + clockRef.current.minute / MINUTES_PER_DAY;
    // A new city's first chronicle line: the day it was founded (P-7.5). An older save gets the
    // same line when it is opened, and a city that already has one is never given a second.
    foundCity(world, clockRef.current.day, chronicleYear(world, clockRef.current.day));
    // The Guide's two starter tips (owner answer 2026-11-18: exactly two). A loaded city that has
    // already heard them skips both, because the templates are `once`.
    emitFeed(world, {
      trigger: 'tip',
      variant: 'welcome',
      day: clockRef.current.day,
      minute: clockRef.current.minute,
      vars: { name: world.meta.cityName },
    });
    emitFeed(world, { trigger: 'tip', variant: 'road', day: clockRef.current.day, minute: clockRef.current.minute });
    // The badge and the ticker start with the tips already in them, not on the next clock tick.
    bumpFeed();
  }, [bumpFeed, world]);

  // Test hook for fires, like __terraLots: it starts a real fire (the same guard the disaster
  // Fire tool will use) and runs real minutes, so a browser case never waits for a risk roll.
  useEffect(() => {
    const holder = window as unknown as { __terraFires?: unknown };
    const hook = {
      ignite: (buildingId: string) => {
        const fire = startFire(world, buildingId, { day: clockRef.current.day, minute: clockRef.current.minute });
        if (!fire) {
          showToast(t(ALREADY_BURNING_KEY));
          return false;
        }
        const building = world.buildings.find((item) => item.id === buildingId);
        // The same announcement the daily pass makes: one feed card, with Show on it (Phase 8).
        emitFeed(world, {
          trigger: 'fire',
          day: clockRef.current.day,
          minute: clockRef.current.minute,
          vars: { name: building ? t(building.nameKey) : t('zone.type.homes') },
          focus: building ? { x: building.x0, z: building.z0 } : null,
        });
        bumpFeed();
        return true;
      },
      step: (minutes: number) => stepFires(world, minutes, { day: clockRef.current.day }),
      report: () => fireReport(world),
    };
    holder.__terraFires = hook;
    return () => {
      if (holder.__terraFires === hook) delete holder.__terraFires;
    };
  }, [bumpFeed, showToast, t, world]);

  // Test hook for illness, like __terraFires: it puts real sick people in a building and runs real
  // days of `advanceHealthDays`, so a browser case never waits for a sickness target to fill.
  useEffect(() => {
    const holder = window as unknown as { __terraHealth?: unknown };
    const hook = {
      infect: (buildingId: string, sick: number, uncoveredDays = 0) => {
        const others = world.health.filter((record) => record.buildingId !== buildingId);
        world.health = [
          ...others,
          {
            buildingId,
            sick: Math.max(0, Math.round(sick)),
            uncoveredDays: Math.max(0, Math.round(uncoveredDays)),
          },
        ];
        world.touchHealth();
        return true;
      },
      step: (days: number) => advanceHealth(days, clockRef.current.day),
      report: () => healthReport(world),
    };
    holder.__terraHealth = hook;
    return () => {
      if (holder.__terraHealth === hook) delete holder.__terraHealth;
    };
  }, [advanceHealth, world]);

  // Test hook for school, like __terraHealth: it moves a home's pupils to one level and runs real
  // days of `advanceEducationDays`, so a browser case never waits a game year for a term to end.
  useEffect(() => {
    const holder = window as unknown as { __terraEdu?: unknown };
    const hook = {
      enrol: (buildingId: string, level: number, count: number) =>
        Boolean(enrolPupils(world, buildingId, level, count)),
      step: (days: number) => advanceEducation(days, clockRef.current.day),
      report: () => educationReport(world),
      coverage: () => {
        const solved = educationCoverage(world);
        return { served: solved.served.map((set) => [...set]), library: [...solved.library] };
      },
    };
    holder.__terraEdu = hook;
    return () => {
      if (holder.__terraEdu === hook) delete holder.__terraEdu;
    };
  }, [advanceEducation, world]);

  // Test hook for deathcare, like __terraEdu: it puts real waiting bodies at a home and runs real
  // days of `advanceDeathcareDays`, so a browser case never waits for a death rate to tick over.
  useEffect(() => {
    const holder = window as unknown as { __terraDeathcare?: unknown };
    const hook = {
      bury: (buildingId: string, count: number) => Boolean(buryAt(world, buildingId, count)),
      step: (days: number) => advanceDeathcare(days),
      report: () => deathcareReport(world),
      closePark: (recordId: string) => closeCemetery(world, recordId),
    };
    holder.__terraDeathcare = hook;
    return () => {
      if (holder.__terraDeathcare === hook) delete holder.__terraDeathcare;
    };
  }, [advanceDeathcare, world]);

  const finishStroke = useCallback(
    (tile?: TileCoord | null) => {
      const editor = editorRef.current;
      if (!editor.isActive) return;
      const before = busRef.current.undoCount;
      const result = editor.finish(tile ?? undefined);
      strokeStartRef.current = null;
      if (result.reasonKey) showToast(reasonText(result.reasonKey, result.reasonVars));
      if (busRef.current.undoCount !== before) afterHistory();
    },
    [afterHistory, reasonText, showToast],
  );

  // A tool switch or Esc ends the stroke: what was done stays as one undo step.
  useEffect(() => {
    finishStroke();
    roadDragRef.current = null;
  }, [armedTool, finishStroke]);

  // A placement outline is dropped when the tool changes, and only then: this effect must not
  // depend on anything that re-renders during a drag, or the anchor is lost before the release.
  useEffect(() => {
    placeDragRef.current = null;
    stretchRef.current = null;
    setMoveStage('off');
    setMovingId(null);
  }, [armedTool]);

  const handleUndo = useCallback(() => {
    finishStroke();
    // Name what went back, in our own words: "Undone: Road" (F-2.5).
    const target = busRef.current.undoCommand;
    const result = busRef.current.undo();
    afterHistory();
    const name = target ? t(target.labelKey) : '';
    showToast(result.ok ? (name ? t('toast.undone', { name }) : t('toast.undo')) : reasonText(result.reasonKey, result.reasonVars));
  }, [afterHistory, finishStroke, reasonText, showToast, t]);

  const handleRedo = useCallback(() => {
    finishStroke();
    const result = busRef.current.redo();
    afterHistory();
    showToast(result.ok ? t('toast.redo') : reasonText(result.reasonKey, result.reasonVars));
  }, [afterHistory, finishStroke, reasonText, showToast, t]);

  const editorOptions = useCallback(
    () => ({ ...brushRef.current, targetHeight: targetRef.current }),
    [],
  );

  /** The tile something was just built on. Its own "Blocked by" is no news until the pointer moves. */
  const justBuiltRef = useRef<string | null>(null);

  const planPreview = useCallback(
    (tool: string, tile: TileCoord | null): PreviewResult => {
      if (isTerrainTool(tool)) {
        const terrain = editorRef.current.preview(tile, tool, editorOptions());
        return {
          tool,
          tiles: terrain.tiles,
          allowed: terrain.allowed,
          reasonKey: terrain.reasonKey,
          reasonVars: terrain.reasonVars,
          warningKey: terrain.warningKey,
          warningVars: terrain.warningVars,
          terrain,
        };
      }
      if (isRoundaboutTool(tool)) {
        return previewForTool(tool, tile, world, {
          ...junctionOptions(),
          roundaboutSize: roundaboutPickRef.current.sizeId,
          roundaboutIsland: roundaboutPickRef.current.islandId,
        });
      }
      if (isRoadTool(tool)) {
        return previewForTool(tool, tile, world, {
          roadType: roadTypeRef.current,
          dragStart: roadDragRef.current,
          roadShape: roadShapeRef.current,
          snapAngle: shiftHeldRef.current,
          arcMid: arcMidRef.current,
          trail: trailRef.current,
          profile: roadProfileRef.current,
          levelOffset: levelOffsetRef.current,
          steepOverride: steepOverrideRef.current,
          side: roadSideRef.current,
          money: world.treasury,
          mode: world.meta.mode,
          residents: gateResidents(world),
          day: clockRef.current.day,
        });
      }
      return previewForTool(tool, tile, world, {
        money: world.treasury,
        mode: world.meta.mode,
        residents: gateResidents(world),
        day: clockRef.current.day,
        // Phase 10: the disaster's own footprint, including a tornado's trail so far.
        disasterKind: disasterKindRef.current ?? undefined,
        disasterPath: disasterPathRef.current.length > 0 ? disasterPathRef.current : null,
        // Phase 11: the control the junction card would put on an arm.
        controlType,
        // A bulldoze box or a zone rectangle previews the whole footprint; a plain hover
        // has no start and stays one tile.
        dragStart: zoneDragRef.current ?? bulldozeBoxRef.current,
        parkStart: parkAreaStartRef.current,
        zoneValue: zoneValue(zonePickRef.current.typeId, zonePickRef.current.densityId),
        zoneBrush: zoneBrushRef.current,
        zoneTiles: zoneTrailRef.current ?? undefined,
        districtBrush: districtBrushRef.current,
        districtId: districtIdRef.current ?? 0,
        cardId: placePickRef.current.cardId,
        placeStart: placeDragRef.current,
        floors: placePickRef.current.floors,
        variant: placePickRef.current.variant,
        front: placePickRef.current.front,
        stretchBuildingId: stretchRef.current,
        moveStage: moveStageRef.current,
        moveBuildingId: movingIdRef.current,
        utilityCardId: utilityCardRef.current ?? undefined,
        serviceCardId: serviceCardRef.current ?? undefined,
        lineStart: lineStartRef.current,
        // Phase 13B: the yard piece, the surface stroke in hand and the landmark card.
        decorCardId: decorCardRef.current ?? undefined,
        surfaceMaterialId: surfaceMaterialRef.current,
        surfaceTool: surfaceToolRef.current,
        surfaceStart: surfaceStartRef.current,
        surfaceTrail: surfaceTrailRef.current.length > 0 ? surfaceTrailRef.current : null,
        landmarkCardId: landmarkCardRef.current ?? undefined,
      });
    },
    [controlType, editorOptions, junctionOptions, world],
  );

  const getPreview = useCallback(
    (tool: string, tile: TileCoord | null): PreviewResult => {
      const result = planPreview(tool, tile);
      if (!justBuiltRef.current) return result;
      if (!tile || justBuiltRef.current !== `${tile.x},${tile.z}`) {
        justBuiltRef.current = null;
        return result;
      }
      return result.allowed ? result : { ...result, quiet: true };
    },
    [planPreview],
  );

  /** Put a picked-up building down at the click, charging the move fee when its people came along. */
  const commitMove = useCallback(
    (tile: TileCoord) => {
      const id = movingIdRef.current;
      const building = id ? world.buildingById(id) : undefined;
      const stop = () => {
        movingIdRef.current = null;
        setMovingId(null);
        setMoveStage('off');
        refreshPreviewNow();
      };
      if (!building) {
        stop();
        return;
      }
      const plan = planMove(world, building, tile, {
        mode: world.meta.mode,
        money: world.treasury,
        residents: gateResidents(world),
      });
      if (!plan) {
        stop();
        return;
      }
      if (!plan.allowed) {
        if (plan.reasonKey) showToast(reasonText(plan.reasonKey, plan.reasonVars));
        return;
      }
      // Put down exactly where it stood: nothing to move, nothing to charge.
      if (plan.added.length === 0 && plan.removed.length === 0) {
        stop();
        return;
      }
      const command = stretchCommand(world, plan);
      if (!command) {
        stop();
        return;
      }
      busRef.current.execute(command);
      audio.effect('place');
      const name = String(t(plan.card.nameKey));
      showToast(
        plan.delta > 0
          ? t('toast.buildingMoved', { name, cost: formatMoney(plan.delta) })
          : t('toast.buildingMovedFree', { name }),
      );
      stop();
      afterHistory();
    },
    [afterHistory, formatMoney, reasonText, refreshPreviewNow, showToast, t, world],
  );

  /** One utility plant from the pick, with every refusal the spec lists and one undo step. */
  const commitUtility = useCallback(
    (tile: TileCoord) => {
      const cardId = utilityCardRef.current;
      if (!cardId) return;
      const rules = { mode: world.meta.mode, money: world.treasury, residents: gateResidents(world), day: clockRef.current.day };
      const plan = planUtilityPlacement(world, cardId, snapUtility(world, cardId, tile, rules), rules);
      if (!plan) return;
      if (!plan.allowed) {
        if (plan.reasonKey) showToast(reasonText(plan.reasonKey, plan.reasonVars));
        return;
      }
      const command = placeUtilityCommand(world, plan, { day: clockRef.current.day });
      if (!command) return;
      busRef.current.execute(command);
      justBuiltRef.current = `${tile.x},${tile.z}`;
      audio.effect('place');
      const card = utilityCard(cardId);
      if (card) noteTutorial(card.categoryId);
      afterHistory();
      showToast(t('toast.utilityPlaced', { name: t(plan.card.nameKey) }));
      refreshPreviewNow();
    },
    [afterHistory, noteTutorial, reasonText, refreshPreviewNow, showToast, t, world],
  );

  /** Services (P-6.2): pick a tab, drop the pick and put the tool away. */
  const chooseService = useCallback(
    (id: ServiceId) => {
      setServiceTab(id);
      // The Parks button opens this panel on parks only: another tab belongs to Services, so the bar follows.
      setOpenPanel((current) => (current === 'parks' && id !== 'parks' ? 'services' : current));
      serviceCardRef.current = null;
      setServiceCardId(null);
      setArmedTool(null);
      refreshPreviewNow();
    },
    [refreshPreviewNow],
  );

  const pickServiceCard = useCallback(
    (cardId: string) => {
      serviceCardRef.current = cardId;
      setServiceCardId(cardId);
      setArmedTool(SERVICE_PLACE_TOOL);
      refreshPreviewNow();
    },
    [refreshPreviewNow],
  );

  /** One service building from the pick, with every refusal and one undo step (P-6.2). */
  const commitService = useCallback(
    (tile: TileCoord) => {
      const cardId = serviceCardRef.current;
      if (!cardId) return;
      const rules = { mode: world.meta.mode, money: world.treasury, residents: gateResidents(world), day: clockRef.current.day };
      const plan = planServicePlacement(world, cardId, snapService(world, cardId, tile, rules), rules);
      if (!plan) return;
      if (!plan.allowed) {
        if (plan.reasonKey) showToast(reasonText(plan.reasonKey, plan.reasonVars));
        return;
      }
      const command = placeServiceCommand(world, plan, { day: clockRef.current.day });
      if (!command) return;
      busRef.current.execute(command);
      justBuiltRef.current = `${tile.x},${tile.z}`;
      audio.effect('place');
      const built = world.services[world.services.length - 1];
      if (built) setReachFlash({ cells: reachCells(world, built) });
      if (plan.card.serviceId === 'education') noteTutorial('school');
      afterHistory();
      showToast(
        plan.price > 0
          ? t('toast.servicePlaced', { name: t(plan.card.nameKey), cost: formatMoney(plan.price) })
          : t('toast.servicePlacedFree', { name: t(plan.card.nameKey) }),
      );
      refreshPreviewNow();
    },
    [afterHistory, formatMoney, noteTutorial, reasonText, refreshPreviewNow, showToast, t, world],
  );

  /**
   * The switch in the Services panel. It is a setting, like a tax slider: the coverage and the
   * upkeep change at once, and it never becomes an undo step.
   */
  /** A cemetery becomes a quiet memorial park (deathcare.md §4). A setting, never an undo step. */
  const closePark = useCallback(
    (recordId: string) => {
      if (!closeCemetery(world, recordId)) return;
      setBudgetTick((value) => value + 1);
      setRevision((value) => value + 1);
      showToast(t('service.inspector.memorialPark'));
    },
    [showToast, t, world],
  );

  const switchPlacedService = useCallback(
    (recordId: string) => {
      const record = world.serviceById(recordId);
      if (!record) return;
      const off = !record.switchedOff;
      switchService(world, record, off);
      setBudgetTick((value) => value + 1);
      afterHistory();
      if (off && world.services.filter((item) => item.serviceId === record.serviceId).length === 1) {
        showToast(t('msg.services.lastOne'));
      }
    },
    [afterHistory, showToast, t, world],
  );

  /**
   * The inspector (P-6.3). It opens from a building's row in the Services panel or from the inspect
   * tool on the map, and it explains one building; opening it puts any placement card away.
   */
  const openInspector = useCallback(
    (recordId: string) => {
      serviceCardRef.current = null;
      setServiceCardId(null);
      setArmedTool(null);
      setInspectId(recordId);
      refreshPreviewNow();
    },
    [refreshPreviewNow],
  );

  /** The inspect tool: press it again to put it away. */
  const toggleInspectTool = useCallback(() => {
    setArmedTool((current) => (current === SERVICE_INSPECT_TOOL ? null : SERVICE_INSPECT_TOOL));
    refreshPreviewNow();
  }, [refreshPreviewNow]);

  /** Arm the parks area generator: drag over the map, the game fills the area (P-6.9). */
  const toggleParkArea = useCallback(() => {
    setArmedTool((current) => (current === PARK_AREA_TOOL ? null : PARK_AREA_TOOL));
    refreshPreviewNow();
  }, [refreshPreviewNow]);

  /** Buy the next extension of the building on screen: one charge, one undo step. */
  const equipInspected = useCallback(() => {
    if (!inspectId) return;
    const plan = planServiceEquip(world, inspectId, { mode: world.meta.mode, money: world.treasury });
    if (!plan) {
      setInspectId(null);
      return;
    }
    if (!plan.allowed) {
      if (plan.reasonKey) showToast(reasonText(plan.reasonKey, plan.reasonVars));
      return;
    }
    const command = equipServiceCommand(world, plan);
    if (!command) return;
    busRef.current.execute(command);
    afterHistory();
    showToast(
      plan.price > 0
        ? t('toast.serviceEquipped', { name: t(plan.card.nameKey), cost: formatMoney(plan.price) })
        : t('toast.serviceEquippedFree', { name: t(plan.card.nameKey) }),
    );
  }, [afterHistory, formatMoney, inspectId, reasonText, showToast, t, world]);

  /** Arming any other tool puts the inspector away, and so does the panel switching. */
  useEffect(() => {
    if (armedTool && armedTool !== SERVICE_INSPECT_TOOL) setInspectId(null);
  }, [armedTool]);

  /** One drag of pylons over empty land, priced by the tile (power.md §19). */
  const commitLine = useCallback(
    (tile: TileCoord | null) => {
      const start = lineStartRef.current;
      lineStartRef.current = null;
      if (!start || !tile) {
        refreshPreviewNow();
        return;
      }
      const plan = planPowerLine(world, start, tile, { mode: world.meta.mode, money: world.treasury });
      if (!plan.allowed) {
        if (plan.reasonKey) showToast(reasonText(plan.reasonKey, plan.reasonVars));
        refreshPreviewNow();
        return;
      }
      const command = buildPowerLineCommand(world, plan, { day: clockRef.current.day });
      if (!command) {
        refreshPreviewNow();
        return;
      }
      busRef.current.execute(command);
      audio.effect('place');
      afterHistory();
      showToast(t('toast.powerLine', { n: plan.cells.length }));
      refreshPreviewNow();
    },
    [afterHistory, reasonText, refreshPreviewNow, showToast, t, world],
  );

  const onStrokeStart = useCallback(
    (tile: TileCoord, mods: StrokeModifiers): boolean => {
      const tool = armedRef.current;
      // A power line is a straight drag: press one end, release at the other (P-4.2).
      if (tool === POWER_LINE_TOOL) {
        lineStartRef.current = tile;
        refreshPreviewNow();
        return true;
      }
      // A disaster is a press: a tornado collects the path it is dragged over (Phase 10).
      if (tool === DISASTER_TOOL) {
        disasterPathRef.current = [tile];
        refreshPreviewNow();
        return true;
      }
      // A zone brush works out its cells while dragging and writes them on release, as one
      // undo step: a rectangle, a whole block (one click) or a freehand trail (P-3.1, P-3.2).
      // The parks generator drags out an area and fills it on release (P-6.9, parks.md §2).
      if (tool === PARK_AREA_TOOL) {
        parkAreaStartRef.current = tile;
        refreshPreviewNow();
        return true;
      }
      if (tool && isZoneTool(tool)) {
        zoneDragRef.current = tile;
        if (zoneBrushRef.current === 'paint') zoneTrailRef.current = [tile];
        return true;
      }
      // The district brush paints on release, so a click and a drag both work (P-13.2).
      if (tool === DISTRICT_TOOL) {
        districtDragRef.current = tile;
        return true;
      }
      // A surface stroke paints on release too, so a click and a drag both work (P-13.4).
      if (tool === SURFACE_TOOL) {
        surfaceStartRef.current = tile;
        surfaceTrailRef.current = surfaceToolRef.current === 'brush' ? [{ x: tile.x, z: tile.z }] : [];
        refreshPreviewNow();
        return true;
      }
      // A building card: the press is the anchor of the footprint, released to place (P-3.5).
      // Pressing one of your own placed buildings stretches it instead (step 3).
      if (tool === PLACE_TOOL) {
        // Move mode is two clicks: pick a building up, then put it down (P-3.5 step 4).
        if (moveStageRef.current === 'pick') {
          const target = stretchTarget(world, tile);
          if (!target) {
            showToast(t('msg.place.movePickBad'));
            return true;
          }
          movingIdRef.current = target.id;
          setMovingId(target.id);
          setMoveStage('place');
          refreshPreviewNow();
          return true;
        }
        if (moveStageRef.current === 'place') {
          commitMove(tile);
          return true;
        }
        placeDragRef.current = tile;
        stretchRef.current = stretchTarget(world, tile)?.id ?? null;
        // Shift adds a wing, Ctrl cuts a strip; a plain drag stretches a corner.
        edgeModeRef.current = mods.shift ? 'wing' : mods.ctrl ? 'cut' : 'stretch';
        return true;
      }
      // Bulldoze drags a box over road tiles (C-2.5); a click that never moves is still one tile.
      if (tool === 'bulldoze') {
        setConfirmBox(null);
        setConfirmTarget(null);
        setConfirmRoad(null);
        bulldozeBoxRef.current = tile;
        return true;
      }
      if (tool && isRoadTool(tool)) {
        setPillNote(null);
        // Arc: with the start (and maybe the middle point) already picked, this press picks the next point.
        if (roadShapeRef.current === 'arc' && roadDragRef.current) return true;
        const hover = getPreview(tool, tile);
        roadDragRef.current = null;
        if (!hover.allowed) {
          if (hover.reasonKey) showToast(reasonText(hover.reasonKey, hover.reasonVars));
          return false;
        }
        // A wide road starts on its 2-tile block, the same block the green square shows (owner
        // decision 2026-11-15), so the press lands where the preview promised.
        const width = roadType(roadTypeRef.current)?.widthCells ?? 1;
        const start = roadBlockStart(tile, width);
        roadDragRef.current = start;
        // The pencil starts its trail here; the other shapes ignore it.
        trailRef.current = [{ x: start.x, z: start.z }];
        return true;
      }
      if (!tool || !isTerrainTool(tool)) return false;
      if (mods.alt && tool === 'level') {
        const height = Math.round(world.cellHeight(tile.x, tile.z) * 10) / 10;
        setTargetHeight(height);
        showToast(t('terrain.levelPicked', { height: height.toFixed(1) }));
        return false;
      }
      const before = busRef.current.undoCount;
      const result = editorRef.current.begin(tool, tile, editorOptions());
      if (!result.ok && result.reasonKey) showToast(reasonText(result.reasonKey, result.reasonVars));
      if (busRef.current.undoCount !== before) afterHistory();
      if (!editorRef.current.isActive) return false;
      strokeStartRef.current = tile;
      return true;
    },
    [afterHistory, commitMove, editorOptions, getPreview, refreshPreviewNow, reasonText, showToast, t, world],
  );

  const onStrokeTick = useCallback(
    (tile: TileCoord, dt: number, mods: StrokeModifiers) => {
      // The freehand brush grows its trail as the pointer moves; the cells are written on release.
      if (zoneTrailRef.current) {
        const trail = zoneTrailRef.current;
        const last = trail[trail.length - 1];
        if (last.x !== tile.x || last.z !== tile.z) {
          trail.push({ x: tile.x, z: tile.z });
          refreshPreviewNow();
        }
        return;
      }
      // The surface brush grows its trail under the pointer; the cells are written on release.
      if (surfaceStartRef.current) {
        if (surfaceToolRef.current === 'brush') {
          const trail = surfaceTrailRef.current;
          const last = trail[trail.length - 1];
          if (!last || last.x !== tile.x || last.z !== tile.z) {
            trail.push({ x: tile.x, z: tile.z });
            refreshPreviewNow();
          }
        }
        return;
      }
      // A zone rectangle does its work on release; the pointer moves only redraw the preview.
      if (zoneDragRef.current) return;
      // A disaster's trail grows under the pointer; nothing is applied until the release.
      if (armedRef.current === DISASTER_TOOL) {
        const trail = disasterPathRef.current;
        const last = trail[trail.length - 1];
        if (last && (last.x !== tile.x || last.z !== tile.z) && trail.length < DISASTERS.tornado.maxPathCells) {
          trail.push({ x: tile.x, z: tile.z });
          refreshPreviewNow();
        }
        return;
      }
      // A placement outline grows on release too: the pointer only moves the green footprint.
      if (placeDragRef.current) return;
      // The pencil Curve: remember every tile the pointer is over, so the trail becomes the road.
      if (roadDragRef.current && roadShapeRef.current === 'curve') {
        const trail = trailRef.current ?? [roadDragRef.current];
        const last = trail[trail.length - 1];
        if (last.x !== tile.x || last.z !== tile.z) {
          if (trail.length < ROAD_RULES.pencil.maxTrailPoints) trail.push({ x: tile.x, z: tile.z });
        }
        trailRef.current = trail;
        return;
      }
      const editor = editorRef.current;
      if (!editor.isActive) return;
      const start = strokeStartRef.current;
      const target = mods.shift && start ? straighten(start, tile) : tile;
      const result = editor.tick(target, dt, mods.ctrl);
      if (result.reasonKey) showToast(reasonText(result.reasonKey, result.reasonVars));
      if (!editor.isActive) {
        strokeStartRef.current = null;
        afterHistory();
      }
    },
    [afterHistory, refreshPreviewNow, reasonText, showToast],
  );

  /** Let go of a road drag: build it if every rule passes, otherwise say why not. */
  const commitRoad = useCallback(
    (tile: TileCoord | null) => {
      const start = roadDragRef.current;
      if (!start || !tile) {
        roadDragRef.current = null;
        clearTrail();
        return;
      }
      if (roadShapeRef.current === 'arc' && !arcMidRef.current) {
        // Arc, first two points: a click (or a drag) fixes the start, then the point on the curve.
        if (start.x === tile.x && start.z === tile.z) return; // start picked; wait for the next click
        const probe = getPreview(ROAD_TOOL, tile);
        if (probe.reasonKey === 'msg.place.outOfBounds') return;
        arcMidRef.current = tile;
        setArcStage(2);
        return;
      }
      const mid = roadShapeRef.current === 'arc' ? arcMidRef.current : null;
      // The pencil's road is the whole trail; the tile it is released on is the last point of it.
      const trail = roadShapeRef.current === 'curve' ? [...(trailRef.current ?? [start])] : null;
      if (trail) {
        const last = trail[trail.length - 1];
        if (last.x !== tile.x || last.z !== tile.z) trail.push({ x: tile.x, z: tile.z });
      }
      roadDragRef.current = null;
      trailRef.current = null;
      resetArc();
      // Pressed and released on the same spot without a trail: nothing is built, and the pill says why (C8).
      if (start.x === tile.x && start.z === tile.z && !(trail && trail.length > 1)) {
        setPillNote(String(t('msg.roads.tooShort')));
        return;
      }
      const shape = {
        shape: roadShapeRef.current,
        arcMid: mid,
        trail,
        profile: roadProfileRef.current,
        levelOffset: levelOffsetRef.current,
        steepOverride: steepOverrideRef.current,
        side: roadSideRef.current,
        snapAngle: shiftHeldRef.current,
        surface: roadSurfaceRef.current,
        money: world.treasury,
        mode: world.meta.mode,
        residents: gateResidents(world),
        day: clockRef.current.day,
      };
      const plan = planRoadShape(world, roadTypeRef.current, start, tile, shape);
      const loose = looseRoadEnd(world, plan, start, tile, shape);
      const command = roadCommand(world, plan);
      if (!command) {
        if (plan.noop) {
          showToast(t('road.preview.already', { type: t(roadType(plan.existingTypeId ?? roadTypeRef.current)?.nameKey ?? 'bar.roads') }));
          return;
        }
        if (plan.reasonKey) showNotBuilt(reasonText(plan.reasonKey, plan.reasonVars), tile);
        return;
      }
      busRef.current.execute(command);
      audio.effect('place');
      noteTutorial('road');
      // Row C19: say what it cost, the same number that was charged (Sandbox pays nothing).
      const built = world.treasury === null ? t('toast.roadBuilt') : t('toast.roadBuiltCost', { cost: formatMoney(plan.cost) });
      if (endsInWater(world, plan, start, tile)) showToast(t('toast.roadBuiltNote', { built, note: t('msg.roads.endsInWater') }), tile);
      else if (loose) showToast(t('toast.roadBuiltNote', { built, note: t(looseEndKey(loose.gap), { n: loose.gap }) }), loose.tile);
      else showToast(built);
      afterHistory();
    },
    [afterHistory, clearTrail, formatMoney, getPreview, noteTutorial, reasonText, resetArc, showNotBuilt, showToast, t, world],
  );

  /** Build or remove a roundabout: one undo step and one toast, exactly what the popover says. */
  const commitRoundabout = useCallback(
    (nodeId: string, sizeId: string, islandId: string) => {
      const plan = planRoundabout(world, nodeId, sizeId, islandId, junctionOptions());
      const command = roundaboutCommand(world, plan);
      if (!command) {
        if (plan.reasonKey) showToast(reasonText(plan.reasonKey, plan.reasonVars));
        return false;
      }
      busRef.current.execute(command);
      audio.effect('place');
      if (world.treasury === null) {
        showToast(
          t(plan.removing ? 'toast.roundaboutRemoved' : 'toast.roundaboutBuilt', {
            cost: t('road.panel.freeShort'),
          }),
        );
      } else {
        const spent = plan.removing ? -plan.cost : plan.cost; // positive: money leaves
        showToast(
          spent > 0
            ? t('toast.roundaboutBuilt', { cost: formatMoney(spent) })
            : t('toast.roundaboutRemoved', { cost: formatMoney(-spent) }),
        );
      }
      afterHistory();
      return true;
    },
    [afterHistory, formatMoney, junctionOptions, reasonText, showToast, t, world],
  );

  // The popover and the test hook share the same engine calls; a second click on a roundabout
  // removes it (owner rule, C-2.3).
  roundaboutApiRef.current = {
    plan: (nodeId, sizeId, islandId) => planRoundabout(world, nodeId, sizeId, islandId, junctionOptions()),
    commit: commitRoundabout,
    junctions: () => junctionList(world),
  };

  /** Right-click, or letting go over a panel: the road drag is dropped, nothing is built or paid. */
  /** Esc or right-click while an arc is half drawn: one step back (the middle point, then the start). Returns true if it did. */
  const arcStepBack = useCallback((): boolean => {
    if (roadShapeRef.current !== 'arc' || !roadDragRef.current) return false;
    if (arcMidRef.current) {
      arcMidRef.current = null;
      setArcStage(1);
    } else {
      roadDragRef.current = null;
      setArcStage(0);
    }
    refreshPreviewNow();
    return true;
  }, [refreshPreviewNow]);

  /** The single-item bulldoze (a click that never becomes a box): a road tile or a scenery item. */
  /** Take one thing off the map: its refund, one undo step, and a toast that names both. */
  const removeTarget = useCallback(
    (target: BulldozeTarget) => {
      const command = bulldozeTargetCommand(world, target, clockRef.current.day);
      if (!command) return;
      busRef.current.execute(command);
      if (target.kind !== 'line' && target.kind !== 'decor') bulldozedRef.current = 'building';
      audio.effect('place');
      const name = t(target.nameKey);
      showToast(
        target.refund > 0
          ? t('toast.removedRefund', { name, cost: formatMoney(target.refund) })
          : t('toast.removed', { name }),
      );
      afterHistory();
      refreshPreviewNow();
    },
    [afterHistory, formatMoney, refreshPreviewNow, showToast, t, world],
  );

  const bulldozeSingle = useCallback(
    (tile: TileCoord, sure = false) => {
      const result = previewForTool('bulldoze', tile, world, {
        money: world.treasury,
        mode: world.meta.mode,
        residents: gateResidents(world),
        day: clockRef.current.day,
      });
      if (!result.allowed) {
        if (result.reasonKey) showToast(reasonText(result.reasonKey, result.reasonVars));
        return;
      }
      if (result.removal) {
        // A service, a utility or a landmark asks once (bulldoze-undo.md §2, §19); the rest just goes.
        if (result.removal.confirm) setConfirmTarget(result.removal);
        else removeTarget(result.removal);
        return;
      }
      // After clearing buildings, a click that lands on the street behind one is most likely a miss: ask once.
      if (bulldozedRef.current === 'building' && !sure) {
        setConfirmRoad(tile);
        return;
      }
      bulldozedRef.current = 'road';
      // A road tile: cut the road back one tile, with the road refund rule and one undo step.
      const plan = planRoadBulldoze(world, tile, { day: clockRef.current.day, mode: world.meta.mode });
      const command = bulldozeRoadCommand(world, plan);
      if (!command) {
        if (plan.reasonKey) showToast(reasonText(plan.reasonKey, plan.reasonVars));
        return;
      }
      busRef.current.execute(command);
      audio.effect('place');
      if (plan.roundaboutRemoved) {
        showToast(
          t('toast.roundaboutRemoved', {
            cost: world.treasury === null ? t('road.panel.freeShort') : formatMoney(plan.refund),
          }),
        );
      } else {
        showToast(
          plan.refund > 0
            ? t('toast.roadRemoved', { cost: formatMoney(plan.refund) })
            : t('toast.roadRemovedNoRefund'),
        );
      }
      afterHistory();
    },
    [afterHistory, formatMoney, reasonText, removeTarget, showToast, t, world],
  );

  /** Run a road-bulldoze plan: one undo step, one toast, the same numbers the pill showed. */
  const applyBulldozePlan = useCallback(
    (plan: RoadBulldozePlan) => {
      const command = bulldozeRoadCommand(world, plan);
      if (!command) {
        if (plan.reasonKey) showToast(reasonText(plan.reasonKey, plan.reasonVars));
        return;
      }
      busRef.current.execute(command);
      audio.effect('place');
      if (plan.roundaboutRemoved) {
        showToast(
          t('toast.roundaboutRemoved', {
            cost: world.treasury === null ? t('road.panel.freeShort') : formatMoney(plan.refund),
          }),
        );
      } else if (plan.tileCount > 1) {
        showToast(
          world.treasury === null
            ? t('toast.roadsRemovedNoRefund', { count: plan.tileCount })
            : t('toast.roadsRemoved', { count: plan.tileCount, cost: formatMoney(plan.refund) }),
        );
      } else {
        showToast(
          plan.refund > 0
            ? t('toast.roadRemoved', { cost: formatMoney(plan.refund) })
            : t('toast.roadRemovedNoRefund'),
        );
      }
      afterHistory();
    },
    [afterHistory, formatMoney, reasonText, showToast, t, world],
  );

  /** Let go of the bulldoze pointer: one tile is the usual click, more is a box (C-2.5). */
  const commitBulldoze = useCallback(
    (tile: TileCoord | null) => {
      const start = bulldozeBoxRef.current;
      bulldozeBoxRef.current = null;
      if (!start) return;
      const end = tile ?? start;
      if (start.x === end.x && start.z === end.z) {
        bulldozeSingle(start);
        return;
      }
      const box: TileBox = { minX: start.x, maxX: end.x, minZ: start.z, maxZ: end.z };
      const plan = planBulldozeBox(world, box, { day: clockRef.current.day, mode: world.meta.mode });
      if (!plan.allowed) {
        if (plan.reasonKey) showToast(reasonText(plan.reasonKey, plan.reasonVars));
        return;
      }
      // Buildings always ask once; a box of nothing but road asks above 10 tiles.
      if (plan.targets.length > 0 || plan.roads.tileCount > BULLDOZE_CONFIRM_TILES) {
        setBoxRoads(false);
        setConfirmBox({ box, plan });
        return;
      }
      applyBulldozePlan(plan.roads);
    },
    [applyBulldozePlan, bulldozeSingle, reasonText, showToast, world],
  );

  /** The pending box is confirmed: plan it again from the world as it is now, then run it. */
  const confirmBulldoze = useCallback(() => {
    const pending = confirmBox;
    const asked = confirmTarget;
    setConfirmBox(null);
    setConfirmTarget(null);
    setConfirmRoad(null);
    if (confirmRoad) {
      bulldozeSingle(confirmRoad, true);
      return;
    }
    if (asked) {
      // Read it again: the day (and so the refund) may have moved on while the question was open.
      const now = bulldozeTarget(world, asked.tiles[0], clockRef.current.day);
      if (now && now.id === asked.id) removeTarget(now);
      return;
    }
    if (!pending) return;
    const plan = planBulldozeBox(world, pending.box, { day: clockRef.current.day, mode: world.meta.mode });
    if (!plan.allowed) {
      if (plan.reasonKey) showToast(reasonText(plan.reasonKey, plan.reasonVars));
      return;
    }
    if (plan.targets.length === 0) {
      applyBulldozePlan(plan.roads);
      return;
    }
    const command = bulldozeBoxCommand(world, plan, { day: clockRef.current.day, withRoads: boxRoads });
    if (!command) return;
    busRef.current.execute(command);
    audio.effect('place');
    bulldozedRef.current = 'building';
    showToast(
      command.moneyDelta > 0 && world.treasury !== null
        ? t('toast.boxRemovedRefund', { n: plan.targets.length, cost: formatMoney(command.moneyDelta) })
        : t('toast.boxRemoved', { n: plan.targets.length }),
    );
    afterHistory();
    refreshPreviewNow();
  }, [afterHistory, applyBulldozePlan, boxRoads, bulldozeSingle, confirmBox, confirmRoad, confirmTarget, formatMoney, reasonText, refreshPreviewNow, removeTarget, showToast, t, world]);

  const onStrokeAbort = useCallback((overPanel = false) => {
    // A drag that ends in nothing says so: silence looks like a broken game (fair play-test, 2026-12-28).
    if (overPanel) showToast(t('toast.letGoOverPanel'));
    lineStartRef.current = null;
    bulldozeBoxRef.current = null;
    zoneDragRef.current = null;
    zoneTrailRef.current = null;
    surfaceStartRef.current = null;
    surfaceTrailRef.current = [];
    if (arcStepBack()) return;
    roadDragRef.current = null;
    trailRef.current = null;
  }, [arcStepBack, showToast, t]);

  /** Right-click without a drag: an arc goes back one point; otherwise the tool is put away. */
  const handleCancel = useCallback(() => {
    setJunctionOpen(null);
    // A pending bulldoze box is cancelled by its own Remove/Cancel or one right-click.
    if (confirmBox || confirmTarget || confirmRoad) {
      setConfirmBox(null);
      setConfirmTarget(null);
      setConfirmRoad(null);
      return;
    }
    if (armedRef.current && isRoadTool(armedRef.current) && arcStepBack()) return;
    bulldozeBoxRef.current = null;
    zoneDragRef.current = null;
    zoneTrailRef.current = null;
    surfaceStartRef.current = null;
    surfaceTrailRef.current = [];
    resetArc();
    trailRef.current = null;
    setArmedTool(null);
  }, [arcStepBack, confirmBox, confirmRoad, confirmTarget, resetArc]);

  /** Let go of the parks area: one charge, one undo step (P-6.9, parks.md §3). */
  const commitParkArea = useCallback(
    (tile: TileCoord | null) => {
      const start = parkAreaStartRef.current;
      parkAreaStartRef.current = null;
      if (!start) return;
      parkAreaJustCommittedRef.current = true;
      const plan = planParkArea(world, start, tile ?? start, {
        mode: world.meta.mode,
        money: world.treasury,
      });
      if (!plan.allowed) {
        if (plan.reasonKey) showToast(reasonText(plan.reasonKey, plan.reasonVars));
        refreshPreviewNow();
        return;
      }
      const command = parkAreaCommand(world, plan, { day: clockRef.current.day });
      if (!command) return;
      busRef.current.execute(command);
      audio.effect('place');
      showToast(
        plan.price > 0 && world.treasury !== null
          ? t('toast.parksFilled', { count: plan.blocks.length, cost: formatMoney(plan.price) })
          : t('toast.parksFilledFree', { count: plan.blocks.length }),
      );
      afterHistory();
      refreshPreviewNow();
    },
    [afterHistory, formatMoney, reasonText, refreshPreviewNow, showToast, t, world],
  );

  /** Let go of a zone drag: one stroke, one undo step, one toast (P-3.1). */
  const commitZone = useCallback(
    (tile: TileCoord | null) => {
      const start = zoneDragRef.current;
      const trail = zoneTrailRef.current;
      zoneDragRef.current = null;
      zoneTrailRef.current = null;
      if (!start) return;
      const end = tile ?? (trail?.[trail.length - 1] ?? start);
      const tool = armedRef.current === DEZONE_TOOL ? 'dezone' : 'zone';
      const value = tool === 'dezone' ? 0 : zoneValue(zonePickRef.current.typeId, zonePickRef.current.densityId);
      const rules = { mode: world.meta.mode, residents: gateResidents(world) };
      const brush = zoneBrushRef.current;
      const plan = planZoneBrush(world, tool, { brush, start, end, trail }, value, rules);
      if (!plan.allowed) {
        if (plan.reasonKey) showToast(reasonText(plan.reasonKey, plan.reasonVars));
        return;
      }
      const command = zoneBrushCommand(world, plan);
      if (!command) return;
      busRef.current.execute(command);
      audio.effect('place');
      const picked = zoneAtValue(value);
      if (picked?.typeId === 'homes') noteTutorial('homes');
      if (picked) {
        const rebuilt = plan.homes.mark.length;
        showToast(
          `${t('toast.zonePainted', {
            count: plan.cells.length,
            type: t(zoneType(picked.typeId)?.nameKey ?? 'bar.zones'),
          })}${rebuilt > 0 ? `. ${t('rebuild.toast', { n: rebuilt })}` : ''}${plan.standing > 0 ? `. ${t('zone.stayRezone', { n: plan.standing, days: DECLINE_DAYS })}` : ''}`,
        );
      } else {
        showToast(`${t('toast.zoneCleared', { count: plan.cells.length })}${plan.standing > 0 ? `. ${t('zone.stayDezone', { n: plan.standing, days: DECLINE_DAYS })}` : ''}`);
      }
      afterHistory();
    },
    [afterHistory, noteTutorial, reasonText, showToast, t, world],
  );

  /** Let go of a district stroke: one square of tiles, one undo step (P-13.2). */
  const commitDistrict = useCallback(
    (tile: TileCoord | null) => {
      const start = districtDragRef.current;
      districtDragRef.current = null;
      if (!start) return;
      const end = tile ?? start;
      const target = districtIdRef.current ?? 0;
      const plan = planDistrictStroke(world, brushCells(end.x, end.z, districtBrushRef.current), target);
      if (!plan.allowed) {
        if (plan.reasonKey && plan.reasonKey !== 'msg.districts.already') showToast(reasonText(plan.reasonKey));
        refreshPreviewNow();
        return;
      }
      const command = districtCommand(world, plan);
      if (!command) return;
      busRef.current.execute(command);
      audio.effect('place');
      showToast(
        t(target === 0 ? 'cmd.districtCleared' : 'cmd.district'),
      );
      afterHistory();
      refreshPreviewNow();
    },
    [afterHistory, reasonText, refreshPreviewNow, showToast, t, world],
  );

  // --- Catalogue, yard, surfaces and landmarks (Phase 13B) ----------------------------------
  /** The catalogue overlay (`/`): one search over every card. */
  const [catalogueOpen, setCatalogueOpen] = useState(false);
  const [catalogueQuery, setCatalogueQuery] = useState('');
  /** The yard tab in hand and the piece picked from it; the piece is in a ref too, for the preview. */
  const [decorTab, setDecorTab] = useState(DECOR_TABS[0].id);
  const [decorCardId, setDecorCardId] = useState<string | null>(null);
  const decorCardRef = useRef<string | null>(null);
  /** The surface material, its colour, the tool and the stroke being painted. */
  const [surfaceMaterial, setSurfaceMaterial] = useState(SURFACE_MATERIALS[0].id);
  const surfaceMaterialRef = useRef(SURFACE_MATERIALS[0].id);
  const [surfaceTool, setSurfaceTool] = useState<SurfaceTool>('brush');
  const surfaceToolRef = useRef<SurfaceTool>('brush');
  const surfaceStartRef = useRef<TileCoord | null>(null);
  const surfaceTrailRef = useRef<TileCoord[]>([]);
  /** The landmark card in hand, and whether the district names stand over the map. */
  const [landmarkCardId, setLandmarkCardId] = useState<string | null>(null);
  const landmarkCardRef = useRef<string | null>(null);
  const [showDistrictLabels, setShowDistrictLabels] = useState(true);

  /** Pick a yard piece: the same card the plan and the command read, and it is now seen. */
  const pickDecorCard = useCallback(
    (cardId: string) => {
      decorCardRef.current = cardId;
      setDecorCardId(cardId);
      setArmedTool(DECOR_TOOL);
      markCatalogueSeen(world, `decor:${cardId}`);
      refreshPreviewNow();
    },
    [refreshPreviewNow, world],
  );

  /** One yard piece, at the tile under the pointer: one charge and one undo step (P-13.4). */
  const commitDecor = useCallback(
    (tile: TileCoord) => {
      const cardId = decorCardRef.current;
      if (!cardId) {
        showToast(t('decor.noCard'));
        return;
      }
      const plan = planDecorPlacement(world, cardId, tile, {
        mode: world.meta.mode,
        money: world.treasury,
      });
      if (!plan) return;
      if (!plan.allowed) {
        if (plan.reasonKey) showToast(reasonText(plan.reasonKey, plan.reasonVars));
        return;
      }
      const command = decorCommand(world, plan);
      if (!command) return;
      busRef.current.execute(command);
      audio.effect('place');
      markCatalogueSeen(world, `decor:${cardId}`);
      if (cardId === STATUE) {
        // Moved: the hand is empty again.
        decorCardRef.current = null;
        setDecorCardId(null);
        setArmedTool(null);
        setOpenPanel(null);
      }
      const extra = cardId === 'bench' && isCalm(world) ? wrongDelivery(world, tile, clockRef.current.day) : null;
      if (extra) tellSurprise(extra);
      showToast(
        plan.price > 0
          ? t('toast.decorPlaced', { name: t(plan.card.nameKey), cost: formatMoney(plan.price) })
          : t('toast.decorPlacedFree', { name: t(plan.card.nameKey) }),
      );
      afterHistory();
    },
    [afterHistory, formatMoney, reasonText, showToast, t, tellSurprise, world],
  );

  /** Pick a surface material and colour; the paint tool is already in hand. */
  const pickSurfaceMaterial = useCallback(
    (materialId: string) => {
      surfaceMaterialRef.current = materialId;
      setSurfaceMaterial(materialId);
      setArmedTool(SURFACE_TOOL);
      markCatalogueSeen(world, `surface:${materialId}`);
      refreshPreviewNow();
    },
    [refreshPreviewNow, world],
  );

  const pickSurfaceTool = useCallback(
    (next: SurfaceTool) => {
      surfaceToolRef.current = next;
      setSurfaceTool(next);
      refreshPreviewNow();
    },
    [refreshPreviewNow],
  );

  /** One surface stroke: brush, rectangle or fill, charged and undone as one step (P-13.4). */
  const commitSurface = useCallback(
    (end: TileCoord | null) => {
      const start = surfaceStartRef.current;
      const trail = surfaceTrailRef.current;
      surfaceStartRef.current = null;
      surfaceTrailRef.current = [];
      if (!start) return;
      const finish = end ?? trail[trail.length - 1] ?? start;
      const materialId = surfaceMaterialRef.current;
      const cells = surfaceStrokeCells(world, surfaceToolRef.current, start, finish, trail);
      const plan = planSurface(world, cells, materialId, {
        mode: world.meta.mode,
        colour: 0,
      });
      if (!plan.allowed) {
        if (plan.reasonKey) showToast(reasonText(plan.reasonKey, plan.reasonVars));
        refreshPreviewNow();
        return;
      }
      const command = surfaceCommand(world, plan);
      if (!command) return;
      busRef.current.execute(command);
      audio.effect('place');
      showToast(
        plan.price > 0
          ? t('toast.surfacePainted', { n: plan.cells.length, cost: formatMoney(plan.price) })
          : t('toast.surfacePaintedFree', { n: plan.cells.length }),
      );
      afterHistory();
      refreshPreviewNow();
    },
    [afterHistory, formatMoney, reasonText, refreshPreviewNow, showToast, t, world],
  );

  /** Pick a landmark card, one of each per city. */
  const pickLandmarkCard = useCallback(
    (cardId: string) => {
      landmarkCardRef.current = cardId;
      setLandmarkCardId(cardId);
      setArmedTool(LANDMARK_TOOL);
      markCatalogueSeen(world, `landmark:${cardId}`);
      refreshPreviewNow();
    },
    [refreshPreviewNow, world],
  );

  /** Build the landmark: one charge, its whole footprint in one undo step (P-13.3). */
  const commitLandmark = useCallback(
    (tile: TileCoord) => {
      const cardId = landmarkCardRef.current;
      if (!cardId) {
        showToast(t('landmark.pick'));
        return;
      }
      const plan = planLandmark(world, cardId, tile, {
        mode: world.meta.mode,
        money: world.treasury,
        residents: gateResidents(world),
      });
      if (!plan) return;
      if (!plan.allowed) {
        if (plan.reasonKey) showToast(reasonText(plan.reasonKey, plan.reasonVars));
        return;
      }
      const command = landmarkCommand(world, plan, clockRef.current.day);
      if (!command) return;
      busRef.current.execute(command);
      audio.effect('place');
      markCatalogueSeen(world, `landmark:${cardId}`);
      showToast(
        plan.price > 0
          ? t('toast.landmarkBuilt', { name: t(plan.card.nameKey), cost: formatMoney(plan.price) })
          : t('toast.landmarkBuiltFree', { name: t(plan.card.nameKey) }),
      );
      afterHistory();
      refreshPreviewNow();
    },
    [afterHistory, formatMoney, reasonText, refreshPreviewNow, showToast, t, world],
  );

  /**
   * A catalogue row: mark the card seen, open the panel that owns it and pick the card there, so
   * the search never becomes a second set of prices and rules.
   */
  const openCatalogueEntry = useCallback(
    (entry: CatalogueEntry) => {
      markCatalogueSeen(world, entry.id);
      setCatalogueOpen(false);
      setCatalogueQuery('');
      setSupplyView(null);
      setInspectId(null);
      if (entry.kind === 'decor') {
        setDecorTab(decorCard(entry.cardId)?.tabId ?? decorTab);
        setOpenPanel('yard');
        pickDecorCard(entry.cardId);
        return;
      }
      if (entry.kind === 'surface') {
        setOpenPanel('surfaces');
        pickSurfaceMaterial(entry.cardId);
        return;
      }
      if (entry.kind === 'landmark') {
        setOpenPanel('landmarks');
        pickLandmarkCard(entry.cardId);
        return;
      }
      if (entry.kind === 'service') {
        setServiceTab(entry.category as ServiceId);
        serviceCardRef.current = entry.cardId;
        setServiceCardId(entry.cardId);
        setArmedTool(SERVICE_PLACE_TOOL);
        setOpenPanel('services');
        refreshPreviewNow();
        return;
      }
      const card = cardsInCategory(entry.category).find((item) => item.id === entry.cardId);
      if (!card) return;
      setPlacePick({ cardId: card.id, floors: card.floors.default, variant: 0, front: null });
      setArmedTool(PLACE_TOOL);
      setOpenPanel(entry.category);
      refreshPreviewNow();
    },
    [decorTab, pickDecorCard, pickLandmarkCard, pickSurfaceMaterial, refreshPreviewNow, world],
  );

  /** "Show me" on the Now open card: the panel that owns the thing, with the thing picked where it can be. */
  const showUnlocked = (gate: Gate) => {
    setNowOpen([]);
    const [kind, id] = gate.key.split(':');
    const entry = catalogueEntries().find((item) => item.id === (kind === 'card' ? `service:${id}` : gate.key));
    if (entry) {
      openCatalogueEntry(entry);
      return;
    }
    openMapCard(null);
    if (kind === 'utility') {
      const card = utilityCard(id);
      if (card) setUtilityCategory(card.categoryId);
      setOpenPanel('utilities');
      pickUtilityCard(id);
    } else if (kind === 'policy') {
      setArmedTool(null);
      setOpenPanel('budget');
    } else if (kind === 'terrain') {
      setArmedTool(null);
      setOpenPanel('terrain');
    } else {
      setOpenPanel('roads');
      const type = kind === 'road' ? roadType(id) : undefined;
      if (type) pickRoadType(type);
      else setArmedTool(ROUNDABOUT_TOOL);
    }
  };

  /** The district manager (P-13.4): hire for one district, or take it back at any time. */
  const hireDistrictManager = useCallback(
    (districtId: number) => {
      const result = hireManager(world, districtId, clockRef.current.day);
      if (!result.ok) {
        showToast(reasonText(result.reasonKey ?? 'msg.manager.none', result.reasonVars));
        return;
      }
      showToast(
        t('toast.managerHired', {
          name: world.districts.find((district) => district.id === districtId)?.name ?? '',
        }),
      );
      afterHistory();
    },
    [afterHistory, reasonText, showToast, t, world],
  );

  const returnDistrictManager = useCallback(() => {
    const current = managerOf(world);
    const name = world.districts.find((district) => district.id === current?.districtId)?.name ?? '';
    const result = returnManager(world);
    if (!result.ok) {
      showToast(reasonText(result.reasonKey ?? 'msg.manager.none', result.reasonVars));
      return;
    }
    showToast(t('toast.managerReturned', { name }));
    afterHistory();
  }, [afterHistory, reasonText, showToast, t, world]);

  // --- Districts panel (Phase 13) ----------------------------------------------------------
  const [pendingDistrictDelete, setPendingDistrictDelete] = useState<number | null>(null);
  // `history` moves whenever anything in the city changed, so it is what the unlock list and the
  // population follow; the memo keeps the callbacks below stable between those changes.
  const districtStyleContext = useMemo(() => {
    void history;
    return { mode: world.meta.mode, residents: world.population, unlocked: progressionOf(world).unlocked };
  }, [world, history]);

  const districtAfter = useCallback(() => {
    afterHistory();
    refreshPreviewNow();
  }, [afterHistory, refreshPreviewNow]);

  const districtToast = useCallback(
    (result: { ok: boolean; reasonKey?: string; reasonVars?: Record<string, string | number> }) => {
      if (!result.ok && result.reasonKey) showToast(reasonText(result.reasonKey, result.reasonVars));
      return result.ok;
    },
    [reasonText, showToast],
  );

  const makeDistrict = useCallback(
    (name: string) => {
      const result = createDistrict(world, { name }, districtStyleContext);
      if (!districtToast(result)) return;
      if (result.district) setDistrictId(result.district.id);
      setArmedTool(DISTRICT_TOOL);
      districtAfter();
    },
    [districtAfter, districtStyleContext, districtToast, world],
  );

  const renameSelectedDistrict = useCallback(
    (id: number, name: string) => {
      if (districtToast(renameDistrict(world, id, name))) districtAfter();
    },
    [districtAfter, districtToast, world],
  );

  const pickDistrictColor = useCallback(
    (id: number, color: string) => {
      if (districtToast(setDistrictColor(world, id, color))) districtAfter();
    },
    [districtAfter, districtToast, world],
  );

  const manageDistrictStyle = useCallback(
    (id: number, styleId: string) => {
      if (!districtToast(setDistrictStyle(world, id, styleId, districtStyleContext))) return;
      districtAfter();
      noteTutorial('style');
    },
    [districtAfter, districtStyleContext, districtToast, noteTutorial, world],
  );

  const pickDistrictStyle = useCallback(
    (id: number, styleId: string) => {
      if (!districtToast(setDistrictStyle(world, id, styleId, districtStyleContext))) return;
      districtAfter();
      noteTutorial('style');
    },
    [districtAfter, districtStyleContext, districtToast, noteTutorial, world],
  );

  const shiftDistrictTax = useCallback(
    (id: number, zone: TaxZoneId, points: number) => {
      if (districtToast(setDistrictTax(world, id, zone, points))) districtAfter();
    },
    [districtAfter, districtToast, world],
  );

  const flipDistrictPolicy = useCallback(
    (id: number, policyId: string) => {
      if (districtToast(toggleDistrictPolicy(world, id, policyId))) districtAfter();
    },
    [districtAfter, districtToast, world],
  );

  const holdDistrictGrowth = useCallback(
    (id: number, paused: boolean) => {
      if (districtToast(setPauseGrowth(world, id, paused))) districtAfter();
    },
    [districtAfter, districtToast, world],
  );

  const declareSelectedHeritage = useCallback(
    (id: number) => {
      // The 30-year rule is checked on the oldest building standing in the district (districts.md §3).
      const occupants = world.buildings.filter((building) => districtIdAt(world, Math.floor((building.x0 + building.x1) / 2), Math.floor((building.z0 + building.z1) / 2)) === id);
      const oldest = occupants.reduce<typeof occupants[number] | null>((best, building) => {
        if (!best) return building;
        return building.builtDay < best.builtDay ? building : best;
      }, null);
      const result = declareHeritage(world, id, { building: oldest, day: clock.day });
      if (districtToast(result)) districtAfter();
    },
    [clock.day, districtAfter, districtToast, world],
  );

  const revokeSelectedHeritage = useCallback(
    (id: number) => {
      if (districtToast(revokeHeritage(world, id, clock.day))) districtAfter();
    },
    [clock.day, districtAfter, districtToast, world],
  );

  const rebuildDistrict = useCallback(
    (id: number) => {
      if (districtToast(rebuildNow(world, id, { money: world.treasury }))) districtAfter();
    },
    [districtAfter, districtToast, world],
  );

  const removeDistrict = useCallback(
    (id: number) => {
      const district = world.districts.find((entry) => entry.id === id);
      if (!district) return;
      if (pendingDistrictDelete !== id) {
        setPendingDistrictDelete(id);
        showToast(t('district.deleteConfirm', { name: district.name }));
        return;
      }
      setPendingDistrictDelete(null);
      if (deleteDistrict(world, id).ok) {
        setDistrictId(null);
        districtAfter();
      }
    },
    [districtAfter, pendingDistrictDelete, showToast, t, world],
  );

  /** Let go of a footprint: one building, one charge, one undo step (P-3.5). */
  const commitPlacement = useCallback(
    (tile: TileCoord | null) => {
      const start = placeDragRef.current;
      const stretchId = stretchRef.current;
      placeDragRef.current = null;
      stretchRef.current = null;
      if (!start) return;
      // Pressing one of your own placed buildings: resize it where it stands (P-3.5 step 3).
      if (stretchId) {
        const building = world.buildingById(stretchId);
        // A plain click does not resize anything: it asks about the building (owner play-test 2026-12-28).
        if (building && (!tile || (tile.x === start.x && tile.z === start.z))) {
          setSupplyView({ kind: 'building', id: building.id });
          return;
        }
        const resize = {
          mode: world.meta.mode,
          money: world.treasury,
          residents: gateResidents(world),
        };
        const mode = edgeModeRef.current;
        const plan = building
          ? mode === 'stretch'
            ? planStretch(world, building, start, tile ?? start, resize)
            : planEdge(world, building, start, tile ?? start, mode, resize)
          : null;
        if (!building || !plan) return;
        if (!plan.allowed) {
          if (plan.reasonKey) showToast(reasonText(plan.reasonKey, plan.reasonVars));
          return;
        }
        const command = stretchCommand(world, plan);
        if (!command) return;
        busRef.current.execute(command);
        audio.effect('place');
        const name = String(t(plan.card.nameKey));
        const grew = plan.kind === 'wing' ? 'toast.buildingWing' : 'toast.buildingStretched';
        const shrank = plan.kind === 'cut' ? 'toast.buildingCut' : 'toast.buildingStretchedBack';
        showToast(
          plan.delta > 0
            ? t(grew, { name, cost: formatMoney(plan.delta) })
            : plan.delta < 0
              ? t(shrank, { name, amount: formatMoney(-plan.delta) })
              : t('toast.buildingStretchedFree', { name }),
        );
        afterHistory();
        refreshPreviewNow();
        return;
      }
      const card = placedCard(placePickRef.current.cardId);
      if (!card) return;
      const plan = planPlacement(world, card, start, tile ?? start, placePickRef.current.floors, {
        mode: world.meta.mode,
        money: world.treasury,
        residents: gateResidents(world),
        variant: placePickRef.current.variant,
        front: placePickRef.current.front,
      });
      if (!plan.allowed) {
        if (plan.reasonKey) showToast(reasonText(plan.reasonKey, plan.reasonVars));
        return;
      }
      const command = placeCommand(world, plan, { day: clockRef.current.day, mode: world.meta.mode });
      if (!command) return;
      busRef.current.execute(command);
      if (tile) justBuiltRef.current = `${tile.x},${tile.z}`;
      audio.effect('place');
      const name = String(t(card.nameKey));
      showToast(
        plan.price > 0
          ? t('toast.buildingPlaced', { name, cost: formatMoney(plan.price) })
          : t('toast.buildingPlacedFree', { name }),
      );
      afterHistory();
      refreshPreviewNow();
    },
    [afterHistory, formatMoney, reasonText, refreshPreviewNow, showToast, t, world],
  );

  const onStrokeEnd = useCallback(
    (tile: TileCoord | null) => {
      if (armedRef.current === DISASTER_TOOL) {
        const path = disasterPathRef.current;
        disasterPathRef.current = [];
        // The click that follows this release must not run the disaster twice.
        disasterJustCommittedRef.current = true;
        const start = path[0] ?? tile;
        commitDisaster(start, disasterKindRef.current === 'tornado' ? path : []);
        refreshPreviewNow();
        return;
      }
      if (surfaceStartRef.current) {
        commitSurface(tile);
        return;
      }
      if (parkAreaStartRef.current) {
        commitParkArea(tile);
        return;
      }
      if (districtDragRef.current) {
        commitDistrict(tile);
        return;
      }
      if (zoneDragRef.current) {
        commitZone(tile);
        return;
      }
      if (placeDragRef.current) {
        commitPlacement(tile);
        return;
      }
      if (armedRef.current === POWER_LINE_TOOL) {
        commitLine(tile);
        return;
      }
      if (armedRef.current === 'bulldoze') {
        commitBulldoze(tile);
        return;
      }
      if (roadDragRef.current) commitRoad(tile);
      else finishStroke(tile);
    },
    [
      commitBulldoze,
      commitDisaster,
      commitDistrict,
      commitLine,
      commitParkArea,
      commitPlacement,
      commitRoad,
      commitSurface,
      commitZone,
      finishStroke,
      refreshPreviewNow,
    ],
  );

  // ---- Transport (P-11.4) and traffic control (P-11.3) -------------------

  /** The Bus tool: one click puts a stop on a road cell, charged and undoable as one step. */
  const placeBusStop = useCallback(
    (pointed: TileCoord) => {
      const tile = stopTile(world, pointed);
      const plan = planStop(world, tile, {
        money: world.treasury,
        mode: world.meta.mode,
        residents: gateResidents(world),
      });
      if (!plan.allowed) {
        showToast(reasonText(plan.reasonKey ?? 'msg.transit.needsRoad', plan.reasonVars));
        return;
      }
      const command = transitEditCommand(world, 'traffic.panel.placeStop', () => {
        if (!addStop(world, tile, clockRef.current.day)) return;
        if (world.treasury !== null) world.treasury -= plan.cost;
      });
      busRef.current.push(command);
      afterHistory();
      setTransportTick((value) => value + 1);
      showToast(t('toast.busStop', { price: plan.cost > 0 ? formatMoney(plan.cost) : t('road.panel.freeShort') }));
      refreshPreviewNow();
    },
    [afterHistory, formatMoney, reasonText, refreshPreviewNow, showToast, t, world],
  );

  const toggleStopTool = useCallback(() => {
    setArmedTool((current) => (current === BUS_STOP_TOOL ? null : BUS_STOP_TOOL));
    refreshPreviewNow();
  }, [refreshPreviewNow]);

  const cancelNewLine = useCallback(() => {
    lineDraftRef.current = [];
    setLineDraft([]);
    setLinePicking(false);
    setArmedTool((current) => (current === LINE_PICK_TOOL ? null : current));
    refreshPreviewNow();
  }, [refreshPreviewNow]);

  /** "New line": the next clicks on stops add them to a draft, in order. */
  const openNewLine = useCallback(() => {
    lineDraftRef.current = [];
    setLineDraft([]);
    setLinePicking(true);
    setArmedTool(LINE_PICK_TOOL);
    refreshPreviewNow();
  }, [refreshPreviewNow]);

  const addDraftStop = useCallback(
    (tile: TileCoord) => {
      const stop = stopNear(world, tile);
      if (!stop) {
        showToast(t('msg.transit.needsStop'));
        return;
      }
      if (lineDraftRef.current.includes(stop.id)) {
        showToast(t('msg.transit.stopHere'));
        return;
      }
      const next = [...lineDraftRef.current, stop.id];
      lineDraftRef.current = next;
      setLineDraft(next);
      refreshPreviewNow();
    },
    [refreshPreviewNow, showToast, t, world],
  );

  const finishLine = useCallback(() => {
    const stopIds = lineDraftRef.current;
    if (stopIds.length < 2) {
      showToast(t('msg.transit.twoStops'));
      return;
    }
    const command = transitEditCommand(world, 'traffic.panel.newLine', () => {
      createLine(world, stopIds, clockRef.current.day);
    });
    busRef.current.push(command);
    afterHistory();
    setTransportTick((value) => value + 1);
    emitFeed(world, { trigger: 'busLine', day: clockRef.current.day, minute: clockRef.current.minute });
    bumpFeed();
    showToast(t('toast.busLine'));
    lineDraftRef.current = [];
    setLineDraft([]);
    setLinePicking(false);
    setArmedTool((current) => (current === LINE_PICK_TOOL ? null : current));
    refreshPreviewNow();
  }, [afterHistory, bumpFeed, refreshPreviewNow, showToast, t, world]);

  const changeLine = useCallback(
    (run: () => void) => {
      const command = transitEditCommand(world, 'traffic.panel.lines', run);
      busRef.current.push(command);
      afterHistory();
      setTransportTick((value) => value + 1);
    },
    [afterHistory, world],
  );

  const stepLineVehicles = useCallback(
    (lineId: string, delta: number) => {
      const line = transitState(world).lines.find((row) => row.id === lineId);
      if (!line) return;
      changeLine(() => setLineVehicles(world, lineId, line.vehicles + delta));
    },
    [changeLine, world],
  );

  const stepLineFare = useCallback(
    (lineId: string, delta: number) => {
      const line = transitState(world).lines.find((row) => row.id === lineId);
      if (!line) return;
      changeLine(() => setLineFare(world, lineId, line.fare + delta));
    },
    [changeLine, world],
  );

  const pauseLine = useCallback(
    (lineId: string, paused: boolean) => changeLine(() => setLinePaused(world, lineId, paused)),
    [changeLine, world],
  );

  const removeLine = useCallback(
    (lineId: string) => {
      changeLine(() => deleteLine(world, lineId));
      showToast(t('toast.busLineDeleted'));
    },
    [changeLine, showToast, t, world],
  );

  /** "Take off the line": drop the first stop that is missing or whose road has gone. */
  const removeGoneStop = useCallback(
    (lineId: string) => {
      const line = transitState(world).lines.find((row) => row.id === lineId);
      if (!line) return;
      const gone = line.stops.find((id) => {
        const stop = stopById(world, id);
        return !stop || stopIsGone(world, stop);
      });
      if (!gone) return;
      changeLine(() => removeStop(world, gone));
      showToast(t('toast.busStopRemoved'));
    },
    [changeLine, showToast, t, world],
  );

  const toggleControlTool = useCallback(() => {
    setArmedTool((current) => (current === TRAFFIC_CONTROL_TOOL ? null : TRAFFIC_CONTROL_TOOL));
    setControlCard(null);
    refreshPreviewNow();
  }, [refreshPreviewNow]);

  /** A click on a junction with the control tool open: its card, beside the pointer. */
  const openControlCard = useCallback(
    (tile: TileCoord) => {
      const nodeId = junctionAtCell(world, world.cellIndex(tile.x, tile.z));
      if (!nodeId) {
        setControlCard(null);
        showToast(t('msg.control.needsJunction'));
        return;
      }
      setControlCard({
        nodeId,
        x: preview?.x ?? window.innerWidth / 2,
        y: preview?.y ?? window.innerHeight / 2,
      });
    },
    [preview, showToast, t, world],
  );

  /** Set one control on one arm, or take it off. One undo step, and the layer redraws at once. */
  const applyControl = useCallback(
    (edgeId: string, control: ControlType | null) => {
      const card = controlCard;
      if (!card) return;
      if (control) {
        const plan = planControl(world, card.nodeId, edgeId, control, {
          money: world.treasury,
          mode: world.meta.mode,
          residents: gateResidents(world),
        });
        if (!plan.allowed) {
          showToast(reasonText(plan.reasonKey ?? 'msg.control.needsJunction', plan.reasonVars));
          return;
        }
      }
      // Setting costs the control's price; Remove gives it back. Sandbox moves no money.
      busRef.current.execute(
        controlCommand(world, card.nodeId, edgeId, control, { mode: world.meta.mode }),
      );
      afterHistory();
      setTransportTick((value) => value + 1);
      setRevision((value) => value + 1);
    },
    [afterHistory, controlCard, reasonText, showToast, world],
  );

  const handleTileClick = useCallback(
    (tile: TileCoord) => {
      const tool = armedRef.current;
      if (!tool) {
        // With nothing in hand, a click on anything standing on the map says what it is and does.
        openMapCard(tile);
        return;
      }
      if (isTerrainTool(tool) || isRoadTool(tool) || isZoneTool(tool) || tool === PLACE_TOOL) return;
      if (tool === DISTRICT_TOOL) return;
      // A parks drag releases into a click; that click must not try the area again (P-6.9).
      if (tool === PARK_AREA_TOOL) {
        if (parkAreaJustCommittedRef.current) {
          parkAreaJustCommittedRef.current = false;
          return;
        }
        showToast(reasonText('msg.parks.tooSmall'));
        return;
      }
      if (tool === SURFACE_TOOL) return;
      if (tool === DECOR_TOOL) {
        commitDecor(tile);
        return;
      }
      if (tool === LANDMARK_TOOL) {
        commitLandmark(tile);
        return;
      }
      if (tool === SERVICE_INSPECT_TOOL) {
        const record = serviceAtCell(world, tile);
        if (!record) {
          showToast(t('msg.services.inspectNone'));
          return;
        }
        setInspectId(record.id);
        return;
      }
      if (tool === DISASTER_TOOL) {
        if (disasterJustCommittedRef.current) {
          disasterJustCommittedRef.current = false;
          return;
        }
        commitDisaster(tile);
        return;
      }
      if (tool === REBUILD_RUIN_TOOL) {
        commitRebuildRuin(tile);
        return;
      }
      if (tool === POWER_PLACE_TOOL) {
        commitUtility(tile);
        return;
      }
      if (tool === BUS_STOP_TOOL) {
        placeBusStop(tile);
        return;
      }
      if (tool === LINE_PICK_TOOL) {
        addDraftStop(tile);
        return;
      }
      if (tool === TRAFFIC_CONTROL_TOOL) {
        openControlCard(tile);
        return;
      }
      // A service card is one click: what the green footprint promised is what gets built.
      if (tool === SERVICE_PLACE_TOOL) {
        commitService(tile);
        return;
      }
      // The roundabout tool: a click picks the junction under the pointer and opens its popover.
      if (isRoundaboutTool(tool)) {
        const hover = previewForTool(tool, tile, world, {
          ...junctionOptions(),
          roundaboutSize: roundaboutPickRef.current.sizeId,
          roundaboutIsland: roundaboutPickRef.current.islandId,
        });
        if (!hover.junction) {
          // Clicking empty ground closes the card that was open, so it never lingers for the
          // junction the player has moved away from (found by playing F-2.3).
          setJunctionOpen(null);
          if (hover.reasonKey) showToast(reasonText(hover.reasonKey, hover.reasonVars));
          return;
        }
        const record = world.roads.junctions.get(hover.junction.nodeId);
        setRoundaboutPick({
          sizeId: record?.size ?? roundaboutPickRef.current.sizeId,
          islandId: record?.island ?? roundaboutPickRef.current.islandId,
        });
        setJunctionOpen({
          nodeId: hover.junction.nodeId,
          x: preview?.x ?? window.innerWidth / 2,
          y: preview?.y ?? window.innerHeight / 2,
        });
        return;
      }
      const result = previewForTool(tool, tile, world, {
        money: world.treasury,
        mode: world.meta.mode,
        residents: gateResidents(world),
        day: clockRef.current.day,
      });
      if (!result.allowed) {
        if (result.reasonKey) showToast(reasonText(result.reasonKey, result.reasonVars));
        return;
      }
      if (tool !== 'bulldoze') {
        showToast(t('msg.toolNotReady'));
        return;
      }
      // A bulldoze pointer now goes through the stroke path (so it can become a box); this keeps
      // the plain click reachable if a tool ever calls it directly.
      bulldozeSingle(tile);
    },
    [
      addDraftStop,
      bulldozeSingle,
      commitDecor,
      commitDisaster,
      commitLandmark,
      commitRebuildRuin,
      commitService,
      commitUtility,
      junctionOptions,
      openControlCard,
      openMapCard,
      placeBusStop,
      preview,
      reasonText,
      showToast,
      t,
      world,
    ],
  );

  /** Utilities (P-4.2): pick a tab, clear the pick, put the old tool away. */
  const chooseUtilityCategory = useCallback(
    (category: UtilityCategoryId) => {
      setUtilityCategory(category);
      utilityCardRef.current = null;
      setUtilityCardId(null);
      setArmedTool(null);
      refreshPreviewNow();
    },
    [refreshPreviewNow],
  );

  const pickUtilityCard = useCallback(
    (cardId: string) => {
      utilityCardRef.current = cardId;
      setUtilityCardId(cardId);
      setArmedTool(POWER_PLACE_TOOL);
      refreshPreviewNow();
    },
    [refreshPreviewNow],
  );

  /** The power-line button: press it again to put the tool away. */
  const pickLineTool = useCallback(() => {
    utilityCardRef.current = null;
    setUtilityCardId(null);
    setArmedTool((current) => (current === POWER_LINE_TOOL ? null : POWER_LINE_TOOL));
    refreshPreviewNow();
  }, [refreshPreviewNow]);

  /** A tax slider moved (P-5.2): the engine clamps and stores it, the panel redraws the numbers. */
  const changeTaxRate = useCallback(
    (zone: TaxZone, rate: number) => {
      setTaxRate(world, zone, rate);
      setBudgetTick((value) => value + 1);
      afterHistory();
    },
    [afterHistory, world],
  );

  /** A funding slider moved (P-5.3): the engine clamps and stores it, the panel redraws. */
  const changeFunding = useCallback(
    (id: string, level: number) => {
      setFunding(world, id, level);
      setBudgetTick((value) => value + 1);
      afterHistory();
    },
    [afterHistory, world],
  );

  /**
   * Taking a loan (P-5.5) is one undo step (loans-credit §11): the bus keeps it, and the command
   * refuses the undo once anything has been paid for since the money arrived.
   */
  const takeLoan = useCallback(
    (sizeId: string) => {
      const plan = planLoan(world, sizeId);
      if (!plan.allowed) {
        showToast(reasonText(plan.reasonKey ?? 'msg.loans.rating', plan.reasonVars));
        return;
      }
      busRef.current.execute(takeLoanCommand(world, plan, clockRef.current.day));
      showToast(t('toast.loanTaken', { amount: formatMoney(plan.amount) }));
      setBudgetTick((value) => value + 1);
      afterHistory();
    },
    [afterHistory, formatMoney, reasonText, showToast, t, world],
  );

  /** Paying a loan off today (P-5.5): the principal left plus the fee, or the short message. */
  const payOff = useCallback(
    (loanId: string) => {
      const result = payOffLoan(world, loanId);
      if (!result.ok) {
        showToast(reasonText(result.reasonKey ?? 'msg.loans.unknown', result.reasonVars));
        return;
      }
      showToast(t('toast.loanPaidOff', { amount: formatMoney(result.saved ?? 0) }));
      // Debt Free counts early payoffs only (achievements.md §19, PROPOSED 9): this path always
      // pays the fee, so a loan left to its final day never raises the counter.
      const repaid = recordLoanRepaid(loadProfile());
      saveProfile(repaid);
      setProfile(repaid);
      setBudgetTick((value) => value + 1);
      afterHistory();
    },
    [afterHistory, formatMoney, reasonText, showToast, t, world],
  );

  /**
   * A policy switched on or off (P-5.6). A toggle is a setting, not a build: it writes no undo
   * step, and the money starts or stops at the next midnight close.
   */
  const changePolicy = useCallback(
    (id: string) => {
      const result = togglePolicy(world, id);
      if (!result.ok) {
        showToast(reasonText(result.reasonKey ?? 'msg.policies.unknown', result.reasonVars));
        return;
      }
      const def = policyDef(id);
      showToast(reasonText(result.on ? 'toast.policyOn' : 'toast.policyOff', { name: def?.nameKey ?? '' }));
      setBudgetTick((value) => value + 1);
      afterHistory();
    },
    [afterHistory, reasonText, showToast, world],
  );

  /** A decree for today (P-5.6): paid once, in force until the close, then on cooldown. */
  const useDecreeToday = useCallback(
    (id: string) => {
      const result = decreeForToday(world, id, clockRef.current.day);
      if (!result.ok) {
        showToast(reasonText(result.reasonKey ?? 'msg.policies.unknown', result.reasonVars));
        return;
      }
      const def = policyDef(id);
      const paid = (result.amount ?? 0) > 0;
      showToast(
        reasonText(paid ? 'toast.decreePaid' : 'toast.decreeUsed', {
          name: def?.nameKey ?? '',
          amount: result.amount ?? 0,
        }),
      );
      setBudgetTick((value) => value + 1);
      afterHistory();
    },
    [afterHistory, reasonText, showToast, world],
  );

  /** One layer at a time (map-layers.md); picking the open one closes it. */
  const pickLayer = useCallback((id: LayerId) => {
    setLayerId((current) => (current === id ? null : id));
  }, []);

  const chooseCategory = useCallback((id: string) => {
    openMapCard(null);
    setJunctionOpen(null);
    setOpenPanel((previous) => (previous === id ? null : id));
    if (id === 'bulldoze') setArmedTool('bulldoze');
    // The road tool is ready as soon as its panel opens, so the hover square shows before any click.
    if (id === 'roads') setArmedTool((current) => (current === ROAD_TOOL ? current : ROAD_TOOL));
    // The zone brush is ready with its panel too, so the green square shows at once (P-3.1).
    if (id === 'zones') setArmedTool((current) => (isZoneTool(current) ? current : ZONE_TOOL));
    // Districts open with their brush in hand, so the coloured overlay and the hover square show.
    if (id === 'districts') setArmedTool(DISTRICT_TOOL);
    // Utilities and Layers open their own panels and arm nothing until a card is picked.
    // Transport (Phase 11) opens its panel and arms nothing until a button is pressed.
    if (id === 'transport') {
      setArmedTool(null);
      setControlCard(null);
      lineDraftRef.current = [];
      setLineDraft([]);
      setLinePicking(false);
    }
    if (id === 'utilities') {
      utilityCardRef.current = null;
      setUtilityCardId(null);
      setArmedTool(null);
    }
    // Services (P-6.2): the same panel serves C and the Parks button, which opens its own tab.
    if (id === 'services' || id === 'parks') {
      serviceCardRef.current = null;
      setServiceCardId(null);
      setArmedTool(null);
      if (id === 'parks') setServiceTab('parks');
    }
    if (id === 'layers') setLayerId(null);
    // The Yard, Surfaces and Landmarks panels (Phase 13B) arm their own tools, so the hover tile
    // and the pill are ready before the first click.
    if (id === 'yard') {
      const cardId = decorCardRef.current ?? decorCardsInTab(decorTab)[0]?.id ?? null;
      decorCardRef.current = cardId;
      setDecorCardId(cardId);
      setArmedTool(cardId ? DECOR_TOOL : null);
      refreshPreviewNow();
      return;
    }
    if (id === 'surfaces') {
      setArmedTool(SURFACE_TOOL);
      refreshPreviewNow();
      return;
    }
    if (id === 'landmarks') {
      const card = LANDMARK_CARDS.find((entry) => !landmarkBuilt(world, entry.id)) ?? null;
      landmarkCardRef.current = card?.id ?? null;
      setLandmarkCardId(card?.id ?? null);
      setArmedTool(card ? LANDMARK_TOOL : null);
      refreshPreviewNow();
      return;
    }
    // A building category opens its cards and arms the first one, so the outline shows at once.
    if (id === 'services' || id === 'parks') return;
    const cards = cardsInCategory(id);
    if (cards.length > 0) {
      setPlacePick({ cardId: cards[0].id, floors: cards[0].floors.default, variant: 0, front: null });
      setArmedTool(PLACE_TOOL);
      refreshPreviewNow();
    }
  }, [decorTab, openMapCard, refreshPreviewNow, world]);

  /** Show me: open the step's panel and pulse its button, never closing a panel that is already open. */
  const showTutorialStep = useCallback(
    (step: TutorialStep) => {
      const panel = step.show.panel;
      if (panel === 'budget') setOpenPanel((previous) => (previous === 'budget' ? previous : 'budget'));
      else if (panel && openPanel !== panel) chooseCategory(panel);
      if (panel) unfoldPanel(panel);
      setTutorialPulse({ selector: step.show.selector, at: Date.now() });
      // Nothing opens for "look around", so the map itself shows the three moves (play-test 3).
      if (step.id === 'look') setDemoSignal((value) => value + 1);
    },
    [chooseCategory, openPanel],
  );

  /** A building card: pick it, arm the tool and reset floors, look and front to the card's own (P-3.5). */
  const pickPlaceCard = useCallback(
    (card: PlacedCard) => {
      setPlacePick({ cardId: card.id, floors: card.floors.default, variant: 0, front: null });
      setArmedTool(PLACE_TOOL);
      refreshPreviewNow();
    },
    [refreshPreviewNow],
  );

  /** `[` / `]` while a card is armed: one floor at a time, stopping at the card's limit with a reason. */
  const stepPlaceFloors = useCallback(
    (direction: 1 | -1) => {
      const card = placedCard(placePickRef.current.cardId);
      if (!card) return;
      const next = placePickRef.current.floors + direction;
      if (next < card.floors.min || next > card.floors.max) {
        showToast(t('msg.place.floorLimit', { min: card.floors.min, max: card.floors.max }));
        return;
      }
      setPlacePick((current) => ({ ...current, floors: next }));
      refreshPreviewNow();
    },
    [refreshPreviewNow, showToast, t],
  );

  /** Tab (or the panel's arrows): the next look the card offers (P-3.5 step 3). */
  const cyclePlaceVariant = useCallback(
    (direction: 1 | -1) => {
      const card = placedCard(placePickRef.current.cardId);
      if (!card || card.variants <= 1) return;
      setPlacePick((current) => ({
        ...current,
        variant: (((current.variant + direction) % card.variants) + card.variants) % card.variants,
      }));
      refreshPreviewNow();
    },
    [refreshPreviewNow],
  );

  /** A click on one of the card's swatches picks that look directly (owner answer 6a). */
  const pickPlaceVariant = useCallback(
    (index: number) => {
      const card = placedCard(placePickRef.current.cardId);
      if (!card || index < 0 || index >= card.variants) return;
      setPlacePick((current) => ({ ...current, variant: index }));
      refreshPreviewNow();
    },
    [refreshPreviewNow],
  );

  /** R: turn the front (the door's side), starting from the side the preview is showing. */
  const rotatePlaceFront = useCallback(() => {
    setPlacePick((current) => ({
      ...current,
      front: rotateFront(current.front ?? lastPlaceFrontRef.current ?? 'S'),
    }));
    refreshPreviewNow();
  }, [refreshPreviewNow]);

  /** The panel's Move button: pick a building up, or put the one in hand back down (P-3.5 step 4). */
  const toggleMove = useCallback(() => {
    movingIdRef.current = null;
    setMovingId(null);
    setMoveStage((current) => (current === 'off' ? 'pick' : 'off'));
    refreshPreviewNow();
  }, [refreshPreviewNow]);

  /** A zone card: the lock is read from the data, so the toast and the tile agree. */
  const pickZoneType = useCallback(
    (type: ZoneTypeDef) => {
      const unlock = zoneTypeUnlock(type.id);
      const sandbox = world.meta.mode === 'sandbox';
      if (!sandbox && world.population < unlock) {
        showToast(t('msg.lock.population', { n: unlock }));
        return;
      }
      setZonePick((current) => ({
        ...current,
        typeId: type.id,
        densityId: sandbox ? current.densityId : openDensity(type.id, current.densityId, world.population),
      }));
      setArmedTool(ZONE_TOOL);
      refreshPreviewNow();
    },
    [refreshPreviewNow, showToast, t, world],
  );

  const pickZoneDensity = useCallback(
    (density: ZoneDensityDef) => {
      const unlock = zoneUnlock(zonePickRef.current.typeId, density.id);
      if (world.meta.mode !== 'sandbox' && world.population < unlock) {
        showToast(t('msg.lock.population', { n: unlock }));
        return;
      }
      setZonePick((current) => ({ ...current, densityId: density.id }));
      refreshPreviewNow();
    },
    [refreshPreviewNow, showToast, t, world],
  );

  /** A brush button: rectangle, fill or paint (P-3.2). */
  const pickZoneBrush = useCallback(
    (brush: ZoneBrush) => {
      if (!isZoneBrush(brush)) return;
      zoneBrushRef.current = brush;
      setZoneBrush(brush);
      refreshPreviewNow();
    },
    [refreshPreviewNow],
  );

  /** De-zone: the same brushes, writing zero (spec §5). */
  const pickDezone = useCallback(() => {
    setArmedTool((current) => (current === DEZONE_TOOL ? null : DEZONE_TOOL));
    refreshPreviewNow();
  }, [refreshPreviewNow]);

  // Closing a panel, or opening another one, puts its tool away: a tool never outlives its panel
  // (play-test findings 84 and 90). The developer panel arms disasters without the Disasters panel.
  useEffect(() => {
    if (!armedTool || toolBelongsTo(armedTool, openPanel)) return;
    if (devOpen && armedTool === DISASTER_TOOL) return;
    setArmedTool(null);
    utilityCardRef.current = null;
    setUtilityCardId(null);
    serviceCardRef.current = null;
    setServiceCardId(null);
  }, [armedTool, devOpen, openPanel]);
  useEffect(() => {
    if (openPanel === 'transport') return;
    setControlCard(null);
    lineDraftRef.current = [];
    setLineDraft([]);
    setLinePicking(false);
  }, [openPanel]);
  useEffect(() => {
    if (openPanel !== 'bulldoze') {
      setConfirmBox(null);
      setConfirmTarget(null);
    }
  }, [openPanel]);

  // The spec asks for R / F brush shortcuts, but plain R and F tilt the camera, so the brushes
  // take Shift+R, Shift+F and Shift+P while the Zones panel is open (DECISIONS 2026-11-16).
  useEffect(() => {
    if (openPanel !== 'zones') return;
    const onKey = (event: KeyboardEvent) => {
      if (!event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.toLowerCase();
      const brush: ZoneBrush | null = key === 'r' ? 'rect' : key === 'f' ? 'fill' : key === 'p' ? 'paint' : null;
      if (!brush) return;
      event.preventDefault();
      pickZoneBrush(brush);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openPanel, pickZoneBrush]);

  const pickRoadType = useCallback(
    (type: RoadType) => {
      if (!isUnlocked(world, `road:${type.id}`, type.unlockResidents)) {
        showToast(t('msg.lock.population', { n: type.unlockResidents }));
        return;
      }
      setRoadTypeId(type.id);
      setArmedTool(ROAD_TOOL);
    },
    [showToast, t, world],
  );

  /** The roundabout tool: arming it puts a road type away, and the panel tile toggles it off. */
  const pickRoundabout = useCallback(() => {
    setArmedTool((current) => (current === ROUNDABOUT_TOOL ? null : ROUNDABOUT_TOOL));
    setJunctionOpen(null);
    refreshPreviewNow();
  }, [refreshPreviewNow]);

  // Closing the Roads panel (or opening another) puts the road and roundabout tools away.
  useEffect(() => {
    if (openPanel !== 'roads' && (armedTool === ROAD_TOOL || armedTool === ROUNDABOUT_TOOL)) {
      setArmedTool(null);
      setJunctionOpen(null);
    }
  }, [openPanel, armedTool]);

  const armTerrainTool = useCallback(
    (tool: TerrainToolDef) => {
      const reason = lockReason(tool, world.meta.mode, world.population);
      if (reason) {
        showToast(t(reason, { n: TERRAIN.unlock.hillMountainResidents }));
        return;
      }
      setArmedTool((current) => (current === tool.id ? null : tool.id));
    },
    [showToast, t, world],
  );

  const changeBrush = useCallback((change: Partial<BrushState>) => {
    setBrush((current) => ({ ...current, ...change }));
  }, []);

  const stepBrush = useCallback(
    (kind: 'size' | 'strength', direction: 1 | -1) => {
      setBrush((current) => {
        if (kind === 'size') {
          const index = Math.min(SIZE_KEYS.length - 1, Math.max(0, SIZE_KEYS.indexOf(current.brushKey) + direction));
          return { ...current, brushKey: SIZE_KEYS[index] };
        }
        return { ...current, strength: Math.min(100, Math.max(0, current.strength + direction * 5)) };
      });
    },
    [],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      // Ctrl/⌘+S saves the city (saves.md §2), whatever else is open (saves.md §5).
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        performSave();
        return;
      }
      if (unsavedPrompt) return;
      // Walk and drive mode own the keyboard: Esc (or the key that started it) leaves, and the build
      // hotkeys wait. The scene reads the movement keys itself.
      if (exploreRef.current) {
        const exploreAction = actionForEvent(event);
        const own = exploreRef.current.mode === 'walk' ? 'system.walk' : 'system.drive';
        if (event.key === 'Escape' || exploreAction === own) {
          event.preventDefault();
          leaveExplore();
        } else if (exploreAction === 'system.walk' || exploreAction === 'system.drive') {
          event.preventDefault();
        }
        return;
      }
      if (drivePicker) return;
      // The pause menu covers the city: only Esc works, so no panel opens behind it (fair play, 2026-12-29).
      if (paused && actionForEvent(event) !== 'system.cancel') return;
      // A building card's own keys (P-3.5 step 3): [ ] floors, Tab look, R front. Handled before
      // the hotkey table because Tab is unbound and [ ] / R belong to other tools otherwise.
      if (armedTool === PLACE_TOOL) {
        const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
        if (plain && (event.key === '[' || event.key === ']')) {
          event.preventDefault();
          stepPlaceFloors(event.key === ']' ? 1 : -1);
          return;
        }
        if (plain && !event.shiftKey && event.key.toLowerCase() === 'r') {
          event.preventDefault();
          rotatePlaceFront();
          return;
        }
        if (plain && event.key === 'Tab') {
          event.preventDefault();
          cyclePlaceVariant(event.shiftKey ? -1 : 1);
          return;
        }
      }
      // Ctrl/⌘ + 1…9 picks a style pen for the district in hand (city-styles.md §5).
      const penDigit = event.ctrlKey || event.metaKey ? Number(event.key) : Number.NaN;
      const pen = Number.isInteger(penDigit) ? STYLES[penDigit - 1] : undefined;
      if (pen) {
        event.preventDefault();
        if (districtIdRef.current !== null) manageDistrictStyle(districtIdRef.current, pen.id);
        return;
      }
      // V belongs to the Yard panel and M to the Budget panel, but the armed road tool keeps both
      // for its height profile and side treatment (C-2.2.4). The player's own map decides the two
      // keys, so a remapped binding still reaches the road and the old key goes back to its panel.
      if (armedTool && isRoadTool(armedTool)) {
        const intent = roadToolIntent(event);
        if (intent) {
          event.preventDefault();
          if (intent === 'profile') cycleRoadProfile();
          else cycleRoadSide();
          return;
        }
      }
      const action = actionForEvent(event);
      if (!action) return;
      // Photo mode and the hidden interface (photo-mode.md §2, §5). Entering photo mode puts the
      // tools away, hides the HUD and starts from the clock's own time of day.
      if (action === 'system.photo') {
        event.preventDefault();
        const entering = !photoRef.current;
        setPhotoMode(entering);
        setHideUi(false);
        setTimeMenu(false);
        if (entering) {
          setArmedTool(null);
          setOpenPanel(null);
          setPhotoMinute(clockRef.current.minute);
        }
        return;
      }
      if (action === 'system.walk') {
        event.preventDefault();
        startWalk();
        return;
      }
      if (action === 'system.drive') {
        event.preventDefault();
        openDrivePicker();
        return;
      }
      if (action === 'system.hideUi') {
        event.preventDefault();
        setHideUi((value) => !value);
        return;
      }
      // I opens the layers panel (map-layers.md): one panel, one open layer at a time.
      if (action === 'tools.budget') {
        event.preventDefault();
        setOpenPanel((previous) => (previous === 'budget' ? null : 'budget'));
        return;
      }
      if (action === 'tools.layers') {
        event.preventDefault();
        setOpenPanel((previous) => (previous === 'layers' ? null : 'layers'));
        setLayerId(null);
        return;
      }
      // X opens the Districts panel and puts the district brush in hand (Phase 13, districts.md §5).
      if (action === 'tools.districts') {
        event.preventDefault();
        setOpenPanel((previous) => (previous === 'districts' ? null : 'districts'));
        setArmedTool(DISTRICT_TOOL);
        return;
      }
      // `/` opens the catalogue over every card (Phase 13B, owner answer 4a).
      if (action === 'system.search') {
        event.preventDefault();
        setCatalogueOpen((value) => !value);
        setCatalogueQuery('');
        return;
      }

      // The road panel's other keys only work while the road tool is armed (C-2.2.4). The height
      // profile and side keys were taken above, so they never reach the panels they share.
      if (armedTool && isRoadTool(armedTool)) {
        if (action === 'road.steepOverride') {
          event.preventDefault();
          setSteepOverride((value) => !value);
          refreshPreviewNow();
          return;
        }
        const levelSteps: Record<string, [1 | -1, number]> = {
          'road.levelUp': [1, ROAD_RULES.profile.levelStepMeters],
          'road.levelDown': [-1, ROAD_RULES.profile.levelStepMeters],
          'road.levelUpFine': [1, ROAD_RULES.profile.fineStepMeters],
          'road.levelDownFine': [-1, ROAD_RULES.profile.fineStepMeters],
          'road.levelUpSuperFine': [1, ROAD_RULES.profile.superFineStepMeters],
          'road.levelDownSuperFine': [-1, ROAD_RULES.profile.superFineStepMeters],
        };
        if (levelSteps[action]) {
          event.preventDefault();
          stepLevel(...levelSteps[action]);
          return;
        }
      }

      if (action === 'system.cancel') {
        event.preventDefault();
        // The catalogue overlay is the topmost thing on screen (Phase 13B).
        if (catalogueOpen) {
          setCatalogueOpen(false);
          return;
        }
        // A building in hand is put back first (P-3.5 step 4).
        if (moveStageRef.current !== 'off') {
          movingIdRef.current = null;
          setMovingId(null);
          setMoveStage('off');
          refreshPreviewNow();
          return;
        }
        // The roundabout popover closes first, then the tool goes away (one Esc each).
        if (junctionOpen) {
          setJunctionOpen(null);
          return;
        }
        if (confirmBox || confirmTarget || confirmRoad) {
          setConfirmRoad(null);
          setConfirmBox(null);
          setConfirmTarget(null);
          return;
        }
        if (armedTool === 'bulldoze' && bulldozeBoxRef.current) {
          bulldozeBoxRef.current = null;
          refreshPreviewNow();
          return;
        }
        // A zone rectangle is dropped by the first Esc; the next one puts the brush away.
        if (isZoneTool(armedTool) && (zoneDragRef.current || zoneTrailRef.current)) {
          zoneDragRef.current = null;
          zoneTrailRef.current = null;
          refreshPreviewNow();
          return;
        }
        // First Esc while a road is being dragged: drop the drag only. The next Esc puts the tool away (C16).
        if (armedTool && isRoadTool(armedTool) && roadDragRef.current) {
          // An arc goes back one point at a time; anything else drops the whole drag.
          if (!arcStepBack()) {
            roadDragRef.current = null;
            trailRef.current = null;
            setPillNote(null);
            refreshPreviewNow();
          }
          return;
        }
        finishStroke();
        roadDragRef.current = null;
        trailRef.current = null;
        resetArc();
        if (supplyView || infoTile) {
          setSupplyView(null);
          setInfoTile(null);
          return;
        }
        // The inspector is the topmost thing on screen: Esc puts it away first (P-6.3).
        if (inspectId) {
          setInspectId(null);
          if (armedTool === SERVICE_INSPECT_TOOL) setArmedTool(null);
          return;
        }
        // Esc leaves photo mode first, and the hidden interface with it.
        if (photoRef.current || hideUiRef.current) {
          event.preventDefault();
          setPhotoMode(false);
          setHideUi(false);
          return;
        }
        // The Approval card stands where a panel would: Esc closes it before the pause menu comes.
        if (approvalOpen && !armedTool && !openPanel && !paused) {
          setApprovalOpen(false);
          return;
        }
        const next = resolveEscape({ armedTool, openPanel, paused });
        setArmedTool(next.armedTool);
        setOpenPanel(next.openPanel);
        setPaused(next.paused);
        return;
      }
      if (action === 'road.shape') {
        if (!armedTool || !isRoadTool(armedTool)) return;
        event.preventDefault();
        cycleRoadShape();
        return;
      }
      if (action === 'system.mute') {
        event.preventDefault();
        const next = audio.toggleMute();
        onAudio(next);
        showToast(t(next.muted ? 'audio.muted' : 'audio.unmuted'));
        return;
      }
      // The Pause key stops the clock and nothing else, so the player can still look and build.
      if (action === 'system.pause') {
        event.preventDefault();
        if (paused) setPaused(false);
        else setClock(togglePause);
        return;
      }
      if (action === 'system.undo') {
        event.preventDefault();
        handleUndo();
        return;
      }
      if (action === 'system.redo') {
        event.preventDefault();
        handleRedo();
        return;
      }
      if (action === 'camera.home') {
        event.preventDefault();
        setHomeSignal((value) => value + 1);
        return;
      }
      if (action === 'terrain.elevation') {
        event.preventDefault();
        setElevation((value) => !value);
        return;
      }
      const brushStep: Record<string, ['size' | 'strength', 1 | -1]> = {
        'terrain.brushSmaller': ['size', -1],
        'terrain.brushBigger': ['size', 1],
        'terrain.strengthDown': ['strength', -1],
        'terrain.strengthUp': ['strength', 1],
      };
      if (brushStep[action]) {
        if (!armedTool || !isTerrainTool(armedTool)) return;
        event.preventDefault();
        stepBrush(...brushStep[action]);
        return;
      }
      const speed = SPEED_BY_ACTION[action];
      if (speed) {
        event.preventDefault();
        setClock((current) => setSpeed(current, speed));
        if (speed >= 2) noteTutorial('speed');
        return;
      }
      const category = ACTION_TO_CATEGORY.get(action);
      if (category) {
        event.preventDefault();
        chooseCategory(category);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    approvalOpen,
    armedTool,
    openPanel,
    catalogueOpen,
    inspectId,
    infoTile,
    supplyView,
    manageDistrictStyle,
    paused,
    junctionOpen,
    confirmBox,
    confirmRoad,
    confirmTarget,
    unsavedPrompt,
    handleUndo,
    handleRedo,
    chooseCategory,
    noteTutorial,
    onAudio,
    showToast,
    t,
    finishStroke,
    stepBrush,
    arcStepBack,
    resetArc,
    refreshPreviewNow,
    cycleRoadShape,
    cycleRoadProfile,
    cycleRoadSide,
    stepLevel,
    stepPlaceFloors,
    cyclePlaceVariant,
    rotatePlaceFront,
    performSave,
    drivePicker,
    leaveExplore,
    startWalk,
    openDrivePicker,
  ]);

  const requestNewCity = useCallback(() => {
    finishStroke();
    // Test play has nothing to keep and nowhere to save: leaving it just closes it.
    if (testPlay) {
      onExitToTitle();
      return;
    }
    if (citySave.dirty) {
      setUnsavedTarget('new');
      setUnsavedPrompt(true);
      return;
    }
    onNewCity();
  }, [finishStroke, onNewCity, citySave.dirty, testPlay, onExitToTitle]);

  /** Leaving for the main menu or the album asks first when the city has unsaved work. */
  const requestExit = useCallback(() => {
    finishStroke();
    if (testPlay) {
      onExitToTitle();
      return;
    }
    if (citySave.dirty) {
      setUnsavedTarget('exit');
      setUnsavedPrompt(true);
      return;
    }
    onExitToTitle();
  }, [finishStroke, onExitToTitle, citySave.dirty, testPlay]);

  /**
   * One badge evaluation pass (achievements.md §2.4/§5): the city's readings go into the player's
   * bests, the pass unlocks what was reached, and each new badge gets its card and its feed post.
   */
  const checkBadges = useCallback(() => {
    const today = new Date().toISOString().slice(0, 10);
    const share = trafficReport(world).bus.share;
    const folded = recordCityStats(loadProfile(), world, {
      day: clockRef.current.day,
      transitShare: share,
      sandbox: world.meta.mode === 'sandbox',
      minutes: playedMinutesRef.current,
      styles: [world.styleId],
    });
    playedMinutesRef.current = 0;
    void cityCount().then((count) => {
      const result = evaluateAchievements(recordCitiesSaved(folded, count), today);
      saveProfile(result.profile);
      setProfile(result.profile);
      if (result.unlocked.length === 0) return;
      setBadgeQueue((queue) => [...queue, ...result.unlocked]);
      for (const id of result.unlocked) {
        const badge = badgeById(id);
        if (!badge) continue;
        emitFeed(world, {
          trigger: 'achievement',
          day: clockRef.current.day,
          minute: clockRef.current.minute,
          vars: { badge: t(badge.nameKey), what: t(badge.descKey) },
        });
      }
      bumpFeed();
    });
  }, [bumpFeed, t, world]);

  // Hour Planner's clock: one minute of real play while the city is running, never while paused.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!pausedRef.current) playedMinutesRef.current += 1;
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const badgeDayRef = useRef(clock.day);
  useEffect(() => {
    if (clock.day <= badgeDayRef.current) return;
    badgeDayRef.current = clock.day;
    checkBadges();
  }, [checkBadges, clock.day]);

  // A save is the second of the three moments the spec names (answer 15a).
  const savedAtSeenRef = useRef<string | null>(null);
  useEffect(() => {
    if (!citySave.lastSavedAt || citySave.lastSavedAt === savedAtSeenRef.current) return;
    savedAtSeenRef.current = citySave.lastSavedAt;
    checkBadges();
  }, [checkBadges, citySave.lastSavedAt]);

  const handlePreview = useCallback((result: PreviewResult | null, x: number, y: number) => {
    // Remember the front on screen, so R turns from it rather than from a fixed side.
    if (result?.place) lastPlaceFrontRef.current = result.place.front;
    setPreview(result ? { result, x, y } : null);
  }, []);

  // ---- Labels -------------------------------------------------------------
  const terrainLabel = (result: PreviewResult | null): string => {
    const terrain = result?.terrain;
    if (!result || !terrain) return '';
    if (!result.allowed) return reasonText(result.reasonKey ?? 'preview.blocked', result.reasonVars);
    const tool = TOOL_BY_ID.get(terrain.tool);
    const name = t(tool?.labelKey ?? 'bar.terrain');
    const free = world.treasury === null;
    const cost = free ? t('terrain.freeInSandbox') : formatMoney(terrain.cost);
    // Brushes that keep working while held are priced per second; the rest per click.
    const perSecond = free
      ? t('terrain.freeInSandbox')
      : t('terrain.preview.perSecond', { cost: formatMoney(terrain.costPerSecond) });
    const brushVars = { tool: name, brush: terrain.brushKey, strength: terrain.strength };
    let text: string;
    if (terrain.tool === 'level' && terrain.targetHeight !== undefined) {
      text = String(t('terrain.preview.level', { ...brushVars, height: terrain.targetHeight.toFixed(1), cost: perSecond }));
    } else if (terrain.tool === 'pond') {
      text = String(t('terrain.preview.dig', { ...brushVars, delta: terrain.heightDelta.toFixed(1), cost }));
    } else if (terrain.tool === 'beach') {
      text = String(t('terrain.preview.paint', { ...brushVars, cost }));
    } else if (tool?.shape === 'brush') {
      const delta = terrain.heightDelta;
      text = String(
        t('terrain.preview.live', { ...brushVars, delta: `${delta > 0 ? '+' : ''}${delta.toFixed(1)}`, cost: perSecond }),
      );
    } else if (tool?.shape === 'stamp') {
      text = String(t('terrain.preview.stamp', { tool: name, cost }));
    } else {
      text = String(t('terrain.preview.area', { tool: name, count: terrain.areaCells, cost }));
    }
    if (result.warningKey === 'msg.terrain.heldBy') text += ` · ${reasonText('terrain.preview.warning', result.warningVars)}`;
    else if (result.warningKey) text += ` · ${reasonText(result.warningKey, result.warningVars)}`;
    return text;
  };

  /** "64 + 24 m (86 m)" for an L, "64 m" for one line: what the player reads as the length. */
  const roadLengthText = (info: NonNullable<PreviewResult['road']>): string => {
    const length = Math.round(info.lengthMeters);
    const legs = info.legLengths && info.legLengths.length > 1 ? info.legLengths.map((leg) => Math.round(leg)).join(' + ') : null;
    return String(legs ? t('road.preview.lengthLegs', { legs, length }) : t('road.preview.length', { length }));
  };
  /** "turn 90° · radius 12 m" for an arc or a rounded corner. */
  const roadCurveText = (info: NonNullable<PreviewResult['road']>): string | null =>
    info.turnDegrees !== undefined && info.radius !== undefined
      ? String(t('road.preview.curve', { turn: Math.round(info.turnDegrees), radius: Math.round(info.radius) }))
      : null;

  /** Height profile, level height, cut / fill, override and sides, for the pill (C-2.2.4). */
  const roadProfileText = (info: NonNullable<PreviewResult['road']>): string[] => {
    const parts: string[] = [];
    // A bridge's deck is stored as a level height, so the profile line would only confuse; the
    // structure's own name is shown instead (C-2.4).
    if (!info.structure && info.profile && info.profile !== 'follow') {
      parts.push(t(`road.profile.${info.profile}`));
      const cut = info.cutMeters ?? 0;
      const fill = info.fillMeters ?? 0;
      if (cut > 0.05 && fill > 0.05) parts.push(t('road.preview.cutFill', { cut: cut.toFixed(1), fill: fill.toFixed(1) }));
      else if (cut > 0.05) parts.push(t('road.preview.cutOnly', { cut: cut.toFixed(1) }));
      else if (fill > 0.05) parts.push(t('road.preview.fillOnly', { fill: fill.toFixed(1) }));
    }
    if (info.levelMeters !== undefined) parts.push(t('road.preview.levelHeight', { height: info.levelMeters.toFixed(1) }));
    if (steepOverride) parts.push(t('road.preview.steepOverride'));
    if (info.side && info.side !== 'auto') parts.push(t('road.preview.side', { side: t(`road.side.${info.side}`) }));
    return parts;
  };

  /** The structure on this drag and its water span (C-2.4): "Arch bridge · 96 m of water". */
  const roadStructureText = (info: NonNullable<PreviewResult['road']>): string[] => {
    if (!info.structure) return [];
    const parts: string[] = [String(t(`road.structure.${info.bridgeStyle ?? info.structure}`))];
    if (info.structure === 'bridge' && info.structureSpanMeters) {
      parts.push(String(t('road.preview.span', { span: Math.round(info.structureSpanMeters) })));
    }
    return parts;
  };

  const roadLabel = (result: PreviewResult | null): string => {
    const info = result?.road;
    if (!result || !info) return '';
    const shapeIsArc = roadShape === 'arc';
    if (!result.allowed) {
      const reason = reasonText(result.reasonKey ?? 'preview.blocked', result.reasonVars);
      // A refused drag still shows how long it is and what it would cost (F-01); no numbers, no extras.
      if (!info.dragging || info.lengthMeters <= 0) return reason;
      const parts = [reason, roadLengthText(info)];
      if (world.treasury !== null && info.cost > 0 && result.reasonKey !== 'msg.money.notEnough') parts.push(formatMoney(info.cost));
      const curve = roadCurveText(info);
      if (curve) parts.push(curve);
      parts.push(...roadStructureText(info));
      return parts.join(' · ');
    }
    const type = roadType(info.typeId);
    const name = t(type?.nameKey ?? 'bar.roads');
    if (info.noop) return String(t('road.preview.already', { type: t(roadType(info.existingTypeId ?? info.typeId)?.nameKey ?? 'bar.roads') }));
    // Row C1: the price per tile is on screen before the first click, read from the catalogue
    // (the same number the panel tile shows; Sandbox still says free).
    if (!info.dragging) {
      // Over water the pointer already knows it is a bridge: name it and show the bridge price
      // the engine worked out for these tiles, never a re-priced number (C-2.4).
      const hover = info.structure === 'bridge'
        ? String(
            t('road.preview.startBridge', {
              structure: t(`road.structure.${info.bridgeStyle ?? 'bridge'}`),
              cost: world.treasury === null ? t('road.panel.freeShort') : formatMoney(info.cost),
            }),
          )
        : String(
            t(world.treasury === null ? (shapeIsArc ? 'road.preview.arcStartFree' : 'road.preview.startFree') : shapeIsArc ? 'road.preview.arcStart' : 'road.preview.start', {
              type: name,
              cost: formatMoney(type?.costPerTile ?? 0),
            }),
          );
      // The chosen profile, sides and override are on screen before the first click too.
      const extras = roadProfileText(info);
      const text = extras.length ? `${hover} · ${extras.join(' · ')}` : hover;
      return info.notLinked ? `${text} · ${t('msg.roads.notLinked')}` : text;
    }
    // Arc, start picked but not the middle point yet: the line is only a guide.
    if (shapeIsArc && arcStage < 2) return String(t('road.preview.arcMid', { length: Math.round(info.lengthMeters) }));
    let text = String(
      world.treasury === null
        ? t('road.preview.buildFree', { type: name, length: roadLengthText(info) })
        : t('road.preview.build', { type: name, length: roadLengthText(info), cost: formatMoney(info.cost) }),
    );
    const curve = roadCurveText(info);
    if (curve) text += ` · ${curve}`;
    if (info.treesCleared > 0) text += ` · ${t('road.preview.clears', { count: info.treesCleared })}`;
    if (info.gradePercent > 3) text += ` · ${t('road.preview.grade', { grade: info.gradePercent.toFixed(1) })}`;
    // The structure, its water span, then the tile count (C-2.4).
    for (const part of roadStructureText(info)) text += ` · ${part}`;
    if (info.tileCount) text += ` · ${t('road.preview.tiles', { count: info.tileCount })}`;
    for (const part of roadProfileText(info)) text += ` · ${part}`;
    // C-2.6: a road that would not join the city's network still builds; the pill says so.
    if (info.notLinked) text += ` · ${t('msg.roads.notLinked')}`;
    if (info.endsInWater) text += ` · ${t('msg.roads.endsInWater')}`;
    if (info.looseEnd) text += ` · ${t(looseEndKey(info.looseEnd.gap), { n: info.looseEnd.gap })}`;
    return text;
  };

  // Keep the pill on screen: flip to the other side of the pointer near the right and bottom edges (P2-B-15).
  const pillRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const pill = pillRef.current;
    if (!pill || !preview) return;
    const { width, height } = pill.getBoundingClientRect();
    const margin = 8;
    let left = preview.x + 18;
    let top = preview.y + 18;
    if (left + width > window.innerWidth - margin) left = Math.max(margin, preview.x - 18 - width);
    if (top + height > window.innerHeight - margin) top = Math.max(margin, preview.y - 18 - height);
    pill.style.left = `${left}px`;
    pill.style.top = `${top}px`;
  });

  const noteShown = Boolean(pillNote && preview?.result.road);
  /** "Remove 12 buildings? 140 people lose their home." */
  const boxQuestion = (box: { targets: readonly unknown[]; people: number; kept: number }): string =>
    [
      t('msg.bulldoze.confirmBox', { n: box.targets.length }),
      box.people > 0 ? t('msg.bulldoze.boxPeople', { n: box.people }) : null,
      box.kept > 0 ? t('msg.bulldoze.boxKept', { n: box.kept }) : null,
    ]
      .filter(Boolean)
      .join(' ');
  const boxRoadRefund = confirmBox && (boxRoads || confirmBox.plan.targets.length === 0) ? confirmBox.plan.roads.refund : 0;
  const confirmRefund = confirmTarget ? confirmTarget.refund : confirmBox ? confirmBox.plan.refund + boxRoadRefund : 0;
  const boxLabel = (box: NonNullable<PreviewResult['bulldozeBox']>): string =>
    [
      t('msg.bulldoze.boxItems', { n: box.items }),
      box.people > 0 ? t('msg.bulldoze.boxPeople', { n: box.people }) : null,
      world.treasury === null ? null : box.refund > 0 ? t('msg.bulldoze.refund', { amount: formatMoney(box.refund) }) : t('msg.bulldoze.noRefund'),
      box.kept > 0 ? t('msg.bulldoze.boxKept', { n: box.kept }) : null,
      box.roadTiles > 0 ? t('msg.bulldoze.roadsStay') : null,
    ]
      .filter(Boolean)
      .join(' · ');
  const bulldozeLabel = (result: PreviewResult): string => {
    const info = result.bulldoze;
    if (!info) return '';
    if (info.tileCount > 1) {
      const parts = [String(t('msg.bulldoze.boxTiles', { count: info.tileCount }))];
      if (world.treasury !== null) parts.push(t('msg.bulldoze.refund', { amount: formatMoney(info.refund) }));
      return parts.join(' · ');
    }
    const name = info.roundaboutRemoved
      ? String(t('msg.bulldoze.roundabout'))
      : info.typeId
        ? t(roadType(info.typeId)?.nameKey ?? 'bar.roads')
        : '';
    if (world.treasury === null) return name;
    return `${name} · ${t('msg.bulldoze.refund', { amount: formatMoney(info.refund) })}`;
  };
  /** The bulldozer over a building: its name, and what comes back (bulldoze-undo.md §2). */
  const removalLabel = (target: BulldozeTarget): string => {
    const parts = [String(t('msg.bulldoze.target', { name: t(target.nameKey) }))];
    if (world.treasury !== null) {
      parts.push(target.refund > 0 ? t('msg.bulldoze.refund', { amount: formatMoney(target.refund) }) : t('msg.bulldoze.noRefund'));
    }
    return parts.join(' · ');
  };
  /** The roundabout tool's pill: the same plan the popover shows, in one line. */
  const roundaboutLabel = (result: PreviewResult): string => {
    const info = result.junction;
    if (!info || !result.allowed) return reasonText(result.reasonKey ?? 'preview.blocked', result.reasonVars);
    if (info.removing) return String(t('road.preview.roundaboutRemove', { refund: formatMoney(info.cost) }));
    const size = ROUNDABOUT_SIZES.find((entry) => entry.id === info.sizeId) ?? ROUNDABOUT_SIZES[0];
    return String(
      t('road.preview.roundaboutBuild', {
        size: t(size.nameKey),
        cost: world.treasury === null ? t('road.panel.freeShort') : formatMoney(info.price),
      }),
    );
  };
  /** The Move tool's pill: the pick hint, then the destination, its size and what it costs. */
  const moveLabel = (result: PreviewResult): string => {
    const info = result.move;
    if (!info) return '';
    if (info.stage === 'pick') {
      if (!result.allowed) return reasonText(result.reasonKey ?? 'msg.place.movePickBad', result.reasonVars);
      return String(t('place.movePick'));
    }
    if (!result.allowed) return reasonText(result.reasonKey ?? 'preview.blocked', result.reasonVars);
    const name = String(t(info.nameKey));
    const price =
      info.delta > 0 ? t('place.toPay', { cost: formatMoney(info.delta) }) : t('place.noChange');
    let text = String(
      t('place.moveLive', { name, size: t('place.size', { w: info.w, d: info.d }), price }),
    );
    if (info.fee > 0) text += ` · ${t('place.moveFeeNote', { amount: formatMoney(info.fee) })}`;
    if (result.warningKey) text += ` · ${t(result.warningKey)}`;
    return text;
  };

  /** The place tool's pill: the card, its size, its floors, its people and its price. */
  const placeLabel = (result: PreviewResult): string => {
    const info = result.place;
    if (!info) return '';
    if (!result.allowed) return reasonText(result.reasonKey ?? 'preview.blocked', result.reasonVars);
    const name = String(t(info.nameKey));
    if (info.stretching) {
      const delta = info.delta ?? 0;
      const price =
        delta > 0
          ? t('place.toPay', { cost: formatMoney(delta) })
          : delta < 0
            ? t('place.back', { amount: formatMoney(-delta) })
            : t('place.noChange');
      const text = String(
        t('place.stretchLive', { name, size: t('place.size', { w: info.w, d: info.d }), price }),
      );
      if (result.warningKey) return `${text} · ${reasonText(result.warningKey, result.warningVars)}`;
      if (info.atLimit) return `${text} · ${t('place.limitSize')}`;
      return text;
    }
    const people = String(
      t(info.measure === 'residents' ? 'place.people' : 'place.jobs', { n: info.capacity }),
    );
    const price = info.price === 0 ? String(t('place.free')) : formatMoney(info.price);
    // In a city with money the pill also says what the building brings in, so a price means something.
    const typeId = placedCard(info.cardId)?.typeId;
    const earns =
      world.treasury === null || !typeId
        ? ''
        : ` · ${t(typeId === 'homes' ? 'place.earnsHome' : 'place.earns', { amount: formatMoney(expectedEarnings(world, typeId, info.capacity)) })}`;
    const text = String(
      t('place.live', {
        name,
        size: t('place.size', { w: info.w, d: info.d }),
        floors: t('place.floors', { n: info.floors }),
        people,
        price,
      }),
    ) + earns;
    if (result.warningKey) return `${text} · ${reasonText(result.warningKey, result.warningVars)}`;
    if (info.atLimit) return `${text} · ${t('place.limitSize')}`;
    return text;
  };

  /** The zone brush's pill: what one drag would paint or clear, and anything left alone. */
  const zoneLabel = (result: PreviewResult): string => {
    const info = result.zone;
    if (!info) return '';
    if (!result.allowed) return reasonText(result.reasonKey ?? 'preview.blocked', result.reasonVars);
    if (info.already) return String(t('zone.already'));
    const stay = info.standing > 0 ? ` · ${t(info.deleting ? 'zone.stayDezone' : 'zone.stayRezone', { n: info.standing, days: DECLINE_DAYS })}` : '';
    if (info.deleting) return `${t('zone.liveDezone', { count: info.cells })}${stay}`;
    const picked = zoneAtValue(info.value);
    const typeName = t(zoneType(picked?.typeId ?? '')?.nameKey ?? 'bar.zones');
    const densityName = t(zoneDensity(picked?.densityId ?? '')?.nameKey ?? 'zone.density.low');
    const text = String(t('zone.live', { count: info.cells, type: typeName, density: densityName }));
    const parts = [text];
    if (info.rebuild) {
      const { homes, people, before, after } = info.rebuild;
      parts.push(t('rebuild.label', { homes, people, before, after }));
      const loses = after < before;
      if (loses) parts.push(t('rebuild.less'));
    }
    if (info.kept > 0) parts.push(t('rebuild.kept', { n: info.kept }));
    if (info.skipped > 0) parts.push(t('zone.skipped', { count: info.skipped }));
    if (info.leftOut > 0) parts.push(t('zone.leftOut', { n: info.leftOut }));
    return parts.join(' · ') + stay;
  };
  // A plant or a clinic with no street beside it builds but never opens, so the pill says so first.
  const smokeSeen = preview?.result.allowed ? preview.result.area?.smoke : null;
  const smokes = smokeSeen
    ? ` · ${t(smokeSeen.homes === 0 ? 'smoke.hover.none' : smokeSeen.heavy > 0 ? 'smoke.hover.heavy' : 'smoke.hover.some', smokeSeen)}`
    : '';
  const warned = (preview?.result.allowed && preview.result.warningKey ? ` · ${t(preview.result.warningKey)}` : '') + smokes;
  const previewText = preview
    ? noteShown
      ? String(pillNote)
      : preview.result.move
      ? moveLabel(preview.result)
      : preview.result.place
      ? placeLabel(preview.result) + smokes
      : preview.result.inspect
      ? t('service.inspectPill', { name: t(preview.result.inspect.nameKey) })
      : preview.result.disaster
      ? t(`disaster.pill.${preview.result.disaster.kind}`, {
          n: preview.result.disaster.affected,
          name: t(preview.result.targetNameKey ?? 'disaster.kind.fire'),
        })
      : !preview.result.allowed &&
          (preview.result.parksArea || preview.result.service || preview.result.utility || preview.result.line)
        ? preview.result.area?.areas.some((item) => item.kind === 'spots' && item.tiles.length > 0)
          ? `${endSentence(reasonText(preview.result.reasonKey ?? 'preview.blocked', preview.result.reasonVars))} ${t('utility.spotsHint')}`
          : reasonText(preview.result.reasonKey ?? 'preview.blocked', preview.result.reasonVars)
      : preview.result.parksArea
      ? t('service.parksPill', {
          n: preview.result.parksArea.blocks,
          cost:
            world.treasury === null
              ? t('road.panel.freeShort')
              : formatMoney(preview.result.parksArea.price),
        })
      : preview.result.service
      ? t('service.pill', {
          name: t(preview.result.service.nameKey),
          w: preview.result.service.w,
          d: preview.result.service.d,
          cost:
            world.treasury === null ? t('road.panel.freeShort') : formatMoney(preview.result.service.price),
        }) + warned + (preview.result.area?.served ?? []).map((line) => ` · ${say(t, line)}`).join('')
      : preview.result.utility
      ? t('utility.pill', {
          name: t(preview.result.utility.nameKey),
          w: preview.result.utility.w,
          d: preview.result.utility.d,
          cost:
            world.treasury === null ? t('road.panel.freeShort') : formatMoney(preview.result.utility.price),
        }) + warned
      : preview.result.line
      ? t('utility.linePill', {
          n: preview.result.line.cells,
          cost: world.treasury === null ? t('road.panel.freeShort') : formatMoney(preview.result.line.price),
        })
      : !preview.result.allowed &&
          (preview.result.decor || preview.result.surface || preview.result.landmark)
        ? reasonText(preview.result.reasonKey ?? 'preview.blocked', preview.result.reasonVars)
      : preview.result.decor
      ? t(world.treasury === null ? 'decor.liveFree' : 'decor.live', {
          name: t(preview.result.decor.nameKey),
          cost: formatMoney(preview.result.decor.price),
        })
      : preview.result.surface
      ? t(world.treasury === null ? 'surface.liveFree' : 'surface.live', {
          name: t(preview.result.surface.nameKey),
          cells: preview.result.surface.cells,
          count: preview.result.surface.cells,
          cost: formatMoney(preview.result.surface.price),
        })
      : preview.result.landmark
      ? t(world.treasury === null ? 'landmark.liveFree' : 'landmark.live', {
          name: t(preview.result.landmark.nameKey),
          size: t('landmark.size', {
            w: preview.result.landmark.w,
            d: preview.result.landmark.d,
          }),
          cost: formatMoney(preview.result.landmark.price),
        })
      : preview.result.zone
      ? zoneLabel(preview.result) + smokes
      : preview.result.road
      ? roadLabel(preview.result)
      : preview.result.removal
      ? removalLabel(preview.result.removal)
      : preview.result.bulldozeBox
      ? boxLabel(preview.result.bulldozeBox)
      : preview.result.bulldoze
      ? bulldozeLabel(preview.result)
      : preview.result.junction
      ? roundaboutLabel(preview.result)
      : preview.result.terrain
      ? terrainLabel(preview.result)
      : preview.result.allowed
        ? t('preview.allowed')
        : reasonText(preview.result.reasonKey ?? 'preview.blocked', preview.result.reasonVars)
    : '';

  // The one HUD counter for power, water and sewage (owner rule 2026-11-17). Reading it is cached
  // per world revision, so drawing it four times a second costs nothing.
  const utilityReport = solveUtilities(world);
  const meters = utilityMeters(world);
  const metersRef = useRef(meters);
  metersRef.current = meters;
  useEffect(() => {
    const news = supplyNews(metersRef.current, supplyToldRef.current);
    // A waiting notice shows today's figures, and goes once the trouble is over.
    setSupplyNotice((shown) => news ?? metersRef.current.find((meter) => meter.kind === shown?.kind && (meter.state === 'near' || meter.state === 'short')) ?? null);
  }, [utilityReport]);
  const viewedBuilding = supplyView?.kind === 'building' ? world.buildingById(supplyView.id) : null;
  const viewedPlant = supplyView?.kind === 'plant' ? world.utilities.find((entry) => entry.id === supplyView.id) : null;
  const viewedPlantInfo = viewedPlant ? plantInfo(world, viewedPlant) : null;
  let supplyCard: SupplyView | null = null;
  if (supplyView?.kind === 'checklist') supplyCard = supplyView;
  else if (viewedBuilding && supplyView?.kind === 'building') {
    supplyCard = { kind: 'building', info: buildingSupplyInfo(world, viewedBuilding), rebuild: rebuildNote(world, viewedBuilding), lack: supplyView.lack };
  } else if (viewedPlantInfo) supplyCard = { kind: 'plant', info: viewedPlantInfo };
  /** Fly to the next thing behind a budget line and light up its tiles. The budget stays open beside it. */
  const showBudgetGroup = (group: BudgetGroup) => {
    const id = nextOf(group.spots.map((spot) => spot.id), budgetShownRef.current.get(group.key) ?? null);
    const spot = group.spots.find((entry) => entry.id === id);
    if (!spot) return;
    budgetShownRef.current.set(group.key, spot.id);
    showPlace({ x: spot.x, z: spot.z, tiles: spot.cells });
  };
  /** How far to the left of the middle a place is put on a wide screen: a little to the right, beside the open card. */
  const placeSide = () => -0.1;
  /** Fly to a place and light up its tiles, with the open card left beside it. */
  const showPlace = (spot: ShownPlace) => {
    // The panel stands at the bottom left of a wide screen, so the place goes up and to the right of the middle;
    // a phone has no room for both, and there it goes to the lower half, clear of the top bar and the guide.
    const wide = window.innerWidth > 900;
    if (!wide) {
      setOpenPanel(null);
      setApprovalOpen(false);
    }
    setFlyTarget({ x: spot.x, z: spot.z, side: wide ? placeSide() : 0, lift: wide ? 0.12 : -0.17 });
    setFocusSignal((value) => value + 1);
    const meters = (cell: TileCoord) => Math.hypot(cell.x - spot.x, cell.z - spot.z) * world.cellMeters;
    setReachFlash({ cells: (spot.tiles ?? [{ x: spot.x, z: spot.z }]).map((cell) => ({ ...cell, meters: meters(cell) })) });
  };
  /** The tips on show and the finished ones; only the open Approval card asks. */
  const approvalView = () => {
    const tips = approvalTips(world, clock.day);
    return { tips, done: trackTips(world, tipsSeenRef.current, tips.tips, clock.day) };
  };
  /** A tip opens the right tool or tab, and never builds anything itself. */
  const openTipTool = (action: TipAction) => {
    setApprovalOpen(false);
    unfoldPanel(action.kind === 'service' ? 'services' : action.kind === 'utility' ? 'utilities' : action.panel);
    if (action.kind === 'service') {
      chooseCategory('services');
      setServiceTab(action.tab);
      setOpenPanel('services');
    } else if (action.kind === 'utility') {
      chooseCategory('utilities');
      setUtilityCategory(action.category);
      setOpenPanel('utilities');
    } else {
      chooseCategory(action.panel);
      setOpenPanel(action.panel);
    }
  };
  /** Fly to a plant with its card open. */
  const showPlant = (plant: UtilityRecord) => {
    setOpenPanel(null);
    setArmedTool(null);
    setSupplyView({ kind: 'plant', id: plant.id });
    showPlace({ x: Math.floor((plant.x0 + plant.x1) / 2), z: Math.floor((plant.z0 + plant.z1) / 2), tiles: plant.cells });
  };
  /** utility-wear.md: repair these plants now, in one step that can be undone. */
  const repairPlants = (plants: UtilityRecord[]) => {
    const price = plants.reduce((sum, plant) => sum + repairPrice(world, plant), 0);
    const command = repairCommand(world, plants);
    if (!command) {
      if (price > 0) showToast(reasonText('msg.money.notEnough', { cost: price }));
      return;
    }
    busRef.current.execute(command);
    afterHistory();
    showToast(t('wear.toast.repaired', { n: plants.length, price: formatMoney(price) }));
    // The first repair is the moment to say that the city can do this itself.
    if (!world.wear.offered && world.treasury !== null) {
      world.wear = { ...world.wear, offered: true };
      tellNews({ key: 'wear.toast.offer' });
    }
  };
  /** A choice about one building that may cost money once. */
  const runIdea = (command: Command | null, price: number, done: string) => {
    if (!command) {
      showToast(reasonText('msg.money.notEnough', { cost: price }));
      return;
    }
    busRef.current.execute(command);
    setBudgetTick((value) => value + 1);
    afterHistory();
    showToast(t(`idea.done.${done}`));
  };
  const armCard = (tab: ServiceId, cardId: string) => {
    setInspectId(null);
    setServiceTab(tab);
    unfoldPanel('services');
    if (openPanel !== 'services') chooseCategory('services');
    setOpenPanel('services');
    pickServiceCard(cardId);
  };
  /** What a service building's card says about its own idea (building-ideas.md). */
  const serviceIdea = (record: ServiceRecord | undefined) => {
    if (!record || record.daysLeft > 0) return null;
    const paid = world.treasury !== null;
    if (record.cardId === 'cemetery' && !record.closedAsPark) {
      const { used, capacity } = cemeteryPlots(record);
      const outlook = cemeteryOutlook(world);
      const price = paid ? DEATHCARE.extendCost : 0;
      const may = canExtendCemetery(world, record);
      return (
        <BuildingIdea
          title={t('idea.cemetery.title')}
          lines={[
            { key: used >= capacity ? 'idea.cemetery.full' : 'idea.cemetery.free', vars: { free: capacity - used, all: capacity, days: nextSpaceIn(record) } },
            outlook.relieved ? { key: 'idea.cemetery.relieved' } : outlook.free === 0 ? null : outlook.daysLeft === null ? { key: 'idea.cemetery.keeps' } : { key: 'idea.cemetery.last', vars: { n: outlook.daysLeft } },
            may ? null : { key: 'idea.cemetery.extended', vars: { n: record.extended ?? 0 } },
          ]}
          actions={[
            ...(may ? [{ id: 'extend', label: t(paid ? 'idea.cemetery.extend' : 'idea.cemetery.extendFree', { n: DEATHCARE.extendSpaces, price: formatMoney(price) }), onClick: () => runIdea(extendCemeteryCommand(world, record), price, 'extend') }] : []),
            { id: 'another', label: t('idea.cemetery.another'), onClick: () => armCard('deathcare', 'cemetery') },
            { id: 'crematorium', label: t('idea.cemetery.crematorium'), onClick: () => armCard('deathcare', 'crematorium') },
          ]}
        />
      );
    }
    if (isSchool(record)) {
      const price = classesPrice(world, record);
      const vars = { n: Math.round((inspection?.load ?? 0) * 100), places: Math.round(IDEAS.biggerClasses.places * 100), slower: Math.round((1 / IDEAS.biggerClasses.speed - 1) * 100) };
      return (
        <BuildingIdea
          title={t('idea.school.title')}
          lines={[{ key: record.bigClasses ? 'idea.school.big' : 'idea.school.small', vars }]}
          actions={[
            record.bigClasses
              ? { id: 'classes', label: t('idea.school.makeSmall'), onClick: () => runIdea(classesCommand(world, record), 0, 'small') }
              : { id: 'classes', label: t(paid ? 'idea.school.makeBig' : 'idea.school.makeBigFree', { price: formatMoney(price) }), onClick: () => runIdea(classesCommand(world, record), price, 'big') },
            { id: 'another', label: t('idea.school.another'), onClick: () => armCard('education', record.cardId) },
          ]}
        />
      );
    }
    return null;
  };
  /** The same for a plant: a power store, or a park on a full landfill. */
  const plantIdea = (record: UtilityRecord) => {
    const paid = world.treasury !== null;
    if (canStore(record)) {
      const price = storePrice(world, record);
      const give = Math.round((storeRoom(record) / IDEAS.powerStore.hoursFull) * 10) / 10;
      const { store } = record;
      return (
        <BuildingIdea
          title={t('idea.store.title')}
          lines={[
            store ? { key: 'idea.store.full', vars: { percent: Math.round((store.charge / storeRoom(record)) * 100), give } } : { key: 'idea.store.none', vars: { give, hours: IDEAS.powerStore.hoursFull } },
            store && store.giving > 0 ? { key: 'idea.store.giving', vars: { n: Math.round(store.giving * 10) / 10, hours: Math.max(1, Math.round(store.charge / store.giving)) } } : null,
          ]}
          actions={store ? [] : [{ id: 'store', label: t(paid ? 'idea.store.build' : 'idea.store.buildFree', { price: formatMoney(price) }), onClick: () => runIdea(storeCommand(world, record), price, 'store') }]}
        />
      );
    }
    if (landfillFull(record)) {
      const price = landfillParkPrice(world);
      return (
        <BuildingIdea
          title={t('idea.landfill.title')}
          lines={[{ key: 'idea.landfill.full' }]}
          actions={[{ id: 'park', label: t(paid ? 'idea.landfill.make' : 'idea.landfill.makeFree', { price: formatMoney(price) }), onClick: () => {
            runIdea(landfillParkCommand(world, record, clock.day), price, 'park');
            setSupplyView(null);
          } }]}
        />
      );
    }
    return null;
  };
  /** The choices about one site, and the names of those who built it. */
  const builderWork = (id: string | undefined) =>
    id ? (
      <BuilderWork
        world={world}
        id={id}
        formatMoney={formatMoney}
        onSpeed={(speed) => {
          const command = speedCommand(world, id, speed);
          if (!command) return;
          busRef.current.execute(command);
          afterHistory();
        }}
        onSecond={(send) => {
          if (secondTeam(world, id, send)) setRevision((value) => value + 1);
        }}
        onPause={(paused) => {
          pauseProject(world, id, paused);
          setRevision((value) => value + 1);
        }}
      />
    ) : null;
  // Money floats up where it was spent or earned; a button in a panel has no place on the map.
  useEffect(() => {
    const bus = busRef.current;
    bus.onNew = (command) => {
      const cell = command.moneyDelta ? pickCellRef.current?.() : null;
      if (cell && command.moneyDelta) floatRef.current?.(`${command.moneyDelta > 0 ? '+' : '−'}${formatMoney(Math.abs(command.moneyDelta))}`, command.moneyDelta > 0, cell.x, cell.z);
    };
    return () => {
      bus.onNew = null;
    };
  }, [formatMoney]);
  /** Call off something that still waits for a team: all of the money comes back, and it can be undone. */
  const cancelJob = (job: Job) => {
    const record = world.serviceById(job.id) ?? world.utilities.find((item) => item.id === job.id);
    const target = bulldozeTarget(world, { x: Math.floor(job.x), z: Math.floor(job.z) }, clock.day);
    const command = job.kind !== 'build' ? (record ? cancelWorkCommand(world, record) : null) : target?.id === job.id && notBegun(world, job.id) ? bulldozeTargetCommand(world, target, clock.day) : null;
    if (!command) return;
    busRef.current.execute(command);
    afterHistory();
    showToast(t('builders.toast.cancelled', { name: t(job.nameKey), price: formatMoney(command.moneyDelta) }));
  };
  const replacePlant = (plant: UtilityRecord, option: ReplaceOption) => {
    const command = replaceCommand(world, plant, option.plan, clock.day);
    if (!command) return;
    busRef.current.execute(command);
    afterHistory();
    const fresh = world.utilities.find((item) => item.x0 === option.plan.x0 && item.z0 === option.plan.z0);
    setSupplyView(fresh ? { kind: 'plant', id: fresh.id } : null);
    showToast(t('wear.toast.replaced'));
  };
  /** Fly from one building that lacks a utility to the next, with its card open. */
  const showNextLacking = (kind: UtilityCategoryId) => {
    const id = nextOf(lackingBuildings(world, kind), supplyView?.kind === 'building' ? supplyView.id : null);
    const building = id ? world.buildingById(id) : null;
    if (!building) {
      setSupplyView({ kind: 'checklist' });
      return;
    }
    setOpenPanel(null);
    setFlyTarget({ x: Math.floor((building.x0 + building.x1) / 2), z: Math.floor((building.z0 + building.z1) / 2) });
    setFocusSignal((value) => value + 1);
    setSupplyView({ kind: 'building', id: building.id, lack: kind });
  };
  // The Services panel and the inspector (P-6.3) read one solve of the city's coverage.
  const serviceReport =
    openPanel === 'services' || openPanel === 'parks' || inspectId ? cityCoverage(world) : null;
  const inspection = inspectId && serviceReport ? inspectService(world, inspectId, serviceReport) : null;
  const infoTarget = infoTile ? mapTargetAt(world, infoTile) : null;
  const infoCard = infoTarget?.type === 'info' ? infoTarget : null;
  // What the office zone still waits for. The schools are solved again only when a day or a building changes.
  const officeWaitText = useMemo(() => {
    if (openPanel !== 'zones' || world.meta.mode === 'sandbox') return null;
    const short = officeWaitSentence(world, true);
    const full = officeWaitSentence(world);
    return short && full ? { short: say(t, short), full: say(t, full) } : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the revisions stand for the world's changes
  }, [openPanel, t, world, clock.day, world.serviceRevision, world.educationRevision]);
  // The ground under an inspected building (P-7.2): one read of the land-value grid.
  const inspectionLandValue = inspection
    ? landValueAtRect(world, { x0: inspection.x0, z0: inspection.z0, x1: inspection.x1, z1: inspection.z1 })
    : null;
  useEffect(() => {
    if (openPanel !== 'budget') setBudgetTab('overview');
  }, [openPanel]);
  const inspectedRecord = inspection ? world.services.find((record) => record.id === inspection.id) : undefined;
  const inspectedReasons = inspectedRecord ? serviceReasons(world, inspectedRecord, serviceReport?.byBuilding[inspectedRecord.id]) : [];
  const inspectionLandBand = inspectionLandValue === null ? null : bandOf(inspectionLandValue);
  // The City panel's graphs and chronicle (Phase 8), read only while that panel is open.
  const cityView = openPanel === 'city' ? { graphs: cityGraphs(world), report: chronicleReport(world, clock.day) } : null;
  const tourismView = openPanel === 'townsfolk' ? tourismReport(world, clock.day, collectTaxes(world).total) : null;
  const guideStep = !tourOpen && tutorialShows(world.meta.mode, tutorial, testPlay) ? currentStep(tutorial.signals) : null;
  const regionView = openPanel === 'region' ? regionReport(world) : null;
  // The district manager (Phase 13B): its report and, only while hired, the shortfall it buys.
  const managerView = openPanel === 'region' ? managerReport(world, clock.day) : null;
  /** How many Phase 13B cards the player has not opened yet, for the catalogue button. */
  const catalogueNewCount = unseenCatalogueCount(world);
  const managerShort = openPanel === 'region' && managerOf(world) ? managerShortfall(world) : null;
  // Painted ground, counted only while the Surfaces panel is open (one pass over the material map).
  const paintedSurfaceCells =
    openPanel === 'surfaces' && world.surfaces
      ? world.surfaces.reduce((count, value) => count + (value === 0 ? 0 : 1), 0)
      : 0;
  // Disasters (Phase 10): the panel's counts, and whether the Sandbox restore is still open.
  const disasterView = openPanel === 'disasters' ? disasterReport(world, { day: clock.day, minute: clock.minute }) : null;
  // Transport (P-11.4): the same report the engine gives the traffic model, and the junction card's arms.
  const transitView = openPanel === 'transport' ? transitReport(world) : null;
  const transportStops = world.transit?.stops ?? [];
  const controlCounts = controlTotals(world);
  const serviceVehicleView = openPanel === 'transport' ? serviceVehicleReport(world) : { rows: [], pickupMinutes: null };
  const controlArmsView: CardArm[] = controlCard
    ? armsOf(world, controlCard.nodeId).map((arm) => {
        const plan = planControl(world, controlCard.nodeId, arm.id, controlType, {
          money: world.treasury,
          mode: world.meta.mode,
          residents: gateResidents(world),
        });
        return {
          id: arm.id,
          typeId: arm.typeId,
          nameKey: roadType(arm.typeId)?.nameKey,
          reasonKey: plan.reasonKey ?? null,
          reasonVars: plan.reasonVars,
        };
      })
    : [];
  const draftStopMap = new Map(transportStops.map((stop) => [stop.id, stop]));
  const restoreAvailable = canRestore(world, { day: clock.day, minute: clock.minute });
  const industryView = openPanel === 'region' ? industryReport(world, clock.day) : null;
  // The feed's own reads (Phase 8): the cards on show, the history, the badge and the ticker.
  const feedCards = openPanel === 'feed' ? visiblePosts(world, { day: clock.day, minute: clock.minute }) : [];
  const feedRows = openPanel === 'feed' ? feedHistory(world) : [];
  const feedVerbosity = feedOf(world).verbosity;
  const bellUnread = unreadCount(world);
  const cityTicker = FEED.ticker ? tickerPosts(world, { day: clock.day, minute: clock.minute }) : [];
  // The city's stage and how far to the next one (P-7.4), read once for the city card.
  const stageState = stageReport(world);
  // The city's mood (P-5.4): the real number the fixed 100 used to stand for. Cached per change.
  const approval = approvalReport(world);
  const approvalHint =
    approval.approval === null
      ? t('hud.approvalNothing')
      : approval.gripes.length > 0
        ? approval.gripes.map((gripe) => t(`approval.${gripe.id}`)).join(' · ')
        : `${t('hud.approvalDetail')} ${t('approval.none')}.`;
  // People and demand (P-7.1): one model, read here and by the growth, so the bars and the panel
  // can never promise something the city will not do. Both are cached per change.
  /**
   * Save a PNG of the picture (photo-mode.md §2, §12, §15): copy the scene's canvas, paint the filter
   * over the copy, then download it. A phone saves at 1×, a desktop at 2×.
   */
  const capturePhoto = useCallback(() => {
    const canvas = captureRef.current?.();
    if (!canvas) {
      showToast(t('photo.failed'));
      return;
    }
    setPhotoSaving(true);
    const scale = captureScale(window.matchMedia('(pointer: coarse)').matches);
    const target = document.createElement('canvas');
    target.width = Math.max(1, Math.round(canvas.width * scale));
    target.height = Math.max(1, Math.round(canvas.height * scale));
    const context = target.getContext('2d');
    if (!context) {
      setPhotoSaving(false);
      showToast(t('photo.failed'));
      return;
    }
    context.drawImage(canvas, 0, 0, target.width, target.height);
    const filter = photoFilter(photoFilterId);
    const image = context.getImageData(0, 0, target.width, target.height);
    applyFilter(image.data, target.width, target.height, filter);
    context.putImageData(image, 0, 0);
    if (filter.blur > 0) tiltShiftBlur(context, target.width, target.height, filter.blur);
    audio.effect('shutter');
    setPhotoFlash(true);
    window.setTimeout(() => setPhotoFlash(false), PHOTO_FLASH_MS);
    target.toBlob((blob) => {
      setPhotoSaving(false);
      if (!blob) {
        showToast(t('photo.failed'));
        return;
      }
      downloadBlob(blob, photoFilename(world.meta.cityName, clock.day, photoMinute));
      showToast(t('photo.saved'));
    }, 'image/png');
  }, [clock.day, photoFilterId, photoMinute, showToast, t, world]);

  const demand = demandFor(world, world.meta.mode);
  // A touch on the map with a tool in hand tucks the panel away on a phone; another panel or no tool brings it back.
  const [tucked, setTucked] = useState(false);
  useEffect(() => setTucked(false), [armedTool, openPanel]);
  const [demandOpen, setDemandOpen] = useState<DemandTypeId | null>(null);
  // What is about to go wrong (play-test 45, 75, 93, 109, 120), looked at once an hour and after each change.
  const warningsShownRef = useRef<ReadonlySet<WarningId>>(new Set());
  const [warningsClosed, setWarningsClosed] = useState<Partial<Record<WarningId, number>>>({});
  const warnings = useMemo(() => {
    const list = cityWarnings(world, clock.day, warningsShownRef.current);
    warningsShownRef.current = new Set(list.map((item) => item.id));
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the revisions stand for the world's changes
  }, [world, demandHour, world.utilityRevision, world.roads.version, world.services.length, world.needs, world.decisions]);
  warningsRef.current = warnings;
  const onMap = warningsOnMap(signs === 'none' ? warnings : warnings.filter((item) => !standsOnMap(item)), warningsClosed, demandHour, isSmallScreen() ? messages.warningsShownPhone : messages.warningsShown);
  const [warningLog, setWarningLog] = useState(emptyWarningLog);
  const slowRef = useRef(slowForWarnings);
  slowRef.current = slowForWarnings;
  // Looks after every drawing, and remembers what it wrote down. React may draw once and throw that drawing away;
  // a list of dependencies would then count the new warnings as seen, and "Needs you now" stayed empty while paused.
  const loggedRef = useRef<{ warnings: readonly CityWarning[]; hour: number } | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- it stops itself: one log step for each new list or hour
  useEffect(() => {
    if (loggedRef.current?.warnings === warnings && loggedRef.current.hour === demandHour) return;
    loggedRef.current = { warnings, hour: demandHour };
    setWarningLog((log) => {
      const next = stepWarningLog(log, warnings, demandHour);
      const known = new Set(log.open.map((item) => item.warning.id));
      const fresh = next.open.some((item) => item.warning.level === 'now' && !known.has(item.warning.id));
      // Off by default: a player who asked for it gets time to react to a new serious warning.
      if (fresh && slowRef.current) setClock((now) => (now.speed > 1 ? setSpeed(now, 1) : now));
      return next;
    });
    // A nearly full utility has its own notice; once buildings go without, the warning says it better.
    setSupplyNotice((notice) => (notice && warnings.some((item) => item.fix?.panel === 'utilities' && item.fix.tab === notice.kind) ? null : notice));
  });
  // Residents speak in real seconds, never while the game stands still (126).
  const [placeStep, setPlaceStep] = useState<Partial<Record<WarningId, number>>>({});
  const thanksDue = useRef<WarningLog['fixed']>([]);
  const thanked = useRef(new Set<string>());
  useEffect(() => {
    for (const item of warningLog.fixed) {
      const key = `${item.warning.id}:${item.at}`;
      if (thanked.current.has(key)) continue;
      thanked.current.add(key);
      thanksDue.current.push(item);
    }
  }, [warningLog]);
  const silence = useRef(0);
  const talking = clock.speed > 0 && !paused && !photoMode && !exploreSession;
  useEffect(() => {
    if (!talking) return undefined;
    const timer = window.setInterval(() => {
      silence.current += 1;
      if (silence.current < secondsBetween(feedOf(world).verbosity)) return;
      silence.current = 0;
      const now = { day: clockRef.current.day, minute: Math.floor(clockRef.current.minute) };
      const solved = thanksDue.current.shift();
      if ((solved && sayThanks(world, solved.warning, now)) || speakUp(world, now)) setFeedTick((value) => value + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [talking, world]);
  const showWarning = (item: CityWarning) => {
    if (item.id === 'roadNearFull' || item.id === 'roadFilling') {
      setLayerId('traffic');
      setOpenPanel('layers');
    }
    const places = item.spots ?? [];
    const step = placeStep[item.id] ?? 0;
    const spot = places.length > 1 ? places[step % places.length] : item.spot;
    if (places.length > 1) setPlaceStep((steps) => ({ ...steps, [item.id]: step + 1 }));
    if (!spot) return;
    showPlace(spot);
    if (signsRef.current) signsRef.current.layer.show(spot, signsRef.current.SIGN_OF[item.id]);
  };
  const fixWarning = (item: { fix: CityWarning['fix']; id?: WarningId }) => {
    if (!item.fix) return;
    setArmedTool(null);
    if (item.fix.panel === 'approval') {
      if (item.id === 'slowGrowth') setApprovalStart('tips');
      setApprovalOpen(true);
      return;
    }
    if (item.fix.panel === 'decision') {
      setSupplyView(null);
      setInfoTile(null);
      setInspectId(null);
      setOpenPanel('decision');
      return;
    }
    if (item.fix.panel === 'demand') {
      setDemandOpen(item.fix.type ?? 'homes');
      return;
    }
    if (item.fix.panel === 'service') {
      if (world.serviceById(item.fix.id)) openInspector(item.fix.id);
      return;
    }
    if (item.fix.panel === 'plant') {
      const { id } = item.fix;
      const plant = world.utilities.find((record) => record.id === id);
      if (plant) showPlant(plant);
      return;
    }
    setSupplyView(null);
    unfoldPanel(item.fix.panel);
    if (item.fix.panel === 'utilities') setUtilityCategory(item.fix.tab);
    if (item.fix.panel === 'services') setServiceTab(item.fix.tab);
    if (item.fix.panel === 'layers') setLayerId(item.fix.layer);
    else chooseCategory(item.fix.panel);
    setOpenPanel(item.fix.panel);
  };
  /** The button beside the reason why a service covers nobody. */
  const fixService = (fix: ServiceFix) => {
    setInspectId(null);
    setArmedTool(null);
    if (fix === 'funding') {
      setBudgetTab('funding');
      setOpenPanel('budget');
      return;
    }
    const panel = fix === 'road' ? 'roads' : 'utilities';
    unfoldPanel(panel);
    if (fix !== 'road') setUtilityCategory(fix);
    if (openPanel !== panel) chooseCategory(panel);
    setOpenPanel(panel);
  };
  /** Snow makes every building ask for more power: the checklist says so today and the day before. */
  const mapTransit = useMemo(() => (openPanel === 'transport' && !photoMode ? { draft: lineDraft } : null), [lineDraft, openPanel, photoMode]);
  const powerWeatherLine = useMemo((): Sentence | null => {
    if (supplyView?.kind !== 'checklist') return null;
    const today = weatherEffectsOf(weatherOf(world)).heating;
    if (today > 1) return { key: 'supply.snowNow', vars: { percent: Math.round((today - 1) * 100) } };
    const next = powerTomorrow(world, clock.day);
    return next.colder ? { key: 'supply.snowTomorrow', vars: { need: Math.ceil(next.need), made: Math.floor(next.made) } } : null;
  }, [clock.day, supplyView?.kind, world]);
  const strokeNeed = preview?.result.zone && !preview.result.zone.deleting && preview.result.allowed ? { value: preview.result.zone.value, cells: preview.result.zone.cells } : null;
  const people = populationReport(world);
  const layerViewOpen = layerId ? layerView(world, layerId) : null;
  const today = dateOf(world, clock.day);
  const terrainArmed = armedTool && isTerrainTool(armedTool) ? armedTool : null;
  /** The pill's small side view: shown once the plan reports a cut, a fill or a real grade. */
  const roadInfo = preview?.result.road;
  const roadSketch = roadInfo && showRoadSketch(roadInfo) ? roadInfo : null;
  /** The popover's junction and plan, so the card reads the engine and nothing else. */
  const popoverJunction = junctionOpen
    ? junctionList(world).find((item) => item.id === junctionOpen.nodeId)
    : undefined;
  const popoverPlan =
    junctionOpen && popoverJunction
      ? planRoundabout(world, junctionOpen.nodeId, roundaboutPick.sizeId, roundaboutPick.islandId, junctionOptions())
      : null;

  // --- The Living Map frame (hud-toolbar.md) ----------------------------------------------------
  const ringBudget = useMemo(
    () => budgetOverview(world),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the hour and the revision stand for the world's changes
    [world, demandHour, revision],
  );
  const lastDay = world.economy.history[world.economy.history.length - 1];
  const lastSpeed = useRef<Speed>(1);
  if (clock.speed > 0) lastSpeed.current = clock.speed;
  /** The speed on the pill, and what a press on it does: go on after a pause, else one step faster and round again. */
  const nextSpeed: { shown: Speed; to: Speed } =
    clock.speed === 0 ? { shown: lastSpeed.current, to: lastSpeed.current } : { shown: clock.speed, to: clock.speed === 1 ? 2 : clock.speed === 2 ? 4 : 1 };
  const pickSpeed = (speed: Speed) => {
    // The player chose: a pause pressed by hand is kept, also in a city that has not begun.
    waitingRef.current = false;
    setClock((current) => setSpeed(current, speed));
    if (speed >= 2) noteTutorial('speed');
  };
  const clearCards = () => {
    setApprovalOpen(false);
    setSupplyView(null);
    setInspectId(null);
    setInfoTile(null);
  };
  const openStory = (tab: StoryTab) => {
    clearCards();
    setDemandOpen(null);
    setStoryTab(tab);
    setOpenPanel((previous) => (previous === 'story' && storyTab === tab ? null : 'story'));
  };
  /** A tab under a group's title, or a wheel button: the panel opens with its tool ready, as its key does. */
  const openToolPanel = (panel: string) => {
    clearCards();
    setDemandOpen(null);
    if (panel.startsWith('all-') || panel === 'disasters') setOpenPanel(panel);
    else if (openPanel !== panel) chooseCategory(panel);
  };
  const openGroup = (group: GroupId) => {
    if (groupOf(openPanel) === group) setOpenPanel(null);
    else openToolPanel(firstPanel(group));
  };
  /** A card from a group's "All" page: its own panel opens with the card in hand, so there is one set of prices and rules. */
  const pickAnyCard = (card: PickedCard) => {
    if (isSmallScreen()) {
      // The ground is what matters now: the panel opens as its title only, this once.
      for (const panel of ['place', 'services', 'utilities', 'yard', 'landmarks']) {
        const was = rememberedFold(panel);
        rememberFold(panel, true);
        window.setTimeout(() => rememberFold(panel, was), 300);
      }
    }
    if (card.kind === 'utility') {
      clearCards();
      chooseCategory('utilities');
      setUtilityCategory(card.category as UtilityCategoryId);
      pickUtilityCard(card.cardId);
      return;
    }
    openCatalogueEntry({ id: `${card.kind}:${card.cardId}`, kind: card.kind, cardId: card.cardId, category: card.category, nameKey: '', price: 0, isNew: false });
    if (card.category === 'parks') setOpenPanel('parks');
  };
  const closeWarning = (warning: CityWarning) =>
    setWarningsClosed((closed) => ({ ...closed, [warning.id]: demandHour + 24 * balance.game.warningReturnDays[warning.level] }));
  // Labels stand on the map while the player looks at it; with a tool in hand the ground stays free.
  const labelsLive = labelsOn && !armedTool && !photoMode && !exploreSession && !hideUi && !paused;
  const [facts, setFacts] = useState<ReturnType<typeof mapFacts>>([]);
  useEffect(() => {
    if (!labelsLive) return undefined;
    // Once a game day and after a change, a moment later, so it never holds up the change itself.
    const timer = window.setTimeout(() => setFacts(mapFacts(world, demandFor(world, world.meta.mode))), 400);
    return () => window.clearTimeout(timer);
  }, [clock.day, labelsLive, revision, world]);
  const dockGroup = supplyCard || inspection || infoCard ? null : groupOf(openPanel);
  const moreItems = (): MoreItem[] => {
    const badge = (n: number, kind = '', of = '') => (n > 0 ? <span className={`rail-badge ${kind}`} data-testid={of ? `rail-badge-${of}` : undefined}>{n > 99 ? '99+' : n}</span> : null);
    const rail = (id: RailPanel, count: ReactNode = null): MoreItem => ({ id, testId: `rail-${id}`, label: t(`feed.rail.${id}`), icon: { category: id }, badge: count, onClick: () => openRailPanel(id) });
    return [
      { id: 'game', testId: 'menu-button', label: t('living.more.game'), icon: 'menu', onClick: () => setPaused(true) },
      ...(testPlay ? [] : [{ id: 'save', testId: 'save-button', label: t('living.more.save'), icon: 'save' as const, disabled: citySave.saving, onClick: performSave }]),
      ...(phone
        ? [
            // The top row of a phone has room for Undo only.
            { id: 'redo', testId: 'redo-menu', label: t('hud.redo'), icon: 'redo' as const, disabled: !canRedo, onClick: handleRedo },
            rail('feed', <>{badge(warningLog.open.length, '', 'problems')}{badge(bellUnread, 'unread', 'feed')}</>),
            rail('quests'),
            rail('region'),
            rail('builders', badge(world.builders.queue.length, 'unread', 'builders')),
            { id: 'search', testId: 'open-catalogue', label: t('catalogue.open'), icon: { category: 'search' }, onClick: () => setCatalogueOpen(true) },
          ]
        : []),
      rail('advisors', badge(worriedCount, 'worried')),
      rail('city'),
      { id: 'centre', testId: 'camera-home', label: t('living.more.centre'), icon: 'centre', onClick: () => setHomeSignal((value) => value + 1) },
      { id: 'walk', testId: 'walk-button', label: t('living.more.walk'), icon: 'walk', onClick: startWalk },
      { id: 'drive', testId: 'drive-button', label: t('living.more.drive'), icon: 'drive', onClick: openDrivePicker },
      {
        id: 'labels',
        testId: 'labels-switch',
        label: t('living.more.labels'),
        icon: 'label',
        on: labelsOn,
        onClick: () =>
          setLabelsOn((value) => {
            try {
              window.localStorage.setItem(LABELS_KEY, value ? 'off' : 'on');
            } catch {
              // A browser that keeps nothing still lets the switch work until the page closes.
            }
            return !value;
          }),
      },
    ];
  };
  const storyPanel = () => {
    const mood = storyTab === 'mood';
    const worst = approval.gripes[0]?.id;
    return (
      <StoryPanel
        tab={storyTab}
        onTab={(tab) => {
          setDemandOpen(null);
          setStoryTab(tab);
        }}
        onClose={() => {
          setDemandOpen(null);
          setOpenPanel(null);
        }}
        phone={phone}
        formatMoney={formatMoney}
        formatNumber={(value) => numberFormatter.format(value)}
        history={world.economy.history}
        treasury={world.treasury}
        budget={ringBudget}
        approval={approval}
        tip={mood ? (approvalTips(world, clock.day).tips.find((tip) => tip.reason === worst) ?? null) : null}
        smoke={mood && worst === 'pollution' ? (smokeReport(world).sources[0] ?? null) : null}
        meters={meters}
        plants={world.utilities}
        population={stats.population}
        next={stageState.next ? { name: t(stageState.next.nameKey), missing: Math.max(0, (stageState.nextThreshold ?? 0) - stats.population) } : null}
        workers={people.workers}
        unemployed={people.unemployed}
        demand={demand}
        demandOpen={demandOpen}
        onDemand={(type) => setDemandOpen((open) => (open === type ? null : type))}
        onShow={showPlace}
        onBudget={() => setOpenPanel('budget')}
        onMood={() => {
          setOpenPanel(null);
          setApprovalOpen(true);
        }}
        onChecklist={() => {
          setOpenPanel(null);
          setSupplyView({ kind: 'checklist' });
        }}
        onAddSupply={(kind) => {
          openToolPanel('utilities');
          unfoldPanel('utilities');
          setUtilityCategory(kind);
        }}
        onPeople={() => setOpenPanel('townsfolk')}
        onGraphs={() => {
          setCityTab('graphs');
          setOpenPanel('city');
        }}
        onJobs={() => openToolPanel('zones')}
      />
    );
  };

  return (
    <div
      className={`game-root${armedTool ? ' tool-in-hand' : ''}${tucked ? ' tucked' : ''}`}
      onPointerDownCapture={(event) => {
        if (event.pointerType === 'touch' && armedTool && event.target instanceof HTMLCanvasElement) setTucked(true);
      }}
      data-testid="game-screen"
      data-elevation={elevation}
      data-ui-hidden={hideUi || photoMode || exploreSession !== null}
      data-photo={photoMode}
      data-weather={weather.state}
      style={{ '--photo-filter': filterCss(photoFilter(photoFilterId)) } as React.CSSProperties}
    >
      {/* Seasons & weather (§6): the scene draws the rain, the snow, the wet roads and the snow on
          the roofs. The layer is the air itself; Low graphics and reduced motion get the tint
          only, with the streaks standing in for the scene's particles (§12). */}
      <div
        className="weather-layer"
        data-weather={weather.state}
        data-mode={weatherVisual.tintOnly ? 'tint' : 'full'}
        data-testid="weather-layer"
        aria-hidden="true"
      />
      <CityScene
        key={graphics}
        preset={graphics}
        onZoom={(zoom) => audio.setAmbience(ambienceForZoom(zoom))}
        onLook={() => noteTutorial('look')}
        world={world}
        revision={revision}
        armedTool={armedTool}
        nightBusy={night.busy}
        clock={photoMode ? { ...clock, minute: photoMinute, fixedPreset: null } : clock}
        weather={weather.state}
        cameraScale={photoMode ? photoSpeed : 1}
        reducedMotion={reducedMotion}
        smokeHaze={smokeHaze}
        captureRef={captureRef}
        projectRef={projectRef}
        explore={exploreSession}
        exploreInput={exploreInputRef}
        exploreCommand={exploreCommandRef}
        onExploreStatus={handleExploreStatus}
        onExploreSound={(name) => audio.effect(name)}
        fun={fun}
        pickCellRef={pickCellRef}
        floatRef={floatRef}
        elevation={elevation}
        homeSignal={homeSignal}
        demoSignal={demoSignal}
        focus={
          flyTarget
            ? { x: flyTarget.x, z: flyTarget.z, zoom: 180, signal: focusSignal, lift: flyTarget.lift ?? (supplyCard ? 0.18 : 0), side: flyTarget.side ?? 0 }
            : undefined
        }
        reachFlash={reachFlash}
        photo={photoMode}
        supplyPins={!photoMode}
        signs={signs === 'none' ? null : (signs?.layer ?? null)}
        transit={mapTransit}
        layerId={layerId}
        colorMode={colorMode}
        showZones={openPanel === 'zones'}
        showDistricts={openPanel === 'districts' || armedTool === DISTRICT_TOOL}
        showDistrictLabels={showDistrictLabels}
        getPreview={getPreview}
        onPreview={handlePreview}
        onTileClick={handleTileClick}
        onStrokeStart={onStrokeStart}
        onStrokeTick={onStrokeTick}
        onStrokeEnd={onStrokeEnd}
        onStrokeAbort={onStrokeAbort}
        onCancel={handleCancel}
        previewSignal={previewSignal}
        onBrushWheel={stepBrush}
      />

      {signs && signs !== 'none' && !photoMode && !exploreSession ? (
        <signs.SignBubbles
          layer={signs.layer}
          world={world}
          warnings={warnings}
          state={{ tool: armedTool !== null, quiet: feedVerbosity === 'quiet', phone: window.innerWidth <= 700, running: clock.speed > 0 && !paused }}
          onFix={(fix) => (fix?.panel === 'card' ? handleTileClick(fix.tile) : fixWarning({ fix }))}
          onFly={(pin) => showPlace({ x: Math.floor(pin.x), z: Math.floor(pin.z) })}
        />
      ) : null}

      {/* Walk and drive mode (walk-mode.md §5, drive-mode.md §5): the card, the speedometer and the touch controls. */}
      {exploreSession ? (
        <ExploreHud
          mode={exploreSession.mode}
          status={exploreStatus}
          prefs={explorePrefs}
          onPrefs={changeExplorePrefs}
          input={exploreInputRef}
          command={exploreCommandRef}
          note={exploreNote}
          onExit={leaveExplore}
        />
      ) : null}
      {drivePicker ? (
        <CarPicker
          prefs={explorePrefs}
          onPrefs={changeExplorePrefs}
          onStart={startDrive}
          onCancel={() => setDrivePicker(null)}
        />
      ) : null}

      {/* Photo mode (photo-mode.md §5–§6): the filter over the picture, the panel beside it. */}
      {photoMode ? (
        <>
          <div
            className="photo-tint"
            aria-hidden="true"
            style={{ background: tintLayer(photoFilter(photoFilterId)) ?? 'transparent' }}
          />
          <div
            className="photo-vignette"
            aria-hidden="true"
            style={{ background: vignetteLayer(photoFilter(photoFilterId)) ?? 'transparent' }}
          />
          <PhotoMode
            filter={photoFilterId}
            onFilter={setPhotoFilterId}
            speed={photoSpeed}
            onSpeed={setPhotoSpeed}
            minute={photoMinute}
            minuteLabel={formatClock({ ...clock, minute: photoMinute })}
            onMinute={setPhotoMinute}
            saving={photoSaving}
            onSave={capturePhoto}
            onExit={() => setPhotoMode(false)}
          />
        </>
      ) : null}
      {photoFlash ? <div className="photo-flash" data-testid="photo-flash" aria-hidden="true" /> : null}

      <header className="topbar" ref={topbarRef}>
        <div className="hud-card city-card" data-testid="city-card">
          <strong data-testid="city-name" title={world.meta.cityName}>{world.meta.cityName}</strong>
          <span className="city-line">
            <span
              className="city-stage-name"
              data-testid="city-stage"
              data-stage={stageState.stage.id}
              title={stageState.next ? t('hud.stageNext', { stage: t(stageState.next.nameKey), n: numberFormatter.format(stageState.nextThreshold ?? 0) }) : t('hud.stageTop')}
            >
              <span data-testid="city-stage-name">{t(stageState.stage.nameKey)}</span>
            </span>
            <button
              type="button"
              className="city-link"
              data-testid="date"
              aria-expanded={openPanel === 'calendar'}
              title={t('calendar.open', { date: dateText(t, today), season: t(`calendar.season.${today.season}`), day: clock.day })}
              onClick={() => setOpenPanel((previous) => (previous === 'calendar' ? null : 'calendar'))}
            >
              <span data-testid="year">{t('calendar.dateYear', { date: dateText(t, today, true), year: today.year })}</span>
              <span className="sr-only" data-testid="day">{t('hud.day', { day: clock.day })}</span>
            </button>
            <button type="button" className="city-link" data-testid="time-menu-button" aria-expanded={timeMenu} title={t('time.title')} onClick={() => setTimeMenu((value) => !value)}>
              <span data-testid="clock-value">{formatClock(clock)}</span>
            </button>
          </span>
        </div>
        <Rings
          open={openPanel === 'story' ? storyTab : null}
          population={stats.population}
          next={stageState.next ? { name: t(stageState.next.nameKey), percent: Math.floor(stageState.progress * 100) } : null}
          stage={t(stageState.stage.nameKey)}
          treasury={stats.money}
          money={moneyState(stats.money, stats.population, ringBudget)}
          lossDay={lastDay && lastDay.net < 0 && (lastDay.population ?? 0) > 0 ? lastDay.day : 0}
          approval={approval}
          moodHint={approvalHint}
          meters={meters}
          formatNumber={(value) => numberFormatter.format(value)}
          onOpen={openStory}
        />
        <div className="hud-card hud-controls">
          {showFps ? (
            <span className="fps-stat" data-testid="fps" title={t('settings.showFps')}>
              {t('hud.fps')} <b data-testid="fps-value">{fps}</b>
            </span>
          ) : null}
          <button
            type="button"
            className={clock.speed === 0 ? 'hud-icon active' : 'hud-icon'}
            aria-pressed={clock.speed === 0}
            aria-label={t('speed.pause')}
            title={t('speed.pause')}
            data-testid="speed-pause"
            onClick={() => pickSpeed(0)}
          >
            <Icon id="pause" />
          </button>
          <button
            type="button"
            className={clock.speed === 0 ? 'speed-pill waiting' : 'speed-pill'}
            data-testid="speed-pill"
            data-speed={clock.speed}
            aria-label={t(clock.speed === 0 ? 'living.speed.resume' : 'living.speed.now', { n: nextSpeed.shown })}
            title={t(clock.speed === 0 ? 'living.speed.resume' : 'living.speed.now', { n: nextSpeed.shown })}
            onClick={() => pickSpeed(nextSpeed.to)}
          >
            {t(`speed.x${nextSpeed.shown}`)}
          </button>
          <button type="button" className="hud-icon" disabled={!canUndo} onClick={handleUndo} data-testid="undo" aria-label={t('hud.undo')} title={t('hud.undo')}>
            <Icon id="undo" />
          </button>
          <button type="button" className="hud-icon hud-redo" disabled={!canRedo} onClick={handleRedo} data-testid="redo" aria-label={t('hud.redo')} title={t('hud.redo')}>
            <Icon id="redo" />
          </button>
          <button
            type="button"
            className={moreOpen ? 'hud-icon active' : 'hud-icon'}
            data-testid="more-button"
            aria-expanded={moreOpen}
            aria-label={t('living.more.open')}
            title={t('living.more.open')}
            onClick={() => setMoreOpen((value) => !value)}
          >
            <Icon id="menu" />
            {phone && warningLog.open.length > 0 ? <span className="rail-badge">{warningLog.open.length}</span> : worriedCount > 0 ? <span className="rail-badge worried">{worriedCount}</span> : null}
          </button>
        </div>
      </header>
      {moreOpen ? <MoreMenu items={moreItems()} onClose={() => setMoreOpen(false)} /> : null}

      {/* Day/night options (day-night.md §5): the cycle on or off, and a fixed light preset. */}
      {timeMenu ? (
        <section className="time-menu" data-testid="time-menu" role="dialog" aria-label={t('time.title')}>
          <label className="settings-toggle">
            <input
              type="checkbox"
              checked={clock.cycleOn}
              data-testid="time-cycle"
              onChange={(event) => setClock((current) => setCycle(current, event.target.checked))}
            />
            {t('time.cycle')}
          </label>
          <div className="chip-row" role="group" aria-label={t('time.presets')}>
            {DAY_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={clock.fixedPreset === preset ? 'chip active' : 'chip'}
                aria-pressed={clock.fixedPreset === preset}
                data-testid={`time-preset-${preset}`}
                onClick={() =>
                  setClock((current) => setPreset(current, current.fixedPreset === preset ? null : preset))
                }
              >
                {t(`time.preset.${preset}`)}
              </button>
            ))}
          </div>
          <p className="settings-hint">{t('time.hint')}</p>

          {/* Seasons & weather (§5, §19): the season, the weather, and the two switches. */}
          <div className="weather-block" data-testid="weather-block" data-weather={weather.state} data-season={weather.season}>
            <h4 className="settings-subhead">{t('weather.seasonLabel')}</h4>
            <div className="chip-row" role="group" aria-label={t('weather.seasonLabel')}>
              {SEASONS.map((season) => (
                <button
                  key={season}
                  type="button"
                  className={weather.season === season ? 'chip active' : 'chip'}
                  aria-pressed={weather.season === season}
                  data-testid={`weather-season-${season}`}
                  onClick={() => {
                    setSeason(world, season);
                    syncWeather();
                  }}
                >
                  {t(WEATHER_NAMES[season])}
                </button>
              ))}
            </div>
            <h4 className="settings-subhead">{t('weather.stateLabel')}</h4>
            <div className="chip-row" role="group" aria-label={t('weather.stateLabel')}>
              {WEATHER_STATES.map((state) => (
                <button
                  key={state}
                  type="button"
                  className={weather.state === state ? 'chip active' : 'chip'}
                  aria-pressed={weather.state === state}
                  data-testid={`weather-state-${state}`}
                  onClick={() => {
                    setWeatherState(world, state);
                    syncWeather();
                  }}
                >
                  {t(WEATHER_NAMES[state])}
                </button>
              ))}
            </div>
            <label className="settings-toggle">
              <input
                type="checkbox"
                checked={weather.auto}
                data-testid="weather-auto"
                onChange={(event) => {
                  setWeatherAuto(world, event.target.checked);
                  syncWeather();
                }}
              />
              {t('weather.auto')}
            </label>
            <p className="settings-hint">
              {t('weather.hint', {
                solar: Math.round(weatherEffects.solar * 100),
                wind: Math.round(weatherEffects.wind * 100),
                traffic: Math.round((1 - weatherEffects.traffic) * 100),
              })}
            </p>
          </div>
        </section>
      ) : null}

      {/* Phase 8: the city's information column and its headline ticker, both outside the HUD so
          the building tools and their hotkeys are untouched. */}
      <LeftRail
        hidden={phone}
        openPanel={openPanel}
        unread={bellUnread}
        problems={warningLog.open.length}
        waiting={world.builders.queue.length}
        catalogueOpen={catalogueOpen}
        catalogueNewCount={catalogueNewCount}
        onOpen={openRailPanel}
        onCatalogue={() => {
          setCatalogueOpen((value) => !value);
          setCatalogueQuery('');
        }}
      />
      {FEED.ticker ? <Ticker posts={cityTicker} onOpen={openFeed} upsideDown={isUpsideDown(world, clock.day)} /> : null}

      {/* Phase 15A step 3: the first-steps guide, in free play only (tutorial.md §9). */}
      {guideStep ? (
        <TutorialCard
          step={guideStep}
          index={TUTORIAL_STEPS.findIndex((step) => step.id === guideStep.id) + 1}
          total={TUTORIAL_STEPS.length}
          done={doneSoFar}
          collapsed={tutorialCollapsed}
          justAdvanced={tutorialFlash}
          onCollapse={() => setTutorialCollapsed((value) => !value)}
          onShow={() => showTutorialStep(guideStep)}
          onSkip={() => skipTutorialStep(guideStep)}
          onHide={hideTutorial}
        />
      ) : null}

      {/* Phase 12: the scenario's objective card and the story, fork and ending popups. */}
      <ScenarioObjectiveCard
        key={`scenario-${scenarioTick}`}
        report={scenarioReport(world)}
        onContinue={() => setScenarioPopup(world.scenario?.forkOpen ? 'fork' : 'intro')}
      />
      <ScenarioOverlay
        report={scenarioReport(world)}
        popup={scenarioPopup}
        formatMoney={formatMoney}
        onFork={handleScenarioFork}
        onContinue={() => setScenarioPopup(null)}
        onRetry={retryScenario}
        onFreePlay={leaveScenario}
      />

      {approvalOpen && !openPanel && !supplyView && !inspection && !infoCard ? (
        <ApprovalPanel
          report={approval}
          {...approvalView()}
          smoke={smokeReport(world)}
          unemployed={populationReport(world).unemployed}
          formatMoney={formatMoney}
          onShow={showPlace}
          onOpen={openTipTool}
          onUnhappiest={() => {
            const home = unhappiestHome(world);
            if (!home) return;
            openMapCard({ x: home.x0, z: home.z0 });
            showPlace({ x: home.x0, z: home.z0, tiles: home.cells });
          }}
          startTab={approvalStart}
          needs={
            <NeedsTab
              needs={needStatus(world)}
              residents={world.population}
              sandbox={world.meta.mode === 'sandbox'}
              onBuild={({ def }) => {
                setArmedTool(null);
                if (def.service) setServiceTab(def.service);
                const panel = def.service ? 'services' : 'transport';
                unfoldPanel(panel);
                chooseCategory(panel);
                setOpenPanel(panel);
              }}
              onShow={(place) => showPlace(place)}
              onRefuse={(id, refused) => {
                refuseNeed(world, id, refused);
                setNeedsTick((value) => value + 1);
              }}
            />
          }
          onClose={() => setApprovalOpen(false)}
        />
      ) : null}

      <ToolWheel
        shown={wheelShown}
        openPanel={openPanel}
        hotkeyOf={hotkeyOf}
        onToggle={() => {
          // On a phone the tools and a panel share the same place: showing the wheel puts the panel away.
          if (phone && !wheelShown) {
            setOpenPanel(null);
            setApprovalOpen(false);
            setSupplyView(null);
          }
          setWheelShown((value) => !value);
        }}
        onGroup={openGroup}
      />

      {textsReady && labelsLive ? (
        <Suspense fallback={null}>
          <MapLabels
            problems={onMap.shown}
            facts={factsNow(world, facts, demand, meters)}
            mostFacts={phone ? LABELS.factsPhone : LABELS.facts}
            projectRef={projectRef}
            stepOf={(id) => placeStep[id]}
            onFix={fixWarning}
            onShow={showWarning}
            onClose={closeWarning}
            onPlaced={setPlacedLabels}
          />
        </Suspense>
      ) : null}

      {catalogueOpen ? (
        <CataloguePanel
          world={world}
          query={catalogueQuery}
          onQuery={setCatalogueQuery}
          formatMoney={formatMoney}
          onPick={openCatalogueEntry}
          onClose={() => {
            setCatalogueOpen(false);
            setCatalogueQuery('');
          }}
        />
      ) : null}

      <div className={dockGroup ? 'tool-dock' : 'panel-host'} data-group={dockGroup ?? undefined}>
      {dockGroup && openPanel ? (
        <>
          <h2 className="dock-title">
            {t(`living.wheel.${dockGroup}`)}
            {/* Folded away, the tabs are gone, so the title says which one is open. */}
            {GROUPS[dockGroup].tabs.length > 1 ? <span className="dock-now">{t('living.tabs.open', { name: t(tabName(openPanel)) })}</span> : null}
          </h2>
          <GroupTabs group={dockGroup} openPanel={openPanel} hotkeyOf={hotkeyOf} onPick={openToolPanel} />
        </>
      ) : null}
      {supplyCard ? (
        <SupplyPanel
          view={supplyCard}
          checklist={utilityChecklist(world)}
          onNext={showNextLacking}
          onShowGap={(gap) => {
            // On a phone the card fills the screen, so it makes way for what it points at, and the hole is
            // shown low on the screen: the guide's card covers the middle.
            const phone = window.matchMedia?.('(max-width: 700px)').matches;
            if (phone) setSupplyView(null);
            setFlyTarget({ ...gap.tiles[Math.floor(gap.tiles.length / 2)], lift: phone ? -0.14 : undefined, side: phone ? undefined : placeSide() });
            setFocusSignal((value) => value + 1);
          }}
          formatMoney={formatMoney}
          sandbox={world.treasury === null}
          onClose={() => setSupplyView(null)}
          extra={builderWork(viewedBuilding?.id ?? viewedPlant?.id)}
          mood={viewedBuilding && supplyCard.kind === 'building' ? homeMood(world, viewedBuilding) : null}
          notes={viewedBuilding && supplyCard.kind === 'building' ? viewedBuilding.state === 'constructing' ? [siteNote(world, viewedBuilding.id, true)].filter((line) => line !== null) : fireNotes(world, viewedBuilding, besideStreets(world, nearFireStreets(world), viewedBuilding)) : []}
          plantCare={
            viewedPlant && viewedPlant.state !== 'constructing' ? (
              <>
              <PlantCare
                condition={conditionOf(viewedPlant)}
                daysLeft={daysToNext(world, viewedPlant)}
                use={workloadOf(world, viewedPlant.categoryId)}
                repairPrice={repairPrice(world, viewedPlant)}
                all={{ count: needRepair(world).length, price: repairAllPrice(world) }}
                auto={world.wear.auto}
                options={replaceOptions(world, viewedPlant, { mode: world.meta.mode, residents: gateResidents(world), money: world.treasury, day: clock.day })}
                unit={(output) => t(`supply.unit.${viewedPlant.categoryId}`, { n: output })}
                formatMoney={formatMoney}
                sandbox={world.treasury === null}
                onRepair={() => repairPlants([viewedPlant])}
                onRepairAll={() => repairPlants(needRepair(world))}
                onAuto={() => {
                  world.wear = { ...world.wear, auto: !world.wear.auto, offered: true };
                  setRevision((value) => value + 1);
                }}
                onReplace={(option) => replacePlant(viewedPlant, option)}
              />
              {plantIdea(viewedPlant)}
              </>
            ) : null
          }
          onShowPlant={showPlant}
          weather={supplyCard.kind === 'checklist' ? powerWeatherLine : null}
          onShowSmoke={(source) => showPlace({ x: Math.floor(source.x), z: Math.floor(source.z), tiles: source.tiles })}
          onBuild={(kind) => {
            setSupplyView(null);
            setUtilityCategory(kind);
            setArmedTool(null);
            unfoldPanel('utilities');
            setOpenPanel('utilities');
          }}
          onShow={(kind) => {
            setSupplyView(null);
            setArmedTool(null);
            setLayerId(kind);
            setOpenPanel('layers');
          }}
        />
      ) : inspection ? (
        <InspectorPanel
          inspection={inspection}
          landValue={inspectionLandValue}
          landBand={inspectionLandBand}
          sandbox={world.meta.mode === 'sandbox'}
          formatMoney={formatMoney}
          extra={<>{serviceIdea(world.serviceById(inspection.id))}{builderWork(inspection.id)}</>}
          onEquip={equipInspected}
          onSwitch={() => switchPlacedService(inspection.id)}
          reasons={inspectedReasons}
          onFix={fixService}
          onClosePark={() => closePark(inspection.id)}
          onClose={() => setInspectId(null)}
        />
      ) : infoCard ? (
        <InfoCard
          target={infoCard}
          onClose={() => setInfoTile(null)}
          extra={infoCard.kind === 'landmark' ? builderWork(infoCard.id) : null}
          action={
            infoCard.kind === 'ruin' && infoTile && ruinAt(world, infoTile)
              ? {
                  label: t('info.ruin.rebuild', { price: formatMoney(ruinRebuildCost(world, ruinAt(world, infoTile)!.ruin)) }),
                  onClick: () => {
                    commitRebuildRuin(infoTile);
                    setInfoTile(null);
                  },
                }
              : infoCard.kind === 'statue'
                ? {
                    label: t('surprises.move'),
                    onClick: () => {
                      setInfoTile(null);
                      // The Yard panel holds the tool, as for every other yard piece.
                      // It opens folded this once: the map is what matters now.
                      const was = rememberedFold('yard');
                      rememberFold('yard', true);
                      window.setTimeout(() => rememberFold('yard', was), 300);
                      setOpenPanel('yard');
                      pickDecorCard(STATUE);
                    },
                  }
                : infoCard.kind === 'duck'
                  ? {
                      label: t('surprises.sendBack'),
                      onClick: () => {
                        const command = removeDecorCommand(world, infoCard.id);
                        setInfoTile(null);
                        if (!command) return;
                        busRef.current.execute(command);
                        afterHistory();
                        showToast(t('surprises.sentBack'));
                      },
                    }
                  : null
          }
        />
      ) : openPanel === 'decision' && world.decisions.open ? (
        <DecisionCard
          state={world.decisions}
          money={world.treasury}
          formatMoney={formatMoney}
          onAnswer={(option) => {
            if (!answerDecision(world, option)) return;
            setOpenPanel(null);
            showToast(t('decision.thanks'));
            setRevision((value) => value + 1);
          }}
          onShow={(place) => showPlace({ x: Math.floor(place.x), z: Math.floor(place.z) })}
          onPace={(pace) => {
            setDecisionPace(world, pace);
            if (pace === 'off') setOpenPanel(null);
            setRevision((value) => value + 1);
          }}
          onClose={() => setOpenPanel(null)}
        />
      ) : openPanel === 'builders' ? (
        <BuildersPanel
          world={world}
          onShow={(job) => showPlace({ x: Math.floor(job.x), z: Math.floor(job.z), tiles: bulldozeTarget(world, { x: Math.floor(job.x), z: Math.floor(job.z) }, clock.day)?.tiles })}
          onPlace={(tile) => showPlace({ ...tile, tiles: bulldozeTarget(world, tile, clock.day)?.tiles })}
          onFix={(fix) => fixWarning({ fix })}
          onResume={(id) => {
            pauseProject(world, id, false);
            setRevision((value) => value + 1);
          }}
          onUp={(job) => {
            moveUp(world, job.id);
            setRevision((value) => value + 1);
          }}
          onCancel={cancelJob}
          onSecond={(job, send) => {
            if (secondTeam(world, job.id, send)) setRevision((value) => value + 1);
          }}
          onRename={(id, name) => {
            const others = teamsOf(world).filter((team) => team.id !== id).map((team) => team.name ?? t(teamNameKey(team)));
            const done = renameTeam(world, id, name, others);
            if (done) setRevision((value) => value + 1);
            return done;
          }}
          onDress={(id, outfit) => {
            if (dressTeam(world, id, outfit)) setRevision((value) => value + 1);
          }}
          onCareful={(careful) => {
            world.builders.careful = careful;
            setRevision((value) => value + 1);
          }}
          onSwitch={(on) => {
            setBuilders(world, on);
            afterHistory();
          }}
          onYard={() => {
            setServiceTab('builders');
            setArmedTool(null);
            unfoldPanel('services');
            setOpenPanel('services');
          }}
          onClose={() => setOpenPanel(null)}
        />
      ) : openPanel === 'story' ? (
        textsReady ? (
          <Suspense fallback={null}>{storyPanel()}</Suspense>
        ) : null
      ) : openPanel?.startsWith('all-') && dockGroup ? (
        textsReady ? (
          <Suspense fallback={null}>
            <AllCards
              group={dockGroup}
              demand={demand}
              residents={world.population}
              unlocked={progressionOf(world).unlocked}
              sandbox={world.treasury === null}
              formatMoney={formatMoney}
              onPick={pickAnyCard}
              onTab={(id) => {
                if (dockGroup === 'services') chooseService(id as ServiceId);
                else chooseUtilityCategory(id as UtilityCategoryId);
                setOpenPanel(dockGroup === 'services' ? 'services' : 'utilities');
              }}
              onClose={() => setOpenPanel(null)}
            />
          </Suspense>
        ) : null
      ) : openPanel === 'feed' ? (
        <FeedPanel
          cards={feedCards}
          log={warningLog}
          hour={demandHour}
          paused={clock.speed === 0 || paused}
          pace={world.decisions.pace}
          onPace={(pace) => {
            setDecisionPace(world, pace);
            setRevision((value) => value + 1);
          }}
          onShowWarning={showWarning}
          onFixWarning={fixWarning}
          placeStep={placeStep}
          voices={latestVoices(world)}
          onShowVoice={(voice) => showPlace(voice.focus)}
          onRaiseApproval={() => {
            setOpenPanel(null);
            setSupplyView(null);
            setInspectId(null);
            setInfoTile(null);
            setApprovalStart('tips');
            setApprovalOpen(true);
          }}
          history={feedRows}
          verbosity={feedVerbosity}
          unread={bellUnread}
          formatMoney={formatMoney}
          onVerbosity={changeFeedVerbosity}
          onShow={showFeedPost}
          onClose={() => setOpenPanel(null)}
        />
      ) : openPanel === 'advisors' ? (
        <AdvisorsPanel
          rows={visibleAdvisors(world, feedVerbosity)}
          verbosity={feedVerbosity}
          formatMoney={formatMoney}
          onClose={() => setOpenPanel(null)}
        />
      ) : openPanel === 'calendar' ? (
        <CalendarPanel world={world} day={clock.day} onClose={() => setOpenPanel(null)} />
      ) : openPanel === 'quests' ? (
        <QuestsPanel report={questsReport(world, clock.day)} formatMoney={formatMoney} onClose={() => setOpenPanel(null)} />
      ) : openPanel === 'city' && cityView ? (
        <CityPanel
          tab={cityTab}
          onTab={setCityTab}
          album={<CatAlbum state={world.animals} farm={goatFarm(world) !== undefined} onName={(name) => { nameCat(world, name); setRevision((value) => value + 1); }} />}
          population={cityView.graphs.population}
          money={cityView.graphs.money}
          approval={cityView.graphs.approval}
          chronicle={cityView.report}
          formatMoney={formatMoney}
          formatNumber={(value) => numberFormatter.format(Math.round(value))}
          onClose={() => setOpenPanel(null)}
        />
      ) : openPanel === 'region' && regionView && industryView && managerView ? (
        <RegionPanel
          report={regionView}
          industry={industryView}
          mode={world.meta.mode}
          residents={world.population}
          manager={managerView}
          managerShortfall={managerShort}
          districts={world.districts.map((district) => ({ id: district.id, name: district.name }))}
          onHireManager={hireDistrictManager}
          onReturnManager={returnDistrictManager}
          formatMoney={formatMoney}
          onAccept={handleAcceptDeal}
          onDecline={handleDeclineDeal}
          onChipIn={handleChipIn}
          onDeclineProject={handleDeclineProject}
          onContract={handleContract}
          onClose={() => setOpenPanel(null)}
        />
      ) : openPanel === 'disasters' && disasterView ? (
        <DisasterPanel
          report={disasterView}
          pickedKind={disasterKind}
          mode={world.meta.mode}
          money={world.treasury}
          canRestore={restoreAvailable}
          hasSnapshot={Boolean(world.disasters?.restore)}
          formatMoney={formatMoney}
          onPick={pickDisaster}
          onToggleRandom={toggleRandomDisasters}
          onClear={handleClearRuins}
          onRepair={handleRepairStreets}
          onRebuild={armRebuildRuin}
          onRestore={handleRestoreCity}
          onClose={() => setOpenPanel(null)}
        />
      ) : openPanel === 'transport' && transitView ? (
        <TransportPanel
          key={transportTick}
          tab={transportTab}
          report={transitView}
          stops={transportStops}
          controls={controlCounts}
          response={serviceVehicleView}
          mode={world.meta.mode}
          residents={world.population}
          money={world.treasury}
          armedStop={armedTool === BUS_STOP_TOOL}
          armedControl={armedTool === TRAFFIC_CONTROL_TOOL}
          linePicking={linePicking}
          draft={lineDraft}
          draftReady={lineDraft.length >= 2}
          pickedStops={draftStopMap}
          formatMoney={formatMoney}
          onTab={setTransportTab}
          onPlaceStop={toggleStopTool}
          onNewLine={openNewLine}
          onFinishLine={finishLine}
          onCancelLine={cancelNewLine}
          onPlaceControl={toggleControlTool}
          onVehicles={stepLineVehicles}
          onFare={stepLineFare}
          onPause={pauseLine}
          onDelete={removeLine}
          onRemoveGoneStop={removeGoneStop}
          onClose={() => setOpenPanel(null)}
        />
      ) : openPanel === 'utilities' ? (
        <UtilityPanel
          category={utilityCategory}
          pickedCardId={utilityCardId}
          armed={armedTool === POWER_PLACE_TOOL}
          lineArmed={armedTool === POWER_LINE_TOOL}
          mode={world.meta.mode}
          residents={world.population}
          unlocked={progressionOf(world).unlocked}
          money={world.treasury}
          waitingForRoad={world.utilities.filter((record) => record.state === 'waitingRoad').length}
          liveLabel={preview?.result.utility ? previewText : preview?.result.line ? previewText : ''}
          liveAllowed={
            preview?.result.utility
              ? preview.result.allowed
              : preview?.result.line
                ? preview.result.allowed
                : null
          }
          formatMoney={formatMoney}
          onCategory={chooseUtilityCategory}
          onAll={() => setOpenPanel('all-supplies')}
          onPickCard={pickUtilityCard}
          onPickLine={pickLineTool}
          onShowWaiting={() => {
            const plant = world.utilities.find((record) => record.state === 'waitingRoad');
            if (plant) showPlant(plant);
          }}
          onClose={() => setOpenPanel(null)}
        />
      ) : openPanel === 'layers' ? (
        <LayersPanel
          open={layerId}
          view={layerViewOpen}
          labelsShown={showDistrictLabels}
          onToggleLabels={() => setShowDistrictLabels((value) => !value)}
          colorMode={colorMode}
          notes={layerId === 'health' ? healthNotes(world, clock.day) : []}
          onPick={pickLayer}
          onClose={() => {
            setOpenPanel(null);
            setLayerId(null);
          }}
          onBuild={() => {
            // Utilities layers open the utilities; the crime layer opens Services on police (P-6.4).
            const category = layerViewOpen?.def.buildCategory;
            unfoldPanel(category === 'services' || category === 'transport' ? category : 'utilities');
            if (category === 'services') {
              setServiceTab((layerViewOpen?.def.buildTab as ServiceId | undefined) ?? 'police');
              serviceCardRef.current = null;
              setServiceCardId(null);
              setArmedTool(null);
              setOpenPanel('services');
            } else if (category === 'transport') {
              setArmedTool(null);
              setControlCard(null);
              setOpenPanel('transport');
            } else {
              setOpenPanel('utilities');
            }
            setLayerId(null);
          }}
        />
      ) : openPanel === 'townsfolk' ? (
        <TownsfolkPanel
          report={people}
          commuteMinutes={cityCommuteMinutes(world)}
          demand={demand}
          chronicle={chronicleEntries(world)}
          tourism={tourismView ?? undefined}
          formatMoney={formatMoney}
          onClose={() => setOpenPanel(null)}
        />
      ) : openPanel === 'budget' ? (
        <BudgetPanel
          startTab={budgetTab}
          rates={world.economy.taxRates}
          income={collectTaxes(world).byZone}
          funding={world.economy.funding}
          costs={fundingCosts(world)}
          loans={loansReport(world)}
          policies={policiesReport(world, clock.day)}
          overview={budgetOverview(world)}
          lines={budgetLines(world)}
          onShowGroup={showBudgetGroup}
          history={recentDays(world)}
          months={budgetMonths(world)}
          failure={failureReport(world)}
          mode={world.meta.mode}
          money={world.treasury}
          formatMoney={formatMoney}
          onRate={changeTaxRate}
          onFunding={changeFunding}
          onTakeLoan={takeLoan}
          onPayOff={payOff}
          onTogglePolicy={changePolicy}
          onUseDecree={useDecreeToday}
          onSwitchToSandbox={switchToSandbox}
          onClose={() => setOpenPanel(null)}
        />
      ) : openPanel === 'roads' ? (
        <RoadPanel
          selected={roadTypeId}
          armed={armedTool === ROAD_TOOL}
          mode={world.meta.mode}
          residents={world.population}
          unlocked={progressionOf(world).unlocked}
          liveLabel={preview && (preview.result.road || preview.result.junction) ? previewText : ''}
          liveAllowed={preview && (preview.result.road || preview.result.junction) ? preview.result.allowed : null}
          roundaboutArmed={armedTool === ROUNDABOUT_TOOL}
          roundaboutCost={ROUNDABOUT_SIZES[0].cost}
          roundaboutLockedAt={
            isUnlocked(world, `roundabout:${ROUNDABOUT_SIZES[0].id}`, ROUNDABOUT_SIZES[0].unlockResidents)
              ? null
              : ROUNDABOUT_SIZES[0].unlockResidents
          }
          onPickRoundabout={pickRoundabout}
          shape={roadShape}
          onShapeSelect={changeRoadShape}
          profile={roadProfile}
          onProfile={chooseRoadProfile}
          levelOffset={levelOffset}
          onLevelStep={stepLevel}
          side={roadSide}
          onSide={cycleRoadSide}
          surface={roadSurface}
          onSurface={(id: string) => {
            setRoadSurface(id);
            refreshPreviewNow();
          }}
          formatMoney={formatMoney}
          onPick={pickRoadType}
          onClose={() => setOpenPanel(null)}
        />
      ) : openPanel === 'terrain' ? (
        <TerrainPanel
          armedTool={terrainArmed}
          brush={brush}
          mode={world.meta.mode}
          residents={world.population}
          unlocked={progressionOf(world).unlocked}
          elevation={elevation}
          liveLabel={preview?.result.terrain ? previewText : ''}
          liveAllowed={preview?.result.terrain ? preview.result.allowed : null}
          targetHeight={targetHeight}
          onArm={armTerrainTool}
          onBrush={changeBrush}
          onToggleElevation={() => setElevation((value) => !value)}
          onClearTarget={() => setTargetHeight(null)}
          onClose={() => setOpenPanel(null)}
        />
      ) : openPanel === 'districts' ? (
        <DistrictsPanel
          world={world}
          selectedId={districtId}
          brushSize={districtBrush}
          styleContext={districtStyleContext}
          armed={armedTool === DISTRICT_TOOL}
          liveLabel={
            preview?.result.district
              ? t('district.cells', { n: preview.result.district.cells })
              : ''
          }
          liveAllowed={preview?.result.district ? preview.result.allowed : null}
          formatMoney={formatMoney}
          onSelect={(id) => {
            setDistrictId(id);
            setArmedTool(DISTRICT_TOOL);
            refreshPreviewNow();
          }}
          onNew={makeDistrict}
          onRename={renameSelectedDistrict}
          onColor={pickDistrictColor}
          onStyle={pickDistrictStyle}
          onTax={shiftDistrictTax}
          onPolicy={flipDistrictPolicy}
          onPauseGrowth={holdDistrictGrowth}
          onHeritage={declareSelectedHeritage}
          onRevokeHeritage={revokeSelectedHeritage}
          onRebuild={rebuildDistrict}
          onDelete={removeDistrict}
          onBrush={setDistrictBrush}
          onArm={() => {
            setArmedTool(DISTRICT_TOOL);
            refreshPreviewNow();
          }}
          onClose={() => setOpenPanel(null)}
        />
      ) : openPanel === 'yard' ? (
        <YardPanel
          tab={decorTab}
          cardId={decorCardId}
          armed={armedTool === DECOR_TOOL}
          mode={world.meta.mode}
          money={world.treasury}
          count={world.decor.length}
          formatMoney={formatMoney}
          liveLabel={preview?.result.decor ? previewText : ''}
          liveAllowed={preview?.result.decor ? preview.result.allowed : null}
          onTab={(tabId) => {
            setDecorTab(tabId);
            const first = decorCardsInTab(tabId)[0];
            if (first) pickDecorCard(first.id);
          }}
          onPick={pickDecorCard}
          onClose={() => setOpenPanel(null)}
        />
      ) : openPanel === 'surfaces' ? (
        <SurfacesPanel
          materialId={surfaceMaterial}
          tool={surfaceTool}
          armed={armedTool === SURFACE_TOOL}
          mode={world.meta.mode}
          money={world.treasury}
          paintedCells={paintedSurfaceCells}
          formatMoney={formatMoney}
          liveLabel={preview?.result.surface ? previewText : ''}
          liveAllowed={preview?.result.surface ? preview.result.allowed : null}
          onMaterial={pickSurfaceMaterial}
          onTool={pickSurfaceTool}
          onClose={() => setOpenPanel(null)}
        />
      ) : openPanel === 'landmarks' ? (
        <LandmarksPanel
          cardId={landmarkCardId}
          armed={armedTool === LANDMARK_TOOL}
          mode={world.meta.mode}
          money={world.treasury}
          residents={gateResidents(world)}
          builtIds={world.landmarks.map((record) => record.cardId)}
          formatMoney={formatMoney}
          liveLabel={preview?.result.landmark ? previewText : ''}
          liveAllowed={preview?.result.landmark ? preview.result.allowed : null}
          projectNote={buildersOn(world) ? t('builders.project.needs', { teams: BUILDERS.project.teams, days: BUILDERS.project.days, n: BUILDERS.project.cityTeams }) : null}
          onPick={pickLandmarkCard}
          onClose={() => setOpenPanel(null)}
        />
      ) : openPanel === 'zones' ? (
        <ZonePanel
          picked={zonePick}
          brush={zoneBrush}
          lots={lotsSummary(world)}
          zoneArmed={armedTool === ZONE_TOOL}
          dezoneArmed={armedTool === DEZONE_TOOL}
          mode={world.meta.mode}
          residents={world.population}
          liveLabel={preview?.result.zone ? previewText : ''}
          liveAllowed={preview?.result.zone ? preview.result.allowed : null}
          officeWait={officeWaitText}
          needs={world.meta.mode === 'sandbox' ? [] : zoneNeeds(world, strokeNeed)}
          onPickType={pickZoneType}
          onPickDensity={pickZoneDensity}
          onPickBrush={pickZoneBrush}
          onPickDezone={pickDezone}
          onClose={() => setOpenPanel(null)}
        />
      ) : openPanel === 'services' || openPanel === 'parks' ? (
        <ServicesPanel
          serviceId={openPanel === 'parks' ? 'parks' : serviceTab}
          panelId={openPanel === 'parks' ? 'parks' : 'services'}
          pickedCardId={serviceCardId}
          armed={armedTool === SERVICE_PLACE_TOOL}
          mode={world.meta.mode}
          residents={world.population}
          unlocked={progressionOf(world).unlocked}
          money={world.treasury}
          report={serviceReport ?? cityCoverage(world)}
          schools={openPanel === 'services' && serviceTab === 'education' && serviceReport ? schoolLines(world, serviceReport) : []}
          records={world.services}
          notes={openPanel !== 'services' ? [] : serviceTab === 'health' ? healthNotes(world, clock.day) : serviceTab === 'police' ? crimeNotes(world) : []}
          liveLabel={preview?.result.service ? previewText : ''}
          liveAllowed={preview?.result.service ? preview.result.allowed : null}
          inspectArmed={armedTool === SERVICE_INSPECT_TOOL}
          formatMoney={formatMoney}
          onService={chooseService}
          onAll={openPanel === 'parks' ? undefined : () => setOpenPanel('all-services')}
          onPickCard={pickServiceCard}
          onSwitch={switchPlacedService}
          reasonsOf={(record) => serviceReasons(world, record, serviceReport?.byBuilding[record.id])}
          onFix={fixService}
          onInspect={openInspector}
          onInspectTool={toggleInspectTool}
          onFillArea={toggleParkArea}
          fillAreaArmed={armedTool === PARK_AREA_TOOL}
          onClose={() => setOpenPanel(null)}
        />
      ) : openPanel && cardsInCategory(openPanel).length > 0 ? (
        <PlacePanel
          categoryId={openPanel}
          pickedCardId={placePick.cardId}
          floors={placePick.floors}
          variant={placePick.variant}
          front={placePick.front}
          moving={moveStage !== 'off'}
          onMove={toggleMove}
          onFloors={stepPlaceFloors}
          onVariant={cyclePlaceVariant}
          onVariantPick={pickPlaceVariant}
          onRotateFront={rotatePlaceFront}
          armed={armedTool === PLACE_TOOL && placedCard(placePick.cardId)?.categoryId === openPanel}
          mode={world.meta.mode}
          residents={world.population}
          unlocked={progressionOf(world).unlocked}
          money={world.treasury}
          liveLabel={preview?.result.place ? placeLabel(preview.result) : ''}
          liveAllowed={preview?.result.place ? preview.result.allowed : null}
          formatMoney={formatMoney}
          earnings={world.treasury === null ? undefined : (typeId, people) => expectedEarnings(world, typeId, people)}
          onPickCard={pickPlaceCard}
          onClose={() => setOpenPanel(null)}
        />
      ) : openPanel ? (
        <ToolPanel
          categoryId={openPanel}
          armed={armedTool === openPanel}
          onArm={() => setArmedTool(openPanel)}
          onClose={() => setOpenPanel(null)}
        />
      ) : null}
      </div>

      {junctionOpen && popoverJunction && popoverPlan ? (
        <RoundaboutPopover
          junction={{
            nodeId: popoverJunction.id,
            arms: popoverJunction.arms,
            roundabout: popoverJunction.roundabout,
          }}
          plan={popoverPlan}
          sizeId={roundaboutPick.sizeId}
          islandId={roundaboutPick.islandId}
          mode={world.meta.mode}
          residents={world.population}
          formatMoney={formatMoney}
          x={junctionOpen.x}
          y={junctionOpen.y}
          onSize={(sizeId) => {
            setRoundaboutPick((current) => ({ ...current, sizeId }));
            refreshPreviewNow();
          }}
          onIsland={(islandId) => {
            setRoundaboutPick((current) => ({ ...current, islandId }));
            refreshPreviewNow();
          }}
          onConfirm={() => {
            if (commitRoundabout(junctionOpen.nodeId, roundaboutPick.sizeId, roundaboutPick.islandId)) {
              setJunctionOpen(null);
            }
          }}
          onClose={() => setJunctionOpen(null)}
        />
      ) : null}

      {controlCard ? (
        <JunctionControlCard
          arms={controlArmsView}
          controls={controlsOf(world).filter((row) => row.nodeId === controlCard.nodeId)}
          picked={controlType}
          prices={
            Object.fromEntries(
              (['signal', 'stop', 'giveWay', 'noLeftTurn'] as ControlType[]).map((control) => {
                const price = controlPrice(world, control);
                return [control, price > 0 ? formatMoney(price) : t('road.panel.freeShort')];
              }),
            ) as Record<ControlType, string>
          }
          x={controlCard.x}
          y={controlCard.y}
          onPick={(control) => {
            setControlType(control);
            refreshPreviewNow();
          }}
          onSet={applyControl}
          onClose={() => setControlCard(null)}
        />
      ) : null}

      {preview ? (
        <div
          ref={pillRef}
          className={
            noteShown
              ? 'preview-label bad'
              : preview.result.road?.noop
                ? 'preview-label neutral'
                : preview.result.allowed
                  ? 'preview-label ok'
                  : 'preview-label bad'
          }
          data-testid="preview-label"
          data-allowed={noteShown ? false : preview.result.allowed}
          data-neutral={!noteShown && Boolean(preview.result.road?.noop)}
          data-reason={noteShown ? 'msg.roads.tooShort' : (preview.result.reasonKey ?? '')}
          data-tile-count={preview.result.tiles.length}
          data-bad-count={preview.result.badTiles?.length ?? 0}
          style={{ left: preview.x + 18, top: preview.y + 18 }}
        >
          {previewText}
          {roadSketch ? (
            <RoadProfileSketch
              profile={roadSketch.profile ?? 'follow'}
              cutMeters={roadSketch.cutMeters}
              fillMeters={roadSketch.fillMeters}
              gradePercent={roadSketch.gradePercent}
            />
          ) : null}
        </div>
      ) : null}

      {elevation ? (
        <div className="elevation-badge" data-testid="elevation-badge">
          {t('terrain.elevationOn')}
        </div>
      ) : null}

      {confirmBox || confirmTarget || confirmRoad ? (
        <div className="confirm-bar" role="dialog" aria-label={t('msg.bulldoze.confirmTitle')} data-testid="bulldoze-confirm-bar">
          <span data-testid="bulldoze-question">
            {confirmRoad
              ? t('msg.bulldoze.confirmRoad')
              : confirmTarget
                ? t('msg.bulldoze.confirmTarget', { name: t(confirmTarget.nameKey) })
                : confirmBox && confirmBox.plan.targets.length > 0
                  ? boxQuestion(confirmBox.plan)
                  : t('msg.bulldoze.confirm', { count: confirmBox?.plan.roads.tileCount ?? 0 })}
            {world.treasury !== null && confirmRefund > 0
              ? ` · ${t('msg.bulldoze.confirmRefund', { amount: formatMoney(confirmRefund) })}`
              : ''}
          </span>
          {confirmBox && confirmBox.plan.targets.length > 0 && confirmBox.plan.roads.tileCount > 0 ? (
            <label className="confirm-roads">
              <input type="checkbox" checked={boxRoads} data-testid="bulldoze-with-roads" onChange={(event) => setBoxRoads(event.target.checked)} />
              {t('msg.bulldoze.withRoads', { n: confirmBox.plan.roads.tileCount })}
            </label>
          ) : null}
          <button type="button" className="primary" data-testid="bulldoze-confirm" onClick={confirmBulldoze}>
            {t('msg.bulldoze.confirmButton')}
          </button>
          <button type="button" data-testid="bulldoze-cancel" onClick={() => { setConfirmBox(null); setConfirmTarget(null); setConfirmRoad(null); }}>
            {t('common.cancel')}
          </button>
        </div>
      ) : null}

      {disasterAlert ? (
        <section
          className="disaster-alert"
          data-testid="disaster-alert"
          role="alert"
          data-kind={disasterAlert.kind}
        >
          <strong data-testid="disaster-alert-title">
            {t('disaster.alertTitle', { name: t(`disaster.kind.${disasterAlert.kind}`) })}
          </strong>
          <span data-testid="disaster-alert-body">{disasterAlert.text}</span>
          <div className="disaster-alert-actions">
            <button
              type="button"
              data-testid="disaster-alert-show"
              onClick={() => {
                setFlyTarget({ x: disasterAlert.x, z: disasterAlert.z });
                setFocusSignal((value) => value + 1);
              }}
            >
              {t('disaster.alertShow')}
            </button>
            <button type="button" data-testid="disaster-alert-pause" onClick={() => setPaused(true)}>
              {t('disaster.alertPause')}
            </button>
            <button type="button" data-testid="disaster-alert-dismiss" onClick={() => setDisasterAlert(null)}>
              {t('disaster.alertDismiss')}
            </button>
          </div>
        </section>
      ) : null}

      {devOpen ? (
        <DeveloperPanel
          mode={world.meta.mode}
          money={world.treasury}
          ruins={world.ruins.length}
          wrecked={disasterReport(world).wrecked}
          fires={world.fires.filter((fire) => !fire.out).length}
          spawned={devSpawn}
          formatMoney={formatMoney}
          onMoney={devMoney}
          onSkipDay={devSkipDay}
          onSpawn={devSpawnDisaster}
          onNextRandom={devNextRandom}
          onUnlock={devUnlock}
          onClose={() => setDevOpen(false)}
        />
      ) : null}

      <MessageStack paused={clock.speed === 0 || paused}>
        {(running) => (
          <>
          {toast ? (
            // A new key each time: the same answer twice comes in twice, so the player sees the second click was heard.
            <div key={`toast-${toastCount}`} className="toast" data-testid="toast" role="status">
              <span>{toast}</span>
              {toastFocus ? (
                <button
                  type="button"
                  className="toast-action"
                  data-testid="toast-show"
                  onClick={() => {
                    setFlyTarget(toastFocus);
                    setFocusSignal((value) => value + 1);
                    setToast(null);
                  }}
                >
                  {t('common.show')}
                </button>
              ) : null}
              <button type="button" className="toast-action toast-close" data-testid="toast-close" aria-label={t('common.close')} onClick={() => setToast(null)}>
                <span className="close-mark" aria-hidden="true" />
              </button>
              <ReadingTime id={`${toastCount}`} seconds={popupSeconds(toast)} running={running} onDone={() => setToast(null)} />
            </div>
          ) : null}
          {!toast && newsLine.length > 0 ? (
            <div className="toast" data-testid="toast" data-news={newsLine[0].key} role="status">
              <span>{say(t, newsSentence(newsLine[0]))}</span>
              {newsLine[0].spots.length > 0 ? (
                <button
                  type="button"
                  className="toast-action"
                  data-testid="toast-show"
                  onClick={() => {
                    const { spots } = newsLine[0];
                    setFlyTarget(spots[newsStep % spots.length]);
                    setFocusSignal((value) => value + 1);
                    if (spots.length === 1) nextNews();
                    else setNewsStep((value) => value + 1);
                  }}
                >
                  {newsLine[0].spots.length > 1 ? t('messages.showNext', { at: (newsStep % newsLine[0].spots.length) + 1, n: newsLine[0].spots.length }) : t('common.show')}
                </button>
              ) : null}
              <button type="button" className="toast-action toast-close" data-testid="toast-close" aria-label={t('common.close')} onClick={nextNews}>
                <span className="close-mark" aria-hidden="true" />
              </button>
              <ReadingTime id={`${newsLine[0].key}-${newsLine[0].count}`} seconds={popupSeconds(say(t, newsSentence(newsLine[0])))} running={running} onDone={nextNews} />
            </div>
          ) : null}
          {notBuilt ? (
            <div key={`refused-${notBuilt.count}`} className="toast toast-refused" data-testid="toast-refused" role="alert">
              <span>{notBuilt.text}</span>
              {notBuilt.tile ? (
                <button
                  type="button"
                  className="toast-action"
                  data-testid="toast-refused-show"
                  onClick={() => {
                    setFlyTarget(notBuilt.tile);
                    setFocusSignal((value) => value + 1);
                    setNotBuilt(null);
                  }}
                >
                  {t('common.show')}
                </button>
              ) : null}
              <button type="button" className="toast-action toast-close" aria-label={t('common.close')} onClick={() => setNotBuilt(null)}>
                <span className="close-mark" aria-hidden="true" />
              </button>
              <ReadingTime id={`refused-${notBuilt.count}`} seconds={popupSeconds(notBuilt.text)} running={running} onDone={() => setNotBuilt(null)} />
            </div>
          ) : null}
          {celebration ? (
            <section className="celebration-card" data-testid="celebration" role="dialog" aria-label={t('stage.celebrate.title')}>
              <div className="confetti" aria-hidden="true">
                {Array.from({ length: 12 }, (_, index) => (
                  <span key={index} style={{ left: `${8 + index * 7}%`, animationDelay: `${index * 0.12}s` }} />
                ))}
              </div>
              <h2 data-testid="celebration-title">
                {t('stage.celebrate.title')} {t(celebration.stage.nameKey)}
              </h2>
              <p data-testid="celebration-body">
                {t('stage.celebrate.body', { from: t(celebration.from.nameKey), stage: t(celebration.stage.nameKey) })}
              </p>
              <p className="zone-note">{t(celebration.stage.examplesKey)}</p>
              {celebration.unlocks.length > 0 ? (
                <ul className="celebration-unlocks" data-testid="celebration-unlocks">
                  {celebration.unlocks.map((key) => (
                    <li key={key}>{t(key)}</li>
                  ))}
                </ul>
              ) : null}
              <ReadingTime id={celebration.stage.nameKey} seconds={messages.newsCardSeconds} running={running} onDone={() => setCelebration(null)} />
              <button type="button" className="primary" data-testid="celebration-close" onClick={() => setCelebration(null)}>
                {t('common.close')}
              </button>
            </section>
          ) : null}
          {!celebration ? <BadgePopup queue={badgeQueue} running={running} onDismiss={(id) => setBadgeQueue((queue) => queue.filter((item) => item !== id))} /> : null}
          {nowOpen.length > 0 && !celebration ? (
            <NowOpenCard gates={nowOpen} onShow={showUnlocked} running={running} onClose={() => setNowOpen([])} />
          ) : null}

          {supplyNotice && !celebration && !photoMode && !exploreSession ? (
            <SupplyNotice
              meter={supplyNotice}
              running={running}
              onClose={() => setSupplyNotice(null)}
              onBuild={() => {
                setUtilityCategory(supplyNotice.kind);
                setArmedTool(null);
                setSupplyView(null);
                setSupplyNotice(null);
                unfoldPanel('utilities');
                setOpenPanel('utilities');
              }}
            />
          ) : null}

          {!celebration && !photoMode && !exploreSession
            ? onMap.shown.filter((warning) => !placedLabels.has(warning.id)).map((warning) => (
                <WarningNotice
                  key={warning.id}
                  warning={warning}
                  step={placeStep[warning.id]}
                  onShow={() => showWarning(warning)}
                  onFix={() => fixWarning(warning)}
                  onClose={() => closeWarning(warning)}
                />
              ))
            : null}
          {!celebration && !photoMode && !exploreSession && onMap.more > 0 ? (
            <button type="button" className="toast-action more-warnings" data-testid="more-warnings" onClick={openFeed}>
              {t('messages.more', { n: onMap.more })}
            </button>
          ) : null}
          </>
        )}
      </MessageStack>

      {demandOpen && !photoMode && !exploreSession ? (
        <DemandCard type={demandOpen} now={demand} goal={demandFrom(world, world.meta.mode)} reasons={demandReasons(world, demandOpen)} onClose={() => setDemandOpen(null)} />
      ) : null}

      {tucked && armedTool ? (
        <HandStrip
          text={previewText}
          allowed={preview?.result.allowed ?? null}
          onOptions={() => setTucked(false)}
          onDone={() => {
            setArmedTool(null);
            setOpenPanel(null);
          }}
        />
      ) : null}

      {world.ending ? (
        <TakeoverScreen
          ending={world.ending}
          cityName={world.meta.cityName}
          onMainMenu={onExitToTitle}
          onSandbox={() => {
            world.ending = null;
            world.lowApprovalMonths = 0;
            switchToSandbox();
            setPaused(false);
            setRevision((value) => value + 1);
          }}
        />
      ) : null}

      {testPlay ? (
        <div className="test-play-bar" role="status" data-testid="test-play-bar">
          <span>{t('editor.testPlayBar')}</span>
          <button
            type="button"
            className="primary"
            data-testid="test-play-back"
            onClick={() => {
              finishStroke();
              onExitToTitle();
            }}
          >
            {t('editor.testPlayBack')}
          </button>
        </div>
      ) : null}

      {citySave.readOnly ? (
        <p className="read-only-banner" role="status" data-testid="read-only-banner">
          {t('msg.save.readOnlyBanner')}
        </p>
      ) : null}

      {citySave.lastSavedAt && !citySave.dirty ? (
        <span className="save-chip" data-testid="save-chip">
          {t('msg.savedJustNow')}
        </span>
      ) : null}

      {paused ? (
        <PauseMenu
          onResume={() => setPaused(false)}
          onSave={performSave}
          onLoad={onOpenAlbum}
          onProfile={() => {
            setPaused(false);
            setProfileOpen(true);
          }}
          onSettings={() => setSettingsOpen(true)}
          onMainMenu={requestExit}
          onNewCity={requestNewCity}
          onMakeMap={onMakeMap}
          saving={citySave.saving}
        />
      ) : null}

      {profileOpen ? <ProfileScreen profile={profile} onClose={() => setProfileOpen(false)} /> : null}


      {unsavedPrompt ? (
        <div className="overlay" role="dialog" aria-modal="true" data-testid="unsaved-prompt">
          <div className="modal">
            <h2>{t(unsavedTarget === 'new' ? 'msg.save.newCityPrompt' : 'msg.save.exitPrompt')}</h2>
            <p>{t(unsavedTarget === 'new' ? 'msg.save.newCityHint' : 'msg.save.exitHint')}</p>
            <div className="menu-row">
              <button type="button" onClick={() => setUnsavedPrompt(false)} data-testid="unsaved-cancel">
                {t('common.cancel')}
              </button>
              <button
                type="button"
                data-testid="unsaved-discard"
                onClick={() => {
                  setUnsavedPrompt(false);
                  if (unsavedTarget === 'new') onNewCity();
                  else onExitToTitle();
                }}
              >
                {t('msg.save.dontSave')}
              </button>
              <button
                type="button"
                className="primary"
                data-testid="unsaved-save"
                onClick={() => {
                  setUnsavedPrompt(false);
                  void saveNowRef.current().then(() => {
                    if (unsavedTarget === 'new') onNewCity();
                    else onExitToTitle();
                  });
                }}
              >
                {t('common.save')}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {tourOpen && textsReady ? (
        <Suspense fallback={null}>
          <QuickTour onEnd={endTour} />
        </Suspense>
      ) : null}
      {settingsOpen ? (
        <SettingsModal
          language={language}
          onLanguage={onLanguage}
          uiScale={uiScale}
          onUiScale={onUiScale}
          graphics={graphics}
          onGraphics={onGraphics}
          audio={audioVolumes}
          onAudio={onAudio}
          colorMode={colorMode}
          onColorMode={onColorMode}
          keymap={keymap}
          onKeymap={onKeymap}
          reducedMotion={reducedMotion}
          onReducedMotion={onReducedMotion}
          showFps={showFps}
          onShowFps={onShowFps}
          autoDropFps={autoDropFps}
          onAutoDropFps={onAutoDropFps}
          slowForWarnings={slowForWarnings}
          onSlowForWarnings={onSlowForWarnings}
          smokeHaze={smokeHaze}
          onSmokeHaze={onSmokeHaze}
          weatherEffects={!weather.cosmetic}
          onWeatherEffects={(on) => {
            setWeatherCosmetic(world, !on);
            syncWeather();
          }}
          tourismEnabled={tourismOn}
          onTourismEnabled={(on) => {
            setTourismEnabled(world, on);
            syncTourism();
          }}
          surprises={world.surprises.on}
          onSurprises={(on) => {
            world.surprises.on = on;
            setRevision((value) => value + 1);
          }}
          animals={world.animals.on}
          onAnimals={(on) => {
            world.animals.on = on;
            setRevision((value) => value + 1);
          }}
          onRestartTutorial={restartTutorialGuide}
          onTour={startTour}
          onClose={() => setSettingsOpen(false)}
        />
      ) : null}
    </div>
  );
}
