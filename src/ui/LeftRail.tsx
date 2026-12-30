import { useTranslation } from 'react-i18next';
import { CategoryIcon } from './CategoryIcon';

/**
 * The slim icon column on the right (`hud-toolbar.md`, Living Map): messages, goals, the region, the
 * builder teams and the search. The advisors and the city's graphs are in the menu, the disasters with
 * the map views. The wheel keeps every building tool; the column never opens a build panel.
 */

export type RailPanel = 'feed' | 'advisors' | 'quests' | 'city' | 'region' | 'disasters' | 'builders';

interface Props {
  /** On a phone these buttons are in the menu instead. */
  hidden: boolean;
  openPanel: string | null;
  unread: number;
  /** Problems that stand open now: the red number. */
  problems: number;
  /** Buildings that wait for a team. */
  waiting: number;
  /** The catalogue overlay (`/`) — Phase 13B: one search over every card in the game. */
  catalogueOpen: boolean;
  catalogueNewCount: number;
  onOpen: (panel: RailPanel) => void;
  onCatalogue: () => void;
}

const BUTTONS: Array<{ id: RailPanel; labelKey: string; glyph: string; testId: string }> = [
  { id: 'feed', labelKey: 'feed.rail.feed', glyph: 'F', testId: 'rail-feed' },
  { id: 'quests', labelKey: 'feed.rail.quests', glyph: 'Q', testId: 'rail-quests' },
  // Phase 9: the region is a real screen now — the towns, the deals and the trade.
  { id: 'region', labelKey: 'feed.rail.region', glyph: 'R', testId: 'rail-region' },
  // builder-teams.md: the teams, and what waits for one.
  { id: 'builders', labelKey: 'feed.rail.builders', glyph: 'B', testId: 'rail-builders' },
];

export function LeftRail({ hidden, openPanel, unread, problems, waiting, catalogueOpen, catalogueNewCount, onOpen, onCatalogue }: Props) {
  const { t } = useTranslation();
  if (hidden) return null;

  return (
    <nav className="left-rail" aria-label={t('feed.rail.label')} data-testid="left-rail">
      {BUTTONS.map((button) => (
        <button
          key={button.id}
          type="button"
          className={openPanel === button.id ? 'rail-button active' : 'rail-button'}
          data-testid={button.testId}
          aria-label={t(button.labelKey)}
          title={t(button.labelKey)}
          aria-pressed={openPanel === button.id}
          onClick={() => onOpen(button.id)}
        >
          <span className="rail-glyph" aria-hidden="true">
            <CategoryIcon id={button.id} size={22} />
          </span>
          {/* Red and round, top right: problems open now. Blue and square, bottom right: news not read yet. */}
          {button.id === 'feed' && problems > 0 ? (
            <span className="rail-badge" data-testid="rail-badge-problems" title={t('feed.rail.problems', { n: problems })}>
              {problems}
            </span>
          ) : null}
          {button.id === 'feed' && unread > 0 ? (
            <span className="rail-badge unread" data-testid="rail-badge-feed" title={t('feed.rail.unread', { n: unread })}>
              {unread > 99 ? '99+' : unread}
            </span>
          ) : null}
          {button.id === 'builders' && waiting > 0 ? (
            <span className="rail-badge unread" data-testid="rail-badge-builders" title={t('builders.waiting', { n: waiting })}>
              {waiting}
            </span>
          ) : null}
        </button>
      ))}
      {/* The search is not a panel: it finds a card in any panel and opens that one (Phase 13B). */}
      <button
        type="button"
        className={catalogueOpen ? 'rail-button active' : 'rail-button'}
        data-testid="open-catalogue"
        data-new={catalogueNewCount}
        aria-label={t('catalogue.open')}
        title={`${t('catalogue.open')} (${t('catalogue.hotkey')})`}
        aria-pressed={catalogueOpen}
        onClick={onCatalogue}
      >
        <span className="rail-glyph" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <circle cx="7.8" cy="7.8" r="4.6" />
            <path d="M11.3 11.3 15 15" />
          </svg>
        </span>
        {catalogueNewCount > 0 ? (
          <span className="rail-badge new" data-testid="catalogue-new-count">
            {catalogueNewCount > 99 ? '99+' : catalogueNewCount}
          </span>
        ) : null}
      </button>
    </nav>
  );
}
