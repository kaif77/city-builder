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
  onHide: () => void;
}

export function TutorialCard({ step, index, total, done, collapsed, justAdvanced, onCollapse, onShow, onHide }: Props) {
  const { t } = useTranslation();
  const guide = PERSONAS.find((persona) => persona.id === TUTORIAL_GUIDE);

  return (
    <aside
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
            <button type="button" data-testid="tutorial-hide" onClick={onHide}>
              {t('tutorial.hide')}
            </button>
          </div>
        </>
      )}
    </aside>
  );
}
