import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TOUR, boxAround, placeCard, type Box } from '../../engine/quickTour';
import { UTILITY_MARK } from '../../render/utilityIcons';
import { useDialogFocus } from '../useDialogFocus';

/**
 * The quick tour of the screen (tutorial.md §22): one small card beside the thing it is about, with the rest
 * a little darker. It ends the same way whether the player finishes or skips it.
 */
export function QuickTour({ onEnd }: { onEnd: () => void }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const [lit, setLit] = useState<Box | null>(null);
  const [spot, setSpot] = useState<{ left: number; top: number } | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const stop = TOUR.stops[index];
  const last = index === TOUR.stops.length - 1;
  useDialogFocus(layer, onEnd);

  const go = useCallback((by: number) => setIndex((now) => Math.max(0, Math.min(TOUR.stops.length - 1, now + by))), []);

  // The card moves along when the window or the thing it points at changes.
  useLayoutEffect(() => {
    const look = () => {
      if (!card.current) return;
      let box: Box | null = null;
      for (const selector of stop.at) {
        box = boxAround([...document.querySelectorAll(selector)].map((item) => item.getBoundingClientRect()));
        if (box) break;
      }
      const at = placeCard(box, { width: card.current.offsetWidth, height: card.current.offsetHeight }, { width: window.innerWidth, height: window.innerHeight });
      setLit((old) => (JSON.stringify(old) === JSON.stringify(box) ? old : box));
      setSpot((old) => (old?.left === at.left && old.top === at.top ? old : at));
    };
    look();
    const timer = window.setInterval(look, TOUR.followMs);
    window.addEventListener('resize', look);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('resize', look);
    };
  }, [stop]);

  // The game's own keys wait: only the tour hears them, wherever the focus is.
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const inside = layer.current?.contains(event.target as Node) ?? false;
      if (inside && ['Tab', 'Enter', ' ', 'Escape', 'Shift'].includes(event.key)) return;
      event.stopPropagation();
      if (event.key === 'Escape') onEnd();
      else if (event.key === 'ArrowRight') go(1);
      else if (event.key === 'ArrowLeft') go(-1);
      else if (event.key !== 'Tab' && event.key !== 'Enter') return;
      event.preventDefault();
      next.current?.focus();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [go, onEnd]);

  const pad = TOUR.lightPadding;
  return (
    <div
      ref={layer}
      className={lit ? 'quick-tour' : 'quick-tour dark'}
      data-testid="quick-tour"
      data-stop={stop.id}
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-tour-title"
      aria-describedby="quick-tour-text"
      onKeyDown={(event) => event.stopPropagation()}
      onMouseDown={(event) => {
        // A press beside the card keeps the focus on its buttons.
        if (!card.current?.contains(event.target as Node)) event.preventDefault();
      }}
    >
      {lit ? <div className="tour-light" data-testid="tour-light" style={{ left: lit.left - pad, top: lit.top - pad, width: lit.width + pad * 2, height: lit.height + pad * 2 }} /> : null}
      <div ref={card} className="tour-card" data-testid="tour-card" style={spot ? { left: spot.left, top: spot.top } : { visibility: 'hidden' }}>
        <p className="tour-count" data-testid="tour-count">
          {t('tour.count', { n: index + 1, total: TOUR.stops.length })}
        </p>
        {stop.picture === 'sign' ? (
          <span className="tour-sign" data-testid="tour-sign" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="30" height="30">
              <path d={UTILITY_MARK.power.path} fill="currentColor" />
            </svg>
          </span>
        ) : null}
        <div aria-live="polite">
          <h3 id="quick-tour-title">{t(`tour.${stop.id}.title`)}</h3>
          <p id="quick-tour-text">{t(`tour.${stop.id}.text`)}</p>
        </div>
        <div className="tour-actions">
          <button type="button" className="quiet" data-testid="tour-skip" onClick={onEnd}>
            {t('tour.skip')}
          </button>
          {index > 0 ? (
            <button type="button" data-testid="tour-back" onClick={() => { go(-1); next.current?.focus(); }}>
              {t('tour.back')}
            </button>
          ) : null}
          <button ref={next} type="button" className="primary" data-testid="tour-next" data-autofocus onClick={last ? onEnd : () => go(1)}>
            {t(last ? 'tour.done' : 'tour.next')}
          </button>
        </div>
      </div>
    </div>
  );
}
