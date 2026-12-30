import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { APPROVAL, APPROVAL_REASONS, type ApprovalReport } from '../engine/approval';
import { TIPS, type ApprovalTip, type TipAction, type TipCost, type TipList } from '../engine/approvalTips';
import type { SmokeReport, SmokeSource } from '../engine/smoke';
import { say } from './sentence';

export interface ShownPlace {
  x: number;
  z: number;
  tiles?: Array<{ x: number; z: number }>;
}

export type ApprovalTab = 'why' | 'needs' | 'tips';

interface Props {
  /** The tab it opens on: City talk's button goes straight to the tips. */
  startTab?: ApprovalTab;
  /** The City needs list, with everything it needs to work. */
  needs?: ReactNode;
  report: ApprovalReport;
  tips: TipList;
  /** Tips the player finished, with the points their line really gained. */
  done: Array<{ tip: ApprovalTip; gained: number }>;
  smoke: SmokeReport;
  unemployed: number;
  formatMoney: (value: number) => string;
  /** Fly to a place; the player still does the work. */
  onShow: (place: ShownPlace) => void;
  onOpen: (action: TipAction) => void;
  onUnhappiest: () => void;
  onClose: () => void;
}

/** Smoke sources listed before the rest is left out. */
const SOURCES_SHOWN = 3;

/** Approval in points: what everyone starts at, each reason, where the smoke comes from, and what to do. */
export function ApprovalPanel({ report, tips, done, smoke, unemployed, formatMoney, onShow, onOpen, onUnhappiest, onClose, needs = null, startTab = 'why' }: Props) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<ApprovalTab>(startTab);
  const rows = APPROVAL_REASONS.map((id) => ({ id, points: Math.round(report.reasons[id] * 10) / 10 }))
    .filter((row) => row.points !== 0)
    .sort((a, b) => a.points - b.points);
  const known = rows.reduce((sum, row) => sum + row.points, APPROVAL.base);
  const other = report.approval === null ? 0 : Math.round(report.approval - known);
  const signed = (points: number) => `${points > 0 ? '+' : '−'}${Math.abs(points)}`;
  /** The city's own cause when a tip knows it, else the plain advice. */
  const why = (id: (typeof rows)[number]['id']) => {
    const known = tips.tips.find((tip) => tip.reason === id);
    return known ? say(t, known.title) : t(`approval.fix.${id}`);
  };
  const sourceLine = (source: SmokeSource) => {
    const points = Math.round(source.points * 10) / 10;
    return (
      <li key={source.id} className="supply-row" data-testid={`smoke-source-${source.kind}`}>
        <span className="supply-main">
          {t(`approval.smoke.${source.kind}`, { name: t(source.nameKey), n: source.count, homes: source.homes })}
          <span className="supply-why">{points > 0 ? t('approval.smoke.points', { points }) : t('approval.smoke.little')}</span>
        </span>
        <span className="supply-actions">
          <button type="button" data-testid="smoke-show" onClick={() => onShow({ x: Math.floor(source.x), z: Math.floor(source.z), tiles: source.tiles })}>
            {t('approval.smoke.show')}
          </button>
        </span>
      </li>
    );
  };
  return (
    <section className="tool-panel supply-panel" data-testid="tool-panel" data-panel="approval">
      <header className="panel-header">
        <h2>{t(tab === 'tips' ? 'tip.heading' : tab === 'needs' ? 'needs.tab' : 'approval.panelTitle')}</h2>
        <button type="button" onClick={onClose} data-testid="panel-close">
          {t('common.close')}
        </button>
      </header>
      {report.approval === null ? (
        <p className="zone-note">{t('hud.approvalNothing')}</p>
      ) : (
        <>
          <div className="brush-row" role="group" aria-label={t('approval.panelTitle')}>
            {(['why', 'needs', 'tips'] as const).map((id) => (
              <button key={id} type="button" className={tab === id ? 'chip active' : 'chip'} aria-pressed={tab === id} data-testid={`approval-tab-${id}`} onClick={() => setTab(id)}>
                {t(id === 'needs' ? 'needs.tab' : `approval.tab.${id}`)}
              </button>
            ))}
          </div>
          {tab === 'needs' ? (
            needs
          ) : tab === 'tips' ? (
            <TipsTab tips={tips} done={done} formatMoney={formatMoney} onShow={onShow} onOpen={onOpen} />
          ) : (
            <>
              <p className="zone-note">{t('approval.panelHint')}</p>
              <ul className="supply-list" data-testid="approval-lines">
                <li className="supply-row">
                  <span className="supply-main">{t('approval.line.base')}</span>
                  <strong>{APPROVAL.base}</strong>
                </li>
                {rows.map((row) => (
                  <li
                    key={row.id}
                    className={row.points < 0 ? 'supply-row problem' : 'supply-row ok'}
                    data-testid={`approval-line-${row.id}`}
                    data-points={row.points}
                  >
                    <span className="supply-main">
                      <strong>{t(`approval.line.${row.id}`)}</strong>
                      {row.points < 0 ? <span className="supply-why">{why(row.id)}</span> : null}
                    </span>
                    <strong>{signed(row.points)}</strong>
                  </li>
                ))}
                {other !== 0 ? (
                  <li className="supply-row" data-testid="approval-line-other">
                    <span className="supply-main">{t('approval.line.other')}</span>
                    <strong>{signed(other)}</strong>
                  </li>
                ) : null}
              </ul>
              <div className="panel-actions">
                <button type="button" data-testid="approval-unhappiest" onClick={onUnhappiest}>
                  {t('approval.unhappiest')}
                </button>
              </div>
              {unemployed > 0 ? (
                <p className="zone-note" data-testid="approval-jobs">
                  {t('approval.noJobs', { n: unemployed })}
                </p>
              ) : null}
              {smoke.sources.length > 0 ? (
                <>
                  <p className="panel-title">{t('approval.smoke.title')}</p>
                  {smoke.overloaded > 0 ? (
                    <p className="zone-note" data-testid="smoke-overloaded">
                      {t('approval.smoke.overloaded', { n: smoke.overloaded })}
                    </p>
                  ) : null}
                  <ul className="supply-list" data-testid="smoke-sources">
                    {smoke.sources.slice(0, SOURCES_SHOWN).map(sourceLine)}
                  </ul>
                  <p className="zone-note">{t('approval.smoke.clearing')}</p>
                </>
              ) : null}
            </>
          )}
        </>
      )}
    </section>
  );
}

