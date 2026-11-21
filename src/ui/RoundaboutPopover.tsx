import { useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ISLANDS,
  ROUNDABOUT_SIZES,
  roundaboutUnlocked,
  type JunctionPlan,
} from '../engine/junctions';
import type { ModeId } from '../engine/world';

/** What the popover needs about the junction it stands on. */
export interface PopoverJunction {
  nodeId: string;
  arms: number;
  roundabout: { size: string; island: string } | null;
}

interface Props {
  junction: PopoverJunction;
  plan: JunctionPlan;
  sizeId: string;
  islandId: string;
  mode: ModeId;
  residents: number;
  formatMoney: (value: number) => string;
  /** Where the click happened (screen pixels): the popover opens beside it. */
  x: number;
  y: number;
  onSize: (sizeId: string) => void;
  onIsland: (islandId: string) => void;
  onConfirm: () => void;
  onClose: () => void;
}

/**
 * The roundabout popover (F-2.3): two sizes and three centre islands on one small card.
 * It shows only what the engine's plan says — cost, lock, refund and the refusal reason all
 * come from `planRoundabout`, never from a second copy of the rules.
 */
export function RoundaboutPopover({
  junction,
  plan,
  sizeId,
  islandId,
  mode,
  residents,
  formatMoney,
  x,
  y,
  onSize,
  onIsland,
  onConfirm,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const cardRef = useRef<HTMLDivElement>(null);
  /** Keep the card beside the click, but never off the screen — also after a resize or a rotation. */
  const place = () => {
    const card = cardRef.current;
    if (!card) return;
    const { width, height } = card.getBoundingClientRect();
    const margin = 8;
    let left = x + 18;
    let top = y + 18;
    if (left + width > window.innerWidth - margin) left = Math.max(margin, x - 18 - width);
    if (top + height > window.innerHeight - margin) top = Math.max(margin, y - 18 - height);
    // A pointer outside the new window (a resize, a rotation) leaves both choices off screen:
    // clamp to the edge so the card is always reachable.
    left = Math.min(Math.max(margin, left), Math.max(margin, window.innerWidth - margin - width));
    top = Math.min(Math.max(margin, top), Math.max(margin, window.innerHeight - margin - height));
    card.style.left = `${left}px`;
    card.style.top = `${top}px`;
  };
  useLayoutEffect(() => {
    place();
    // A phone turning or a window resize moves the edges the card was fitted to (F-2.3). A
    // ResizeObserver runs after layout, so the measured width is the one on screen.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => place());
    observer?.observe(document.documentElement);
    window.addEventListener('resize', place);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', place);
    };
  });

  const existing = junction.roundabout;
  const chosen = ROUNDABOUT_SIZES.find((size) => size.id === sizeId) ?? ROUNDABOUT_SIZES[0];
  const reason = !plan.allowed && plan.reasonKey ? String(t(plan.reasonKey, plan.reasonVars)) : null;
  const priceText = (value: number) => (mode === 'sandbox' ? t('road.panel.freeShort') : formatMoney(value));

  return (
    <div
      ref={cardRef}
      className="junction-popover"
      data-testid="roundabout-popover"
      role="dialog"
      aria-label={String(t('junction.popover.title'))}
      data-allowed={plan.allowed}
      data-removing={Boolean(plan.removing)}
      style={{ left: x + 18, top: y + 18 }}
    >
      <header className="junction-popover-header">
        <div>
          <h3>{t('junction.popover.title')}</h3>
          <p className="junction-arms" data-testid="roundabout-arms">
            {t('junction.popover.arms', { count: junction.arms })}
          </p>
        </div>
        <button
          type="button"
          className="junction-close"
          data-testid="roundabout-close"
          aria-label={t('common.close')}
          title={t('common.close')}
          onClick={onClose}
        >
          ×
        </button>
      </header>

      {existing ? (
        <>
          <p className="junction-current" data-testid="roundabout-current">
            {t(`msg.junctions.size.${existing.size}`)} · {t(`msg.junctions.island.${existing.island}`)}
          </p>
          <button
            type="button"
            className="chip junction-confirm"
            data-testid="roundabout-remove"
            disabled={!plan.allowed}
            title={reason ?? undefined}
            onClick={onConfirm}
          >
            {t('junction.popover.remove', { refund: priceText(plan.cost) })}
          </button>
        </>
      ) : (
        <>
          <div className="brush-row" data-testid="roundabout-sizes">
            <span className="brush-label">{t('junction.popover.size')}</span>
            {ROUNDABOUT_SIZES.map((size) => {
              const unlocked = roundaboutUnlocked(size, mode, residents);
              return (
                <button
                  key={size.id}
                  type="button"
                  className={size.id === sizeId ? 'chip active' : 'chip'}
                  aria-pressed={size.id === sizeId}
                  aria-disabled={!unlocked}
                  data-testid={`roundabout-size-${size.id}`}
                  data-locked={!unlocked}
                  title={
                    unlocked
                      ? `${t(size.nameKey)} · ${t('junction.popover.radius', { radius: size.radiusMeters })} · ${priceText(size.cost)}`
                      : t('junction.popover.needs', { n: size.unlockResidents })
                  }
                  onClick={() => {
                    if (unlocked) onSize(size.id);
                  }}
                >
                  {t(size.nameKey)}
                </button>
              );
            })}
          </div>

          <div className="brush-row" data-testid="roundabout-islands">
            <span className="brush-label">{t('junction.popover.island')}</span>
            {ISLANDS.map((island) => (
              <button
                key={island}
                type="button"
                className={island === islandId ? 'chip active' : 'chip'}
                aria-pressed={island === islandId}
                data-testid={`roundabout-island-${island}`}
                onClick={() => onIsland(island)}
              >
                {t(`msg.junctions.island.${island}`)}
              </button>
            ))}
          </div>

          <p className="junction-note">
            {t('junction.popover.radius', { radius: chosen.radiusMeters })}
            {mode === 'sandbox' ? '' : ` · ${t('junction.popover.needs', { n: chosen.unlockResidents })}`}
          </p>
          <button
            type="button"
            className="chip junction-confirm"
            data-testid="roundabout-confirm"
            disabled={!plan.allowed}
            title={reason ?? undefined}
            onClick={onConfirm}
          >
            {t('junction.popover.build', {
              size: t(chosen.nameKey),
              cost: priceText(chosen.cost),
            })}
          </button>
        </>
      )}

      {reason ? (
        <p className="junction-reason" data-testid="roundabout-reason">
          {reason}
        </p>
      ) : (
        <p className="junction-note" data-testid="roundabout-hint">
          {t('junction.popover.hint')}
        </p>
      )}
    </div>
  );
}
