import { useTranslation } from 'react-i18next';
import type { WorldEnding } from '../engine/world';

interface Props {
  ending: WorldEnding;
  cityName: string;
  onMainMenu: () => void;
  onSandbox: () => void;
}

/**
 * The end of a Classic or Tough city (game-modes.md §19, answer 16a): approval stayed under 35 %
 * on the last day of the month for twelve months (six in Tough), so the city is taken over. The
 * screen names the reason and offers the two ways out the spec allows.
 */
export function TakeoverScreen({ ending, cityName, onMainMenu, onSandbox }: Props) {
  const { t } = useTranslation();
  return (
    <div className="overlay" role="dialog" aria-modal="true" data-testid="takeover-screen">
      <div className="modal takeover-modal">
        <h2 data-testid="takeover-title">{t('ending.title')}</h2>
        <p data-testid="takeover-body">
          {t('ending.body', { city: cityName, months: ending.months })}
        </p>
        <p className="zone-note">{t('ending.hint')}</p>
        <div className="menu-row">
          <button type="button" className="primary" onClick={onMainMenu} data-testid="takeover-main-menu">
            {t('common.mainMenu')}
          </button>
          <button type="button" onClick={onSandbox} data-testid="takeover-sandbox">
            {t('ending.continueSandbox')}
          </button>
        </div>
      </div>
    </div>
  );
}
