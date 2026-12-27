import { useTranslation } from 'react-i18next';
import { APPROVAL, APPROVAL_REASONS, type ApprovalReport } from '../engine/approval';

interface Props {
  report: ApprovalReport;
  onClose: () => void;
}

/** Approval in points: what everyone starts at, each reason, and what to do about the bad ones. */
export function ApprovalPanel({ report, onClose }: Props) {
  const { t } = useTranslation();
  const rows = APPROVAL_REASONS.map((id) => ({ id, points: Math.round(report.reasons[id] * 10) / 10 }))
    .filter((row) => row.points !== 0)
    .sort((a, b) => a.points - b.points);
  const known = rows.reduce((sum, row) => sum + row.points, APPROVAL.base);
  const other = report.approval === null ? 0 : Math.round(report.approval - known);
  const signed = (points: number) => `${points > 0 ? '+' : '−'}${Math.abs(points)}`;
  return (
    <section className="tool-panel supply-panel" data-testid="tool-panel" data-panel="approval">
      <header className="panel-header">
        <h2>{t('approval.panelTitle')}</h2>
        <button type="button" onClick={onClose} data-testid="panel-close">
          {t('common.close')}
        </button>
      </header>
      {report.approval === null ? (
        <p className="zone-note">{t('hud.approvalNothing')}</p>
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
                  {row.points < 0 ? <span className="supply-why">{t(`approval.fix.${row.id}`)}</span> : null}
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
        </>
      )}
    </section>
  );
}
