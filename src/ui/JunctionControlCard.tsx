import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { CONTROL_TYPES, type ControlType, type TrafficControl } from '../engine/trafficControl';

/**
 * The junction card (P-11.3 — `junctions.md` §5, `traffic.md` §2). Click a junction while the control
 * tool is armed and this card lists every arm with what may stand on it: a signal, a stop sign, a
 * give-way sign or a no-left-turn, plus Remove.
 *
 * The rules live in `trafficControl.planControl`; this card only shows the arms and sends the choice.
 */

export interface CardArm {
  id: string;
  /** The road type id, so the card can name the arm ("Main Street"). */
  typeId: string;
  nameKey?: string;
  /** Why this arm cannot take the picked control, if it cannot. */
  reasonKey?: string | null;
  reasonVars?: Record<string, string | number>;
}

interface Props {
  arms: CardArm[];
  controls: TrafficControl[];
  picked: ControlType;
  /** What each control costs here, already formatted ("Free" in Sandbox). */
  prices: Record<ControlType, string>;
  x: number;
  y: number;
  onPick: (control: ControlType) => void;
  onSet: (edgeId: string, control: ControlType | null) => void;
  onClose: () => void;
}

export function JunctionControlCard({ arms, controls, picked, prices, x, y, onPick, onSet, onClose }: Props) {
  const { t } = useTranslation();
  const cardRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const { width, height } = card.getBoundingClientRect();
    const margin = 8;
    let left = x + 18;
    let top = y + 18;
    if (left + width > window.innerWidth - margin) left = Math.max(margin, x - 18 - width);
    if (top + height > window.innerHeight - margin) top = Math.max(margin, y - 18 - height);
    left = Math.min(Math.max(margin, left), Math.max(margin, window.innerWidth - margin - width));
    top = Math.min(Math.max(margin, top), Math.max(margin, window.innerHeight - margin - height));
    card.style.left = `${left}px`;
    card.style.top = `${top}px`;
  });

  return (
    <div className="junction-popover junction-control-card" ref={cardRef} data-testid="junction-control-card" role="dialog">
      <header className="popover-head">
        <strong>{t('traffic.control.heading')}</strong>
        <button type="button" data-testid="junction-control-close" aria-label={t('common.close')} onClick={onClose}>
          ×
        </button>
      </header>
      <div className="control-picks">
        {CONTROL_TYPES.map((control) => (
          <button
            key={control}
            type="button"
            className={picked === control ? 'control-pick active' : 'control-pick'}
            aria-pressed={picked === control}
            data-testid={`control-pick-${control}`}
            onClick={() => onPick(control)}
          >
            {t(`traffic.control.${control}`)} · {prices[control]}
          </button>
        ))}
      </div>
      <ul className="control-arms">
        {arms.map((arm, index) => {
          const current = controls.find((row) => row.edgeId === arm.id) ?? null;
          return (
            <li key={arm.id} data-testid={`control-arm-${index}`}>
              <span className="control-arm-name">{arm.nameKey ? t(arm.nameKey) : t('traffic.control.arm', { n: index + 1 })}</span>
              <span className="control-arm-state">
                {current ? t(`traffic.control.${current.control}`) : t('traffic.control.none')}
              </span>
              <span className="control-arm-actions">
                <button
                  type="button"
                  data-testid={`control-arm-${index}-set`}
                  disabled={Boolean(arm.reasonKey)}
                  title={arm.reasonKey ? t(arm.reasonKey, arm.reasonVars) : undefined}
                  onClick={() => onSet(arm.id, picked)}
                >
                  {t('traffic.control.set')}
                </button>
                <button
                  type="button"
                  data-testid={`control-arm-${index}-remove`}
                  disabled={!current}
                  onClick={() => onSet(arm.id, null)}
                >
                  {t('traffic.control.remove')}
                </button>
              </span>
              {arm.reasonKey ? <span className="control-arm-reason">{t(arm.reasonKey, arm.reasonVars)}</span> : null}
            </li>
          );
        })}
      </ul>
      <p className="panel-note">{t('traffic.control.hint')}</p>
    </div>
  );
}
