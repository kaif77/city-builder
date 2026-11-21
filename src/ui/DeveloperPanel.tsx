import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DISASTER_KINDS, type DisasterKind } from '../engine/disasters';

/**
 * The developer panel (AGENTS.md engineering rules; `disasters.md` §16 and §17, Phase 10).
 *
 * Hidden behind Ctrl+Shift+D. It adds money, skips a day, spawns any of the five disasters, throws
 * the next random disaster at once, unlocks the city's stages, and shows the counts a tester needs
 * (ruins, wrecked streets, burning buildings and the real frame rate of this panel).
 *
 * Nothing here is reachable in a normal game: the panel only renders while the hotkey is held.
 */

interface Props {
  mode: string;
  money: number | null;
  ruins: number;
  wrecked: number;
  fires: number;
  spawned: DisasterKind | null;
  formatMoney: (value: number) => string;
  onMoney: () => void;
  onSkipDay: () => void;
  onSpawn: (kind: DisasterKind) => void;
  onNextRandom: () => void;
  onUnlock: () => void;
  onClose: () => void;
}

export function DeveloperPanel({
  mode,
  money,
  ruins,
  wrecked,
  fires,
  spawned,
  formatMoney,
  onMoney,
  onSkipDay,
  onSpawn,
  onNextRandom,
  onUnlock,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const [fps, setFps] = useState(0);
  const frames = useRef(0);
  const started = useRef(0);

  // The real frame rate, measured while the panel is open (no fake number).
  useEffect(() => {
    let raf = 0;
    const tick = (now: number) => {
      if (started.current === 0) started.current = now;
      frames.current += 1;
      const elapsed = now - started.current;
      if (elapsed >= 500) {
        setFps(Math.round((frames.current * 1000) / elapsed));
        frames.current = 0;
        started.current = now;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <section className="tool-panel dev-panel" data-testid="dev-panel" aria-label={t('dev.title')}>
      <header className="panel-header">
        <h2>{t('dev.title')}</h2>
        <button type="button" onClick={onClose} data-testid="dev-close">
          {t('common.close')}
        </button>
      </header>
      <p className="panel-note">{t('dev.subtitle')}</p>
      <div className="dev-counts" data-testid="dev-counts">
        {t('dev.counts', { ruins, wrecked, fires, fps })}
      </div>
      <div className="dev-actions">
        <button type="button" data-testid="dev-money" onClick={onMoney} disabled={mode === 'sandbox'}>
          {t('dev.money')} · {money === null ? t('road.panel.freeShort') : formatMoney(10_000)}
        </button>
        <button type="button" data-testid="dev-skip-day" onClick={onSkipDay}>
          {t('dev.skipDay')}
        </button>
        <button type="button" data-testid="dev-next-random" onClick={onNextRandom}>
          {t('dev.next')}
        </button>
        <button type="button" data-testid="dev-unlock" onClick={onUnlock}>
          {t('dev.unlock')}
        </button>
      </div>
      <h3 className="panel-title">{t('dev.spawn')}</h3>
      <div className="dev-spawn">
        {DISASTER_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            className={spawned === kind ? 'active' : undefined}
            data-testid={`dev-spawn-${kind}`}
            onClick={() => onSpawn(kind)}
          >
            {t(`disaster.kind.${kind}`)}
          </button>
        ))}
      </div>
      <p className="panel-note">{t('dev.hint')}</p>
    </section>
  );
}
