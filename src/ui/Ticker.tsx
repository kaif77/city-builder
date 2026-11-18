import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FEED, type FeedPost } from '../engine/feed';

/**
 * The headline ticker (`city-info-feed.md` §2 and §5) — Phase 8. One line under the top bar that
 * moves through the newest posts, newest first. Clicking it opens the feed; the line is quiet when
 * there is nothing to say. It only reads the ring buffer, so it can never announce something the
 * feed does not hold.
 */

interface Props {
  posts: FeedPost[];
  onOpen: () => void;
}

export function Ticker({ posts, onOpen }: Props) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);

  // A new post resets the line to the freshest headline.
  useEffect(() => {
    setIndex(0);
  }, [posts.length]);

  useEffect(() => {
    if (posts.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % posts.length);
    }, Math.max(1, FEED.tickerSeconds) * 1000);
    return () => window.clearInterval(timer);
  }, [posts.length]);

  const current = posts[index] ?? posts[0];

  return (
    <button type="button" className="city-ticker" data-testid="ticker" onClick={onOpen} title={t('feed.ticker')}>
      <span className="ticker-label">{t('feed.ticker')}</span>
      <span className="ticker-text" data-testid="ticker-text">
        {current ? String(t(current.textKey, current.vars)) : t('feed.tickerEmpty')}
      </span>
    </button>
  );
}
