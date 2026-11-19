import { useTranslation } from 'react-i18next';
import type { QuestsReport } from '../engine/quests';

/**
 * The seasonal quests (`city-info-feed.md` §2, §20) — Phase 8 built the shell, Phase 12 the engine.
 * One quest runs at a time, the one whose season it is; the panel says what to do, whether it is
 * done and how long the season has left. A season that passed without the goal reads Expired.
 */

interface Props {
  report: QuestsReport;
  formatMoney: (value: number) => string;
  onClose: () => void;
}

export function QuestsPanel({ report, formatMoney, onClose }: Props) {
  const { t } = useTranslation();

  return (
    <section className="tool-panel quests-panel" data-testid="tool-panel" data-panel="quests">
      <header className="panel-header">
        <h2>{t('quests.title')}</h2>
        <button type="button" onClick={onClose} data-testid="panel-close">
          {t('common.close')}
        </button>
      </header>
      <p className="panel-note">{t('quests.subtitle')}</p>

      <div className="quest-rows">
        {report.rows.map((quest) => (
          <div
            key={quest.id}
            className={`quest-row quest-${quest.status}`}
            data-testid={`quest-${quest.id}`}
            data-status={quest.status}
          >
            <div className="quest-head">
              <strong className="quest-name">{t(quest.nameKey)}</strong>
              <span className="quest-season">{t(`quests.season.${quest.season}`)}</span>
              <span className="quest-status" data-testid={`quest-status-${quest.id}`}>
                {t(`quests.status.${quest.status}`)}
              </span>
            </div>
            <p className="quest-goal">{t(quest.goalKey)}</p>
            <div className="quest-reward">
              <span>{t(quest.rewardKey)}</span>
              <strong>{t('quests.reward', { amount: formatMoney(quest.reward) })}</strong>
            </div>
          </div>
        ))}
      </div>
      <p className="panel-note">
        {t('quests.seasonLength', { days: report.seasonDays })} · {t('quests.daysLeft', { days: report.daysLeft })}
      </p>
    </section>
  );
}
