import { useTranslation } from 'react-i18next';
import { decisionDef, decisionMoney, type DecisionOption, type DecisionPace, type DecisionState } from '../engine/decisions';
import { isGoodEffect, type DecisionPlace } from '../engine/decisionEffects';
import { resident } from '../engine/residents';
import { ResidentFace } from './ResidentFace';

interface Props {
  state: DecisionState;
  money: number | null;
  formatMoney: (value: number) => string;
  onAnswer: (optionId: string) => void;
  onPace: (pace: DecisionPace) => void;
  onShow: (place: DecisionPlace) => void;
  onClose: () => void;
}

/** One question, who asks it, and every answer with its good and bad side before the click (city-decisions.md). */
export function DecisionCard({ state, money, formatMoney, onAnswer, onPace, onShow, onClose }: Props) {
  const { t } = useTranslation();
  const { open } = state;
  const def = open ? decisionDef(open.id) : undefined;
  const who = open ? resident(open.who) : undefined;
  if (!open || !def || !who) return null;
  const sides = (option: DecisionOption): Array<{ good: boolean; text: string }> => {
    const list: Array<{ good: boolean; text: string }> = [];
    const now = decisionMoney(option.now ?? 0, open.scale);
    const daily = decisionMoney(option.perDay ?? 0, open.scale);
    if (now !== 0) list.push({ good: now > 0, text: t(now > 0 ? 'decision.gain' : 'decision.cost', { money: formatMoney(Math.abs(now)) }) });
    if (daily !== 0) list.push({ good: daily > 0, text: t(daily > 0 ? 'decision.gainDaily' : 'decision.costDaily', { money: formatMoney(Math.abs(daily)), days: option.days }) });
    if (option.approval) list.push({ good: option.approval > 0, text: t('decision.approval', { points: option.approval > 0 ? `+${option.approval}` : `−${-option.approval}`, after: option.after, days: option.days }) });
    for (const effect of option.does ?? []) {
      const { kind, value } = effect;
      const good = isGoodEffect(effect);
      list.push({ good, text: t(`decision.does.${kind}.${good ? 'good' : 'bad'}`, { percent: Math.round(Math.abs(1 - value) * 100), points: value, days: option.days }) });
    }
    return list.length > 0 ? list : [{ good: true, text: t('decision.nothing') }];
  };
  return (
    <section className="tool-panel supply-panel" data-testid="tool-panel" data-panel="decision" data-decision={def.id}>
      <header className="panel-header">
        <h2>{t(`decision.${def.id}.title`)}</h2>
        <button type="button" onClick={onClose} data-testid="panel-close">
          {t('decision.later')}
        </button>
      </header>
      <div className="decision-asker">
        <ResidentFace look={who.face} />
        <p>
          <strong>{who.name}</strong> {t(`decision.${def.id}.ask`, { place: open.place ? t(open.place.nameKey) : '' })}
        </p>
      </div>
      {open.place ? (
        <button type="button" data-testid="decision-show" onClick={() => onShow(open.place!)}>
          {t('decision.show')}
        </button>
      ) : null}
      <p className="zone-note" data-testid="decision-left">{t(open.left === 1 ? 'decision.lastDay' : 'decision.left', { n: open.left })}</p>
      <ul className="supply-list">
        {def.options.map((option) => {
          const short = money !== null && money + decisionMoney(option.now ?? 0, open.scale) < 0;
          return (
            <li key={option.id} className="supply-row">
              <span className="supply-main">
                <strong>{t(`decision.${def.id}.${option.id}`)}</strong>
                {sides(option).map((side) => (
                  <span key={side.text} className={side.good ? 'tip-side good' : 'tip-side bad'}>
                    <span aria-hidden="true">{side.good ? '+' : '−'}</span> {side.text}
                  </span>
                ))}
              </span>
              <span className="supply-actions">
                <button type="button" className="primary" data-testid={`decision-${option.id}`} disabled={short} onClick={() => onAnswer(option.id)}>
                  {t(short ? 'decision.short' : 'decision.choose')}
                </button>
              </span>
            </li>
          );
        })}
      </ul>
      <div className="brush-row" role="group" aria-label={t('decision.pace')}>
        <span className="zone-note">{t('decision.pace')}</span>
        {(['normal', 'relaxed', 'off'] as const).map((pace) => (
          <button key={pace} type="button" className={state.pace === pace ? 'chip active' : 'chip'} aria-pressed={state.pace === pace} data-testid={`decision-pace-${pace}`} onClick={() => onPace(pace)}>
            {t(`decision.paces.${pace}`)}
          </button>
        ))}
      </div>
    </section>
  );
}
