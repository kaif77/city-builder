import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import balance from '../data/balance.json';
import categories from '../data/categories.json';
import { CommandBus, MAX_UNDO_STEPS, type Command } from '../engine/commands';
import {
  advanceClock,
  createClock,
  formatClock,
  setSpeed,
  shouldClockRun,
  type ClockState,
  type Speed,
} from '../engine/clock';
import { DemoWorld, type BuildingSnapshot } from '../engine/demoWorld';
import { previewForTool, type PreviewResult, type TileCoord } from '../engine/preview';
import { CityScene } from '../render/CityScene';
import { actionForEvent, bindingForAction, resolveEscape } from './hotkeys';
import { PauseMenu } from './PauseMenu';
import { SettingsModal } from './SettingsModal';
import { ToolPanel } from './ToolPanel';
import type { Language } from '../i18n';

interface Props {
  language: Language;
  onLanguage: (language: Language) => void;
  onExitToTitle: () => void;
}

const CATEGORIES = categories as Array<{ id: string; labelKey: string; hotkey: string | null }>;
const ACTION_TO_CATEGORY = new Map(
  CATEGORIES.filter((category) => category.hotkey).map((category) => [category.hotkey as string, category.id]),
);

const SPEED_BY_ACTION: Record<string, Speed> = {
  'speed.x1': 1,
  'speed.x2': 2,
  'speed.x4': 4,
};

