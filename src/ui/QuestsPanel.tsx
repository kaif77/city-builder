import { useTranslation } from 'react-i18next';
import type { QuestsReport } from '../engine/quests';

/**
 * The quests shell (`city-info-feed.md` §2, §20) — Phase 8. The panel and the data shape exist;
 * the engine that offers, tracks and completes a quest is Phase 12's, so every row is greyed and
 * the panel says so in plain words rather than pretending a goal can be reached.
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
      <p className="zone-note" data-testid="quests-coming">
        {t('quests.coming')}
      </p>

      <div className="quest-rows">
        {report.rows.map((quest) => (
          <div key={quest.id} className="quest-row locked" data-testid={`quest-${quest.id}`} data-built={quest.built}>
            <div className="quest-head">
              <strong className="quest-name">{t(quest.nameKey)}</strong>
              <span className="quest-season">{t(`quests.season.${quest.season}`)}</span>
              {!report.enabled ? (
                <span className="quest-locked" data-testid={`quest-locked-${quest.id}`}>
                  {t('quests.coming')}
                </span>
              ) : null}
            </div>
            <p className="quest-goal">{t(quest.goalKey)}</p>
            <div className="quest-reward">
              <span>{t(quest.rewardKey)}</span>
              <strong>{t('quests.reward', { amount: formatMoney(quest.reward) })}</strong>
            </div>
          </div>
        ))}
      </div>
      <p className="panel-note">{t('quests.seasonLength', { days: report.seasonDays })}</p>
    </section>
  );
}
