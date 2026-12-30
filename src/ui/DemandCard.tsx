import { useTranslation } from 'react-i18next';
import type { Demand, DemandTypeId } from '../engine/buildings';
import type { DemandReason } from '../engine/demandPace';
import { say } from './sentence';

interface Props {
  type: DemandTypeId;
  /** Where the bar stands, and where the city's own numbers are pulling it. */
  now: Demand;
  goal: Demand;
  reasons: DemandReason[];
  onClose: () => void;
}

/** Why one demand bar stands where it does (play-test 20k: 65, 111): opened by a click on the bar. */
export function DemandCard({ type, now, goal, reasons, onClose }: Props) {
  const { t } = useTranslation();
  const shown = Math.round(now[type]);
  const target = Math.round(goal[type]);
  const move = ['falling', 'steady', 'rising'][Math.sign(target - shown) + 1];
  return (
    <section className="demand-card" data-testid="demand-card" data-type={type} aria-label={t('demand.why.title', { type: t(`demand.type.${type}`) })}>
      <header className="panel-header">
        <h2>{t('demand.why.title', { type: t(`demand.type.${type}`) })}</h2>
        <button type="button" data-testid="demand-card-close" onClick={onClose}>
          {t('common.close')}
        </button>
      </header>
      <p className="zone-note" data-testid="demand-card-move">
        {t(`demand.why.${move}`, { now: shown, goal: target })}
      </p>
      <ul className="demand-reasons">
        {reasons.map((line) => (
          <li key={line.key} className={line.up ? 'up' : 'down'} data-testid={`demand-reason-${line.key.split('.').pop()}`}>
            <span aria-hidden="true">{line.up ? '▲' : '▼'}</span>
            <span>{say(t, line)}</span>
          </li>
        ))}
      </ul>
      <p className="zone-note">{t(`demand.why.${type}.fix`)}</p>
    </section>
  );
}