export function GameScreen({ language, onLanguage, onExitToTitle }: Props) {
  const { t, i18n } = useTranslation();
  const worldRef = useRef<DemoWorld>(new DemoWorld(24));
  const busRef = useRef<CommandBus>(new CommandBus(MAX_UNDO_STEPS));
  const [clock, setClock] = useState<ClockState>(() => createClock());
  const [armedTool, setArmedTool] = useState<string | null>(null);
  const [openPanel, setOpenPanel] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  const [history, setHistory] = useState(0);
  const [preview, setPreview] = useState<{ result: PreviewResult; x: number; y: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const settingsRef = useRef(settingsOpen);
  settingsRef.current = settingsOpen;

  const moneyFormatter = useMemo(
    () => new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 0 }),
    [i18n.language],
  );
  const canUndo = useMemo(() => history >= 0 && busRef.current.canUndo(), [history]);
  const canRedo = useMemo(() => history >= 0 && busRef.current.canRedo(), [history]);

  const showToast = useCallback((text: string) => setToast(text), []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), balance.errorBoundary.toastMs);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const lastTick = useRef(performance.now());
  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = performance.now();
      const delta = Math.min(1, (now - lastTick.current) / 1000);
      lastTick.current = now;
      if (!shouldClockRun(pausedRef.current, settingsRef.current, balance.time.pauseInMenus)) return;
      setClock((current) => advanceClock(current, delta));
    }, 250);
    return () => window.clearInterval(timer);
  }, []);

  const handleUndo = useCallback(() => {
    const result = busRef.current.undo();
    setHistory((value) => value + 1);
    setRevision((value) => value + 1);
    showToast(result.ok ? t('toast.undo') : t(result.reasonKey));
  }, [showToast, t]);

  const handleRedo = useCallback(() => {
    const result = busRef.current.redo();
    setHistory((value) => value + 1);
    setRevision((value) => value + 1);
    showToast(result.ok ? t('toast.redo') : t(result.reasonKey));
  }, [showToast, t]);

  const handleTileClick = useCallback(
    (tile: TileCoord) => {
      if (!armedTool) return;
      const current = worldRef.current;
      const result = previewForTool(armedTool, tile, current);
      if (!result.allowed) {
        if (result.reasonKey) showToast(String(t(result.reasonKey, result.reasonVars)));
        return;
      }
      if (armedTool !== 'bulldoze') {
        showToast(t('msg.toolNotReady'));
        return;
      }
      const target = current.tile(tile.x, tile.z);
      if (!target?.buildingId || !target.nameKey) return;
      const snapshot: BuildingSnapshot = {
        buildingId: target.buildingId,
        nameKey: target.nameKey,
        protected: target.protected ?? false,
        builtByPlayer: target.builtByPlayer ?? false,
        height: target.height ?? 1,
        color: target.color ?? 0xcccccc,
      };
      const { x, z } = tile;
      const command: Command = {
        labelKey: 'cmd.bulldoze',
        moneyDelta: 0,
        do: () => {
          current.removeBuilding(x, z);
          setRevision((value) => value + 1);
        },
        undo: () => {
          current.setBuilding(x, z, snapshot);
          setRevision((value) => value + 1);
        },
        canUndo: () =>
          current.tile(x, z)?.buildingId
            ? { ok: false, reasonKey: 'msg.undo.blockedByLater' }
            : { ok: true },
      };
      busRef.current.execute(command);
      setHistory((value) => value + 1);
      setRevision((value) => value + 1);
    },
    [armedTool, showToast, t],
  );

  const chooseCategory = useCallback((id: string) => {
    setOpenPanel((previous) => (previous === id ? null : id));
    if (id === 'bulldoze') setArmedTool('bulldoze');
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      const action = actionForEvent(event);
      if (!action) return;

      if (action === 'system.cancel') {
        event.preventDefault();
        const next = resolveEscape({ armedTool, openPanel, paused });
        setArmedTool(next.armedTool);
        setOpenPanel(next.openPanel);
        setPaused(next.paused);
        return;
      }
      if (action === 'system.pause') {
        event.preventDefault();
        setPaused((value) => !value);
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
      const speed = SPEED_BY_ACTION[action];
      if (speed) {
        event.preventDefault();
        setClock((current) => setSpeed(current, speed));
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
  }, [armedTool, openPanel, paused, handleUndo, handleRedo, chooseCategory]);

  const resetCity = useCallback(() => {
    worldRef.current = new DemoWorld(24);
    busRef.current.clear();
    setClock(createClock());
    setArmedTool(null);
    setOpenPanel(null);
    setPaused(false);
    setSettingsOpen(false);
    setPreview(null);
    setRevision((value) => value + 1);
    setHistory((value) => value + 1);
  }, []);

  const handlePreview = useCallback((result: PreviewResult | null, x: number, y: number) => {
    setPreview(result ? { result, x, y } : null);
  }, []);

  const reasonVars = preview?.result.reasonVars ? { ...preview.result.reasonVars } : undefined;
  if (reasonVars && typeof reasonVars.name === 'string' && reasonVars.name) {
    reasonVars.name = t(reasonVars.name);
  }
  const previewText = preview
    ? preview.result.allowed
      ? t('preview.allowed')
      : String(t(preview.result.reasonKey ?? 'preview.blocked', reasonVars))
    : '';

  const speedButtons: Array<{ speed: Speed; key: string; testId: string }> = [
    { speed: 0, key: 'speed.pause', testId: 'speed-pause' },
    { speed: 1, key: 'speed.x1', testId: 'speed-1' },
    { speed: 2, key: 'speed.x2', testId: 'speed-2' },
    { speed: 4, key: 'speed.x4', testId: 'speed-4' },
  ];

  return (
    <div className="game-root" data-testid="game-screen">
      <CityScene
        world={worldRef.current}
        revision={revision}
        armedTool={armedTool}
        clock={clock}
        onPreview={handlePreview}
        onTileClick={handleTileClick}
        onCancel={() => setArmedTool(null)}
      />

      <header className="topbar">
        <div className="city-card">
          <strong>{t('hud.cityName')}</strong>
          <span data-testid="day">{t('hud.day', { day: clock.day })}</span>
        </div>
        <div className="stat" data-testid="population">
          <span className="stat-label">{t('hud.population')}</span>
          <span className="stat-value">{moneyFormatter.format(0)}</span>
        </div>
        <div className="stat" data-testid="money">
          <span className="stat-label">{t('hud.money')}</span>
          <span className="stat-value">
            {moneyFormatter.format(balance.startMoney.classic)} {balance.game.currencySymbol}
          </span>
        </div>
        <div className="stat" data-testid="approval">
          <span className="stat-label">{t('hud.approval')}</span>
          <span className="stat-value">100%</span>
        </div>
        <div className="clock" data-testid="clock">
          {formatClock(clock)}
        </div>
        <div className="speed-group" role="group" aria-label={t('hud.play')}>
          {speedButtons.map((button) => (
            <button
              key={button.key}
              type="button"
              className={clock.speed === button.speed ? 'speed active' : 'speed'}
              aria-pressed={clock.speed === button.speed}
              data-testid={button.testId}
              onClick={() => setClock((current) => setSpeed(current, button.speed))}
            >
              {t(button.key)}
            </button>
          ))}
        </div>
        <div className="history-group">
          <button type="button" disabled={!canUndo} onClick={handleUndo} data-testid="undo" title={t('hud.undo')}>
            {t('hud.undo')}
          </button>
          <button type="button" disabled={!canRedo} onClick={handleRedo} data-testid="redo" title={t('hud.redo')}>
            {t('hud.redo')}
          </button>
        </div>
      </header>

      <nav className="bottom-bar" aria-label={t('common.more')}>
        {CATEGORIES.map((category) => (
          <button
            key={category.id}
            type="button"
            className={openPanel === category.id ? 'category active' : 'category'}
            data-category={category.id}
            onClick={() => chooseCategory(category.id)}
          >
            <span className="category-label">{t(category.labelKey)}</span>
            {category.hotkey ? <kbd>{bindingForAction(category.hotkey)}</kbd> : null}
          </button>
        ))}
      </nav>

      {openPanel ? (
        <ToolPanel
          categoryId={openPanel}
          armed={armedTool === openPanel}
          onArm={() => setArmedTool(openPanel)}
          onClose={() => setOpenPanel(null)}
          onOpenPanel={(id) => setOpenPanel(id)}
        />
      ) : null}

      {preview ? (
        <div
          className={preview.result.allowed ? 'preview-label ok' : 'preview-label bad'}
          data-testid="preview-label"
          data-allowed={preview.result.allowed}
          style={{ left: preview.x + 18, top: preview.y + 18 }}
        >
          {previewText}
        </div>
      ) : null}

      {toast ? (
        <div className="toast" data-testid="toast" role="status">
          {toast}
        </div>
      ) : null}

      {paused ? (
        <PauseMenu
          onResume={() => setPaused(false)}
          onSave={() => showToast(t('msg.saved'))}
          onSettings={() => setSettingsOpen(true)}
          onMainMenu={onExitToTitle}
          onNewCity={resetCity}
        />
      ) : null}

      {settingsOpen ? (
        <SettingsModal
          language={language}
          onLanguage={onLanguage}
          onClose={() => setSettingsOpen(false)}
        />
      ) : null}
    </div>
  );
}
