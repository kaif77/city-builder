import { useTranslation } from 'react-i18next';
import { FoldButton } from './FoldButton';
import { usePanelFold } from './panelFold';
import { BUS_RULES, type BusStop, type LineReport, type TransitReport } from '../engine/transit';
import type { ControlType } from '../engine/trafficControl';
import type { ServiceVehicleReport } from '../engine/serviceVehicles';

/**
 * The Transport panel (P-11.4 — `public-transport.md` §5). Phase 11 v1 builds the **Bus** half and
 * the **Controls** half; Tram, Metro and the Control centre wait for Phase 11B.
 *
 * The panel is a window on `transit.ts` and `trafficControl.ts`: every number it shows comes from
 * `transitReport` / `controlTotals`, never from a second copy of the rules. It arms tools; it never
 * places anything itself.
 */

export type TransportTab = 'bus' | 'controls';

interface Props {
  tab: TransportTab;
  report: TransitReport;
  stops: BusStop[];
  controls: Record<ControlType, number>;
  /** P-11.5: how long the service vehicles take to reach a building today. */
  response: ServiceVehicleReport;
  mode: string;
  residents: number;
  money: number | null;
  armedStop: boolean;
  armedControl: boolean;
  linePicking: boolean;
  draft: string[];
  draftReady: boolean;
  pickedStops: Map<string, BusStop>;
  formatMoney: (value: number) => string;
  onTab: (tab: TransportTab) => void;
  onPlaceStop: () => void;
  onNewLine: () => void;
  onFinishLine: () => void;
  onCancelLine: () => void;
  onPlaceControl: () => void;
  onVehicles: (lineId: string, delta: number) => void;
  onFare: (lineId: string, delta: number) => void;
  onPause: (lineId: string, paused: boolean) => void;
  onDelete: (lineId: string) => void;
  onRemoveGoneStop: (lineId: string) => void;
  onClose: () => void;
}

