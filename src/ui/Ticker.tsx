import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FEED, type FeedPost } from '../engine/feed';
import { say } from './sentence';

/**
 * The headline ticker (`city-info-feed.md` §2 and §5) — Phase 8. One line under the top bar that
 * moves through the newest posts, newest first. Clicking it opens the feed; the line is quiet when
 * there is nothing to say. It only reads the ring buffer, so it can never announce something the
 * feed does not hold.
 */

interface Props {
  posts: FeedPost[];
  onOpen: () => void;
  /** Once a year the line hangs upside down. A warning never does, and the words stay the same for screen readers. */
  upsideDown?: boolean;
}

export function Ticker({ posts, onOpen, upsideDown }: Props) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const newest = posts[0]?.id;

  // A new post resets the line to the freshest headline.
  useEffect(() => {
    setIndex(0);
  }, [newest]);

  // The turn goes on when an old line leaves, so no headline holds the strip just because others end.
  const count = useRef(posts.length);
  count.current = posts.length;
  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % Math.max(1, count.current));
    }, Math.max(1, FEED.tickerSeconds) * 1000);
    return () => window.clearInterval(timer);
  }, [newest]);

  const current = posts[index] ?? posts[0];

  return (
    <button type="button" className="city-ticker" data-testid="ticker" onClick={onOpen} title={t('feed.ticker')}>
      <span className="ticker-label">{t('feed.ticker')}</span>
      <span className={upsideDown && (current?.severity ?? 0) < 2 ? 'ticker-text upside-down' : 'ticker-text'} data-testid="ticker-text">
        {current ? say(t, { key: current.textKey, vars: current.vars, names: current.names }) : t('feed.tickerEmpty')}
      </span>
    </button>
  );
}
