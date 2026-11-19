import { useTranslation } from 'react-i18next';
import type { ScenarioReport } from '../engine/scenarios';

/**
 * The scenario side of the screen — Phase 12, piece P-12.6.
 *
 * Two things, both outside the HUD so no tool loses a hotkey:
 *
 * 1. **The objective card** on the right: the stage, its goals with ticks, the hold line
 *    ("holding… 4 in-game hours to go"), the optional goals as stars, the deadline and the stars
 *    already earned.
 * 2. **The popups**: the stage's story when it begins, the fork where the player picks a branch,
 *    and the two endings ("Cleared" with its stars, or "Out of time" with Retry).
 */

export type ScenarioPopup = 'intro' | 'fork' | 'cleared' | 'failed' | null;

interface Props {
  report: ScenarioReport | null;
  popup: ScenarioPopup;
  formatMoney: (value: number) => string;
  onFork: (id: string) => void;
  onContinue: () => void;
  onRetry: () => void;
  onFreePlay: () => void;
}

export function ScenarioObjectiveCard({ report, onContinue }: Pick<Props, 'report' | 'onContinue'>) {
  const { t } = useTranslation();
  if (!report || report.finished) return null;
  const { def, stage, stageIndex, stageCount, goals, hoursLeft, overtime, stars } = report;
  const main = goals.filter((goal) => !goal.bonus);
  const bonus = goals.filter((goal) => goal.bonus);

  return (
    <aside className="scenario-card" data-testid="scenario-card" aria-label={t(def.nameKey)}>
      <header className="scenario-card-head">
        <p className="scenario-card-name">{t(def.nameKey)}</p>
        <p className="scenario-card-stage" data-testid="scenario-stage">
          {t('scenario.card.stage', { current: stageIndex + 1, total: stageCount })}
        </p>
      </header>
      <h2 className="scenario-card-title">{t(stage.titleKey)}</h2>
      {def.rule ? (
        <p className="scenario-rule" data-testid="scenario-rule">
          {t(def.rule.labelKey, { value: def.rule.taxCap ?? 0, hours: def.rule.everyHours ?? 0 })}
        </p>
      ) : null}

      <ul className="scenario-goals">
        {main.map((goal, index) => (
          <li
            key={`${stage.id}-goal-${index}`}
            className={goal.met && !goal.holdLeft ? 'scenario-goal met' : 'scenario-goal'}
            data-testid={`scenario-goal-${index}`}
            data-met={goal.met ? 'true' : 'false'}
          >
            <span className="scenario-tick" aria-hidden="true">
              {goal.met && !goal.holdLeft ? '✓' : '○'}
            </span>
            <span className="scenario-goal-text">{t(`scenario.goal.${goal.def.type}`, goalVars(goal, def))}</span>
            {goal.met && goal.holdLeft !== null && goal.holdLeft > 0 ? (
              <span className="scenario-hold" data-testid={`scenario-hold-${index}`}>
                {t('scenario.card.holding', { hours: Math.ceil(goal.holdLeft) })}
              </span>
            ) : null}
          </li>
        ))}
      </ul>

      {bonus.length > 0 ? (
        <ul className="scenario-bonuses" aria-label={t('scenario.card.bonus')}>
          {bonus.map((goal, index) => (
            <li key={`${stage.id}-bonus-${index}`} className={goal.met ? 'scenario-bonus met' : 'scenario-bonus'}>
              <span aria-hidden="true">{goal.met ? '★' : '☆'}</span>
              <span>{t(`scenario.goal.${goal.def.type}`, goalVars(goal, def))}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="scenario-card-foot">
        <span className="scenario-stars" data-testid="scenario-stars" aria-label={t('scenario.card.stars', { stars })}>
          {'★'.repeat(stars)}
          {'☆'.repeat(3 - stars)}
        </span>
        {hoursLeft !== null ? (
          <span className={hoursLeft <= 12 ? 'scenario-deadline soon' : 'scenario-deadline'} data-testid="scenario-hours">
            {t('scenario.card.hoursLeft', { hours: Math.ceil(hoursLeft) })}
          </span>
        ) : null}
      </div>
      {overtime ? (
        <p className="scenario-overtime" data-testid="scenario-overtime">
          {t('scenario.card.overtime')}
        </p>
      ) : null}
      <button type="button" className="scenario-brief" onClick={onContinue} data-testid="scenario-brief">
        {t('scenario.card.brief')}
      </button>
    </aside>
  );
}

function goalVars(goal: ScenarioReport['goals'][number], def: ScenarioReport['def']): Record<string, string | number> {
  const vars: Record<string, string | number> = {
    value: goal.def.value,
    n: Math.round(goal.reading),
  };
  if (goal.def.service) vars.service = goal.def.service;
  if (def.hours) vars.hours = def.hours;
  return vars;
}

export function ScenarioOverlay({ report, popup, formatMoney, onFork, onContinue, onRetry, onFreePlay }: Props) {
  const { t } = useTranslation();
  if (!report || !popup) return null;
  const { def, state, stage, stars } = report;
  const isDaily = def.kind === 'daily';

  const close = (
    <div className="scenario-popup-actions">
      <button type="button" onClick={onContinue} data-testid="scenario-popup-continue">
        {t(popup === 'fork' ? 'scenario.popup.later' : 'scenario.popup.continue')}
      </button>
    </div>
  );

  return (
    <div className="scenario-popup-backdrop" data-testid="scenario-popup" data-popup={popup}>
      <div className="scenario-popup" role="dialog" aria-modal="true">
        <p className="scenario-popup-kicker">{t(def.nameKey)}</p>
        {popup === 'intro' ? (
          <>
            <h2>{t(stage.titleKey)}</h2>
            <p data-testid="scenario-intro">{t(stage.introKey)}</p>
            <p className="scenario-popup-note">
              {t('scenario.popup.stageOf', { current: report.stageIndex + 1, total: report.stageCount })}
              {stage.hours ? ` · ${t('scenario.popup.deadline', { hours: stage.hours })}` : ''}
            </p>
            <div className="scenario-popup-actions">
              <button type="button" className="primary" onClick={onContinue} data-testid="scenario-popup-continue">
                {t('scenario.popup.begin')}
              </button>
            </div>
          </>
        ) : null}

        {popup === 'fork' && report.fork ? (
          <>
            <h2>{t('scenario.popup.forkTitle')}</h2>
            <p data-testid="scenario-fork-prompt">{t(report.fork.promptKey)}</p>
            <div className="scenario-fork-options">
              {report.fork.options.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className="scenario-fork-option"
                  data-testid={`scenario-fork-${option.id}`}
                  onClick={() => onFork(option.id)}
                >
                  <strong>{t(option.labelKey)}</strong>
                  <span>{t(option.descKey)}</span>
                  {option.money ? (
                    <span className="scenario-fork-money">
                      {t('scenario.popup.forkMoney', { amount: formatMoney(option.money) })}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
            <p className="scenario-popup-note">{t('scenario.popup.forkLocked')}</p>
          </>
        ) : null}

        {popup === 'cleared' ? (
          <>
            <h2>{isDaily ? t('scenario.popup.dailyDone') : t('scenario.popup.cleared')}</h2>
            <p className="scenario-big-stars" data-testid="scenario-final-stars">
              {'★'.repeat(stars)}
              {'☆'.repeat(3 - stars)}
            </p>
            {isDaily && state.daily ? (
              <p data-testid="scenario-final-score">
                {t('scenario.popup.score', { score: state.daily.score })}
              </p>
            ) : (
              <p>{t('scenario.popup.clearedText')}</p>
            )}
            <div className="scenario-popup-actions">
              {isDaily ? null : (
                <button type="button" className="primary" onClick={onContinue} data-testid="scenario-popup-keep">
                  {t('scenario.popup.keepPlaying')}
                </button>
              )}
              <button type="button" onClick={onFreePlay} data-testid="scenario-popup-free">
                {t('scenario.popup.freePlay')}
              </button>
            </div>
          </>
        ) : null}

        {popup === 'failed' ? (
          <>
            <h2>{t('scenario.popup.failed')}</h2>
            <p data-testid="scenario-failed-text">{t('scenario.popup.failedText', { hours: stage.hours ?? 0 })}</p>
            <div className="scenario-popup-actions">
              <button type="button" className="primary" onClick={onRetry} data-testid="scenario-popup-retry">
                {t('scenario.popup.retry')}
              </button>
              <button type="button" onClick={onFreePlay} data-testid="scenario-popup-free">
                {t('scenario.popup.freePlay')}
              </button>
            </div>
          </>
        ) : null}

        {popup === 'fork' ? close : null}
      </div>
    </div>
  );
}
