import type { DecisionPace } from '../engine/decisions';
import { useEffect, useRef, useState } from 'react';
import type { CityWarning } from '../engine/cityWarnings';
import { emptyWarningLog, stepNewsCards, type NewsCards, type WarningLog } from '../engine/warningLog';
import { say, showLabel } from './sentence';
import { useTranslation } from 'react-i18next';
import { VERBOSITIES, type FeedPost, type Verbosity } from '../engine/feed';
import { persona } from '../engine/feed';
import { resident, type Voice } from '../engine/residents';
import { PeopleSaying } from './PeopleSaying';
import { ResidentFace } from './ResidentFace';

/**
 * The city feed (`city-info-feed.md` §5, §6, §14 and §20) — Phase 8.
 *
 * At most three cards at a time, newest and worst first, each with the writer's name and handle,
 * the in-game time, the words, the likes and reposts, and a Show button when the post is about one
 * place. Below them the ring buffer's earlier posts. The panel only draws; the engine decides what
 * exists and when.
 */

interface Props {
  cards: FeedPost[];
  /** The city's open problems and what was fixed today. */
  log?: WarningLog;
  /** The game hour now, for "for 3 days" and "2 hours ago". */
  hour?: number;
  /** Paused: the cards wait with their reading time. */
  paused?: boolean;
  onShowWarning?: (warning: CityWarning) => void;
  onFixWarning?: (warning: CityWarning) => void;
  /** Which place the Show button of a problem goes to next. */
  placeStep?: Partial<Record<string, number>>;
  voices?: Voice[];
  onShowVoice?: (voice: Voice) => void;
  onRaiseApproval?: () => void;
  history: FeedPost[];
  verbosity: Verbosity;
  unread: number;
  formatMoney: (value: number) => string;
  onVerbosity: (verbosity: Verbosity) => void;
  /** How often somebody asks for a decision. */
  pace?: DecisionPace;
  onPace?: (pace: DecisionPace) => void;
  onShow: (post: FeedPost) => void;
  onClose: () => void;
}

/** A post's in-game time: the day and HH:MM. */
function feedClock(minute: number): string {
  const safe = Math.min(1439, Math.max(0, Math.round(minute)));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/** Our own avatars: a round badge in the persona's colour with their initials. */
const AVATAR_TONE: Record<string, string> = {
  guide: 'guide',
  cityhall: 'hall',
  utility: 'utility',
  builder: 'builder',
  citizen: 'citizen',
  advisor: 'advisor',
};

function initials(name: string): string {
  const words = name.replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 1).toUpperCase();
  return `${words[0].slice(0, 1)}${words[words.length - 1].slice(0, 1)}`.toUpperCase();
}

function FeedAvatar({ personaId }: { personaId: string }) {
  const person = persona(personaId);
  const face = resident(personaId);
  if (face) return <ResidentFace look={face.face} />;
  const tone = AVATAR_TONE[person?.kind ?? 'citizen'] ?? 'citizen';
  return (
    <span className={`feed-avatar ${tone}`} aria-hidden="true">
      {initials(person?.name ?? '?')}
    </span>
  );
}