function LineCard({
  line,
  index,
  formatMoney,
  onVehicles,
  onFare,
  onPause,
  onDelete,
  onRemoveGoneStop,
}: {
  line: LineReport;
  index: number;
  formatMoney: (value: number) => string;
  onVehicles: (lineId: string, delta: number) => void;
  onFare: (lineId: string, delta: number) => void;
  onPause: (lineId: string, paused: boolean) => void;
  onDelete: (lineId: string) => void;
  onRemoveGoneStop: (lineId: string) => void;
}) {
  const { t } = useTranslation();
  const status = line.status;
  return (
    <div className={`transit-line ${status}`} data-testid={`line-${line.id}`} data-status={status}>
      <div className="transit-line-head">
        <span className="transit-dot" style={{ background: line.color }} aria-hidden="true" />
        <strong>{t('traffic.line.name', { n: index + 1 })}</strong>
        <span className="transit-status">{t(`traffic.line.status.${status}`)}</span>
      </div>
      <p className="transit-line-meta">
        {t('traffic.line.headway', { minutes: line.headway || 0 })} · {t('traffic.line.riders', { n: line.riders })} ·{' '}
        {t('traffic.line.load', { percent: Math.round(line.load * 100) })}
      </p>
      <p className="transit-line-meta">
        {t('traffic.line.fares', { amount: formatMoney(line.fares) })} ·{' '}
        {t('traffic.line.cost', { amount: formatMoney(line.cost) })} · {t('traffic.line.waiting', { n: line.waiting })}
      </p>
      <div className="transit-steps">
        <div className="transit-step">
          <span>{t('traffic.line.buses')}</span>
          <button type="button" data-testid={`line-${line.id}-buses-down`} onClick={() => onVehicles(line.id, -1)}>
            −
          </button>
          <span data-testid={`line-${line.id}-buses`}>{line.vehicles}</span>
          <button type="button" data-testid={`line-${line.id}-buses-up`} onClick={() => onVehicles(line.id, 1)}>
            +
          </button>
        </div>
        <div className="transit-step">
          <span>{t('traffic.line.fare')}</span>
          <button type="button" data-testid={`line-${line.id}-fare-down`} onClick={() => onFare(line.id, -1)}>
            −
          </button>
          <span data-testid={`line-${line.id}-fare`}>
            {line.fare === 0 ? t('traffic.line.freeFare') : formatMoney(line.fare)}
          </span>
          <button type="button" data-testid={`line-${line.id}-fare-up`} onClick={() => onFare(line.id, 1)}>
            +
          </button>
        </div>
      </div>
      {line.warnings.length > 0 ? (
        <ul className="transit-warnings" data-testid={`line-${line.id}-warnings`}>
          {[...new Set(line.warnings)].map((key) => (
            <li key={key}>
              <span>{t(key)}</span>
              <button type="button" data-testid={`line-${line.id}-remove-stop`} onClick={() => onRemoveGoneStop(line.id)}>
                {t('traffic.line.removeStop')}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="transit-line-actions">
        <button type="button" data-testid={`line-${line.id}-pause`} onClick={() => onPause(line.id, !(status === 'paused'))}>
          {status === 'paused' ? t('traffic.line.resume') : t('traffic.line.pause')}
        </button>
        <button type="button" className="danger" data-testid={`line-${line.id}-delete`} onClick={() => onDelete(line.id)}>
          {t('traffic.line.delete')}
        </button>
      </div>
    </div>
  );
}

export function TransportPanel({
  tab,
  report,
  stops,
  controls,
  response,
  mode,
  residents,
  money,
  armedStop,
  armedControl,
  linePicking,
  draft,
  draftReady,
  pickedStops,
  formatMoney,
  onTab,
  onPlaceStop,
  onNewLine,
  onFinishLine,
  onCancelLine,
  onPlaceControl,
  onVehicles,
  onFare,
  onPause,
  onDelete,
  onRemoveGoneStop,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const fold = usePanelFold('transport');
  const price = (value: number) => (money === null ? t('road.panel.freeShort') : formatMoney(value));
  const locked = mode !== 'sandbox' && residents < BUS_RULES.unlockResidents;

  return (
    <section className={fold.folded ? 'tool-panel transport-panel folded' : 'tool-panel transport-panel'} data-testid="tool-panel" data-panel="transport">
      <header className="panel-header">
        <h2>{t('traffic.panel.title')}</h2>
        <div className="place-header-actions">
          <FoldButton folded={fold.folded} toggle={fold.toggle} />
          <button type="button" onClick={onClose} data-testid="panel-close">
            {t('common.close')}
          </button>
        </div>
      </header>

      <div className="transport-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'bus'}
          className={tab === 'bus' ? 'active' : ''}
          data-testid="transport-tab-bus"
          onClick={() => onTab('bus')}
        >
          {t('traffic.panel.tab.bus')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'controls'}
          className={tab === 'controls' ? 'active' : ''}
          data-testid="transport-tab-controls"
          onClick={() => onTab('controls')}
        >
          {t('traffic.panel.tab.controls')}
        </button>
      </div>

      {tab === 'bus' ? (
        <>
          <p className="panel-note" data-testid="transport-coverage">
            {t('traffic.panel.coverage', { percent: Math.round(report.coverage * 100) })} ·{' '}
            {t('traffic.panel.riders', { n: report.riders })}
          </p>
          <div className="transport-actions">
            <button
              type="button"
              className={armedStop ? 'active' : ''}
              aria-pressed={armedStop}
              data-testid="transport-place-stop"
              onClick={onPlaceStop}
            >
              {t('traffic.panel.placeStop')} · {price(BUS_RULES.stopCost)}
            </button>
            {linePicking ? (
              <>
                <button type="button" className="primary" data-testid="transport-finish-line" disabled={!draftReady} onClick={onFinishLine}>
                  {t('traffic.panel.finish')}
                </button>
                <button type="button" data-testid="transport-cancel-line" onClick={onCancelLine}>
                  {t('traffic.panel.cancel')}
                </button>
              </>
            ) : (
              <button type="button" data-testid="transport-new-line" onClick={onNewLine}>
                {t('traffic.panel.newLine')}
              </button>
            )}
          </div>
          {linePicking ? (
            <>
              <p className="panel-note" data-testid="transport-claim">
                {t('traffic.panel.claim')}
              </p>
              <p className="transit-draft" data-testid="transport-draft">
                {draft.map((id, index) => (
                  <span key={`${id}-${index}`} className="transit-draft-stop">
                    {index + 1}. {pickedStops.get(id) ? t('traffic.panel.stop', { n: index + 1 }) : id}
                  </span>
                ))}
              </p>
            </>
          ) : null}
          {locked ? <p className="panel-note">{t('msg.lock.population', { n: BUS_RULES.unlockResidents })}</p> : null}
          <h3 className="panel-title">
            {t('traffic.panel.stops')} · {stops.length}
          </h3>
          <h3 className="panel-title">{t('traffic.panel.lines')}</h3>
          {report.lines.length === 0 ? <p className="panel-note">{t('traffic.panel.noLines')}</p> : null}
          <div className="transit-lines">
            {report.lines.map((line, index) => (
              <LineCard
                key={line.id}
                line={line}
                index={index}
                formatMoney={formatMoney}
                onVehicles={onVehicles}
                onFare={onFare}
                onPause={onPause}
                onDelete={onDelete}
                onRemoveGoneStop={onRemoveGoneStop}
              />
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="panel-note" data-testid="transport-controls-pick">
            {t('traffic.control.pick')}
          </p>
          <button
            type="button"
            className={armedControl ? 'active' : ''}
            aria-pressed={armedControl}
            data-testid="transport-place-control"
            onClick={onPlaceControl}
          >
            {t('traffic.control.heading')}
          </button>
          <p className="panel-note" data-testid="transport-control-counts">
            {t('traffic.control.signals', { n: controls.signal })} · {t('traffic.control.stops', { n: controls.stop })}
          </p>
          <p className="panel-note">{t('traffic.control.giveWays', { n: controls.giveWay })}</p>
          {response.rows.some((row) => row.minutes !== null) ? (
            <>
              <h3 className="panel-title">{t('traffic.control.vehicles')}</h3>
              <ul className="transit-warnings" data-testid="transport-response">
                {response.rows
                  .filter((row) => row.minutes !== null)
                  .map((row) => (
                    <li key={row.service}>
                      <span>
                        {t(`traffic.kind.${row.service === 'health' ? 'ambulance' : row.service === 'police' ? 'police' : row.service}`)}
                      </span>
                      <span>{t('traffic.control.response', { minutes: row.minutes })}</span>
                    </li>
                  ))}
              </ul>
            </>
          ) : null}
        </>
      )}
    </section>
  );
}
