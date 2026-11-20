import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CustomMap } from '../engine/mapEditor';
import { deleteMap, listMaps, loadMap, type MapCard } from '../save/mapLibrary';

interface Props {
  /** Open a saved map in the editor. */
  onOpen: (map: CustomMap) => void;
  /** Start a new map in the editor. */
  onNew: () => void;
  onBack: () => void;
}

/**
 * The player's map library (map-editor.md §2.11, §3, §15): the maps made in the editor, opened again
 * in the editor or deleted. A map a city is playing refuses deletion and names the cities, and an
 * entry that cannot be read is skipped by `listMaps` rather than breaking the list.
 */
export function MapLibraryScreen({ onOpen, onNew, onBack }: Props) {
  const { t } = useTranslation();
  const [maps, setMaps] = useState<MapCard[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<MapCard | null>(null);

  const refresh = useCallback(async () => {
    setMaps(await listMaps());
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const open = async (card: MapCard) => {
    const record = await loadMap(card.id);
    if (!record) {
      setMessage(t('msg.editor.badFile'));
      await refresh();
      return;
    }
    onOpen(record.map);
  };

  const remove = async () => {
    if (!confirming) return;
    const result = await deleteMap(confirming.id);
    setConfirming(null);
    if (!result.ok) {
      // §3: the refusal names the cities playing this map.
      setMessage(
        result.cities?.length
          ? t('msg.editor.mapInUseNames', { cities: result.cities.join(', ') })
          : t(result.reasonKey),
      );
      await refresh();
      return;
    }
    setMessage(t('maps.deleted', { name: confirming.name }));
    await refresh();
  };

  return (
    <div className="album-screen" data-testid="map-library">
      <header className="album-bar">
        <h1>{t('maps.title')}</h1>
        <div className="album-bar-actions">
          <button type="button" className="primary" onClick={onNew} data-testid="map-library-new">
            {t('maps.new')}
          </button>
          <button type="button" onClick={onBack} data-testid="map-library-back">
            {t('common.back')}
          </button>
        </div>
      </header>

      {message ? (
        <p className="album-message" role="status" data-testid="map-library-message">
          {message}
        </p>
      ) : null}

      {maps.length === 0 ? (
        <p className="album-empty" data-testid="map-library-empty">
          {t('maps.empty')}
        </p>
      ) : (
        <ul className="album-grid" data-testid="map-library-grid">
          {maps.map((card) => (
            <li key={card.id} className="album-card" data-testid="map-card" data-map-id={card.id}>
              <button type="button" className="album-thumb" onClick={() => void open(card)} data-testid="map-open-thumb">
                {card.thumbnail ? <img src={card.thumbnail} alt="" /> : <span className="thumb-wait" />}
              </button>
              <strong className="album-name" data-testid="map-card-name">
                {card.name}
              </strong>
              <p className="album-stats" data-testid="map-card-stats">
                {t('wizard.customMapSize', { size: card.size })} · {new Date(card.updatedAt).toLocaleDateString()}
              </p>
              {card.description ? <p className="album-money">{card.description}</p> : null}
              <div className="album-actions">
                <button type="button" onClick={() => void open(card)} data-testid="map-open">
                  {t('maps.open')}
                </button>
                <button type="button" className="danger" onClick={() => setConfirming(card)} data-testid="map-delete">
                  {t('maps.delete')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {confirming ? (
        <div className="overlay" role="dialog" aria-modal="true" data-testid="map-delete-confirm">
          <div className="modal">
            <h2>{t('maps.delete')}</h2>
            <p>{t('msg.editor.confirmDelete', { name: confirming.name })}</p>
            <div className="menu-row">
              <button type="button" onClick={() => setConfirming(null)} data-testid="map-delete-cancel">
                {t('common.cancel')}
              </button>
              <button type="button" className="danger" onClick={() => void remove()} data-testid="map-delete-yes">
                {t('maps.delete')}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
