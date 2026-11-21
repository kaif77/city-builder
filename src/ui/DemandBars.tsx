import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { Demand, DemandTypeId } from '../engine/buildings';

/**
 * The four demand bars (`population-demand.md` §5 and §6): homes, shops, industry and offices, each
 * 0–100 with its number beside it, a tooltip that says what the bar means and an arrow for the way
 * it moved since the last look. The bars are read-only: they are the model's answer, never an
 * input.
 */

const ORDER: readonly DemandTypeId[] = ['homes', 'shops', 'industry', 'offices'];

type Trend = 'up' | 'down' | 'flat';

const ARROW: Record<Trend, string> = { up: '▲', down: '▼', flat: '·' };

/** Named, so the trend reads as a comparison and not as a word inside the markup. */
const RISING: Trend = 'up';
const FALLING: Trend = 'down';
const STEADY: Trend = 'flat';

interface Props {
  demand: Demand;
  /** The bars as they were a moment ago; when left out the component remembers its own last look. */
  previous?: Demand | null;
}

export function DemandBars({ demand, previous }: Props) {
  const { t } = useTranslation();
  const lastRef = useRef<Demand | null>(previous ?? null);
  const before = previous === undefined ? lastRef.current : previous;

  useEffect(() => {
    lastRef.current = demand;
  }, [demand]);

  const value = (type: DemandTypeId): number => Math.max(0, Math.min(100, Math.round(demand[type] ?? 0)));
  const trend = (type: DemandTypeId): Trend => {
    if (!before) return STEADY;
    const delta = (demand[type] ?? 0) - (before[type] ?? 0);
    if (delta > 0.5) return RISING;
    if (delta < -0.5) return FALLING;
    return STEADY;
  };

  return (
    <div className="demand-bars" data-testid="demand-bars" role="group" aria-label={t('demand.title')}>
      {ORDER.map((type) => {
        const shown = value(type);
        const move = trend(type);
        return (
          <div
            key={type}
            className={`demand-bar demand-${type}`}
            data-testid={`demand-${type}`}
            data-trend={move}
            title={`${t(`demand.hint.${type}`)} — ${t(`demand.trend.${move}`)}`}
          >
            <span className="demand-label">{t(`demand.type.${type}`)}</span>
            <span
              className="demand-track"
              role="meter"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={shown}
              aria-label={t(`demand.type.${type}`)}
            >
              <span className="demand-fill" style={{ width: `${shown}%` }} />
            </span>
            <span className="demand-value" data-testid={`demand-value-${type}`}>
              {shown}%
            </span>
            <span className={`demand-trend ${move}`} aria-hidden="true">
              {ARROW[move]}
            </span>
          </div>
        );
      })}
    </div>
  );
}
