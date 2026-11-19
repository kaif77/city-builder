import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  isCatalogueNew,
  searchCatalogue,
  type CatalogueEntry,
} from '../engine/catalogue';
import type { TerrainWorld } from '../engine/world';

interface Props {
  world: TerrainWorld;
  query: string;
  onQuery: (query: string) => void;
  formatMoney: (value: number) => string;
  onPick: (entry: CatalogueEntry) => void;
  onClose: () => void;
}

/**
 * The catalogue overlay (`/`) — Phase 13B, P-13.3 (owner answers 4a, 5a and 8a).
 *
 * One search over every card in the game: buildings, services, landmarks, yard pieces and surfaces.
 * Opening or placing a card marks it seen, so the New badge is the saved list, not a guess. The
 * price shown is the one `catalogue.ts` read from each system's own function.
 */
export function CataloguePanel({ world, query, onQuery, formatMoney, onPick, onClose }: Props) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    inputRef.current?.focus();
  }, []);
  // Esc closes the search even while the text box has focus (the game's own Esc ignores typing).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const results = searchCatalogue(query, (key) => t(key));
  const newCount = results.filter((entry) => isCatalogueNew(world, entry)).length;

  return (
    <div className="overlay catalogue-overlay" role="dialog" aria-modal="true" aria-label={t('catalogue.title')}>
      <section className="modal catalogue-modal" data-testid="catalogue-panel">
        <header className="panel-header">
          <h2>{t('catalogue.title')}</h2>
          <button type="button" className="panel-close" onClick={onClose} data-testid="catalogue-close">
            {t('catalogue.close')}
          </button>
        </header>
        <p className="zone-note">{t('catalogue.subtitle')}</p>
        <input
          ref={inputRef}
          type="search"
          className="catalogue-search"
          data-testid="catalogue-search"
          placeholder={t('catalogue.placeholder')}
          value={query}
          aria-label={t('catalogue.placeholder')}
          onChange={(event) => onQuery(event.target.value)}
        />
        <p className="zone-note" data-testid="catalogue-count">
          {query.trim().length === 0
            ? t('catalogue.idle')
            : t('catalogue.results', { count: results.length })}
          {newCount > 0 ? ` · ${t('catalogue.newCount', { n: newCount })}` : ''}
        </p>
        {results.length > 0 ? (
          <ul className="catalogue-list" data-testid="catalogue-results">
            {results.map((entry) => {
              const isNew = isCatalogueNew(world, entry);
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    className="catalogue-row"
                    data-testid={`catalogue-row-${entry.id}`}
                    data-new={isNew}
                    onClick={() => onPick(entry)}
                  >
                    <span className="catalogue-kind">{t(`catalogue.kind.${entry.kind}`)}</span>
                    <span className="catalogue-name">{t(entry.nameKey)}</span>
                    {isNew ? <span className="catalogue-badge">{t('catalogue.new')}</span> : null}
                    <span className="catalogue-price">
                      {entry.price > 0 ? formatMoney(entry.price) : t('catalogue.free')}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
        {query.trim().length > 0 && results.length === 0 ? (
          <p className="zone-note" data-testid="catalogue-empty">
            {t('catalogue.empty', { query })}
          </p>
        ) : null}
      </section>
    </div>
  );
}
