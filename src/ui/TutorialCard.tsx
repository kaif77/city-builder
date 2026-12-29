import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PERSONAS } from '../engine/feed';
import { TUTORIAL_GUIDE, type TutorialStep } from '../engine/tutorial';
import { GuidePortrait } from './GuidePortrait';

/**
 * The first-steps guide card (`tutorial.md` §5): top right, one step at a time, with Show me,
 * a collapse and "I know this, hide it". The guide speaks through the game's existing guide
 * persona rather than new art (owner answer, 2026-11-19).
 */

interface Props {
  step: TutorialStep;
  /** 1-based; the card says "Step 4 of 10". */
  index: number;
  total: number;
  /** How many steps are done, so an out-of-order move still shows progress. */
  done: number;
  collapsed: boolean;
  /** True for a moment after a step ticks, so the card can flash its tick. */
  justAdvanced: boolean;
  onCollapse: () => void;
  onShow: () => void;
  onSkip: () => void;
  onHide: () => void;
}

export function TutorialCard({ step, index, total, done, collapsed, justAdvanced, onCollapse, onShow, onSkip, onHide }: Props) {
  const { t } = useTranslation();
  /** Hiding takes all ten steps away, so it asks once and says where they come back from (play-test 4). */
  const [asking, setAsking] = useState(false);
  /** On a small laptop an open panel ends below this card: over it, the card hid the panel's Close button. */
  const card = useRef<HTMLElement>(null);
  useEffect(() => {
    const root = document.documentElement.style;
    if (!card.current || typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() => root.setProperty('--guide-h', `${(card.current?.offsetHeight ?? 0) + 30}px`));
    watch.observe(card.current);
    return () => {
      watch.disconnect();
      root.removeProperty('--guide-h');
    };
  }, []);
  const guide = PERSONAS.find((persona) => persona.id === TUTORIAL_GUIDE);

  return (
    <aside
      ref={card}
      className={`tutorial-card${collapsed ? ' collapsed' : ''}${justAdvanced ? ' just-advanced' : ''}`}
      data-testid="tutorial-card"
      data-step={step.id}
      aria-label={t('tutorial.title')}
    >
      <header className="tutorial-head">
        <span className="tutorial-face" aria-hidden="true">
          <GuidePortrait />
        </span>
        <div className="tutorial-who">
          <strong data-testid="tutorial-guide">{guide?.name ?? ''}</strong>
          <span>{t('feed.role.guide')}</span>
        </div>
        <button
          type="button"
          className="tutorial-collapse"
          data-testid="tutorial-collapse"
          aria-expanded={!collapsed}
          aria-label={collapsed ? t('tutorial.expand') : t('tutorial.collapse')}
          onClick={onCollapse}
        >
          {collapsed ? '+' : '−'}
        </button>
      </header>

      {collapsed ? (
        <p className="tutorial-progress" data-testid="tutorial-progress">
          {t('tutorial.stepOf', { n: index, total })}
        </p>
      ) : (
        <>
          <p className="tutorial-progress" data-testid="tutorial-progress">
            {t('tutorial.stepOf', { n: index, total })} · {t('tutorial.doneCount', { done, total })}
          </p>
          <h3 className="tutorial-title" data-testid="tutorial-title">
            {t(step.titleKey)}
          </h3>
          <p className="tutorial-text" data-testid="tutorial-text">
            {t(step.textKey)}
          </p>
          <div className="tutorial-actions">
            <button type="button" className="primary" data-testid="tutorial-show" onClick={onShow}>
              {t('tutorial.show')}
            </button>
            <button type="button" data-testid="tutorial-skip" onClick={onSkip}>
              {t('tutorial.skip')}
            </button>
            <button type="button" data-testid="tutorial-hide" aria-expanded={asking} onClick={() => setAsking(!asking)}>
              {t('tutorial.hide')}
            </button>
          </div>
          {asking ? (
            <div className="tutorial-ask" role="alertdialog" aria-label={t('tutorial.hide')} data-testid="tutorial-ask">
              <p>{t('tutorial.hideAsk')}</p>
              <button type="button" className="primary" data-testid="tutorial-hide-confirm" onClick={onHide}>
                {t('tutorial.hideYes')}
              </button>
              <button type="button" onClick={() => setAsking(false)}>
                {t('tutorial.hideNo')}
              </button>
            </div>
          ) : null}
        </>
      )}
    </aside>
  );
}
