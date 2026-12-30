import { useCallback, useEffect, useRef, useState } from 'react';
import savesConfig from '../data/saves.json';
import type { ClockState } from '../engine/clock';
import type { TerrainWorld } from '../engine/world';
import { saveCity } from '../save/album';
import { captureSave } from '../save/worldState';
import { renderThumbnail } from '../save/thumbnail';
import { acquireCityLock, makeTabId, refreshCityLock, releaseCityLock } from '../save/tabLock';

export type SaveOutcome = 'saved' | 'readonly' | 'failed';

interface Options {
  world: TerrainWorld;
  clock: ClockState;
  cityId: string;
  /** Changes on every player action and simulation step; a change means the city is dirty. */
  revision: number;
  language?: string;
  /** Test play keeps nothing: no city lock, no autosave, no writes (map-editor.md §6). */
  persist?: boolean;
  /** Finishes a midnight that is still being worked out, so half a day is never saved. */
  beforeSave?: () => void;
}

/**
 * Autosave, manual save and the two-tab safety net (saves.md §2 and §4).
 *
 * The hook owns no city state: it reads the world the moment it writes, so a save is always the
 * city as it is now, never a copy from an earlier render.
 */
export function useCitySave({ world, clock, cityId, revision, language, persist = true, beforeSave }: Options) {
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [readOnly, setReadOnly] = useState(false);
  const savedSnapshot = useRef({ revision, day: clock.day });
  const tabId = useRef<string>(makeTabId());
  const worldRef = useRef(world);
  worldRef.current = world;
  const clockRef = useRef(clock);
  clockRef.current = clock;

  useEffect(() => {
    if (!persist) {
      setReadOnly(false);
      return undefined;
    }
    const id = tabId.current;
    const hasLock = acquireCityLock(cityId, id);
    setReadOnly(!hasLock);
    if (!hasLock) return undefined;
    const timer = window.setInterval(() => {
      if (!refreshCityLock(cityId, id)) setReadOnly(true);
    }, 5000);
    return () => {
      window.clearInterval(timer);
      releaseCityLock(cityId, id);
    };
  }, [cityId, persist]);

  useEffect(() => {
    const changed = revision !== savedSnapshot.current.revision || clock.day !== savedSnapshot.current.day;
    if (changed) setDirty(true);
  }, [revision, clock.day]);

  const saveNow = useCallback(
    async (): Promise<SaveOutcome> => {
      if (!persist) return 'readonly';
      if (readOnly) return 'readonly';
      beforeSave?.();
      setSaving(true);
      try {
        const now = new Date().toISOString();
        const save = captureSave(worldRef.current, clockRef.current, { id: cityId, now, language });
        const thumbnail = renderThumbnail(worldRef.current);
        await saveCity(cityId, save, thumbnail, now);
        savedSnapshot.current = { revision, day: clockRef.current.day };
        setDirty(false);
        setLastSavedAt(now);
        return 'saved';
      } catch {
        return 'failed';
      } finally {
        setSaving(false);
      }
    },
    [beforeSave, cityId, language, persist, readOnly, revision],
  );

  const saveRef = useRef(saveNow);
  saveRef.current = saveNow;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  // Autosave every `saves.autosaveMinutes` real minutes, and when the tab is closed or hidden.
  useEffect(() => {
    if (!persist || readOnly) return undefined;
    const period = Math.max(10, savesConfig.autosaveMinutes * 60) * 1000;
    const timer = window.setInterval(() => {
      if (dirtyRef.current) void saveRef.current();
    }, period);
    const onHide = () => {
      if (dirtyRef.current) void saveRef.current();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') onHide();
    };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [persist, readOnly]);

  const markSaved = useCallback(() => {
    savedSnapshot.current = { revision, day: clockRef.current.day };
    setDirty(false);
  }, [revision]);

  return { dirty, saving, lastSavedAt, readOnly, saveNow, markSaved };
}
