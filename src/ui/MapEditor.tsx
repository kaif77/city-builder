import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CommandBus } from '../engine/commands';
import {
  MAP_EDITOR,
  MAP_SIZES,
  MAP_START_MONEY,
  MapHistory,
  checklist,
  clampStartMoney,
  createBlankMap,
  edgeCells,
  groundCells,
  groundPalette,
  mapRefusal,
  paintGround,
  resizeMap,
  startIsBuildable,
  toggleEdge,
  type CustomMap,
  type MapEdgeKind,
  type MapSide,
} from '../engine/mapEditor';
import { mapWorldInit } from '../engine/mapWorld';
import { TerrainEditor } from '../engine/terrainEditor';
import { BRUSH_SIZES, TERRAIN_TOOLS, brushKeyForTool } from '../engine/terrainTools';
import { TerrainWorld } from '../engine/world';
import { exportMapFile, importMapFile, mapFileName } from '../save/mapFile';
import { addImportedMap, discardDraft, loadDraft, saveDraft, saveMap, type MapDraft } from '../save/mapLibrary';
import { EditorScene, type EditorCell } from './EditorScene';
import { downloadText } from './downloadFile';
import { renderThumbnail } from './mapThumbnail';

/**
 * The map editor screen (`map-editor.md` §2, §5, §6).
 *
 * A calm drawing tool, not a game: the Phase 1 terrain tools free and unlocked, the Ground palette
 * naming each resource, Edges and Start with the game's green/red preview, the checklist, the Details
 * card and the top bar. The map object is edited in place and drawn by a world that aliases its
 * arrays, so a stroke writes the map and the checklist reads it in the same breath.
 */

interface Props {
  /** A map to open (a library map, or a test); a blank map otherwise. */
  initialMap?: CustomMap;
  onBack: () => void;
  /** Play the map as it stands, without saving it first (map-editor.md §6). */
  onTestPlay?: (map: CustomMap) => void;
}

const GLYPH: Record<string, string> = {
  raise: '▲',
  lower: '▼',
  level: '▬',
  smooth: '≈',
  slope: '◢',
  'flat-lot': '▭',
  pond: '◍',
  lake: '◉',
  canal: '║',
  'fill-water': '◌',
  beach: '◠',
  hill: '⌒',
  mountain: '⋀',
  erosion: '∴',
};

const GROUPS: Array<'land' | 'water' | 'landforms'> = ['land', 'water', 'landforms'];

function borderSide(cell: EditorCell, size: number): MapSide | null {
  if (cell.z === 0) return 'n';
  if (cell.z === size - 1) return 's';
  if (cell.x === 0) return 'w';
  if (cell.x === size - 1) return 'e';
  return null;
}

/** One dialog at a time, so Esc can never close the wrong one and no two can be open together (§5). */
type EditorDialog =
  | { kind: 'details' }
  | { kind: 'draft'; draft: MapDraft }
  | { kind: 'resize'; size: number }
  | { kind: 'leave' };