function TipsTab({ tips, done, formatMoney, onShow, onOpen }: Pick<Props, 'tips' | 'done' | 'formatMoney' | 'onShow' | 'onOpen'>) {
  const { t } = useTranslation();
  const [all, setAll] = useState(false);
  const shown = all ? tips.tips : tips.tips.slice(0, TIPS.shown);
  const costOf = (cost: TipCost): string => {
    if (cost.kind !== 'coins') return t(`tip.cost.${cost.kind}`);
    if (cost.once === 0) return cost.daily === 0 ? t('tip.cost.free') : t('tip.cost.daily', { daily: formatMoney(cost.daily) });
    return t('tip.cost.once', { once: formatMoney(cost.once), daily: formatMoney(cost.daily) });
  };
  const card = (tip: ApprovalTip) => {
    const place = tip.place;
    return (
      <li key={tip.id} className="tip-card" data-testid="tip" data-tip={tip.id} data-size={tip.size}>
        <div className="tip-head">
          <strong>{say(t, tip.title)}</strong>
          {place ? (
            <button type="button" data-testid="tip-show" onClick={() => onShow(place)}>
              {t('tip.show')}
            </button>
          ) : null}
        </div>
        <ul className="tip-options">
          {tip.options.map((option) => (
            <li key={option.id} data-testid="tip-option" data-option={option.id}>
              <button type="button" className="tip-do" disabled={Boolean(option.unlockAt)} onClick={() => onOpen(option.action)}>
                {t(`tip.do.${option.id}`)}
              </button>
              <span className="tip-facts">
                <span className={`tip-gain ${option.size}`}>{t(`tip.gain.${option.size}`)}</span>
                <span>{option.unlockAt ? t('tip.locked', { n: option.unlockAt.toLocaleString('en') }) : costOf(option.cost)}</span>
              </span>
              <span className="supply-why">
                {t(`tip.good.${option.id}`)} {t(`tip.bad.${option.id}`)}
              </span>
            </li>
          ))}
        </ul>
      </li>
    );
  };
  return (
    <div data-testid="approval-tips">
      {tips.tips.length > 0 ? <p className="zone-note">{t('tip.hint')}</p> : <p className="zone-note" data-testid="tips-nothing">{t(tips.next ? 'tip.nothing' : 'tip.perfect')}</p>}
      {done.length > 0 ? (
        <ul className="supply-list" data-testid="tips-done">
          {done.map(({ tip, gained }) => (
            <li key={tip.id} className="supply-row ok">
              <span className="supply-step" aria-hidden="true">{'✓'}</span>
              <span className="supply-main">
                {say(t, tip.title)}
                <strong>{gained > 0 ? t('tip.done', { n: gained }) : t('tip.doneSoon')}</strong>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <ul className="tip-list">
        {shown.map(card)}
        {tips.next ? card(tips.next) : null}
      </ul>
      {tips.tips.length > TIPS.shown ? (
        <button type="button" data-testid="tips-all" onClick={() => setAll((value) => !value)}>
          {all ? t('tip.seeFewer') : t('tip.seeAll', { n: tips.tips.length })}
        </button>
      ) : null}
    </div>
  );
}
