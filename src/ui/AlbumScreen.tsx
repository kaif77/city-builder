import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  albumIsMemoryOnly,
  albumMeter,
  deleteCity,
  duplicateCity,
  listCities,
  loadCity,
  putCity,
  renameCity,
  type AlbumMeter,
  type CityCard,
} from '../save/album';
import { cityFileName, exportCityFile, importCityFile } from '../save/cityFile';
import { freshCityId } from '../save/album';
import type { CityRecord } from '../save/album';

interface Props {
  onPlay: (record: CityRecord) => void;
  onBack: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function download(text: string, filename: string): void {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** The city album (saves.md §2/§5): every saved city, with its card and its five actions. */
export function AlbumScreen({ onPlay, onBack }: Props) {
  const { t } = useTranslation();
  const [cities, setCities] = useState<CityCard[]>([]);
  const [meter, setMeter] = useState<AlbumMeter | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirming, setConfirming] = useState<CityCard | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    const [list, stats] = await Promise.all([listCities(), albumMeter()]);
    setCities(list);
    setMeter(stats);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const play = async (card: CityCard) => {
    const record = await loadCity(card.id);
    if (!record) {
      setMessage(t('msg.save.badFile'));
      return;
    }
    onPlay(record);
  };

  const startRename = (card: CityCard) => {
    setRenaming(card.id);
    setRenameValue(card.name);
  };

  const commitRename = async () => {
    if (!renaming) return;
    await renameCity(renaming, renameValue);
    setRenaming(null);
    await refresh();
  };

  const duplicate = async (card: CityCard) => {
    setBusy(true);
    const copy = await duplicateCity(card.id);
    setBusy(false);
    if (copy) {
      setMessage(t('album.duplicated', { name: copy.name }));
      await refresh();
    }
  };

  const exportCity = async (card: CityCard) => {
    const record = await loadCity(card.id);
    if (!record) return;
    const text = await exportCityFile(record);
    download(text, cityFileName(record.name));
    setMessage(t('album.exported'));
  };

  const remove = async () => {
    if (!confirming) return;
    await deleteCity(confirming.id);
    setConfirming(null);
    await refresh();
  };

  const importFile = async (file: File | null) => {
    if (!file) return;
    const text = await file.text();
    const result = await importCityFile(text);
    if (!result.ok) {
      setMessage(t(result.reasonKey));
      return;
    }
    // An imported city always gets a new id, so importing the same file twice never overwrites.
    const id = freshCityId();
    const now = new Date().toISOString();
    const name = `${result.save.meta.name} (import)`.slice(0, 32);
    await putCity({
      id,
      name,
      createdAt: now,
      updatedAt: now,
      thumbnail: result.thumbnail,
      save: { ...result.save, meta: { ...result.save.meta, id, name, lastSaved: now } },
      autosaves: [],
    });
    setMessage(t('album.imported', { name }));
    await refresh();
  };

  return (
    <div className="album-screen" data-testid="album-screen">
      <header className="album-bar">
        <h1>{t('album.title')}</h1>
        <p className="album-meter" data-testid="album-meter">
          {meter
            ? t('album.meter', {
                n: meter.count,
                size: formatBytes(meter.bytes),
                quota: meter.quota ? `${(meter.quota / (1024 * 1024 * 1024)).toFixed(1)} GB` : t('album.meterUnknown'),
              })
            : ''}
        </p>
        <div className="album-bar-actions">
          <button type="button" onClick={() => fileRef.current?.click()} data-testid="album-import">
            {t('album.import')}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".city,application/json"
            hidden
            data-testid="album-import-file"
            onChange={(event) => {
              void importFile(event.target.files?.[0] ?? null);
              event.target.value = '';
            }}
          />
          <button type="button" className="primary" onClick={onBack} data-testid="album-back">
            {t('common.back')}
          </button>
        </div>
      </header>

      {albumIsMemoryOnly() ? (
        <p className="album-warning" data-testid="album-memory-warning">
          {t('album.memoryOnly')}
        </p>
      ) : null}

      {message ? (
        <p className="album-message" role="status" data-testid="album-message">
          {message}
        </p>
      ) : null}

      {cities.length === 0 ? (
        <p className="album-empty" data-testid="album-empty">
          {t('album.empty')}
        </p>
      ) : (
        <ul className="album-grid" data-testid="album-grid">
          {cities.map((card) => (
            <li key={card.id} className="album-card" data-testid="album-card" data-city-id={card.id}>
              <button type="button" className="album-thumb" onClick={() => void play(card)} data-testid="album-play">
                {card.thumbnail ? <img src={card.thumbnail} alt="" /> : <span className="thumb-wait" />}
              </button>
              {renaming === card.id ? (
                <form
                  className="album-rename"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void commitRename();
                  }}
                >
                  <input
                    value={renameValue}
                    maxLength={32}
                    autoFocus
                    data-testid="album-rename-input"
                    onChange={(event) => setRenameValue(event.target.value)}
                  />
                  <button type="submit" className="primary" data-testid="album-rename-save">
                    {t('common.save')}
                  </button>
                  <button type="button" onClick={() => setRenaming(null)}>
                    {t('common.cancel')}
                  </button>
                </form>
              ) : (
                <strong className="album-name" data-testid="album-card-name">
                  {card.name}
                </strong>
              )}
              <p className="album-stats" data-testid="album-card-stats">
                {t(`mode.${card.mode}`)} · {t('album.day', { day: card.day })} ·{' '}
                {t('album.people', { n: card.residents })}
              </p>
              <p className="album-money">
                {card.mode === 'sandbox' ? t('hud.sandboxMoney') : card.money.toLocaleString()}
              </p>
              <div className="album-actions">
                <button type="button" onClick={() => void play(card)}>
                  {t('album.play')}
                </button>
                <button type="button" onClick={() => startRename(card)} data-testid="album-rename">
                  {t('album.rename')}
                </button>
                <button type="button" disabled={busy} onClick={() => void duplicate(card)} data-testid="album-duplicate">
                  {t('album.duplicate')}
                </button>
                <button type="button" onClick={() => void exportCity(card)} data-testid="album-export">
                  {t('album.export')}
                </button>
                <button type="button" className="danger" onClick={() => setConfirming(card)} data-testid="album-delete">
                  {t('album.delete')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {confirming ? (
        <div className="overlay" role="dialog" aria-modal="true" data-testid="album-delete-confirm">
          <div className="modal">
            <h2>{t('album.delete')}</h2>
            <p>{t('msg.save.confirmDelete', { name: confirming.name })}</p>
            <div className="menu-row">
              <button type="button" onClick={() => setConfirming(null)}>
                {t('common.cancel')}
              </button>
              <button type="button" className="danger" onClick={() => void remove()} data-testid="album-delete-yes">
                {t('album.delete')}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