export function MapEditor({ initialMap, onBack, onTestPlay }: Props) {
  const { t } = useTranslation();
  const mapRef = useRef<CustomMap>(initialMap ?? createBlankMap());
  const map = mapRef.current;
  const [, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  const [world, setWorld] = useState<TerrainWorld>(() => new TerrainWorld(mapWorldInit(mapRef.current)));
  const editor = useMemo(() => new TerrainEditor(world, new CommandBus()), [world]);
  const historyRef = useRef<MapHistory | null>(null);
  if (!historyRef.current) historyRef.current = new MapHistory(map);

  const [tool, setTool] = useState<string>('raise');
  const [brushKey, setBrushKey] = useState<string>('M');
  const [strength, setStrength] = useState(50);
  const [soft, setSoft] = useState(true);
  const [groundIndex, setGroundIndex] = useState(() => groundPalette().find((row) => row.typeId === 'farmland')?.index ?? 0);
  const [edgeKind, setEdgeKind] = useState<MapEdgeKind>('road');
  const [cursor, setCursor] = useState<EditorCell | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [dialog, setDialog] = useState<EditorDialog | null>(null);
  const draft = dialog?.kind === 'draft' ? dialog.draft : null;
  const detailsOpen = dialog?.kind === 'details';
  const resizeTo = dialog?.kind === 'resize' ? dialog.size : null;
  const leaveOpen = dialog?.kind === 'leave';
  const [savedAt, setSavedAt] = useState<string | null>(null);
  /** The money field's own text: free while typing, clamped when the field is left (§3). */
  const [moneyText, setMoneyText] = useState(() => (map.startMoney === null ? '' : String(map.startMoney)));
  const [sceneKey, setSceneKey] = useState(0);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const dirtyRef = useRef(false);
  const holdingRef = useRef(false);
  const cursorRef = useRef<EditorCell | null>(null);
  cursorRef.current = cursor;

  const palette = useMemo(() => groundPalette(), []);
  const rows = checklist(map);
  const ready = rows.every((row) => row.ok);

  const flash = useCallback((key: string) => {
    setToast(key);
    window.setTimeout(() => setToast((current) => (current === key ? null : current)), 2600);
  }, []);

  const markDirty = useCallback(() => {
    dirtyRef.current = true;
    // Editing again means "Saved just now" is no longer true.
    setSavedAt(null);
  }, []);

  // The draft of unfinished work: offered on the next visit, written every minute (§2.11, §15).
  useEffect(() => {
    if (initialMap) return;
    let alive = true;
    loadDraft()
      .then((found) => {
        if (alive && found) setDialog({ kind: 'draft', draft: found });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [initialMap]);

  useEffect(() => {
    // A draft belongs to a new map. Editing a saved library map must not leave a draft that would be
    // offered back when the player opens the editor for something else (§15).
    if (initialMap) return;
    const timer = window.setInterval(() => {
      if (dirtyRef.current && !holdingRef.current) void saveDraft(mapRef.current);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [initialMap]);

  const acceptDraft = useCallback(() => {
    if (!draft) return;
    mapRef.current = draft.map;
    historyRef.current = new MapHistory(draft.map);
    setWorld(new TerrainWorld(mapWorldInit(draft.map)));
    setSceneKey((key) => key + 1);
    setMoneyText(draft.map.startMoney === null ? '' : String(draft.map.startMoney));
    dirtyRef.current = true;
    setDialog(null);
    refresh();
  }, [draft, refresh]);

  const rejectDraft = useCallback(() => {
    void discardDraft();
    setDialog(null);
  }, []);

  // ---- The map's four conditions and the two markers ---------------------
  const toggleLink = useCallback(
    (cell: EditorCell) => {
      const side = borderSide(cell, map.size);
      if (!side) {
        setMessage('editor.edgeBorder');
        return;
      }
      const along = side === 'n' || side === 's' ? cell.x : cell.z;
      const history = historyRef.current as MapHistory;
      history.begin();
      history.noteEdges();
      const next = toggleEdge(map, side, along, edgeKind);
      map.edges = next.edges;
      map.updatedAt = next.updatedAt;
      history.commit();
      markDirty();
      refresh();
    },
    [map, edgeKind, markDirty, refresh],
  );

  const moveStart = useCallback(
    (cell: EditorCell) => {
      if (!startIsBuildable(map, cell)) {
        setMessage('msg.editor.needsStart');
        return;
      }
      const history = historyRef.current as MapHistory;
      history.begin();
      history.noteStart();
      map.start = { x: cell.x, z: cell.z };
      history.commit();
      markDirty();
      refresh();
    },
    [map, markDirty, refresh],
  );

  const paintAt = useCallback(
    (cell: EditorCell) => {
      const history = historyRef.current as MapHistory;
      history.begin();
      const cells = groundCells(cell, brushKey, soft);
      for (const target of cells) {
        if (target.x < 0 || target.z < 0 || target.x >= map.size || target.z >= map.size) continue;
        history.touchCell(target.z * map.size + target.x);
      }
      const painted = paintGround(map, cell, groundIndex, brushKey, soft);
      history.commit();
      if (painted > 0) {
        markDirty();
        refresh();
      }
    },
    [map, brushKey, soft, groundIndex, markDirty, refresh],
  );

  const onDown = useCallback(
    (cell: EditorCell) => {
      setMessage(null);
      if (tool === 'edge') {
        toggleLink(cell);
        return;
      }
      if (tool === 'start') {
        moveStart(cell);
        return;
      }
      if (tool === 'ground') {
        holdingRef.current = true;
        paintAt(cell);
        return;
      }
      const def = TERRAIN_TOOLS.find((entry) => entry.id === tool);
      if (!def) return;
      const result = editor.begin(def.id, cell, {
        brushKey: brushKeyForTool(def, brushKey),
        strength,
        soft,
        width: 1,
      });
      if (!result.ok && result.reasonKey) {
        setMessage(result.reasonKey);
        return;
      }
      holdingRef.current = true;
      refresh();
    },
    [tool, toggleLink, moveStart, paintAt, editor, brushKey, strength, soft, refresh],
  );

  const onTick = useCallback(
    (cell: EditorCell) => {
      if (!holdingRef.current) return;
      if (tool === 'ground') {
        paintAt(cell);
        return;
      }
      if (tool === 'edge' || tool === 'start') return;
      const result = editor.tick(cell, 0.09);
      if (result.reasonKey) setMessage(result.reasonKey);
      markDirty();
      refresh();
    },
    [tool, paintAt, editor, markDirty, refresh],
  );

  const onUp = useCallback(() => {
    if (!holdingRef.current) return;
    holdingRef.current = false;
    if (tool !== 'ground' && tool !== 'edge' && tool !== 'start') {
      editor.finish();
      const before = editor.strokeBefore;
      if (before.heights.size > 0 || before.types.size > 0 || before.water.size > 0) {
        const history = historyRef.current as MapHistory;
        history.record(before);
        markDirty();
      }
    }
    refresh();
  }, [tool, editor, markDirty, refresh]);

  const undo = useCallback(() => {
    const history = historyRef.current as MapHistory;
    if (!history.canUndo) return;
    holdingRef.current = false;
    history.undo();
    world.markAllDirty();
    markDirty();
    refresh();
  }, [world, markDirty, refresh]);

  const redo = useCallback(() => {
    const history = historyRef.current as MapHistory;
    if (!history.canRedo) return;
    history.redo();
    world.markAllDirty();
    markDirty();
    refresh();
  }, [world, markDirty, refresh]);

  const applyResize = useCallback(
    (size: number) => {
      const result = resizeMap(map, size);
      setDialog(null);
      if (!result.ok) {
        setMessage(result.reasonKey);
        return;
      }
      map.size = result.map.size;
      map.heights = result.map.heights;
      map.types = result.map.types;
      map.water = result.map.water;
      map.start = result.map.start;
      map.updatedAt = result.map.updatedAt;
      (historyRef.current as MapHistory).clear();
      setWorld(new TerrainWorld(mapWorldInit(map)));
      setSceneKey((key) => key + 1);
      markDirty();
      refresh();
    },
    [map, markDirty, refresh],
  );

  const changeSize = useCallback(
    (size: number) => {
      if (size === map.size) return;
      if (size < map.size) {
        setDialog({ kind: 'resize', size });
        return;
      }
      applyResize(size);
    },
    [map, applyResize],
  );

  const saveNow = useCallback(async () => {
    const refusal = mapRefusal(mapRef.current);
    if (refusal) {
      setMessage(refusal);
      return false;
    }
    // The card's picture is the map itself, drawn the way the wizard draws a map's look.
    const thumbnail = renderThumbnail(world, 256);
    const result = await saveMap(mapRef.current, thumbnail);
    if (!result.ok) {
      setMessage(result.reasonKey);
      return false;
    }
    dirtyRef.current = false;
    setSavedAt(new Date().toISOString());
    await discardDraft();
    flash('editor.saved');
    refresh();
    return true;
  }, [flash, refresh, world]);

  const testPlay = useCallback(() => {
    const refusal = mapRefusal(mapRef.current);
    if (refusal) {
      setMessage(refusal);
      return;
    }
    onTestPlay?.(mapRef.current);
  }, [onTestPlay]);

  const exportNow = useCallback(async () => {
    const refusal = mapRefusal(mapRef.current);
    if (refusal) {
      setMessage(refusal);
      return;
    }
    const text = await exportMapFile(mapRef.current);
    downloadText(text, mapFileName(mapRef.current.name));
    flash('editor.exported');
  }, [flash]);

  const importNow = useCallback(
    async (file: File) => {
      let text = '';
      try {
        text = await file.text();
      } catch {
        setMessage('msg.editor.badFile');
        return;
      }
      // The file's own size cap lives in `importMapFile`, so it is checked once, in one place.
      const read = await importMapFile(text);
      if (!read.ok) {
        setMessage(read.reasonKey);
        return;
      }
      const added = await addImportedMap(read.map, read.thumbnail ?? '');
      if (!added.ok) {
        setMessage(added.reasonKey);
        return;
      }
      flash('editor.imported');
    },
    [flash],
  );

  const leave = useCallback(() => {
    if (dirtyRef.current) setDialog({ kind: 'leave' });
    else onBack();
  }, [onBack]);

  // ---- Hotkeys (§5) ------------------------------------------------------
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = !!target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      if (mod && key === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && key === 's') {
        event.preventDefault();
        void saveNow();
        return;
      }
      if (event.key === 'Escape') {
        if (holdingRef.current) {
          holdingRef.current = false;
          editor.finish();
          refresh();
        } else if (dialog) {
          // Esc closes whichever dialog is open; the draft prompt also discards its draft (§5).
          if (dialog.kind === 'draft') rejectDraft();
          else setDialog(null);
        } else if (!typing) {
          leave();
        }
        return;
      }
      if (typing) return;
      const cell = cursorRef.current;
      if (tool === 'start' && cell) {
        const step: Record<string, EditorCell> = {
          ArrowUp: { x: cell.x, z: cell.z - 1 },
          ArrowDown: { x: cell.x, z: cell.z + 1 },
          ArrowLeft: { x: cell.x - 1, z: cell.z },
          ArrowRight: { x: cell.x + 1, z: cell.z },
        };
        const next = step[event.key];
        if (next) {
          event.preventDefault();
          moveStart(next);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo, saveNow, editor, refresh, dialog, leave, rejectDraft, tool, moveStart]);

  const edgeRows = edgeCells(map);
  const allowed =
    tool === 'edge'
      ? cursor
        ? borderSide(cursor, map.size) !== null
        : null
      : tool === 'start'
        ? cursor
          ? startIsBuildable(map, cursor)
          : null
        : null;

  const setName = (value: string) => {
    map.name = value.slice(0, MAP_EDITOR.nameMax);
    map.updatedAt = new Date().toISOString();
    markDirty();
    refresh();
  };

  const setDescription = (value: string) => {
    map.description = value.slice(0, MAP_EDITOR.descriptionMax);
    markDirty();
    refresh();
  };

  const toggleTag = (key: string) => {
    if (map.tags.includes(key)) {
      map.tags = map.tags.filter((tag) => tag !== key);
    } else if (map.tags.length < MAP_EDITOR.maxTags) {
      map.tags = [...map.tags, key];
    }
    markDirty();
    refresh();
  };

  // The field keeps what the player types; only leaving it (or the model changing) clamps the number.
  const onMoneyChange = (value: string) => {
    setMoneyText(value);
    const trimmed = value.trim();
    if (trimmed === '') {
      map.startMoney = null;
    } else {
      const parsed = Number(trimmed);
      if (Number.isFinite(parsed)) map.startMoney = clampStartMoney(parsed);
    }
    markDirty();
    refresh();
  };

  const commitMoney = () => {
    setMoneyText(map.startMoney === null ? '' : String(map.startMoney));
  };

  return (
    <div className="map-editor" data-testid="map-editor">
      <header className="editor-topbar">
        <button type="button" onClick={leave} data-testid="editor-back">
          ← {t('editor.back')}
        </button>
        <div className="editor-title">
          <h1>{t('editor.title')}</h1>
          <span className="editor-map-name">{map.name || t('editor.name')}</span>
        </div>
        <label className="editor-size">
          <span>{t('editor.size')}</span>
          <select
            value={map.size}
            data-testid="editor-size"
            onChange={(event) => changeSize(Number(event.target.value))}
          >
            {MAP_SIZES.map((size) => (
              <option key={size} value={size}>
                {size} × {size}
              </option>
            ))}
          </select>
        </label>
        <div className="editor-topbar-actions">
          <button type="button" className="primary" onClick={() => void saveNow()} data-testid="editor-save">
            {t('editor.save')}
          </button>
          <button
            type="button"
            disabled={!ready}
            title={t(ready ? 'editor.testPlayHint' : 'editor.testPlaySoon')}
            onClick={testPlay}
            data-testid="editor-test-play"
          >
            {t('editor.testPlay')}
          </button>
          <button type="button" onClick={() => void exportNow()} data-testid="editor-export">
            {t('editor.export')}
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} data-testid="editor-import">
            {t('editor.import')}
          </button>
          <button type="button" onClick={() => setDialog({ kind: 'details' })} data-testid="editor-details-open">
            {t('editor.details')}
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".map,application/json"
          hidden
          data-testid="editor-import-file"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void importNow(file);
          }}
        />
      </header>

      <div className="editor-body">
        <aside className="editor-tools" data-testid="editor-toolbar" aria-label={t('editor.tools')}>
          <div className="editor-tool-group">
            <h2>{t('editor.tools')}</h2>
            {GROUPS.map((group) => (
              <div key={group} className="editor-tool-row" role="group" aria-label={t(`terrain.group.${group}`)}>
                <span className="editor-tool-group-label">{t(`terrain.group.${group}`)}</span>
                {TERRAIN_TOOLS.filter((entry) => entry.group === group).map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    className={`editor-tool${tool === entry.id ? ' armed' : ''}`}
                    aria-pressed={tool === entry.id}
                    data-testid={`editor-tool-${entry.id}`}
                    onClick={() => {
                      holdingRef.current = false;
                      setTool(entry.id);
                      setMessage(null);
                    }}
                  >
                    <span aria-hidden="true">{GLYPH[entry.id] ?? '•'}</span>
                    {t(entry.labelKey)}
                  </button>
                ))}
              </div>
            ))}
          </div>

          <div className="editor-tool-group">
            <h2>{t('editor.brush')}</h2>
            <div className="editor-brush-row">
              {BRUSH_SIZES.map((size) => (
                <button
                  key={size.key}
                  type="button"
                  aria-pressed={brushKey === size.key}
                  className={brushKey === size.key ? 'armed' : undefined}
                  onClick={() => setBrushKey(size.key)}
                >
                  {size.key}
                </button>
              ))}
              <label className="editor-slider">
                <span>{t('editor.strength')}</span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  step={5}
                  value={strength}
                  aria-label={t('editor.strength')}
                  onChange={(event) => setStrength(Number(event.target.value))}
                />
              </label>
              <label className="editor-check">
                <input type="checkbox" checked={soft} onChange={(event) => setSoft(event.target.checked)} />
                {t('editor.soft')}
              </label>
            </div>
          </div>

          <div className="editor-tool-group">
            <h2>{t('editor.ground')}</h2>
            <p className="editor-hint">{t('editor.groundHint')}</p>
            <div className="editor-ground-palette" data-testid="ground-palette">
              {palette.map((row) => (
                <button
                  key={row.typeId}
                  type="button"
                  className={`editor-ground${tool === 'ground' && groundIndex === row.index ? ' armed' : ''}`}
                  aria-pressed={tool === 'ground' && groundIndex === row.index}
                  data-testid={`ground-${row.typeId}`}
                  onClick={() => {
                    setGroundIndex(row.index);
                    setTool('ground');
                    setMessage(null);
                  }}
                >
                  <span className="editor-swatch" style={{ background: row.color }} aria-hidden="true" />
                  <span className="editor-ground-name">{t(row.nameKey)}</span>
                  <span className="editor-ground-resource">
                    {row.resourceNameKey ? t('editor.carries', { resource: t(row.resourceNameKey) }) : t('editor.noResource')}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="editor-tool-group">
            <h2>{t('editor.edges')}</h2>
            <p className="editor-hint">{t('editor.edgeHint')}</p>
            <div className="editor-brush-row">
              {(['road', 'water'] as MapEdgeKind[]).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={tool === 'edge' && edgeKind === kind}
                  className={tool === 'edge' && edgeKind === kind ? 'armed' : undefined}
                  data-testid={`edge-${kind}`}
                  onClick={() => {
                    setEdgeKind(kind);
                    setTool('edge');
                    setMessage(null);
                  }}
                >
                  {kind === 'road' ? t('editor.edgeRoad') : t('editor.edgeWater')}
                </button>
              ))}
            </div>
            <button
              type="button"
              className={tool === 'start' ? 'armed editor-start-button' : 'editor-start-button'}
              aria-pressed={tool === 'start'}
              data-testid="edge-start"
              onClick={() => {
                setTool('start');
                setMessage(null);
              }}
            >
              ⚑ {t('editor.start')}
            </button>
            <p className="editor-hint">{t('editor.startHint')}</p>
          </div>

          <div className="editor-tool-group editor-history">
            <button type="button" onClick={undo} disabled={!historyRef.current.canUndo} data-testid="editor-undo">
              {t('editor.undo')}
            </button>
            <button type="button" onClick={redo} disabled={!historyRef.current.canRedo} data-testid="editor-redo">
              {t('editor.redo')}
            </button>
          </div>
        </aside>

        <main className="editor-map">
          <EditorScene
            key={sceneKey}
            world={world}
            edges={edgeRows}
            start={map.start}
            brushKey={brushKey}
            cursor={cursor}
            allowed={allowed}
            onCursor={setCursor}
            onDown={onDown}
            onTick={onTick}
            onUp={onUp}
          />
          {message ? (
            <p className="editor-message" role="alert" data-testid="editor-message">
              {t(message)}
            </p>
          ) : null}
        </main>

        <aside className="editor-side">
          <section className="editor-checklist" data-testid="editor-checklist" aria-label={t('editor.checklist')}>
            <h2>{t('editor.checklist')}</h2>
            <ul>
              {rows.map((row) => (
                <li
                  key={row.id}
                  className={row.ok ? 'ok' : 'blocked'}
                  data-testid={`checklist-${row.id}`}
                  data-ok={row.ok ? 'true' : 'false'}
                >
                  <span className="editor-tick" aria-hidden="true">
                    {row.ok ? '✓' : '·'}
                  </span>
                  <span>{row.ok ? t(`editor.check.${row.id}`) : t(row.messageKey)}</span>
                </li>
              ))}
            </ul>
            {ready ? <p className="editor-ready">{t('editor.checklistOk')}</p> : null}
          </section>
          <section className="editor-save-line">
            <p>{savedAt ? t('msg.savedJustNow') : t('editor.notSaved')}</p>
          </section>
        </aside>
      </div>

      {toast ? (
        <p className="editor-toast" role="status" data-testid="editor-toast">
          {t(toast)}
        </p>
      ) : null}

      {detailsOpen ? (
        <section className="editor-details" role="dialog" aria-modal="true" aria-label={t('editor.details')} data-testid="editor-details">
          <header>
            <h2>{t('editor.details')}</h2>
            <button type="button" onClick={() => setDialog(null)} aria-label={t('editor.cancel')}>
              ✕
            </button>
          </header>
          <label>
            <span>
              {t('editor.name')} <small>{map.name.length}/{MAP_EDITOR.nameMax}</small>
            </span>
            <input
              type="text"
              value={map.name}
              maxLength={MAP_EDITOR.nameMax}
              data-testid="editor-name"
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label>
            <span>
              {t('editor.description')} <small>{map.description.length}/{MAP_EDITOR.descriptionMax}</small>
            </span>
            <textarea
              value={map.description}
              maxLength={MAP_EDITOR.descriptionMax}
              rows={3}
              data-testid="editor-description"
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>
          <fieldset>
            <legend>{t('editor.tags')}</legend>
            <div className="editor-tags">
              {(MAP_EDITOR.tags as string[]).map((key) => (
                <label key={key} className="editor-check">
                  <input type="checkbox" checked={map.tags.includes(key)} onChange={() => toggleTag(key)} />
                  {t(key)}
                </label>
              ))}
            </div>
          </fieldset>
          <label>
            <span>{t('editor.startMoney')}</span>
            <input
              type="number"
              inputMode="numeric"
              min={MAP_START_MONEY.min}
              max={MAP_START_MONEY.max}
              step={1000}
              value={moneyText}
              placeholder={t('editor.startMoneyAuto')}
              data-testid="editor-start-money"
              onChange={(event) => onMoneyChange(event.target.value)}
              onBlur={commitMoney}
            />
            <small>
              {t('editor.startMoneyRange', {
                min: MAP_START_MONEY.min.toLocaleString(),
                max: MAP_START_MONEY.max.toLocaleString(),
              })}
            </small>
          </label>
        </section>
      ) : null}

      {draft ? (
        <div className="editor-dialog" role="dialog" aria-modal="true" data-testid="editor-draft">
          <h2>{t('editor.draftTitle')}</h2>
          <p>{t('editor.draftBody', { when: new Date(draft.savedAt || Date.now()).toLocaleString() })}</p>
          <div className="editor-dialog-actions">
            <button type="button" className="primary" onClick={acceptDraft} data-testid="editor-draft-continue">
              {t('editor.continue')}
            </button>
            <button type="button" onClick={rejectDraft} data-testid="editor-draft-discard">
              {t('editor.discard')}
            </button>
          </div>
        </div>
      ) : null}

      {resizeTo !== null ? (
        <div className="editor-dialog" role="dialog" aria-modal="true" data-testid="editor-resize">
          <h2>{t('editor.resizeTitle')}</h2>
          <p>{t('msg.editor.resizeCuts')}</p>
          <div className="editor-dialog-actions">
            <button type="button" className="primary" onClick={() => applyResize(resizeTo)} data-testid="editor-resize-confirm">
              {t('editor.continue')}
            </button>
            <button type="button" onClick={() => setDialog(null)}>
              {t('editor.cancel')}
            </button>
          </div>
        </div>
      ) : null}

      {leaveOpen ? (
        <div className="editor-dialog" role="dialog" aria-modal="true" data-testid="editor-leave">
          <h2>{t('editor.leaveTitle')}</h2>
          <p>{t('editor.leaveBody')}</p>
          <div className="editor-dialog-actions">
            <button
              type="button"
              className="primary"
              data-testid="editor-leave-save"
              onClick={() => {
                void saveNow().then((saved) => {
                  if (saved) onBack();
                });
              }}
            >
              {t('editor.save')}
            </button>
            <button
              type="button"
              data-testid="editor-leave-discard"
              onClick={() => {
                void discardDraft();
                onBack();
              }}
            >
              {t('editor.discard')}
            </button>
            <button type="button" onClick={() => setDialog(null)}>
              {t('editor.cancel')}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