export function FeedPanel({ cards: posted, log = emptyWarningLog(), hour = 0, paused = false, onShowWarning, onFixWarning, placeStep = {}, voices = [], onShowVoice = () => {}, onRaiseApproval = () => {}, history, verbosity, unread, formatMoney: _formatMoney, onVerbosity, pace = 'normal', onPace, onShow, onClose }: Props) {
  const { t } = useTranslation();
  // The instruments that name money arrive as strings already, so the panel needs no formatter of
  // its own; the prop is kept so a caller can pass the game's own one and is unused on purpose.
  const text = (post: FeedPost): string => say(t, { key: post.textKey, vars: post.vars, names: post.names });
  // A card stays its full reading time in real seconds, however fast the game runs; the next ones wait (126).
  const [queue, setQueue] = useState<FeedPost[]>(posted);
  const [state, setState] = useState<NewsCards>({ read: {}, done: new Set() });
  const known = useRef(new Set(posted.map((post) => post.id)));
  useEffect(() => {
    const fresh = posted.filter((post) => !known.current.has(post.id));
    if (fresh.length === 0) return;
    for (const post of fresh) known.current.add(post.id);
    setQueue((list) => [...list, ...fresh]);
  }, [posted]);
  const ids = queue.map((post) => post.id);
  const idsRef = useRef(ids);
  idsRef.current = ids;
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    if (paused || hovered) return undefined;
    const timer = window.setInterval(() => setState((now) => stepNewsCards(now, idsRef.current, 500).state), 500);
    return () => window.clearInterval(timer);
  }, [paused, hovered]);
  const shown = new Set(stepNewsCards(state, ids, 0).shown);
  const cards = queue.filter((post) => shown.has(post.id)).map((post) => posted.find((now) => now.id === post.id) ?? post);
  const ago = (from: number): string => {
    const hours = Math.max(1, hour - from);
    return hours < 24 ? t('messages.hours', { n: hours }) : t('messages.days', { n: Math.floor(hours / 24) });
  };
  const warning = cards.find((post) => post.severity >= 2);

  return (
    <section className="tool-panel feed-panel" data-testid="tool-panel" data-panel="feed">
      <header className="panel-header">
        <h2>{t('feed.title')}</h2>
        <span className="feed-unread" data-testid="feed-unread" title={t('feed.bellHint')}>
          {t('feed.unread', { n: unread })}
        </span>
        <button type="button" onClick={onClose} data-testid="panel-close">
          {t('common.close')}
        </button>
      </header>

      <div className="feed-verbosity" role="group" aria-label={t('feed.verbosity')}>
        <span className="feed-verbosity-label">{t('feed.verbosity')}</span>
        {VERBOSITIES.map((id) => (
          <button
            key={id}
            type="button"
            className={verbosity === id ? 'feed-verbosity-button active' : 'feed-verbosity-button'}
            aria-pressed={verbosity === id}
            data-testid={`feed-verbosity-${id}`}
            onClick={() => onVerbosity(id)}
          >
            {t(`feed.verbosityLevel.${id}`)}
          </button>
        ))}
      </div>
      {onPace ? (
        <div className="feed-verbosity" role="group" aria-label={t('decision.pace')}>
          <span className="feed-verbosity-label">{t('decision.pace')}</span>
          {(['normal', 'relaxed', 'off'] as const).map((id) => (
            <button key={id} type="button" className={pace === id ? 'feed-verbosity-button active' : 'feed-verbosity-button'} aria-pressed={pace === id} data-testid={`feed-pace-${id}`} onClick={() => onPace(id)}>
              {t(`decision.paces.${id}`)}
            </button>
          ))}
        </div>
      ) : null}
      <p className="panel-note">{t('feed.verbosityHint', { defaultValue: '' })}</p>

      {/* One live region for the worst warning (§14): a screen reader hears the serious posts. */}
      <p className="sr-only" role="status" aria-live="polite" data-testid="feed-live">
        {warning ? text(warning) : ''}
      </p>

      <h3 className="loan-heading">{t('messages.needsYou')}</h3>
      {log.open.length === 0 ? (
        <p className="panel-note" data-testid="needs-you-empty">
          {t('messages.needsYouEmpty')}
        </p>
      ) : (
        <ul className="needs-you" data-testid="needs-you">
          {log.open.map(({ warning: item, since }) => (
            <li key={item.id} data-testid="needs-you-row" data-warning={item.id}>
              <span>
                {say(t, item)} <small>{t('messages.since', { time: ago(since) })}</small>
              </span>
              {item.spot && onShowWarning ? (
                <button type="button" data-testid="needs-you-show" onClick={() => onShowWarning(item)}>
                  {showLabel(t, item, placeStep[item.id])}
                </button>
              ) : null}
              {item.fix && onFixWarning ? (
                <button type="button" className="primary" data-testid="needs-you-fix" onClick={() => onFixWarning(item)}>
                  {t(`warn.fix.${item.id}`)}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <PeopleSaying voices={voices} onShow={onShowVoice} onRaise={onRaiseApproval} />

      {log.fixed.length > 0 ? (
        <>
          <h3 className="loan-heading">{t('messages.fixedToday')}</h3>
          <ul className="needs-you fixed" data-testid="fixed-today">
            {log.fixed.map(({ warning: item, at }) => (
              <li key={item.id} data-testid="fixed-today-row" data-warning={item.id}>
                <span aria-hidden="true">{'✓'}</span>
                <span>
                  <strong>{t(`messages.fixed.${item.id}`)}</strong> <small>{t('messages.resolved', { time: ago(at) })}</small>
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <h3 className="loan-heading">{t('messages.news')}</h3>
      <div className="feed-cards" data-testid="feed-cards" onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}>
        {cards.length === 0 ? (
          <p className="panel-note" data-testid="feed-empty">
            {t('feed.empty')}
          </p>
        ) : (
          cards.map((post) => {
            const person = persona(post.personaId);
            return (
              <article
                key={post.id}
                className={post.severity >= 2 ? 'feed-card warning' : 'feed-card'}
                data-testid="feed-post"
                data-severity={post.severity}
                data-template={post.templateId}
              >
                <FeedAvatar personaId={post.personaId} />
                <div className="feed-card-body">
                  <header className="feed-card-head">
                    <strong className="feed-name">{person?.name ?? t('feed.role.citizen')}</strong>
                    <span className="feed-handle">@{person?.handle ?? 'citizen'}</span>
                    <span className="feed-time" data-testid="feed-time">
                      {t('hud.day', { day: post.day })} · {feedClock(post.minute)}
                    </span>
                    {post.repeats > 1 ? (
                      <span className="feed-repeats" data-testid="feed-repeats">
                        {t('feed.repeats', { n: post.repeats })}
                      </span>
                    ) : null}
                    <span className="feed-role">{t(person?.roleKey ?? 'feed.role.citizen')}</span>
                  </header>
                  <p className="feed-text">{text(post)}</p>
                  <div className="feed-meta">
                    <span data-testid="feed-likes">{t('feed.likes', { n: post.likes })}</span>
                    <span data-testid="feed-reposts">{t('feed.reposts', { n: post.reposts })}</span>
                    {post.focus ? (
                      <button
                        type="button"
                        className="feed-show"
                        data-testid="feed-show"
                        onClick={() => onShow(post)}
                      >
                        {t('common.show')}
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      <h3 className="loan-heading">{t('feed.history')}</h3>
      {history.length === 0 ? (
        <p className="panel-note" data-testid="feed-history-empty">
          {t('feed.historyEmpty')}
        </p>
      ) : (
        <ol className="feed-history" data-testid="feed-history">
          {history.map((post) => (
            <li key={post.id} data-testid="feed-history-row">
              <span className="feed-history-name">{persona(post.personaId)?.name ?? ''}</span>
              <span className="feed-history-text">{text(post)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
